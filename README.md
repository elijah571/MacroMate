# MacroMate

**MacroMate** is a full-stack calorie and nutrition tracking application. Create an
account, log your meals, track water and weight, plan meals and recipes, set
calorie and macro goals, and watch your progress through daily and weekly
summaries.

This repository is a monorepo containing two applications:

| Directory | What it is | Stack |
| --- | --- | --- |
| [`backend/`](backend/) | REST API that powers the app | Node.js 24 · TypeScript · Express 5 · PostgreSQL · Prisma |
| [`mobile/`](mobile/) | Cross-platform mobile client | Expo (SDK 58) · React Native · React 19 · Redux Toolkit |

The mobile app talks to the backend over HTTPS at `/api/v1`. Each part also has
its own detailed README — [`backend/README.md`](backend/README.md) and
[`mobile/README.md`](mobile/README.md) — with deeper, component-specific guidance.

---

## Features

- **Accounts & auth** — sign up, log in, email verification, password reset, and
  multi-device session management with refreshing tokens.
- **Meals** — browse and search a shared food catalog, favorite meals, and create
  custom meals with photos and barcodes.
- **Food diary** — log what you eat and see daily totals and meal history.
- **Water & weight** — track hydration, log weight over time, and view trends and BMI.
- **Nutrition goals** — calorie and macro targets with calculators (BMR/TDEE, BMI).
- **Recipes & meal plans** — build recipes and plan meals, with a shopping list.
- **Analytics** — a statistics dashboard with weekly and monthly summaries.
- **Reminders & notifications** — scheduled reminders and push notifications.
- **Admin** — user and platform administration for admin-role users.
- **Image uploads** — user meal/recipe photos via signed Cloudinary uploads.

---

## Architecture

```mermaid
flowchart LR
    App["MacroMate mobile app<br/>(Expo / React Native)"] -->|"HTTPS /api/v1"| API["Express API"]
    API --> DB[("PostgreSQL")]
    API -->|"optional"| Redis[("Redis / BullMQ")]
    Worker["Notification worker"] --> Redis
    Worker --> DB
    App -->|"signed upload"| Cloud["Cloudinary"]
```

- The **backend** is organized into domain modules under `backend/src/modules`
  (each with routes, a Zod schema, a controller, and a service). Controllers
  handle HTTP; services hold business logic and use Prisma. Optional Redis/BullMQ
  powers background notification jobs.
- The **mobile app** uses Expo Router for file-based navigation and Redux Toolkit
  with RTK Query for API calls, caching, envelope unwrapping, and automatic token
  refresh. Auth tokens live in `expo-secure-store` on device.

More detail: backend architecture and ERD live in
[`backend/docs/`](backend/docs/) (`ARCHITECTURE.md`, `ERD.md`,
`REACT_NATIVE_INTEGRATION.md`).

---

## Repository layout

```text
MacroMate/
├── backend/          REST API (Express · Prisma · PostgreSQL)
│   ├── src/
│   │   ├── config/       Validated environment & logger
│   │   ├── docs/         OpenAPI document
│   │   ├── modules/      Domain modules (auth, meals, diary, ...)
│   │   ├── shared/       Middleware, security, errors, infrastructure
│   │   ├── app.ts        Express app setup
│   │   └── server.ts     Server lifecycle & graceful shutdown
│   ├── prisma/           schema.prisma, migrations, seed
│   └── tests/            Vitest + Supertest
└── mobile/           Expo / React Native client
    └── src/
        ├── app/          Screens & routes (Expo Router)
        ├── components/   Reusable UI
        ├── context/      React context (diary, water)
        ├── hooks/        Custom hooks
        └── services/     API client, store, config, token storage
```

---

## Quick start

You need **Node.js 24+** and **npm**. The backend needs a reachable
**PostgreSQL** database (Redis is optional). The fastest way to run the backend
with its dependencies is Docker Compose.

### 1. Run the backend

**With Docker Compose** (starts the API, PostgreSQL, and Redis, and applies
migrations + seed on boot):

```bash
cd backend
cp .env.example .env
# Set a private JWT_SECRET (at least 32 chars) in .env before sharing the service.
docker compose up --build
```

The API is then available at `http://localhost:4001`, with interactive Swagger
docs at `http://localhost:4001/api/v1/docs`.

**Or run it locally** against your own PostgreSQL:

```bash
cd backend
npm ci
cp .env.example .env          # configure DATABASE_URL and JWT_SECRET
npm run migrate               # apply database migrations
npm run db:seed               # seed the shared meal catalog
npm run dev                   # start with hot reload on port 4001
```

### 2. Run the mobile app

```bash
cd mobile
npm ci
npm start                     # then open with Expo Go, an emulator, or a dev build
```

Point the app at your backend with `EXPO_PUBLIC_API_URL` (include the `/api/v1`
path). Set it in an Expo `.env` file or your shell before starting:

| Target | `EXPO_PUBLIC_API_URL` |
| --- | --- |
| Web or iOS simulator | `http://localhost:4001/api/v1` |
| Android emulator | `http://10.0.2.2:4001/api/v1` |
| Physical device | `http://<your-LAN-IP>:4001/api/v1` |

`EXPO_PUBLIC_API_URL` is public app configuration, not a secret. Never put
database, JWT, or Cloudinary credentials in Expo variables or the app. If unset,
the app falls back to the hosted production server.

---

## API overview

All versioned routes use the `/api/v1` prefix. The OpenAPI document is served at
`/api/v1/docs.json`, and Swagger UI at `/api/v1/docs`.

| Area | Route prefix |
| --- | --- |
| Authentication | `/auth` |
| Profile & settings | `/users`, `/settings` |
| Nutrition | `/nutrition` |
| Meals | `/meals` |
| Diary | `/diary` |
| Water & weight | `/water`, `/weight` |
| Analytics | `/analytics` |
| Recipes & planning | `/recipes`, `/meal-plans` |
| Notifications | `/notifications` |
| Uploads | `/uploads` |
| Administration | `/admin` |

Successful responses use a consistent envelope; errors return `success: false`
with a message and, where applicable, field-level `errors`:

```json
{ "success": true, "message": "Request completed", "data": {}, "meta": {} }
```

Health checks: `GET /health`, `GET /health/live`, and `GET /health/ready`.

---

## Security highlights

- Passwords hashed with **Argon2id**; never returned by the API.
- Short-lived access **JWTs**; refresh tokens stored hashed, rotated on every use,
  with full session revoke if a reused token is detected.
- **Account lockout** after repeated failed logins.
- **Zod validation** on all inputs, reinforced by database CHECK constraints.
- **Helmet**, a **CORS allow-list**, a global **rate limit**, and a body-size cap.
- Ownership checks scope user data to its owner; admin routes require the `admin`
  role. The Cloudinary secret stays on the server — the app only receives a
  short-lived upload signature.

---

## Common commands

**Backend** (run in `backend/`):

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the API with hot reload |
| `npm run build` | Generate Prisma Client and compile TypeScript |
| `npm start` | Start the compiled server |
| `npm run typecheck` | Run TypeScript checks |
| `npm test` | Run the Vitest test suite |
| `npm run migrate` | Apply committed migrations |
| `npm run db:seed` | Seed shared meals and optional admin account |
| `npm run prisma:studio` | Open Prisma Studio |

**Mobile** (run in `mobile/`):

| Command | Purpose |
| --- | --- |
| `npm start` | Start the Expo dev server |
| `npm run android` / `ios` / `web` | Start on a specific platform |
| `npm run lint` | Lint with `expo lint` |
| `npm run build:android:production` | EAS production APK build |

---

## Deployment

- **Backend** — deploy with Docker Compose, or use the included Render Blueprint
  ([`backend/render.yaml`](backend/render.yaml)), which provisions the API and a
  PostgreSQL instance and runs migrations + seed on boot. See
  [`backend/README.md`](backend/README.md#deployment) for full instructions.
- **Mobile** — built in the cloud with **EAS** (profiles in
  [`mobile/eas.json`](mobile/eas.json)). A static APK download site lives in
  [`mobile/download-site/`](mobile/download-site/), published via GitHub Actions
  and Cloudflare R2. See [`mobile/README.md`](mobile/README.md#eas-builds).

After deploying the backend, set the app's `EXPO_PUBLIC_API_URL` to the public
API URL with `/api/v1` appended.

---

## Testing

The backend suite runs with **Vitest** and **Supertest** and writes to a
database, so point it at a separate, disposable local database via
`TEST_DATABASE_URL` (the setup refuses to run against a non-local host):

```bash
cd backend
export TEST_DATABASE_URL="postgresql://macro:macro_dev_password@localhost:5432/macromate_test"
npm test
```

---

## Author

**Elijah Peter**

## License

This repository includes an MIT [LICENSE](mobile/LICENSE) file.
