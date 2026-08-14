import { Router } from 'express';
import { authenticate } from '../middlewares/authMiddleware';
import prisma from '../utils/prisma';
import { sessionManager } from '../services/BaileysSessionManager';
import { campaignQueue } from '../services/CampaignQueue';
import crypto from 'crypto';
import multer from 'multer';
import QRCode from 'qrcode';
import { Queue } from 'bullmq';
import fs from 'fs';
import path from 'path';

// Setup multer storage
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadDir = path.join(process.cwd(), 'uploads');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + '-' + file.originalname);
  }
});
const upload = multer({ storage: storage });

const router = Router();

// --- PUBLIC APP CONFIG ---
router.get('/app-config', async (req, res) => {
  try {
    const settings = await prisma.appSetting.findMany({
      where: {
        key: { in: ['APP_NAME', 'LOGO_URL', 'FAVICON_URL', 'PAYMENT_BANK_ACCOUNT', 'SEO_TITLE', 'SEO_DESCRIPTION', 'SEO_KEYWORDS', 'SEO_OG_IMAGE', 'PAYMENT_METHOD_MANUAL', 'PAYMENT_METHOD_DUITKU'] }
      }
    });
    const config = settings.reduce((acc: any, setting) => {
      acc[setting.key] = setting.value;
      return acc;
    }, {});
    res.json({ success: true, data: config });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// --- WHATSAPP SESSIONS ---

router.get('/sessions', authenticate, async (req, res) => {
  const userId = req.user!.id;
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        subscriptions: {
          where: { status: 'ACTIVE' },
          include: { package: true }
        }
      }
    });
    
    const baseDeviceLimit = user?.subscriptions[0]?.package?.deviceLimit || 0;
    const addonDeviceLimit = user?.subscriptions[0]?.addonDeviceLimit || 0;
    const deviceLimit = baseDeviceLimit + addonDeviceLimit;
    const featureMediaAttachment = user?.subscriptions[0]?.package?.featureMediaAttachment || false;
    const messageLimit = user?.subscriptions[0]?.package?.messageLimit || 0;
    const addonMessageLimit = user?.subscriptions[0]?.addonMessageLimit || 0;
    const messagesSentThisCycle = user?.subscriptions[0]?.messagesSentThisCycle || 0;
    
    const sessions = await prisma.whatsappSession.findMany({ 
      where: { userId },
      orderBy: { id: 'asc' }
    });
    
    const packageName = user?.subscriptions[0]?.package?.name || 'No Plan';
    
    res.json({ success: true, sessions, deviceLimit, featureMediaAttachment, messageLimit, addonMessageLimit, messagesSentThisCycle, packageName });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/sessions/create', authenticate, async (req, res) => {
  const userId = req.user!.id;
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        subscriptions: {
          where: { status: 'ACTIVE' },
          include: { package: true }
        }
      }
    });

    const baseDeviceLimit = user?.subscriptions[0]?.package?.deviceLimit || 0;
    const addonDeviceLimit = user?.subscriptions[0]?.addonDeviceLimit || 0;
    const deviceLimit = baseDeviceLimit + addonDeviceLimit;

    const currentSessions = await prisma.whatsappSession.count({
      where: { userId }
    });

    if (currentSessions >= deviceLimit) {
      return res.status(403).json({ success: false, message: `Device limit of ${deviceLimit} reached.` });
    }

    const sessionId = crypto.randomUUID();
    
    await prisma.whatsappSession.create({
      data: { id: sessionId, userId, sessionName: `Device ${currentSessions + 1}` }
    });

    const result = await sessionManager.createSession(sessionId, userId);
    res.json(result);
  } catch (error: any) {
    console.error('Error creating session:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

router.delete('/sessions/:id/disconnect', authenticate, async (req, res) => {
  const userId = req.user!.id;
  const sessionId = req.params.id;
  try {
    // Verify ownership
    const session = await prisma.whatsappSession.findFirst({ where: { id: sessionId, userId } });
    if (!session) {
       return res.status(404).json({ success: false, message: 'Session not found' });
    }
    await sessionManager.deleteSession(sessionId);
    // Delete from DB completely
    await prisma.whatsappSession.delete({ where: { id: sessionId } });
    res.json({ success: true, message: 'Disconnected successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});


// --- API KEYS ---

router.get('/keys', authenticate, async (req, res) => {
  const userId = req.user!.id;
  try {
    const keys = await prisma.apiKey.findMany({ 
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { 
        id: true, 
        isActive: true, 
        createdAt: true,
        session: {
          select: { id: true, sessionName: true, phoneNumber: true }
        }
      } 
    });
    res.json({ success: true, data: keys });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/keys', authenticate, async (req, res) => {
  const userId = req.user!.id;
  const { sessionId } = req.body;

  if (!sessionId) {
    return res.status(400).json({ success: false, message: 'sessionId is required' });
  }

  try {
    // Verify session belongs to user
    const session = await prisma.whatsappSession.findFirst({ where: { id: sessionId, userId } });
    if (!session) {
      return res.status(404).json({ success: false, message: 'Invalid session selected' });
    }

    const rawKey = crypto.randomBytes(32).toString('hex');
    const keyHash = crypto.createHash('sha256').update(rawKey).digest('hex');

    const newKey = await prisma.apiKey.create({
      data: {
        userId,
        sessionId,
        keyHash,
        isActive: true,
      }
    });

    res.json({ success: true, apiKey: rawKey, id: newKey.id });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.delete('/keys/:id', authenticate, async (req, res) => {
  const userId = req.user!.id;
  const { id } = req.params;
  try {
    await prisma.apiKey.delete({ where: { id, userId } });
    res.json({ success: true, message: 'Key deleted' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});


// --- MESSAGES ---

router.get('/messages', authenticate, async (req, res) => {
  const userId = req.user!.id;
  const { sessionId } = req.query;

  if (!sessionId) {
    return res.status(400).json({ success: false, message: 'sessionId is required' });
  }

  try {
    const messages = await prisma.message.findMany({
      where: { userId, sessionId: String(sessionId) },
      orderBy: { createdAt: 'asc' }
    });
    res.json({ success: true, data: messages });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.delete('/messages/chat/:recipientNumber', authenticate, async (req, res) => {
  const userId = req.user!.id;
  const { sessionId } = req.query;
  const { recipientNumber } = req.params;

  if (!sessionId || !recipientNumber) {
    return res.status(400).json({ success: false, message: 'sessionId and recipientNumber are required' });
  }

  try {
    await prisma.message.deleteMany({
      where: { userId, sessionId: String(sessionId), recipientNumber }
    });
    res.json({ success: true, message: 'Chat deleted' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.put('/messages/read/:recipientNumber', authenticate, async (req, res) => {
  const userId = req.user!.id;
  const { sessionId } = req.query;
  const { recipientNumber } = req.params;

  if (!sessionId || !recipientNumber) {
    return res.status(400).json({ success: false, message: 'sessionId and recipientNumber are required' });
  }

  try {
    await prisma.message.updateMany({
      where: { 
        userId, 
        sessionId: String(sessionId), 
        recipientNumber,
        direction: 'INBOUND',
        status: { not: 'READ' }
      },
      data: { status: 'READ' }
    });
    res.json({ success: true, message: 'Messages marked as read' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/messages/send', authenticate, async (req, res) => {
  const userId = req.user!.id;
  const { recipient, message, sessionId } = req.body;
  const idempotencyKey = req.header('Idempotency-Key');

  if (!recipient || !message || !sessionId) {
    return res.status(400).json({ success: false, message: 'Recipient, message, and sessionId are required' });
  }

  // Check Idempotency Key
  if (idempotencyKey) {
    const existingMessage = await prisma.message.findFirst({
      where: { userId, idempotencyKey }
    });
    if (existingMessage) {
      return res.json({ 
        success: true, 
        message: 'Message already queued/sent (Idempotency match)', 
        id: existingMessage.id 
      });
    }
  }

  let sanitizedRecipient = recipient;
  
  if (!recipient.includes('@')) {
    let cleanNumber = recipient.replace(/\D/g, '');
    if (cleanNumber.startsWith('0')) {
      cleanNumber = '62' + cleanNumber.substring(1);
    }
    sanitizedRecipient = `${cleanNumber}@s.whatsapp.net`;
  }

  try {
    const session = await prisma.whatsappSession.findFirst({ where: { id: sessionId, userId } });

    if (!session || session.status !== 'CONNECTED') {
      return res.status(400).json({ success: false, message: 'Invalid or disconnected WhatsApp session' });
    }

    const subscription = await prisma.subscription.findFirst({
      where: { userId, status: 'ACTIVE' },
      include: { package: true }
    });

    if (!subscription || !subscription.package) {
      return res.status(403).json({ success: false, message: 'No active subscription found' });
    }

    const totalLimit = subscription.package.messageLimit + (subscription.addonMessageLimit || 0);
    if (subscription.messagesSentThisCycle >= totalLimit) {
      return res.status(403).json({ success: false, message: 'Message limit reached for your current plan and add-ons' });
    }

    // Save message to DB
    const messageRecord = await prisma.message.create({
      data: {
        userId,
        sessionId,
        recipientNumber: sanitizedRecipient,
        messageType: 'text',
        content: message,
        status: 'QUEUED',
        idempotencyKey: idempotencyKey || null
      }
    });

    // Update message count in subscription immediately to reserve quota
    await prisma.subscription.update({
      where: { id: subscription.id },
      data: { messagesSentThisCycle: { increment: 1 } }
    });

    // Push to Queue
    const { messageQueue } = require('../services/MessageQueue');
    await messageQueue.add('sendMessage', { messageId: messageRecord.id });

    res.json({ success: true, message: 'Message queued for sending', id: messageRecord.id });
    
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/messages/send-media', authenticate, upload.single('media'), async (req, res) => {
  const userId = req.user!.id;
  const { recipient, sessionId, caption } = req.body;
  const file = req.file;

  if (!recipient || !sessionId || !file) {
    return res.status(400).json({ success: false, message: 'Recipient, sessionId, and media file are required' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        subscriptions: {
          where: { status: 'ACTIVE' },
          include: { package: true }
        }
      }
    });

    const featureMediaAttachment = user?.subscriptions[0]?.package?.featureMediaAttachment || false;
    if (!featureMediaAttachment) {
      if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
      return res.status(403).json({ success: false, message: 'Media attachment is not included in your active package.' });
    }

    const subscription = user?.subscriptions[0];
    if (!subscription || !subscription.package) {
      if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
      return res.status(403).json({ success: false, message: 'No active subscription found' });
    }

    const totalLimit = subscription.package.messageLimit + (subscription.addonMessageLimit || 0);
    if (subscription.messagesSentThisCycle >= totalLimit) {
      if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
      return res.status(403).json({ success: false, message: 'Message limit reached for your current plan and add-ons' });
    }

    let sanitizedRecipient = recipient;
    if (!recipient.includes('@')) {
      let cleanNumber = recipient.replace(/\D/g, '');
      if (cleanNumber.startsWith('0')) cleanNumber = '62' + cleanNumber.substring(1);
      sanitizedRecipient = `${cleanNumber}@s.whatsapp.net`;
    }

    const session = await prisma.whatsappSession.findFirst({ where: { id: sessionId, userId } });
    if (!session || session.status !== 'CONNECTED') {
      if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
      return res.status(400).json({ success: false, message: 'Invalid or disconnected WhatsApp session' });
    }

    // Determine media type
    let mediaType: 'image' | 'video' | 'document' = 'document';
    if (file.mimetype.startsWith('image/')) mediaType = 'image';
    else if (file.mimetype.startsWith('video/')) mediaType = 'video';

    // Save message to DB
    const mediaUrl = `/uploads/${file.filename}`;
    const messageRecord = await prisma.message.create({
      data: {
        userId,
        sessionId,
        recipientNumber: sanitizedRecipient,
        messageType: mediaType,
        content: caption || file.originalname,
        mediaUrl: mediaUrl,
        status: 'QUEUED'
      }
    });

    try {
      await prisma.subscription.update({
        where: { id: subscription.id },
        data: { messagesSentThisCycle: { increment: 1 } }
      });

      const { messageQueue } = require('../services/MessageQueue');
      await messageQueue.add('sendMessage', { messageId: messageRecord.id });

      res.json({ success: true, message: 'Media queued for sending', id: messageRecord.id });
    } catch (err: any) {
      // Revert status if queueing fails
      await prisma.message.update({
        where: { id: messageRecord.id },
        data: { status: 'FAILED' }
      });
      if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
      res.status(500).json({ success: false, message: 'Failed to queue media: ' + err.message });
    }
  } catch (error: any) {
    if (file && fs.existsSync(file.path)) fs.unlinkSync(file.path);
    res.status(500).json({ success: false, message: error.message });
  }
});

// --- CONTACTS ---

router.get('/contacts', authenticate, async (req, res) => {
  const userId = req.user!.id;
  try {
    const contacts = await prisma.contact.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ success: true, data: contacts });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/contacts', authenticate, async (req, res) => {
  const userId = req.user!.id;
  const { name, phoneNumber } = req.body;
  if (!name || !phoneNumber) {
    return res.status(400).json({ success: false, message: 'Name and phone number are required' });
  }
  
  try {
    // Basic sanitization
    let cleanNumber = phoneNumber.replace(/\D/g, '');
    if (cleanNumber.startsWith('0')) cleanNumber = '62' + cleanNumber.substring(1);

    const contact = await prisma.contact.create({
      data: {
        userId,
        name,
        phoneNumber: cleanNumber
      }
    });
    res.json({ success: true, data: contact });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.put('/contacts/:id', authenticate, async (req, res) => {
  const userId = req.user!.id;
  const { id } = req.params;
  const { name, phoneNumber } = req.body;
  
  if (!name || !phoneNumber) {
    return res.status(400).json({ success: false, message: 'Name and phone number are required' });
  }

  try {
    const existing = await prisma.contact.findFirst({ where: { id, userId } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Contact not found' });
    }

    let cleanNumber = phoneNumber.replace(/\D/g, '');
    if (cleanNumber.startsWith('0')) cleanNumber = '62' + cleanNumber.substring(1);

    const contact = await prisma.contact.update({
      where: { id },
      data: { name, phoneNumber: cleanNumber }
    });
    res.json({ success: true, data: contact });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.delete('/contacts/:id', authenticate, async (req, res) => {
  const userId = req.user!.id;
  const { id } = req.params;

  try {
    const existing = await prisma.contact.findFirst({ where: { id, userId } });
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Contact not found' });
    }

    await prisma.contact.delete({ where: { id } });
    res.json({ success: true, message: 'Contact deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/contacts/bulk-delete', authenticate, async (req, res) => {
  const userId = req.user!.id;
  const { ids } = req.body;

  if (!ids || !Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ success: false, message: 'No contact IDs provided' });
  }

  try {
    await prisma.contact.deleteMany({
      where: {
        id: { in: ids },
        userId
      }
    });
    res.json({ success: true, message: 'Contacts deleted successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/contacts/upload', authenticate, upload.single('file'), async (req, res) => {
  const userId = req.user!.id;
  const file = req.file;

  if (!file) {
    return res.status(400).json({ success: false, message: 'No CSV file uploaded' });
  }

  try {
    const fileContent = fs.readFileSync(file.path, 'utf8');
    const lines = fileContent.split(/\r?\n/);
    const contactsData = [];

    // Skip header line if present
    const startIndex = lines[0].toLowerCase().includes('name') ? 1 : 0;

    for (let i = startIndex; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      
      const parts = line.split(',');
      if (parts.length >= 2) {
        const name = parts[0].trim();
        const rawPhone = parts[1].trim();
        
        let cleanNumber = rawPhone.replace(/\D/g, '');
        if (cleanNumber.startsWith('0')) cleanNumber = '62' + cleanNumber.substring(1);
        
        if (name && cleanNumber) {
          contactsData.push({
            userId,
            name,
            phoneNumber: cleanNumber
          });
        }
      }
    }

    if (contactsData.length > 0) {
      await prisma.contact.createMany({
        data: contactsData,
        skipDuplicates: true
      });
    }

    // Clean up temp file
    if (fs.existsSync(file.path)) fs.unlinkSync(file.path);

    res.json({ success: true, message: `${contactsData.length} contacts imported successfully` });
  } catch (error: any) {
    if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
    res.status(500).json({ success: false, message: 'Failed to process CSV: ' + error.message });
  }
});

// --- CAMPAIGNS ---

router.get('/campaigns', authenticate, async (req, res) => {
  const userId = req.user!.id;
  try {
    const campaigns = await prisma.campaign.findMany({
      where: { userId },
      include: {
        targets: {
          select: { status: true }
        },
        session: {
          select: { sessionName: true, phoneNumber: true }
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ success: true, data: campaigns });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.get('/campaigns/:id/targets', authenticate, async (req, res) => {
  const userId = req.user!.id;
  const { id } = req.params;
  try {
    const campaign = await prisma.campaign.findFirst({
      where: { id, userId },
      include: {
        targets: {
          orderBy: { createdAt: 'asc' }
        }
      }
    });
    if (!campaign) return res.status(404).json({ success: false, message: 'Campaign not found' });
    res.json({ success: true, data: campaign.targets });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/campaigns', authenticate, upload.single('mediaFile'), async (req, res) => {
  const userId = req.user!.id;
  try {
    const { name, sessionId, messageTemplate, delayMin, delayMax, targets } = req.body;
    const file = req.file;
    const parsedTargets = typeof targets === 'string' ? JSON.parse(targets) : targets;

    if (!name || !sessionId || !messageTemplate || !parsedTargets || parsedTargets.length === 0) {
      if (file && fs.existsSync(file.path)) fs.unlinkSync(file.path);
      return res.status(400).json({ success: false, message: 'Missing required fields' });
    }

    let mediaUrl = null;
    let mediaType = null;
    if (file) {
      mediaUrl = `/uploads/${file.filename}`;
      if (file.mimetype.startsWith('image/')) mediaType = 'image';
      else if (file.mimetype.startsWith('video/')) mediaType = 'video';
      else mediaType = 'document';
    }

    const campaign = await prisma.campaign.create({
      data: {
        userId,
        sessionId,
        name,
        messageTemplate,
        delayMin: parseInt(delayMin) || 5,
        delayMax: parseInt(delayMax) || 10,
        mediaUrl,
        mediaType,
        status: 'PROCESSING',
        targets: {
          create: parsedTargets.map((t: any) => ({
            name: t.name || '',
            phoneNumber: t.phoneNumber
          }))
        }
      }
    });

    // Add to Queue
    await campaignQueue.add('processCampaign', { campaignId: campaign.id });

    res.json({ success: true, data: campaign });
  } catch (error: any) {
    if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    res.status(500).json({ success: false, message: error.message });
  }
});

// --- PACKAGES & TRANSACTIONS ---

router.get('/packages', authenticate, async (req, res) => {
  try {
    const packages = await prisma.package.findMany({
      where: { isActive: true },
      orderBy: { priceMonthly: 'asc' }
    });
    res.json({ success: true, data: packages });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.get('/public-packages', async (req, res) => {
  try {
    const packages = await prisma.package.findMany({
      where: { isActive: true, isAddon: false },
      orderBy: { priceMonthly: 'asc' }
    });
    res.json({ success: true, data: packages });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.get('/transactions', authenticate, async (req, res) => {
  const userId = req.user!.id;
  try {
    const transactions = await prisma.transaction.findMany({
      where: { userId },
      include: { package: true },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ success: true, data: transactions });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/transactions', authenticate, upload.single('proofImage'), async (req, res) => {
  const userId = req.user!.id;
  try {
    const { packageId, amount, paymentMethod } = req.body;
    const file = req.file;

    if (!packageId || !amount) {
      if (file && fs.existsSync(file.path)) fs.unlinkSync(file.path);
      return res.status(400).json({ success: false, message: 'Missing required fields' });
    }

    if (paymentMethod === 'MANUAL' && !file) {
      return res.status(400).json({ success: false, message: 'Proof image is required for manual transfer' });
    }

    const proofImageUrl = file ? `/uploads/${file.filename}` : null;
    const pMethod = paymentMethod || 'MANUAL';

    const user = await prisma.user.findUnique({ where: { id: userId } });
    const pkg = await prisma.package.findUnique({ where: { id: packageId } });
    if (!user || !pkg) {
      return res.status(404).json({ success: false, message: 'User or Package not found' });
    }

    let transaction = await prisma.transaction.create({
      data: {
        userId,
        packageId,
        amount: parseFloat(amount),
        proofImageUrl,
        paymentMethod: pMethod,
        status: 'PENDING'
      }
    });

    if (pMethod === 'DUITKU_QRIS') {
      const settings = await prisma.appSetting.findMany({
        where: { key: { in: ['DUITKU_API_KEY', 'DUITKU_MERCHANT_CODE', 'DUITKU_ENVIRONMENT'] } }
      });
      const config = settings.reduce((acc: any, s) => ({ ...acc, [s.key]: s.value }), {});
      
      const apiKey = config.DUITKU_API_KEY;
      const merchantCode = config.DUITKU_MERCHANT_CODE;
      const env = config.DUITKU_ENVIRONMENT || 'production';
      
      if (!apiKey || !merchantCode) {
        return res.status(500).json({ success: false, message: 'Payment gateway not configured correctly' });
      }

      const merchantOrderId = transaction.id;
      const amountInt = Math.floor(parseFloat(amount));
      const signatureStr = `${merchantCode}${merchantOrderId}${amountInt}${apiKey}`;
      const signature = crypto.createHash('md5').update(signatureStr).digest('hex');
      
      const baseUrl = env === 'sandbox' ? 'https://sandbox.duitku.com' : 'https://passport.duitku.com';
      const apiUrl = `${baseUrl}/webapi/api/merchant/v2/inquiry`;
      
      const payload = {
        merchantCode,
        paymentAmount: amountInt,
        paymentMethod: 'SP', // SP = ShopeePay QRIS (Works for all QRIS in Duitku if WQ is unavailable)
        merchantOrderId,
        productDetails: pkg.name,
        email: user.email,
        customerVaName: user.companyName || user.email.split('@')[0],
        callbackUrl: `https://${req.get('host')}/api/callback/duitku`,
        returnUrl: `https://${req.get('host')}/`,
        signature
      };

      try {
        const response = await require('axios').post(apiUrl, payload);
        if (response.data && response.data.statusCode === '00' && response.data.qrString) {
          const qrString = response.data.qrString;
          const reference = response.data.reference;
          
          await prisma.transaction.update({
            where: { id: transaction.id },
            data: { qrString, paymentReference: reference }
          });
          
          const qrImageBase64 = await QRCode.toDataURL(qrString);
          return res.json({ success: true, qrImageBase64, reference });
        } else {
          return res.status(500).json({ success: false, message: response.data?.statusMessage || 'Failed to generate QRIS' });
        }
      } catch (e: any) {
        console.error("Duitku Error:", e.response?.data || e.message);
        return res.status(500).json({ success: false, message: 'Error communicating with Payment Gateway' });
      }
    } else {
      const { systemNotificationService } = require('../services/SystemNotificationService');
      await systemNotificationService.sendOrder(user, transaction, pkg.name);
      await systemNotificationService.sendAdminNewOrder(user, transaction, pkg.name);
      return res.json({ success: true, data: transaction });
    }
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/callback/duitku', async (req, res) => {
  try {
    const { merchantOrderId, amount, reference, resultCode, signature } = req.body;
    
    if (!merchantOrderId || !reference || !resultCode || !signature) {
      return res.status(400).send('Bad Request');
    }

    const settings = await prisma.appSetting.findMany({
      where: { key: { in: ['DUITKU_API_KEY', 'DUITKU_MERCHANT_CODE'] } }
    });
    const config = settings.reduce((acc: any, s) => ({ ...acc, [s.key]: s.value }), {});
    
    const expectedSigStr = `${config.DUITKU_MERCHANT_CODE}${merchantOrderId}${amount}${config.DUITKU_API_KEY}`;
    const expectedSig = crypto.createHash('md5').update(expectedSigStr).digest('hex');
    
    if (expectedSig !== signature) {
      return res.status(403).send('Invalid Signature');
    }
    
    if (resultCode === '00') {
      const transaction = await prisma.transaction.findUnique({
        where: { id: merchantOrderId },
        include: { package: true, user: true }
      });
      
      if (transaction && transaction.status === 'PENDING') {
        if (transaction.package.isAddon) {
          const activeSub = await prisma.subscription.findFirst({
            where: { userId: transaction.userId, status: 'ACTIVE' }
          });
          if (activeSub) {
            await prisma.subscription.update({
              where: { id: activeSub.id },
              data: { 
                addonMessageLimit: { increment: transaction.package.messageLimit },
                addonDeviceLimit: { increment: transaction.package.deviceLimit }
              }
            });
          }
        } else {
          await prisma.subscription.updateMany({
            where: { userId: transaction.userId, status: 'ACTIVE' },
            data: { status: 'INACTIVE' }
          });
          await prisma.subscription.create({
            data: {
              userId: transaction.userId,
              packageId: transaction.packageId,
              status: 'ACTIVE',
              currentPeriodEnd: new Date(new Date().setMonth(new Date().getMonth() + 1)),
              messagesSentThisCycle: 0,
              addonMessageLimit: 0,
              addonDeviceLimit: 0
            }
          });
        }
        
        await prisma.transaction.update({
          where: { id: transaction.id },
          data: { status: 'APPROVED' }
        });
        
        const { systemNotificationService } = require('../services/SystemNotificationService');
        await systemNotificationService.sendOrder(transaction.user, transaction, transaction.package.name);
        await systemNotificationService.sendAdminNewOrder(transaction.user, transaction, transaction.package.name);
      }
    } else {
      await prisma.transaction.update({
        where: { id: merchantOrderId },
        data: { status: 'REJECTED' }
      });
    }

    res.send('SUCCESS');
  } catch (error: any) {
    console.error('Callback error:', error);
    res.status(500).send('Internal Server Error');
  }
});

// --- PROFILE SETTINGS ---

router.get('/profile', authenticate, async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      select: { email: true, companyName: true, role: true, webhookUrl: true }
    });
    res.json({ success: true, data: user });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.put('/profile', authenticate, async (req, res) => {
  try {
    const { companyName, webhookUrl } = req.body;
    const updated = await prisma.user.update({
      where: { id: req.user!.id },
      data: { companyName, webhookUrl }
    });
    res.json({ success: true, message: 'Profile updated successfully', data: updated });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.put('/profile/password', authenticate, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Current and new passwords are required' });
    }

    const user = await prisma.user.findUnique({ where: { id: req.user!.id } });
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    // Assuming bcrypt was imported in api.ts? Wait, let me check if bcrypt is imported.
    // If not, I need to add it. Let's just use bcrypt.compare and bcrypt.hash.
    // Actually, I can just require it dynamically if not imported, or import it at the top.
    const bcrypt = require('bcrypt');
    
    const isValid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isValid) return res.status(400).json({ success: false, message: 'Invalid current password' });

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: hashedPassword }
    });

    res.json({ success: true, message: 'Password updated successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.get('/dashboard/stats', authenticate, async (req, res) => {
  try {
    const userId = req.user!.id;
    const messagesSent = await prisma.message.count({ where: { userId, direction: 'OUTBOUND' } });
    const activeContacts = await prisma.contact.count({ where: { userId } });
    
    // Calculate success rate
    const totalOutbound = await prisma.message.count({ where: { userId, direction: 'OUTBOUND' } });
    const failedMessages = await prisma.message.count({ where: { userId, direction: 'OUTBOUND', status: 'FAILED' } });
    let successRate = 0;
    if (totalOutbound > 0) {
      successRate = ((totalOutbound - failedMessages) / totalOutbound) * 100;
    }

    const recentMessages = await prisma.message.findMany({
      where: { userId },
      take: 5,
      orderBy: { createdAt: 'desc' }
    });

    res.json({
      success: true,
      data: { 
        messagesSent, 
        activeContacts, 
        successRate: successRate.toFixed(1), 
        recentMessages 
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
