import { Router } from 'express';
import bcrypt from 'bcrypt';
import { authenticate } from '../middlewares/authMiddleware';
import prisma from '../utils/prisma';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';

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

// Middleware to ensure user is ADMIN
const requireAdmin = (req: any, res: any, next: any) => {
  if (req.user?.role !== 'ADMIN') {
    return res.status(403).json({ success: false, message: 'Forbidden: Admins only' });
  }
  next();
};

// Apply middlewares to all admin routes
router.use(authenticate, requireAdmin);

// GET dashboard stats
router.get('/dashboard/stats', async (req, res) => {
  try {
    const totalUsers = await prisma.user.count({ where: { role: 'USER' } });
    const activeSubscriptions = await prisma.subscription.count({ where: { status: 'ACTIVE' } });
    const pendingPayments = await prisma.transaction.count({ where: { status: 'PENDING' } });
    const recentActivity = await prisma.transaction.findMany({
      take: 5,
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { companyName: true, email: true } }, package: true }
    });

    res.json({
      success: true,
      data: { totalUsers, activeSubscriptions, pendingPayments, recentActivity }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET all packages
router.get('/packages', async (req, res) => {
  try {
    const packages = await prisma.package.findMany({
      orderBy: { priceMonthly: 'asc' }
    });
    res.json({ success: true, data: packages });
  } catch (error: any) {
    console.error('Error fetching packages:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST new package
router.post('/packages', async (req, res) => {
  try {
    const { name, priceMonthly, messageLimit, featureMediaAttachment, deviceLimit, isActive, isAddon } = req.body;
    
    if (!name || priceMonthly === undefined || messageLimit === undefined) {
      return res.status(400).json({ success: false, message: 'Name, priceMonthly, and messageLimit are required' });
    }

    const newPackage = await prisma.package.create({
      data: {
        name,
        priceMonthly,
        messageLimit,
        featureMediaAttachment: featureMediaAttachment || false,
        deviceLimit: deviceLimit !== undefined ? deviceLimit : 1,
        isActive: isActive !== undefined ? isActive : true,
        isAddon: isAddon || false
      }
    });
    
    res.json({ success: true, data: newPackage });
  } catch (error: any) {
    console.error('Error creating package:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// PUT update package
router.put('/packages/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { name, priceMonthly, messageLimit, featureMediaAttachment, deviceLimit, isActive, isAddon } = req.body;
    
    const updatedPackage = await prisma.package.update({
      where: { id },
      data: {
        name,
        priceMonthly,
        messageLimit,
        featureMediaAttachment,
        deviceLimit,
        isActive,
        isAddon
      }
    });
    
    res.json({ success: true, data: updatedPackage });
  } catch (error: any) {
    console.error('Error updating package:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE package (soft delete by setting isActive to false)
router.delete('/packages/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Instead of deleting, just set isActive to false to preserve relational data
    await prisma.package.update({
      where: { id },
      data: { isActive: false }
    });
    
    res.json({ success: true, message: 'Package deactivated successfully' });
  } catch (error: any) {
    console.error('Error deleting package:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET all users
router.get('/users', async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      include: {
        subscriptions: {
          include: { package: true },
          orderBy: { id: 'desc' },
          take: 1
        }
      },
      orderBy: { createdAt: 'desc' }
    });
    // Remove passwordHash from response
    const sanitizedUsers = users.map(user => {
      const { passwordHash, ...safeUser } = user;
      return safeUser;
    });
    res.json({ success: true, data: sanitizedUsers });
  } catch (error: any) {
    console.error('Error fetching users:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST new user
router.post('/users', async (req, res) => {
  try {
    const { email, password, companyName, role } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'User already exists' });
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(password, salt);

    const newUser = await prisma.user.create({
      data: {
        email,
        passwordHash,
        companyName,
        role: role || 'USER'
      }
    });
    
    const { passwordHash: _, ...safeUser } = newUser;
    res.json({ success: true, data: safeUser });
  } catch (error: any) {
    console.error('Error creating user:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// PUT update user
router.put('/users/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const { email, companyName, password, role } = req.body;
    
    const data: any = { email, companyName, role };
    if (password) {
      const salt = await bcrypt.genSalt(10);
      data.passwordHash = await bcrypt.hash(password, salt);
    }
    
    const updatedUser = await prisma.user.update({
      where: { id },
      data
    });
    
    const { passwordHash: _, ...safeUser } = updatedUser;
    res.json({ success: true, data: safeUser });
  } catch (error: any) {
    console.error('Error updating user:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// PUT update user package
router.put('/users/:id/package', async (req, res) => {
  try {
    const { id } = req.params;
    const { packageId, currentPeriodEnd } = req.body;
    
    if (!packageId) {
      // If packageId is empty, it means "remove active subscription"
      const existingSub = await prisma.subscription.findFirst({
        where: { userId: id, status: 'ACTIVE' }
      });
      if (existingSub) {
        await prisma.subscription.update({
          where: { id: existingSub.id },
          data: { status: 'INACTIVE' }
        });
      }
      return res.json({ success: true, message: 'Subscription removed' });
    }

    const pkg = await prisma.package.findUnique({ where: { id: packageId } });
    if (!pkg) {
      return res.status(404).json({ success: false, message: 'Package not found' });
    }

    // Default to +30 days if no custom date provided
    const endDate = currentPeriodEnd ? new Date(currentPeriodEnd) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const existingSub = await prisma.subscription.findFirst({
      where: { userId: id }
    });

    let subscription;
    if (existingSub) {
      subscription = await prisma.subscription.update({
        where: { id: existingSub.id },
        data: {
          packageId,
          status: 'ACTIVE',
          currentPeriodEnd: endDate
        }
      });
    } else {
      subscription = await prisma.subscription.create({
        data: {
          userId: id,
          packageId,
          status: 'ACTIVE',
          currentPeriodEnd: endDate
        }
      });
    }
    
    res.json({ success: true, data: subscription });
  } catch (error: any) {
    console.error('Error updating user package:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE user
router.delete('/users/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if user exists
    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Delete in transaction to avoid orphan records due to lack of Cascade
    await prisma.$transaction([
      prisma.message.deleteMany({ where: { userId: id } }),
      prisma.whatsappSession.deleteMany({ where: { userId: id } }),
      prisma.subscription.deleteMany({ where: { userId: id } }),
      prisma.transaction.deleteMany({ where: { userId: id } }),
      prisma.apiKey.deleteMany({ where: { userId: id } }),
      prisma.contact.deleteMany({ where: { userId: id } }),
      prisma.campaign.deleteMany({ where: { userId: id } }),
      prisma.user.delete({ where: { id } })
    ]);

    res.json({ success: true, message: 'User deleted successfully' });
  } catch (error: any) {
    console.error('Error deleting user:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// --- TRANSACTIONS ---

router.get('/transactions', async (req, res) => {
  try {
    const transactions = await prisma.transaction.findMany({
      include: {
        user: { select: { email: true, companyName: true } },
        package: true
      },
      orderBy: { createdAt: 'desc' }
    });
    res.json({ success: true, data: transactions });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.put('/transactions/:id/approve', async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body; // 'APPROVED' | 'REJECTED'

    const transaction = await prisma.transaction.findUnique({
      where: { id },
      include: { package: true }
    });

    if (!transaction) return res.status(404).json({ success: false, message: 'Transaction not found' });
    if (transaction.status !== 'PENDING') return res.status(400).json({ success: false, message: 'Transaction already processed' });

    if (status === 'APPROVED') {
      if (transaction.package.isAddon) {
        // Find active subscription and add addon quota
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
        // Replace current subscription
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
    }

    const updatedTx = await prisma.transaction.update({
      where: { id },
      data: { status }
    });

    res.json({ success: true, data: updatedTx });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// --- SETTINGS ---

router.get('/settings', async (req, res) => {
  try {
    const settings = await prisma.appSetting.findMany();
    const config = settings.reduce((acc: any, setting) => {
      acc[setting.key] = setting.value;
      return acc;
    }, {});
    res.json({ success: true, data: config });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.put('/settings', async (req, res) => {
  try {
    const settings = req.body; // e.g. { APP_NAME: "My App", PAYMENT_BANK_ACCOUNT: "BCA 123" }
    
    // Upsert each setting
    for (const [key, value] of Object.entries(settings)) {
      if (typeof value === 'string') {
        await prisma.appSetting.upsert({
          where: { key },
          update: { value },
          create: { key, value }
        });
      }
    }
    
    res.json({ success: true, message: 'Settings updated successfully' });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/settings/upload', upload.single('file'), async (req, res) => {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ success: false, message: 'No file uploaded' });
    
    const fileUrl = `/uploads/${file.filename}`;
    res.json({ success: true, url: fileUrl });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// --- BACKUP & RESTORE ---

router.get('/backup', async (req, res) => {
  try {
    const backupFile = path.join(process.cwd(), 'uploads', `backup-${Date.now()}.sql`);
    const dbUrl = (process.env.DATABASE_URL || '').split('?')[0];
    
    exec(`pg_dump "${dbUrl}" --clean --if-exists -f "${backupFile}"`, (error, stdout, stderr) => {
      if (error) {
        console.error('Backup error:', error, stderr);
        return res.status(500).json({ success: false, message: 'Backup failed' });
      }
      
      res.download(backupFile, 'database-backup.sql', (err) => {
        if (err) console.error('Download error:', err);
        if (fs.existsSync(backupFile)) {
          fs.unlinkSync(backupFile);
        }
      });
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/restore', upload.single('file'), async (req, res) => {
  try {
    const file = req.file;
    if (!file) return res.status(400).json({ success: false, message: 'No backup file uploaded' });
    
    const filePath = file.path;
    const dbUrl = (process.env.DATABASE_URL || '').split('?')[0];
    
    exec(`psql "${dbUrl}" -f "${filePath}"`, (error, stdout, stderr) => {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      
      if (error) {
        console.error('Restore error:', error, stderr);
        return res.status(500).json({ success: false, message: 'Restore failed: ' + error.message });
      }
      
      res.json({ success: true, message: 'Database restored successfully' });
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
