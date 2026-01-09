import express from 'express'
const router = express.Router()

router.get('/', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Unauthorized' })
  res.json({ id: req.user.id, email: req.user.email, role: req.user.role, plan: req.user.plan })
})

export default router
