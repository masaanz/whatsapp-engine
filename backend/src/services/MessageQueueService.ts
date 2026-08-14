import { Queue, Worker, Job } from 'bullmq';
import { sessionManager } from './BaileysSessionManager';
import prisma from '../utils/prisma';
import IORedis from 'ioredis';

const connection = new IORedis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
});

export const messageQueue = new Queue('whatsapp-messages', { connection });

const messageWorker = new Worker('whatsapp-messages', async (job: Job) => {
  const { messageId, sessionId, recipientNumber, content } = job.data;

  try {
    const sock = sessionManager.getSession(sessionId);
    if (!sock) {
      throw new Error('WhatsApp session not connected');
    }

    const jid = `${recipientNumber}@s.whatsapp.net`;
    await sock.sendMessage(jid, { text: content });

    await prisma.message.update({
      where: { id: messageId },
      data: { status: 'SENT' },
    });
  } catch (error: any) {
    console.error(`Failed to send message ${messageId}:`, error);
    await prisma.message.update({
      where: { id: messageId },
      data: { status: 'FAILED' },
    });
    throw error;
  }
}, { connection });

messageWorker.on('completed', job => {
  console.log(`${job.id} has completed!`);
});

messageWorker.on('failed', (job, err) => {
  console.log(`${job?.id} has failed with ${err.message}`);
});
