import express from 'express'
import rateLimit from 'express-rate-limit'
import { Configuration, OpenAIApi } from 'openai'

const router = express.Router()
const conf = new Configuration({ apiKey: process.env.OPENAI_API_KEY })
const openai = new OpenAIApi(conf)

// Simple in-memory map for per-user usage (also will be limited by express-rate-limit)
const aiLimiter = rateLimit({ windowMs: 60 * 1000, max: Number(process.env.AI_RATE_LIMIT_PER_MINUTE || 5), keyGenerator: (req) => req.user?.id || req.ip })

function isDisallowedContent(text){
  const lowered = (text||'').toLowerCase()
  const banned = ['buy', 'sell', 'entry price', 'exit price', 'target price', 'profit target', 'should i', 'what price']
  return banned.some(b => lowered.includes(b))
}

// Explain a built-in strategy (static educational content)
const strategies = {
  breakout_retest: `Breakout + Retest:\n- Entry logic: price breaks a level and retests it.\n- Stop-loss logic: below the retest low\n- Target: measured move or predefined reward\n- When not to trade: low volume breakouts, news-driven whipsaws\n- Common mistakes: chasing the breakout, ignoring false retests\n- Emotional warnings: impatience, revenge trading\n\nDisclaimer: This is educational content. It does not provide investment advice or trading signals.`,
  vwap_rejection: `VWAP Rejection:\n- Entry logic: price rejects VWAP after a retest\n- Stop-loss logic: beyond recent swing\n- Target logic: short-term structure\n- When not to trade: trending choppiness\n- Common mistakes: misreading volume\n\nDisclaimer: This is educational content. It does not provide investment advice or trading signals.`,
  orb: `ORB (Opening Range Breakout):\n- Entry logic: breakout of defined open range\n- Stop-loss logic: below/above range depending on direction\n- Target logic: 1:1 or 1:2 reward, or next structure\n- When not to trade: low volume or extended range volatility\n- Common mistakes: using too small a range\n\nDisclaimer: This is educational content. It does not provide investment advice or trading signals.`,
  pullback_in_trend: `Pullback in Trend:\n- Entry logic: trade the pullback to trend area (moving averages, structure)\n- Stop-loss logic: below recent swing\n- Target logic: trend continuation level\n- When not to trade: weak trend or low volume\n- Common mistakes: entering too early, wide stops\n\nDisclaimer: This is educational content. It does not provide investment advice or trading signals.`
}

router.post('/strategy', aiLimiter, async (req, res) => {
  const { name } = req.body
  const content = strategies[name]
  if (!content) return res.status(400).json({ error: 'Unknown strategy' })
  return res.json({ content })
})

// Generic explain endpoint that calls OpenAI but enforces guardrails
router.post('/explain', aiLimiter, async (req, res) => {
  const { question } = req.body
  if (!question) return res.status(400).json({ error: 'question required' })
  if (isDisallowedContent(question)) return res.status(400).json({ error: 'Disallowed request: avoid price or buy/sell requests' })

  try{
    const system = `You are an educational trading assistant. You must not provide trade signals, prices, entry/exit points, or investment advice. Use neutral language and keep answers short and actionable for learning. Always append the disclaimer: "This is a trading journal and educational tool. It does not provide investment advice or trading signals."`;
    const rsp = await openai.createChatCompletion({ model: 'gpt-4o-mini', messages: [ { role: 'system', content: system }, { role: 'user', content: question } ], temperature: Number(process.env.AI_TEMPERATURE || 0.25), max_tokens: 500 })
    const text = rsp.data.choices?.[0]?.message?.content || ''
    res.json({ answer: text })
  }catch(err){
    console.error(err)
    res.status(500).json({ error: 'AI request failed' })
  }
})

export default router
