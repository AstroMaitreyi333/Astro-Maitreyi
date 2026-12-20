# Astromaitreyi

Astromaitreyi is an installable web app for booking astrology consultations, reading blogs and viewing a manually published Panchang.

## What the app does

- Users sign in with Google, maintain their profile, book consultations and view booking history.
- Normal calls use in-app audio. Urgent and Subscription calls are phone calls placed by the astrologer.
- Astrologers manage availability by date, call preferences and bookings.
- The owner manages astrologers, applications, bookings, prices, durations, blogs, reviews, announcements and Panchang entries.
- The owner can write a complete Panchang for a selected date, preview it and publish it.
- Announcements support text, an image or both. Visitors can dismiss them.
- Blog images are uploaded to Cloudflare R2. Image uploads accept JPG, PNG and WebP up to 5 MB.

## Stack and repository

| Folder | Purpose |
| --- | --- |
| `frontend/` | React, TypeScript and Vite; shared styles in `src/design.css` |
| `backend/` | Express, TypeScript, WebSockets and Prisma on PostgreSQL |
| `backend/src/prisma/` | Database contract, generated types and owner/settings seed |
| `backend/migrations/` | Required migration packages and schema snapshots |
| `neon.ts` | Neon Postgres project policy; uses `@neon/config` for CLI configuration |

Tests live alongside the source. Database migrations are retained so a new client database can be set up correctly.

## Requirements

- Node.js 24 and npm
- Neon PostgreSQL or a compatible PostgreSQL database
- Google OAuth web client for user login
- Razorpay account for paid consultations
- Cloudflare R2 bucket for uploaded media
- TURN service for reliable in-app audio calls

## Local setup

Run from the repository root in PowerShell or another terminal:

```powershell
npm ci
npm ci --prefix backend
npm ci --prefix frontend
```

Copy the environment examples once, then fill in the client-owned credentials:

```powershell
Copy-Item backend/.env.example backend/.env
Copy-Item frontend/.env.example frontend/.env
```

Do not overwrite existing local environment files when updating a checkout. Real environment files, credentials, generated builds and dependencies are ignored by Git.

### Environment configuration

| Variables | Location and purpose |
| --- | --- |
| `DATABASE_URL` | Backend pooled runtime database connection |
| `DATABASE_URL_UNPOOLED`, `DIRECT_DATABASE_URL` | Backend direct connection for migrations; Neon CLI's `DATABASE_URL_UNPOOLED` takes precedence, with `DIRECT_DATABASE_URL` as a legacy fallback |
| `PORT`, `NODE_ENV`, `APP_ORIGIN` | Backend port, environment and exact browser origin; local defaults are 3000, development and http://localhost:5173 |
| `SESSION_SECRET` | Backend session signing secret, at least 32 random characters |
| `OWNER_EMAIL`, `OWNER_PASSWORD` | Backend initial owner credentials; password must be at least 10 characters |
| `GOOGLE_CLIENT_ID` | Backend OAuth client ID |
| `VITE_GOOGLE_CLIENT_ID` | Frontend public OAuth client ID; use the same web client |
| `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Backend payment and webhook credentials |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_BASE_URL` | Backend media storage and HTTPS public media origin |
| `STUN_URLS`, `TURN_URLS`, `TURN_SECRET` | Backend STUN/TURN configuration; comma-separated URLs |
| `TURN_USERNAME`, `TURN_CREDENTIAL` | Alternative managed TURN credentials when not using a shared secret |
| `APP_TIMEZONE` | Asia/Kolkata; timestamps are stored in UTC and displayed in IST |
| `VITE_FORCE_RELAY` | Optional development-only audio diagnostic; keep false normally |
| `RUN_NEON_BRANCH_TESTS`, `NEON_BRANCH_NAME` | Optional isolated database integration tests; keep disabled against normal databases |

Only `VITE_` variables are exposed to the browser. Never put database, payment, session or storage secrets there.

### Initialize the database

The backend reads `backend/.env`; production can inject the same variables. For Neon CLI setup, run these from the repository root after signing in:

```powershell
npx neon@latest link --org-id org-withered-brook-39755171 --project-id icy-breeze-29577006 --branch production --no-env-pull -y
npx neon@latest deploy --env backend/.env
```

The local `.neon` link and environment files are ignored by Git. Postgres is the only Neon service used. The existing Prisma driver serves the long-running Express backend; Google authentication, Cloudflare R2 and WebSockets remain configured separately. You can also set `DATABASE_URL` and `DATABASE_URL_UNPOOLED` in `backend/.env` directly from the Neon connection dialog without CLI authentication.

For a new database, apply migrations and configure the client owner credentials before seeding:

```powershell
cd backend
npm run db:migrate
npm run seed
npm run db:verify
cd ..
```

The seed creates the owner and initial call settings only. It does not add demo users, astrologers or bookings. It is safe to rerun; existing owner/settings rows are preserved. Initial settings are Normal free for 10 minutes, Urgent INR 251 for 30 minutes, and Subscription INR 999 for five 30-minute calls. The owner can change these after login.

### Start locally

Use two terminals from the repository root:

```powershell
npm --prefix backend run dev
```

```powershell
npm --prefix frontend run dev
```

Open http://localhost:5173. The backend runs on http://localhost:3000. Vite proxies `/api` and `/ws` to the backend. The owner portal is `/owner`, and the astrologer portal is `/astrologer`.

## External services

- Google OAuth: authorize the exact browser origin and `<origin>/api/auth/google` as the redirect URI. Use HTTPS for production.
- Razorpay: point the webhook to `<origin>/api/razorpay/webhook` for `payment.captured`, `payment.failed` and `order.paid`, and configure the matching webhook secret. Use test keys while testing; complete account/site approval before using live keys.
- R2: scope the API token to the app bucket with object read/write access. Configure an HTTPS public media domain. Use the R2 development URL only for development.
- TURN: provide working UDP/TCP/TLS relay endpoints. Microphone access requires HTTPS or localhost. Test calls on real phones and different networks before launch.

Resetting the application database does not delete records from the Razorpay dashboard or objects already stored in R2.

## Checks

```powershell
npm --prefix backend run typecheck
npm --prefix backend test -- --maxWorkers=2
npm --prefix frontend run lint
npm --prefix frontend test -- --maxWorkers=2
npm --prefix frontend run build
```

The lower worker count avoids resource-related test timeouts on smaller development machines. Database integration tests are opt-in and must use an isolated Neon branch. They insert and delete records; never enable them against the production database. The branch name must match `pending-fixes-7-8-YYYYMMDD` and `RUN_NEON_BRANCH_TESTS` must be `1` for those tests.

## Production deployment

From the repository root, `npm run build` builds both the frontend and bundled backend. `npm start` starts the backend from its own directory, so it reads `backend/.env`.

1. Install both packages with `npm ci --prefix backend` and `npm ci --prefix frontend`.
2. Configure frontend build variables and backend production secrets on the hosting platform.
3. Apply migrations and seed the initial owner/settings on the intended client database.
4. Build and start:

```powershell
npm --prefix backend run build
npm --prefix backend start
```

The build places the bundled server and frontend in `backend/dist/`. Run from `backend/` when using a local `.env` file. Production should inject environment variables, set `NODE_ENV=production`, and use the exact HTTPS `APP_ORIGIN`.

The app runs as one Node process behind one trusted HTTPS proxy. The proxy must forward `X-Forwarded-Proto` correctly and allow WebSocket upgrades. HTTP requests redirect to HTTPS. Multi-instance deployments require additional coordination for calls, sessions and rate limiting.

Schedule `npm --prefix backend run media:cleanup` daily with production credentials. It removes unreferenced media older than 24 hours. Regenerate PWA icons with `npm --prefix frontend run generate:pwa-assets` after changing the brand source.

## Render testing deployment

`render.yaml` defines one free Node web service in Singapore. It serves the built React frontend and the Express API from the same origin, with the existing Neon database and Cloudflare R2 storage. `.node-version` selects Node 24. Free instances sleep after 15 minutes without traffic and can take about a minute to wake; use an always-on instance before client launch.

Create a Blueprint from the client GitHub repository, or create a Web Service manually with these settings:

| Setting | Value |
| --- | --- |
| Branch | `main` |
| Root directory | Leave blank |
| Region / instance | Singapore / Free |
| Build command | `npm ci --include=dev && npm ci --prefix backend --include=dev && npm ci --prefix frontend --include=dev && npm run build` |
| Start command | `npm run db:migrate && npm start` |
| Health check | `/api/health` |

Supply the prompted environment values from your private configuration. Set `APP_ORIGIN` to the actual HTTPS Render URL with no trailing slash, and set both Google client ID variables to the same value before building. Use Razorpay test keys for this test deployment. Render provides `PORT`; do not copy the local port. Migrations run before startup because free services do not support a separate pre-deploy command. The database is already seeded; do not create demo data or seed automatically on each deployment.

The Blueprint uses managed TURN username/credential variables. If your TURN provider uses a shared secret instead, set `TURN_SECRET` and leave `TURN_USERNAME` and `TURN_CREDENTIAL` empty. No persistent Render disk is needed because media is in R2 and application data is in Neon.

Authorize the Render origin in Google OAuth and configure the test Razorpay webhook at `<origin>/api/razorpay/webhook`. After deployment, verify `/api/health/db`, owner login, public pricing, media uploads and a call between two real devices. The health check intentionally checks process liveness; the database endpoint is available for deployment diagnostics.

Render documentation: [Node deployment](https://render.com/docs/deploy-node-express-app), [free instance limits](https://render.com/docs/free), [Blueprint configuration](https://render.com/docs/blueprint-spec).

## Operational notes

- Call reminders require HTTPS and notification permission. On iPhone/iPad (iOS/iPadOS 16.4 or later), open the site in Safari, use Share > Add to Home Screen, open that app, sign in and enable call notifications. HTTP addresses used for local phone testing cannot enable notifications.
- Reminders check upcoming bookings while the app is open. There is no server Web Push delivery; closing or suspending the app stops reminders. For installed iPhone/iPad apps, manage permission in device Settings > Notifications > Astromaitreyi.
- Deactivating an astrologer hides the listing, blocks login and revokes sessions. Existing bookings remain.
- Deleting an astrologer is blocked while an upcoming/ongoing confirmed call, active payment hold or manual booking exists. Historical bookings are preserved when deletion is allowed.
- There is no owner cancellation/reassignment workflow. Apart from automatic refunds for late payment conflicts, refunds are handled through Razorpay.
- Subscription credits are account-wide. Existing bookings retain their recorded price and duration when settings change.
- Public policy wording and client contact details should be reviewed before launch.

## Push to the client repository

For the initial handover, use an empty GitHub repository and a fresh local Git history. From the project root:

```powershell
git status --short
git add .
git diff --cached --stat
git commit -m "Initial Astromaitreyi application"
git remote add origin https://github.com/CLIENT_OR_ORG/REPOSITORY.git
git push -u origin main
```

Replace the URL with the client repository URL. No force push is required for an empty repository. Confirm that `.env` files, recovery backups and dependencies are excluded before committing.
