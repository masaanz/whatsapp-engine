import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import authRoutes from './routes/authRoutes';
import apiRoutes from './routes/api';
import { errorHandler } from './middlewares/errorHandler';

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;
import path from 'path';

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

import adminRoutes from './routes/adminRoutes';

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api', apiRoutes);

// Error Handler
app.use(errorHandler);

import { sessionManager } from './services/BaileysSessionManager';
import './services/CampaignQueue';
import './services/MessageQueue';
import { initCronJobs } from './services/CronJobs';

app.listen(port, async () => {
  console.log(`Server is running on port ${port}`);
  await sessionManager.initializeSessions();
  initCronJobs();
});
