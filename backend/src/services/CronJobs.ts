import cron from 'node-cron';
import prisma from '../utils/prisma';

export const initCronJobs = () => {
  // Run every day at midnight (00:00)
  cron.schedule('0 0 * * *', async () => {
    console.log('[CRON] Running daily subscription check...');
    try {
      const now = new Date();
      // Find active subscriptions where the period has ended
      const expiredSubscriptions = await prisma.subscription.findMany({
        where: {
          status: 'ACTIVE',
          currentPeriodEnd: {
            lt: now,
          },
        },
      });

      if (expiredSubscriptions.length > 0) {
        console.log(`[CRON] Found ${expiredSubscriptions.length} expired subscriptions. Updating status to PAST_DUE...`);
        
        for (const sub of expiredSubscriptions) {
          await prisma.subscription.update({
            where: { id: sub.id },
            data: {
              status: 'PAST_DUE',
            },
          });
        }
      } else {
        console.log('[CRON] No expired subscriptions found.');
      }
    } catch (error) {
      console.error('[CRON] Error running daily subscription check:', error);
    }
  });

  console.log('Cron jobs initialized.');
};
