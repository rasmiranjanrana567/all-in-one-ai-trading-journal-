import express from 'express';
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const router = express.Router();

// Get list of trades for user
router.get('/', async (req, res) => {
  const trades = await prisma.trade.findMany({ where: { userId: req.user.id }, orderBy: { date: 'desc' } });
  res.json(trades);
});

// Utility: compute basic numbers
function computeTradeDerived(payload){
  const entry = payload.entryPrice ?? 0
  const exit = payload.exitPrice ?? 0
  const qty = payload.quantity ?? 0
  // gross PnL depends on buy/sell
  const multiplier = (payload.buySell || 'BUY').toUpperCase() === 'BUY' ? 1 : -1
  const grossPnL = ((exit - entry) * qty) * multiplier
  const charges = payload.charges ?? 0
  const netPnL = grossPnL - charges

  // risk & reward
  let riskAmount = payload.riskAmount
  let rewardAmount = payload.rewardAmount
  if (payload.stopLoss != null && payload.entryPrice != null){
    riskAmount = Math.abs((payload.entryPrice - payload.stopLoss) * qty)
  }
  if (payload.target != null && payload.entryPrice != null){
    rewardAmount = Math.abs((payload.target - payload.entryPrice) * qty)
  }
  let riskRewardRatio = null
  if (riskAmount && rewardAmount) riskRewardRatio = riskAmount === 0 ? null : (rewardAmount / riskAmount)

  let tradeResult = 'BE'
  if (netPnL > 0) tradeResult = 'WIN'
  else if (netPnL < 0) tradeResult = 'LOSS'

  return { grossPnL, netPnL, riskAmount, rewardAmount, riskRewardRatio, tradeResult }
}

// Create trade
router.post('/', async (req, res) => {
  const payload = req.body;
  // Basic validation could be extended; ensure date and instrument present
  if (!payload.date || !payload.instrument) return res.status(400).json({ error: 'date and instrument required' });
  // Auto-calc day
  const dateObj = new Date(payload.date);
  const day = dateObj.toLocaleDateString('en-US', { weekday: 'long' });
  // Enforce Option Type rules: if market != FNO, set NA
  if (payload.market !== 'FNO') payload.optionType = 'NA';

  // Compute derived fields
  const derived = computeTradeDerived(payload)

  const trade = await prisma.trade.create({ data: {
    userId: req.user.id,
    date: new Date(payload.date),
    day,
    instrument: payload.instrument,
    market: payload.market || 'CASH',
    buySell: payload.buySell || 'BUY',
    optionType: payload.optionType || 'NA',
    entryTime: payload.entryTime,
    exitTime: payload.exitTime,
    entryPrice: payload.entryPrice,
    exitPrice: payload.exitPrice,
    quantity: payload.quantity,
    premium: payload.premium,
    stopLoss: payload.stopLoss,
    target: payload.target,
    riskAmount: derived.riskAmount,
    rewardAmount: derived.rewardAmount,
    riskRewardRatio: derived.riskRewardRatio,
    grossPnL: derived.grossPnL,
    charges: payload.charges,
    netPnL: derived.netPnL,
    tradeResult: derived.tradeResult,
    strategyUsed: payload.strategyUsed,
    reasonForEntry: payload.reasonForEntry,
    reasonForExit: payload.reasonForExit,
    mistakeInEntry: payload.mistakeInEntry,
    mistakeInExit: payload.mistakeInExit,
    emotionBeforeTrade: payload.emotionBeforeTrade,
    emotionDuringTrade: payload.emotionDuringTrade,
    emotionAfterTrade: payload.emotionAfterTrade,
    confidenceLevel: payload.confidenceLevel,
    learningFromTrade: payload.learningFromTrade,
    tradeNote: payload.tradeNote,
    rules: payload.rules,
    currency: payload.currency || 'INR'
  }});
  res.json(trade);
});

// Export CSV
import { stringify } from 'csv-stringify/sync'
router.get('/export', async (req, res) => {
  const trades = await prisma.trade.findMany({ where: { userId: req.user.id }, orderBy: { date: 'desc' } })
  const rows = trades.map(t => ({
    date: t.date.toISOString(), day: t.day, instrument: t.instrument, market: t.market, buySell: t.buySell, optionType: t.optionType, entryTime: t.entryTime || '', exitTime: t.exitTime || '', entryPrice: t.entryPrice || '', exitPrice: t.exitPrice || '', quantity: t.quantity || '', premium: t.premium || '', stopLoss: t.stopLoss || '', target: t.target || '', riskAmount: t.riskAmount || '', rewardAmount: t.rewardAmount || '', riskRewardRatio: t.riskRewardRatio || '', grossPnL: t.grossPnL || '', charges: t.charges || '', netPnL: t.netPnL || '', tradeResult: t.tradeResult || '', strategyUsed: t.strategyUsed || '', reasonForEntry: t.reasonForEntry || '', reasonForExit: t.reasonForExit || '', mistakeInEntry: t.mistakeInEntry || '', mistakeInExit: t.mistakeInExit || '', emotionBeforeTrade: t.emotionBeforeTrade || '', emotionDuringTrade: t.emotionDuringTrade || '', emotionAfterTrade: t.emotionAfterTrade || '', confidenceLevel: t.confidenceLevel || '', learningFromTrade: t.learningFromTrade || '', tradeNote: t.tradeNote || '', rules: t.rules || ''
  }))
  const header = Object.keys(rows[0] || {})
  const csv = stringify(rows, { header: true, columns: header })
  res.setHeader('Content-Type', 'text/csv')
  res.setHeader('Content-Disposition', 'attachment; filename=trades.csv')
  res.send(csv)
})

// Simple rate endpoint (currency conversion)
import fetch from 'node-fetch'
router.get('/rate', async (req, res) => {
  const base = (req.query.base || 'INR').toUpperCase()
  const to = (req.query.to || 'USD').toUpperCase()
  try{
    const r = await fetch(`https://api.exchangerate.host/latest?base=${base}&symbols=${to}`)
    const json = await r.json()
    const rate = json.rates?.[to]
    if (!rate) return res.status(500).json({ error: 'Rate unavailable' })
    res.json({ base, to, rate })
  }catch(err){
    console.error(err)
    res.status(500).json({ error: 'Rate fetch failed' })
  }
})

// Get single trade
router.get('/:id', async (req, res) => {
  const trade = await prisma.trade.findUnique({ where: { id: req.params.id } });
  if (!trade || trade.userId !== req.user.id) return res.status(404).json({ error: 'Not found' });
  res.json(trade);
});

// Update trade
router.put('/:id', async (req, res) => {
  const existing = await prisma.trade.findUnique({ where: { id: req.params.id } });
  if (!existing || existing.userId !== req.user.id) return res.status(404).json({ error: 'Not found' });
  const payload = req.body;
  if (payload.market !== 'FNO') payload.optionType = 'NA';
  const updated = await prisma.trade.update({ where: { id: req.params.id }, data: payload });
  res.json(updated);
});

// Delete trade
router.delete('/:id', async (req, res) => {
  const existing = await prisma.trade.findUnique({ where: { id: req.params.id } });
  if (!existing || existing.userId !== req.user.id) return res.status(404).json({ error: 'Not found' });
  await prisma.trade.delete({ where: { id: req.params.id } });
  res.json({ ok: true });
});

export default router;