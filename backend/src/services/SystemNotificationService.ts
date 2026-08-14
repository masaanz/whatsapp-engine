import prisma from '../utils/prisma';
import { messageQueue } from './MessageQueue';

export class SystemNotificationService {
  async getSettings() {
    const settings = await prisma.appSetting.findMany({
      where: {
        key: {
          in: [
            'SYSTEM_WHATSAPP_SESSION_ID',
            'ADMIN_PHONE_NUMBER',
            'NOTIF_WELCOME_TEMPLATE',
            'NOTIF_ORDER_TEMPLATE',
            'NOTIF_ADMIN_NEW_USER',
            'NOTIF_ADMIN_NEW_ORDER',
            'APP_NAME'
          ]
        }
      }
    });

    const config = settings.reduce((acc: any, setting) => {
      acc[setting.key] = setting.value;
      return acc;
    }, {});
    
    // Set default APP_NAME if missing
    config.APP_NAME = config.APP_NAME || 'WA Notif';

    return config;
  }

  async sendSystemMessage(recipient: string | null | undefined, messageContent: string, sessionId: string) {
    if (!recipient || !messageContent || !sessionId) return;

    try {
      const session = await prisma.whatsappSession.findUnique({
        where: { id: sessionId }
      });

      if (!session || session.status !== 'CONNECTED') return;

      let sanitizedRecipient = recipient;
      if (!recipient.includes('@')) {
        let cleanNumber = recipient.replace(/\D/g, '');
        if (cleanNumber.startsWith('0')) cleanNumber = '62' + cleanNumber.substring(1);
        sanitizedRecipient = `${cleanNumber}@s.whatsapp.net`;
      }

      const messageRecord = await prisma.message.create({
        data: {
          userId: session.userId,
          sessionId: sessionId,
          recipientNumber: sanitizedRecipient,
          messageType: 'text',
          content: messageContent,
          status: 'QUEUED',
        }
      });

      await messageQueue.add('sendMessage', { messageId: messageRecord.id });
    } catch (err) {
      console.error('Error queuing system message:', err);
    }
  }

  async sendWelcome(user: any) {
    if (!user.phoneNumber) return;
    const config = await this.getSettings();
    if (!config.SYSTEM_WHATSAPP_SESSION_ID || !config.NOTIF_WELCOME_TEMPLATE) return;

    const message = config.NOTIF_WELCOME_TEMPLATE
      .replace(/{name}/g, user.companyName || 'User')
      .replace(/{email}/g, user.email)
      .replace(/{app_name}/g, config.APP_NAME);

    await this.sendSystemMessage(user.phoneNumber, message, config.SYSTEM_WHATSAPP_SESSION_ID);
  }

  async sendAdminNewUser(user: any) {
    const config = await this.getSettings();
    if (!config.SYSTEM_WHATSAPP_SESSION_ID || !config.ADMIN_PHONE_NUMBER || !config.NOTIF_ADMIN_NEW_USER) return;

    const message = config.NOTIF_ADMIN_NEW_USER
      .replace(/{name}/g, user.companyName || 'User')
      .replace(/{email}/g, user.email)
      .replace(/{phone}/g, user.phoneNumber || 'N/A')
      .replace(/{app_name}/g, config.APP_NAME);

    await this.sendSystemMessage(config.ADMIN_PHONE_NUMBER, message, config.SYSTEM_WHATSAPP_SESSION_ID);
  }

  async sendOrder(user: any, transaction: any, packageName: string) {
    if (!user.phoneNumber) return;
    const config = await this.getSettings();
    if (!config.SYSTEM_WHATSAPP_SESSION_ID || !config.NOTIF_ORDER_TEMPLATE) return;

    const message = config.NOTIF_ORDER_TEMPLATE
      .replace(/{name}/g, user.companyName || 'User')
      .replace(/{package}/g, packageName)
      .replace(/{amount}/g, transaction.amount.toString())
      .replace(/{app_name}/g, config.APP_NAME);

    await this.sendSystemMessage(user.phoneNumber, message, config.SYSTEM_WHATSAPP_SESSION_ID);
  }

  async sendAdminNewOrder(user: any, transaction: any, packageName: string) {
    const config = await this.getSettings();
    if (!config.SYSTEM_WHATSAPP_SESSION_ID || !config.ADMIN_PHONE_NUMBER || !config.NOTIF_ADMIN_NEW_ORDER) return;

    const message = config.NOTIF_ADMIN_NEW_ORDER
      .replace(/{name}/g, user.companyName || 'User')
      .replace(/{package}/g, packageName)
      .replace(/{amount}/g, transaction.amount.toString())
      .replace(/{phone}/g, user.phoneNumber || 'N/A')
      .replace(/{app_name}/g, config.APP_NAME);

    await this.sendSystemMessage(config.ADMIN_PHONE_NUMBER, message, config.SYSTEM_WHATSAPP_SESSION_ID);
  }
}

export const systemNotificationService = new SystemNotificationService();
