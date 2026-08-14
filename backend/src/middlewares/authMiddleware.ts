import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import prisma from '../utils/prisma';

// Extend Express Request type to include user
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email?: string;
        role?: string;
      };
    }
  }
}

export const authenticate = async (req: Request, res: Response, next: NextFunction) => {
  try {
    // 1. Check for API Key
    const apiKey = req.header('x-api-key');
    if (apiKey) {
      const keyHash = crypto.createHash('sha256').update(apiKey).digest('hex');
      const keyRecord = await prisma.apiKey.findFirst({
        where: { keyHash, isActive: true }
      });

      if (keyRecord) {
        req.user = { id: keyRecord.userId };
        return next();
      }
    }

    // 2. Check for JWT
    const authHeader = req.header('Authorization');
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret') as any;
      req.user = { id: decoded.userId, email: decoded.email, role: decoded.role };
      return next();
    }

    // If neither is valid
    res.status(401).json({ success: false, message: 'Authentication required' });
  } catch (error) {
    res.status(401).json({ success: false, message: 'Invalid token' });
  }
};
