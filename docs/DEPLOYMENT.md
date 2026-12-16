# Vercel deployment

The app can be deployed as two Vercel projects from this repository:

| Project | Root directory | Runtime |
|---|---|---|
| API | `server` | Express on Vercel Functions; Node.js 22 |
| Web client | `client` | Vite static build |

Create each Vercel project from the same Git repository and set its Root
Directory to the table value. The API project uses Vercel's Express support;
the client project uses the checked-in Vite SPA rewrite.

Use two hostnames under the same custom domain, for example
`crm.example.com` and `api.example.com`. The app uses an httpOnly session cookie;
the shared parent cookie domain lets the browser send that cookie to the API
while keeping the client and API same-site. The default Vercel hostnames for two
separate projects are different sites and are not a production auth setup for
the current `SameSite=Lax` cookie.

## API project environment

Set these in the API project's Vercel settings for Production:

| Variable | Value |
|---|---|
| `NODE_ENV` | `production` |
| `DATABASE_URL` | Pooled Production PostgreSQL URL for API queries |
| `DIRECT_URL` | Direct Production PostgreSQL URL for Prisma migrations |
| `JWT_SECRET` | Random secret with at least 32 characters |
| `CLIENT_URL` | Exact client origin, such as `https://crm.example.com` |
| `COOKIE_DOMAIN` | Shared parent, such as `.example.com` |
| `TRUST_PROXY_HOPS` | `1` for Vercel; `0` for direct local requests |
| `BCRYPT_ROUNDS` | `12` (or the value measured for the deployment runtime) |
| `OPENAI_API_KEY` | Optional; configure only to enable AI endpoints |
| `OPENAI_MODEL` | `gpt-4o-mini` unless intentionally changed |
| `AI_TIMEOUT_MS` | `15000` unless intentionally changed |

Do not use the example or test secrets in Production. Keep the PostgreSQL
database in a region close to the Vercel function region. Neon through the
Vercel Marketplace is a practical default for this Vercel deployment; choose a
region near the API and verify its pooled runtime URL and migration connection
before using it. Vercel also lists other PostgreSQL integrations. Provision a
separate database for Preview deployments; do not point previews at production
data.

## Web project environment

Set `VITE_API_URL` in the client project's Vercel settings to the full API base
URL, including `/api`, for example `https://api.example.com/api`. Vite embeds
`VITE_*` values in the public JavaScript bundle, so never put secrets in them.
The production client project needs the custom domain configured above.

Set the API project's Function Region close to the database. The checked-in
`server/vercel.json` sets a 30-second request limit so the configured 15-second
AI-provider timeout can return its own error response before the platform ends
the request.

For Preview deployments, configure a separate API and database and set that
preview's `CLIENT_URL` and `VITE_API_URL` to matching preview origins. The API
allows one exact CORS origin through `CLIENT_URL`. Use stable preview hostnames
under the same custom parent domain for both projects so the session cookie
remains same-site; the default Vercel preview hostnames do not share the
production cookie domain.

## Database release procedure

Run migrations as a release step against the Production database before
promoting the API deployment. Install dependencies and link the API project
once from its root directory. Then use the Vercel CLI to provide Production
environment variables without putting the database URL in shell history:

```powershell
cd server
npm ci
vercel link
vercel env run -e production -- npm.cmd run prisma:deploy
```

On a fresh database, create the first admin once with the guarded bootstrap
command. It refuses to create another admin and does not seed demo records.
Enter the admin values at prompts; do not add them as command arguments or
commit them:

```powershell
$env:BOOTSTRAP_ADMIN_NAME = Read-Host 'Admin name'
$env:BOOTSTRAP_ADMIN_EMAIL = Read-Host 'Admin email'
$adminPassword = Read-Host 'Admin password (16+ characters)' -AsSecureString
$passwordPointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($adminPassword)
try {
  $env:BOOTSTRAP_ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($passwordPointer)
  vercel env run -e production -- npm.cmd run admin:bootstrap
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($passwordPointer)
  $adminPassword.Dispose()
  $env:BOOTSTRAP_ADMIN_NAME = $null
  $env:BOOTSTRAP_ADMIN_EMAIL = $null
  $env:BOOTSTRAP_ADMIN_PASSWORD = $null
}
```

Keep database credentials out of shell history and do not commit them. The
migration command is safe to re-run; the demo seed is for synthetic data and
must not be run against Production.

## Release checks

1. Merge changes into `develop` and wait for the GitHub Actions CI workflow.
2. Deploy Preview builds with isolated Preview environment variables and test
   login, logout, lead ownership, deal stage history, and qualified-lead task
   creation against the Preview database.
3. Apply pending database migrations to Production.
4. Promote the reviewed API and client versions to Production.
5. Check `https://api.example.com/api/health/db`, then log in through the client
   and verify the session survives navigation and a page refresh.
6. Confirm dashboard data and AI endpoints if an AI key is configured.

The login rate limiter currently uses the process-local memory store provided
by `express-rate-limit`. On a horizontally scaled serverless deployment, each
function instance has its own counter. Enable a shared Vercel Firewall rate
limit for `POST /api/auth/login` or configure a shared rate-limit store before
opening the production API to public traffic.

Do not add a Vercel production deploy hook or merge to `main` until the
Production domains, database, and environment variables are configured and the
Preview checks pass.
