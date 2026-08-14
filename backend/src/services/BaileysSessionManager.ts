import makeWASocket, { DisconnectReason, ConnectionState, Browsers, downloadMediaMessage } from '@whiskeysockets/baileys';
import { Boom } from '@hapi/boom';
import QRCode from 'qrcode';
import { usePrismaAuthState } from './usePrismaAuthState';
import prisma from '../utils/prisma';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

class BaileysSessionManager {
  private sessions: Map<string, any> = new Map();

  async initializeSessions() {
    console.log('Initializing existing WhatsApp sessions...');
    try {
      const activeSessions = await prisma.whatsappSession.findMany({
        where: { status: { in: ['CONNECTED', 'INITIALIZING'] } }
      });
      for (const session of activeSessions) {
        console.log(`Restoring session: ${session.id}`);
        await this.createSession(session.id, session.userId);
      }
      console.log(`Restored ${activeSessions.length} sessions.`);
    } catch (err) {
      console.error('Failed to initialize sessions:', err);
    }
  }

  async createSession(sessionId: string, userId: string) {
    if (this.sessions.has(sessionId)) {
      return { success: false, message: 'Session already exists' };
    }

    const { state, saveCreds } = await usePrismaAuthState(sessionId);
    
    // Set status to initializing so frontend knows we are working on it
    await prisma.whatsappSession.update({
      where: { id: sessionId },
      data: { status: 'INITIALIZING' },
    });

    const sock = makeWASocket({
      auth: state,
      browser: ['SaaS WA Notif', 'Chrome', '1.0.0'],
    });

    this.sessions.set(sessionId, sock);

    sock.ev.on('creds.update', saveCreds);

    sock.ev.on('connection.update', async (update: Partial<ConnectionState>) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        const qrBase64 = await QRCode.toDataURL(qr);
        await prisma.whatsappSession.update({
          where: { id: sessionId },
          data: { status: 'QR_READY', qrCode: qrBase64 },
        });
      }

      if (connection === 'close') {
        const statusCode = (lastDisconnect?.error as Boom)?.output?.statusCode;
        const shouldReconnect = statusCode !== DisconnectReason.loggedOut;
        
        // Always delete the dead socket from memory
        this.sessions.delete(sessionId);

        if (shouldReconnect) {
          // If it's just a connection close, we can try to reconnect once after a delay
          if (statusCode === DisconnectReason.connectionClosed) {
             await prisma.whatsappSession.update({
                where: { id: sessionId },
                data: { status: 'DISCONNECTED' },
             });
          } else {
             // For other errors, set to INITIALIZING and wait a bit to reconnect
             await prisma.whatsappSession.update({
                where: { id: sessionId },
                data: { status: 'INITIALIZING' },
             });
             setTimeout(() => {
               this.createSession(sessionId, userId);
             }, 2000);
          }
        } else {
          await prisma.whatsappSession.update({
            where: { id: sessionId },
            data: { status: 'DISCONNECTED', authState: null, qrCode: null },
          });
        }
      } else if (connection === 'open') {
        await prisma.whatsappSession.update({
          where: { id: sessionId },
          data: { status: 'CONNECTED', phoneNumber: sock.user?.id?.split(':')[0], qrCode: null },
        });
      }
    });

    sock.ev.on('messages.upsert', async (m) => {
      if (m.type === 'notify') {
        for (const msg of m.messages) {
          if (!msg.key.fromMe && msg.message) {
            let senderNumber = msg.key.remoteJid || '';
            const keyAny = msg.key as any;

            // STRATEGY 1: Resolve LID using senderPn trick
            if (senderNumber.includes('@lid') && keyAny.senderPn) {
              senderNumber = keyAny.senderPn;
            }
            
            // STRATEGY 2: Check remoteJidAlt
            if (senderNumber.includes('@lid') && keyAny.remoteJidAlt) {
              senderNumber = keyAny.remoteJidAlt;
            }

            // STRATEGY 3: Fallback API Resolution via sock.onWhatsApp
            if (senderNumber.includes('@lid')) {
              try {
                const sock = this.sessions.get(sessionId);
                if (sock) {
                  const [result] = await sock.onWhatsApp(senderNumber);
                  if (result && result.jid && result.jid.includes('@s.whatsapp.net')) {
                    senderNumber = result.jid;
                  }
                }
              } catch (e) {
                console.error(`Failed to resolve LID via onWhatsApp:`, e);
              }
            }

            // Remove device suffix (e.g., :2) if present before the @
            if (senderNumber.includes(':')) {
              senderNumber = senderNumber.replace(/:\d+/, '');
            }
            
            let messageType = 'text';
            let content = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
            let mediaUrl: string | null = null;

            if (msg.message.imageMessage) {
              messageType = 'image';
              content = msg.message.imageMessage.caption || 'Image received';
            } else if (msg.message.videoMessage) {
              messageType = 'video';
              content = msg.message.videoMessage.caption || 'Video received';
            } else if (msg.message.documentMessage) {
              messageType = 'document';
              content = msg.message.documentMessage.caption || msg.message.documentMessage.title || 'Document received';
            }

            // If it's media, try to download
            if (['image', 'video', 'document'].includes(messageType)) {
              try {
                // Ignore types on logger for downloadMediaMessage
                const buffer = await downloadMediaMessage(msg, 'buffer', { }, { logger: console as any, reuploadRequest: sock.updateMediaMessage });
                const ext = messageType === 'image' ? 'jpg' : messageType === 'video' ? 'mp4' : 'bin'; // Simplified extension
                const filename = `${crypto.randomUUID()}.${ext}`;
                const uploadsDir = path.join(__dirname, '../../uploads');
                if (!fs.existsSync(uploadsDir)){
                    fs.mkdirSync(uploadsDir, { recursive: true });
                }
                const filepath = path.join(uploadsDir, filename);
                fs.writeFileSync(filepath, buffer as Buffer);
                mediaUrl = `/uploads/${filename}`;
              } catch (err) {
                console.error('Failed to download incoming media:', err);
              }
            }
            
            if (senderNumber && (content || mediaUrl)) {
              try {
                await prisma.message.create({
                  data: {
                    userId,
                    sessionId,
                    recipientNumber: senderNumber,
                    direction: 'INBOUND',
                    status: 'DELIVERED',
                    messageType,
                    content,
                    mediaUrl
                  }
                });
              } catch (err) {
                console.error('Error saving incoming message:', err);
              }
            }
          }
        }
      }
    });

    return { success: true, message: 'Session created' };
  }

  getSession(sessionId: string) {
    return this.sessions.get(sessionId);
  }

  async deleteSession(sessionId: string) {
    const sock = this.sessions.get(sessionId);
    if (sock) {
      await sock.logout();
      this.sessions.delete(sessionId);
      await prisma.whatsappSession.update({
        where: { id: sessionId },
        data: { status: 'DISCONNECTED', authState: null, qrCode: null },
      });
    }
  }

  async sendMessage(sessionId: string, recipient: string, message: string) {
    const sock = this.sessions.get(sessionId);
    if (!sock) {
      throw Boom.notFound('Session not found or not connected');
    }

    let formattedJid = recipient;
    if (!recipient.includes('@')) {
      formattedJid = `${recipient}@s.whatsapp.net`;
    }

    await sock.sendMessage(formattedJid, { text: message });
    return true;
  }

  async sendMedia(sessionId: string, recipient: string, mediaType: 'image' | 'video' | 'document', filePath: string, caption?: string, fileName?: string, mimetype?: string) {
    const sock = this.sessions.get(sessionId);
    if (!sock) {
      throw Boom.notFound('Session not found or not connected');
    }

    let formattedJid = recipient;
    if (!recipient.includes('@')) {
      formattedJid = `${recipient}@s.whatsapp.net`;
    }

    const fs = require('fs');
    const buffer = fs.readFileSync(filePath);

    let messageContent: any = {};
    if (mediaType === 'image') {
      messageContent = { image: buffer, caption };
    } else if (mediaType === 'video') {
      messageContent = { video: buffer, caption };
    } else if (mediaType === 'document') {
      messageContent = { document: buffer, caption, mimetype: mimetype || 'application/octet-stream', fileName };
    }

    await sock.sendMessage(formattedJid, messageContent);
    return true;
  }
}

export const sessionManager = new BaileysSessionManager();
