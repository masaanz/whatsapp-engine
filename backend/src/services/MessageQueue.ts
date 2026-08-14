import { Queue, Worker, Job } from 'bullmq';
import { PrismaClient } from '@prisma/client';
import { sessionManager } from './BaileysSessionManager';
import axios from 'axios';
import fs from 'fs';
import path from 'path';

const prisma = new PrismaClient();

const redisOptions = {
  host: process.env.REDIS_HOST || 'redis',
  port: parseInt(process.env.REDIS_PORT || '6379'),
};

export const messageQueue = new Queue('messageQueue', {
  connection: redisOptions,
});

export const webhookQueue = new Queue('webhookQueue', {
  connection: redisOptions,
});

const webhookWorker = new Worker('webhookQueue', async (job: Job) => {
  const { url, payload } = job.data;
  try {
    await axios.post(url, payload, { timeout: 10000 });
  } catch (err: any) {
    console.error(`[Webhook] Failed to send to ${url}:`, err.message);
    throw err; // Let BullMQ handle retries
  }
}, { connection: redisOptions, concurrency: 10 });

webhookWorker.on('failed', (job, err) => {
  if (job) {
    console.error(`[Webhook] Job ${job.id} failed after ${job.attemptsMade} attempts:`, err.message);
  }
});

const messageWorker = new Worker('messageQueue', async (job: Job) => {
  const { messageId } = job.data;

  const messageRecord = await prisma.message.findUnique({
    where: { id: messageId },
    include: { user: true }
  });

  if (!messageRecord || messageRecord.status !== 'QUEUED') return;

  const { sessionId, recipientNumber, content, mediaUrl, messageType, user } = messageRecord;

  let filePath = '';
  if (mediaUrl) {
    // Determine absolute path of the uploaded file
    const rootPath = path.join(process.cwd(), '..');
    // For ts-node-dev it's in /app/src/services, but process.cwd() should be /app
    filePath = path.join(process.cwd(), mediaUrl); 
  }

  try {
    // Actually send the message via Baileys
    if (messageType === 'text') {
      await sessionManager.sendMessage(sessionId, recipientNumber, content || '');
    } else {
      if (filePath && fs.existsSync(filePath)) {
        let fileName = mediaUrl?.split('/').pop() || 'document';
        await sessionManager.sendMedia(sessionId, recipientNumber, messageType as any, filePath, content || '', fileName);
      } else {
        throw new Error('Media file not found');
      }
    }

    // Mark as SENT
    await prisma.message.update({
      where: { id: messageId },
      data: { status: 'SENT' }
    });

    // Cleanup file if it was a media upload
    if (filePath && fs.existsSync(filePath)) {
      try { fs.unlinkSync(filePath); } catch (e) { /* ignore cleanup error */ }
    }

    // Webhook implementation
    if (user.webhookUrl) {
      webhookQueue.add('sendWebhook', {
        url: user.webhookUrl,
        payload: {
          id: messageId,
          recipient: recipientNumber,
          status: 'SENT',
          timestamp: new Date().toISOString()
        }
      }, { attempts: 3, backoff: { type: 'exponential', delay: 2000 } });
    }

  } catch (err: any) {
    // Mark as FAILED
    await prisma.message.update({
      where: { id: messageId },
      data: { status: 'FAILED' }
    });

    // Cleanup file if it was a media upload
    if (filePath && fs.existsSync(filePath)) {
      try { fs.unlinkSync(filePath); } catch (e) { /* ignore cleanup error */ }
    }

    if (user.webhookUrl) {
      webhookQueue.add('sendWebhook', {
        url: user.webhookUrl,
        payload: {
          id: messageId,
          recipient: recipientNumber,
          status: 'FAILED',
          error: err.message,
          timestamp: new Date().toISOString()
        }
      }, { attempts: 3, backoff: { type: 'exponential', delay: 2000 } });
    }
  }

}, { connection: redisOptions, concurrency: 5 }); // Process 5 messages concurrently max

messageWorker.on('failed', (job, err) => {
  if (job) {
    console.error(`Message Job ${job.id} failed:`, err.message);
  }
});
