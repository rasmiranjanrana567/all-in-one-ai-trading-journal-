import bcrypt from 'bcrypt'
import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()

async function main(){
  const email = process.env.ADMIN_EMAIL || 'admin@example.com'
  const pass = process.env.ADMIN_PASSWORD || 'admin123'
  const existing = await prisma.user.findUnique({ where: { email } })
  if (existing) return console.log('Admin exists')
  const hashed = await bcrypt.hash(pass, 10)
  const user = await prisma.user.create({ data: { email, password: hashed, name: 'Admin', role: 'ADMIN', plan: 'PRO' } })
  console.log('Created admin:', user.email)
}

main().catch(e=>{ console.error(e); process.exit(1) }).finally(()=>process.exit())
