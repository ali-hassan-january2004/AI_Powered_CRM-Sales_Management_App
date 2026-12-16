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

## API reference

The OpenAPI 3.0 contract is in [`docs/openapi.yaml`](docs/openapi.yaml). It covers
the health check, authentication, user management, CRM resources, dashboard, and
AI lead endpoints. The API is mounted at `/api`; the OpenAPI server URL is
`http://localhost:5000/api`.

All protected routes use the `crm_token` httpOnly cookie set by login. A sales
rep can access only their own leads, deals, and tasks. Admin-only operations are
marked in the OpenAPI descriptions and are enforced by the server.

## ERD and design decisions

See [`docs/erd.md`](docs/erd.md) for the entity relationship diagram and
[`docs/DECISIONS.md`](docs/DECISIONS.md) for the decisions behind the data model,
ownership, authentication, and automation.

## Demo walkthrough

1. Follow [Setup](#setup), then start the API and client in separate terminals.
2. Sign in as `admin@crm.test` using the `SEED_ADMIN_PASSWORD` value (default:
   `ChangeMe@123`).
3. Open Leads and create a lead, or use the seeded lead list. Open a lead to see
   its company/contact links and activity history.
4. Change a lead to **Qualified**. The API creates one follow-up task due within
   24 hours. Repeating the qualification update does not create another task.
5. Generate a lead summary or email draft. The draft can be edited in the UI and
   is never sent automatically.
6. Create a deal from the lead, move it through the pipeline, then view the
   dashboard's pipeline, won value, and task metrics.
7. Sign in as `sara.khan@crm.test` (`Rep@12345`) to see rep-scoped records.

For a short API-based walkthrough, run `pwsh -File docs/demo.ps1` after setup.
The script uses the seeded admin credentials from the environment, or the seed
default if unset.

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

For Vercel project setup, production cookie configuration, and migration steps,
see [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

## Branching
Feature branches -> PR into `develop` -> `develop` merged into `main` at release.

