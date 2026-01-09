import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';
import authRoutes from './routes/auth.js';
import tradesRoutes from './routes/trades.js';
import adminRoutes from './routes/admin.js';
import { authMiddleware } from './middleware/auth.js';

dotenv.config();
const app = express();
const prisma = new PrismaClient();

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.json({ name: 'All-in-One AI Trading Journal API', status: 'ok' });
});

app.use('/auth', authRoutes);
app.use('/auth/me', authMiddleware, (await import('./routes/me.js')).default);
app.use('/trades', authMiddleware, tradesRoutes);
app.use('/ai', authMiddleware, (await import('./routes/ai.js')).default);
app.use('/admin', authMiddleware, adminRoutes);

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`API listening on port ${PORT}`));
