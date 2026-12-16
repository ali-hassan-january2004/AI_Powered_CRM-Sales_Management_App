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

## Testing
```bash
cd server
cp .env.test.example .env.test     # point DATABASE_URL at a separate crm_test database
npm run test:setup                 # apply migrations to the test database
npm test
```
Tests refuse to run unless the database name contains "test", because they delete data.

## Demo accounts (synthetic, created by the seed)
| Role | Email | Password |
|---|---|---|
| Admin | admin@crm.test | value of `SEED_ADMIN_PASSWORD` (default `ChangeMe@123`) |
| Sales rep | sara.khan@crm.test | `Rep@12345` |
| Sales rep | ali.raza@crm.test | `Rep@12345` |
| Sales rep (inactive) | maya.ahmed@crm.test | `Rep@12345` |

## Auth and user API
| Method | Path | Access |
|---|---|---|
| POST | `/api/auth/login` | Public (rate limited) |
| POST | `/api/auth/logout` | Public |
| GET | `/api/auth/me` | Authenticated |
| GET, POST | `/api/users` | Admin |
| GET, PATCH | `/api/users/:id` | Admin |
| PATCH | `/api/users/:id/status` | Admin |

## Environment variables
See `server/.env.example`. Never commit a real `.env`.

## Branching
Feature branches -> PR into `develop` -> `develop` merged into `main` at release.

_More sections (migrations, seeding, API docs, ERD, demo) are added as phases are completed._
