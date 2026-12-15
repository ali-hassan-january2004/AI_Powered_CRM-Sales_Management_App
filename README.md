# AI-Powered CRM & Sales Management App

Full-stack CRM for a small sales team: leads, contacts/companies, deals pipeline,
follow-up tasks, dashboard metrics, and AI-assisted summaries and email drafts.

**Stack:** PostgreSQL, Express (TypeScript), React (Vite + TypeScript), Node.js, Prisma, Tailwind CSS, Jest.

## Prerequisites
- Node.js 22 LTS, npm
- PostgreSQL 15+
- Git

## Setup
```bash
# 1. Database
psql -U postgres -c "CREATE DATABASE crm_db;"

# 2. Server
cd server
cp .env.example .env        # then edit DATABASE_URL and JWT_SECRET
npm install
npx prisma migrate deploy   # or: npm run prisma:migrate (dev)
npm run prisma:seed
npm run dev                 # http://localhost:5000/api/health

# 3. Client (new terminal)
cd client
npm install
npm run dev                 # http://localhost:5173
```

## Scripts (server)
| Command | Purpose |
|---|---|
| `npm run dev` | Start API with auto-reload |
| `npm run build` / `npm start` | Compile and run production build |
| `npm test` | Run Jest tests |
| `npm run typecheck` | TypeScript check |

## Seeded demo accounts

| Account | Email | Password | Status |
|---|---|---|---|
| Admin | `admin@crm.test` | `ChangeMe@123` | Active |
| Sara | `sara.khan@crm.test` | `Rep@12345` | Active |
| Ali | `ali.raza@crm.test` | `Rep@12345` | Active |
| Maya | `maya.ahmed@crm.test` | `Rep@12345` | Inactive |

## Environment variables
See `server/.env.example`. Never commit a real `.env`.

## Branching
Feature branches -> PR into `develop` -> `develop` merged into `main` at release.

_More sections (migrations, seeding, API docs, ERD, demo) are added as phases are completed._
