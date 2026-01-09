import express from 'express';
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const router = express.Router();

// Simple admin middleware check
router.use((req, res, next) => {
  if (req.user.role !== 'ADMIN') return res.status(403).json({ error: 'Forbidden' });
  next();
});

// List users
router.get('/users', async (req, res) => {
  const users = await prisma.user.findMany({ select: { id: true, email: true, name: true, role: true, plan: true, createdAt: true } });
  res.json(users);
});

// Update user plan
router.put('/users/:id/plan', async (req, res) => {
  const { plan } = req.body;
  if (!['FREE', 'PRO'].includes(plan)) return res.status(400).json({ error: 'Invalid plan' });
  const user = await prisma.user.update({ where: { id: req.params.id }, data: { plan } });
  res.json(user);
});

export default router;