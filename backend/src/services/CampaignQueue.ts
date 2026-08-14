import { Queue, Worker, Job } from 'bullmq';
import { PrismaClient } from '@prisma/client';
import { sessionManager } from './BaileysSessionManager';
import path from 'path';

const prisma = new PrismaClient();

const redisOptions = {
  host: process.env.REDIS_HOST || 'redis',
  port: parseInt(process.env.REDIS_PORT || '6379'),
};

export const campaignQueue = new Queue('campaignQueue', {
  connection: redisOptions,
});

// Helper for delay
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const campaignWorker = new Worker('campaignQueue', async (job: Job) => {
  const { campaignId } = job.data;

  // 1. Fetch Campaign
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    include: { targets: true }
  });

  if (!campaign || campaign.status !== 'PROCESSING') return;

  // 2. Fetch User Subscription to check limits
  const subscription = await prisma.subscription.findFirst({
    where: { userId: campaign.userId, status: 'ACTIVE' },
    include: { package: true }
  });

  if (!subscription) {
    await prisma.campaign.update({
      where: { id: campaignId },
      data: { status: 'COMPLETED' } // Or failed
    });
    return;
  }

  // 3. Process targets
  const pendingTargets = campaign.targets.filter(t => t.status === 'PENDING');
  
  for (const target of pendingTargets) {
    try {
      // Re-fetch subscription to check limit accurately per message
      const currentSub = await prisma.subscription.findUnique({ where: { id: subscription.id }, include: { package: true }});
      if (!currentSub || !currentSub.package) {
        continue;
      }
      const totalLimit = currentSub.package.messageLimit + (currentSub.addonMessageLimit || 0);
      if (currentSub.messagesSentThisCycle >= totalLimit) {
        await prisma.campaignTarget.update({
          where: { id: target.id },
          data: { status: 'FAILED', errorMessage: 'Message limit reached' }
        });
        continue;
      }

      // Replace variables in message
      let finalMessage = campaign.messageTemplate;
      finalMessage = finalMessage.replace(/\[Name\]/gi, target.name || 'Friend');

      // Sanitize recipient
      let sanitizedRecipient = target.phoneNumber;
      if (!sanitizedRecipient.includes('@')) {
        let cleanNumber = sanitizedRecipient.replace(/\D/g, '');
        if (cleanNumber.startsWith('0')) cleanNumber = '62' + cleanNumber.substring(1);
        sanitizedRecipient = `${cleanNumber}@s.whatsapp.net`;
      }

      let messageType = 'text';
      let dbContent = finalMessage;

      // Send via Baileys
      if (campaign.mediaUrl && campaign.mediaType) {
        messageType = campaign.mediaType;
        dbContent = finalMessage || 'Media attachment'; // Usually caption
        const absolutePath = path.join(__dirname, '../../', campaign.mediaUrl.replace(/^\//, ''));
        await sessionManager.sendMedia(
          campaign.sessionId, 
          sanitizedRecipient, 
          campaign.mediaType as 'image' | 'video' | 'document', 
          absolutePath, 
          finalMessage
        );
      } else {
        await sessionManager.sendMessage(campaign.sessionId, sanitizedRecipient, finalMessage);
      }

      // Update message count in subscription
      await prisma.subscription.update({
        where: { id: subscription.id },
        data: { messagesSentThisCycle: { increment: 1 } }
      });

      // Also log it in the Message table
      await prisma.message.create({
        data: {
          userId: campaign.userId,
          sessionId: campaign.sessionId,
          recipientNumber: sanitizedRecipient,
          direction: 'OUTBOUND',
          status: 'SENT',
          messageType: messageType,
          content: dbContent,
          mediaUrl: campaign.mediaUrl
        }
      });

      // Update Target status
      await prisma.campaignTarget.update({
        where: { id: target.id },
        data: { status: 'SENT' }
      });

      // Wait random delay between delayMin and delayMax seconds
      const delaySec = Math.floor(Math.random() * (campaign.delayMax - campaign.delayMin + 1)) + campaign.delayMin;
      await sleep(delaySec * 1000);

    } catch (err: any) {
      await prisma.campaignTarget.update({
        where: { id: target.id },
        data: { status: 'FAILED', errorMessage: err.message || 'Unknown error' }
      });
    }
  }

  // 4. Mark Campaign as Completed
  await prisma.campaign.update({
    where: { id: campaignId },
    data: { status: 'COMPLETED' }
  });

}, { connection: redisOptions });

campaignWorker.on('failed', (job, err) => {
  console.error(`Job ${job?.id} failed with error ${err.message}`);
});
