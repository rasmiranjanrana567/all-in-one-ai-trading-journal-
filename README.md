# All-in-One AI Trading Journal
A discipline-focused AI trading journal for serious traders (no signals, no advice).

## Overview
This project is an MVP for a trading journal and educational platform. It is intentionally NOT a signal or advisory app — trading decisions are always manual.

**Mandatory disclaimer (show on landing, dashboard footer, AI responses):**

"This is a trading journal and educational tool. It does not provide investment advice or trading signals."

**SEBI safety:** features are designed to avoid providing investment recommendations or specific trade calls.

## Quick start (development)

1. Backend

```bash
cd api
npm install
cp .env.example .env
# edit .env to set JWT_SECRET and OPENAI_API_KEY
npx prisma migrate dev --name init
npm run seed # creates an admin user (see .env or defaults)
npm run dev
```

2. Frontend

```bash
cd web
npm install
VITE_API_URL=http://localhost:4000 npm run dev
```

## Tech stack
- Frontend: React + Vite
- Backend: Node.js + Express
- DB: SQLite (Prisma for ORM & migrations)
- Charts: Chart.js
- AI: OpenAI (server-side with guardrails)

## Notes
- Each user can access only their own trades. Data isolation enforced server-side.
- AI is rate-limited per user & plan.

## License
MIT
