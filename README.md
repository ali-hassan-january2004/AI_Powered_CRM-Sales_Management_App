# AI-Powered CRM & Sales Management App

Full-stack CRM for a small sales team: leads, contacts/companies, deals pipeline,
follow-up tasks, dashboard metrics, and AI-assisted summaries and email drafts.

**Stack:** PostgreSQL, Express (TypeScript), React (Vite + TypeScript), Node.js, Prisma, Tailwind CSS, Jest.

## Live demo

The production app is available at **https://crm-app-web-rosy.vercel.app**. It uses
PostgreSQL hosted on Neon and contains synthetic demo data. Request reviewer login
details from the repository owner; production credentials are shared privately.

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
cp .env.example .env        # PowerShell: Copy-Item .env.example .env
npm install
# Set a strong SEED_ADMIN_PASSWORD in .env before seeding.
npm run prisma:deploy       # or: npm run prisma:migrate (dev)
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

## Demo accounts

`npm run prisma:seed` creates synthetic accounts and records for a local
development database. Those accounts are separate from production. The seed
script contains the local fixture data; set a strong `SEED_ADMIN_PASSWORD` in
`server/.env` before running it. Never reuse local seed credentials in production
or publish production login credentials.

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
2. Set a strong `SEED_ADMIN_PASSWORD` in `server/.env`, seed the local database,
   then sign in with the local seeded admin account.
3. Open Leads and create a lead, or use the seeded lead list. Open a lead to see
   its company/contact links and activity history.
4. Change a lead to **Qualified**. The API creates one follow-up task due within
   24 hours. Repeating the qualification update does not create another task.
5. Generate a lead summary or email draft. The draft can be edited in the UI and
   is never sent automatically.
6. Create a deal from the lead, move it through the pipeline, then view the
   dashboard's pipeline, won value, and task metrics.
7. Sign in with a local seeded sales rep account to see rep-scoped records.

For a short API-based walkthrough, run `pwsh -File docs/demo.ps1` after setup.
Set the seeded admin credentials in the environment before running the script.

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

