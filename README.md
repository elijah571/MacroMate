# MacroMate

MacroMate is a calorie and nutrition tracking app for Android and the web. You log your
meals, water and weight, and it shows what is left of your daily goals. One account works
on both.

### [Download the Android app](https://github.com/elijah571/MacroMate/releases/latest/download/macro.apk)

![Four screens of the phone app: welcome, home, food diary and profile](docs/images/phone-app.png)

## Try it on your phone

1. Open the download link above on an Android phone (Android 7 or newer).
2. Open the file. If Android asks, allow your browser to install apps.
3. Create an account with your real email. Enter the 6-digit code we send you, or tap
   **I will do this later**.

The first screen can take up to a minute to load, because the free server sleeps when
nobody is using it. After that it is fast.

## The website

| Today | Meals |
| --- | --- |
| ![Today: calories left, water, meals and the last 7 days](docs/images/web-today.jpg) | ![Meals: cards with photos, search and filters](docs/images/web-meals.jpg) |

![A 7-day meal plan with its shopping list](docs/images/web-plan.jpg)

## What is interesting in the code

- **Logins that survive bad networks.** Refresh tokens work once. If a stolen one is used
  again, every session of that user ends. Several requests, or several browser tabs, that
  expire together still cause only one refresh.
- **Email codes that are hard to guess.** Six digits, 10 minutes, 5 tries, and a limit on
  how many are sent. Only a keyed hash is stored.
- **Deploys that fix themselves.** A database lock left behind in the connection pool once
  blocked a release. The server now clears it before it updates the database.
- **Tested.** More than 130 automated tests run against a real PostgreSQL and Redis.

This repository holds all three parts of the project:

| Folder | What it is | Built with |
| --- | --- | --- |
| [`mobile/`](mobile/) | The phone app | Expo SDK 58, React Native, Expo Router, Redux Toolkit (RTK Query), TypeScript |
| [`web/`](web/) | The website | React 19, Redux Toolkit (RTK Query), React Router, Vite, TypeScript |
| [`backend/`](backend/) | The REST API | Node.js 24, Express 5, Prisma 6, PostgreSQL, TypeScript |

The apps show the name **Macro**. Android is the main platform.

- **Live API:** https://macromate-lsko.onrender.com/api/v1
- **API docs (Swagger):** https://macromate-lsko.onrender.com/api/v1/docs

The live API runs on a free plan. If nobody has used it for a while, the first
request can take about a minute.

## Contents

- [Try it on your phone](#try-it-on-your-phone)
- [The website](#the-website)
- [What is interesting in the code](#what-is-interesting-in-the-code)
- [Features](#features)
- [How it works](#how-it-works)
- [Run it on your computer](#run-it-on-your-computer)
- [Settings](#settings)
- [Database](#database)
- [API](#api)
- [Tests](#tests)
- [Deploy the backend](#deploy-the-backend)
- [Deploy the website](#deploy-the-website)
- [Turn on emails](#turn-on-emails)
- [Build the Android app](#build-the-android-app)
- [Security](#security)
- [Known limits](#known-limits)
- [Problems and fixes](#problems-and-fixes)

## Features

- **Account:** sign up, log in, verify your email, reset a forgotten password and change
  your password with 6-digit email codes, deactivate or delete the account
- **On the website too:** see where you are logged in, and log out everywhere
- **Meals:** search shared meals, or create your own with a photo
- **Diary:** log, edit and delete meals, with daily totals and history
- **Water and weight:** quick water buttons, weight history, averages and BMI
- **Goals:** calorie and macro targets worked out from your body details
- **Statistics:** today, weekly and monthly
- **Recipes and meal plans:** nutrition per serving and an automatic shopping list
- **Reminders:** push notifications for meals, water and weight
- **Admin:** see statistics, suspend or reactivate users, and give a user a temporary
  password

The API also supports favorite meals and barcode lookup. There are no screens for
these yet.

## How it works

```mermaid
flowchart LR
    App["Mobile app"] -->|HTTPS| API["Express API"]
    Web["Website"] -->|HTTPS| API
    API -->|email| Brevo["Brevo"]
    API --> DB[("PostgreSQL")]
    API <-->|jobs| Redis[("Redis")]
    API -->|push| Expo["Expo Push"]
    Expo --> FCM["Firebase"]
    FCM --> App
    App -->|signed photo upload| Cloud["Cloudinary"]
```

- **Backend:** each feature is a folder in `backend/src/modules`. Routes receive the
  request, Zod checks the input, and services hold the logic and use Prisma.
- **App:** every API call goes through `mobile/src/services/api.ts`. It adds the
  login token and, when that token expires, refreshes it once and tries again.
- **Website:** every API call goes through `web/src/api`. When a login token expires,
  it refreshes once for all open tabs, then tries again.
- **Reminders:** a job runs every 5 minutes inside the API process and sends the
  reminders that are due in each user's timezone. It needs Redis.
- **Photos:** the API signs the upload, then the app sends the photo straight to
  Cloudinary. The Cloudinary secret never reaches the phone.

```text
backend/
  src/modules/      One folder per feature (auth, meals, diary, water, ...)
  src/shared/       Middleware, security, errors, database and Redis
  src/config/       Settings and logging
  prisma/           Schema, migrations and seed data
  tests/            Unit and integration tests
  docs/             ERD, architecture and integration guide
mobile/
  src/app/          Screens. Each file is a route
  src/services/     API client, token storage and photo upload
  src/components/   Shared UI
  src/context/      Diary and water state
  src/hooks/        Shared hooks
  download-site/    Website for downloading the APK
web/
  src/api/          API client (RTK Query) and its types
  src/auth/         Login session and Redux state
  src/pages/        One file per page
  src/components/   Shared UI
  tests/            Login session tests
```

More detail: [architecture](backend/docs/ARCHITECTURE.md) ·
[database ERD](backend/docs/ERD.md) ·
[how the app uses the API](backend/docs/REACT_NATIVE_INTEGRATION.md)

## Run it on your computer

You need **Node.js 24 or newer**, **npm**, and either **Docker** or your own
**PostgreSQL**.

### 1. Start the backend

**With Docker** (starts the API, PostgreSQL and Redis):

```bash
cd backend
cp .env.example .env
docker compose up --build
```

**Without Docker:**

```bash
cd backend
npm ci
cp .env.example .env      # set DATABASE_URL to your own database
npm run migrate           # create the tables
npm run db:seed           # add 8 starter meals
npm run dev
```

Both start the API at `http://localhost:4001`. Open
`http://localhost:4001/api/v1/docs` to check it.

Without Redis, everything works except scheduled
reminders.

### 2. Start the app

Create `mobile/.env` with the address of the API:

```bash
EXPO_PUBLIC_API_URL=http://10.0.2.2:4001/api/v1
```

| Where the app runs | Address to use |
| --- | --- |
| Android emulator | `http://10.0.2.2:4001/api/v1` |
| iOS simulator or web | `http://localhost:4001/api/v1` |
| Real phone on the same Wi-Fi | `http://YOUR-COMPUTER-IP:4001/api/v1` |

The address must end with `/api/v1`. If you leave it out, the app uses the live API.

```bash
cd mobile
npm ci
npm start
```

Push notifications do not work in Expo Go on Android. Use a
[build](#build-the-android-app) to test them.

### 3. Start the website

```bash
cd web
npm ci
cp .env.example .env      # points at the API on your computer
npm run dev
```

Open `http://localhost:5173`. Without a `.env` file, it uses the live API.

On your computer, emails are sent only if you set up [Brevo](#turn-on-emails) in
`backend/.env`. Otherwise the codes appear in the backend's log.

## Settings

The backend reads these from `backend/.env`, or from your host's environment
settings. It refuses to start if a required one is missing or wrong. See
[`backend/.env.example`](backend/.env.example) for the full list.

| Name | Needed | What it does |
| --- | --- | --- |
| `DATABASE_URL` | Always | PostgreSQL connection |
| `JWT_SECRET` | Always | Signs logins. At least 32 characters. Create one with `openssl rand -base64 48` |
| `NODE_ENV` | On a server | Set to `production` |
| `CLIENT_ORIGIN` | On a server | Websites allowed to call the API, separated by commas. `*` allows all |
| `REDIS_URL` | For reminders | Redis connection |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | For photos | Set all three, or none |
| `BREVO_API_KEY`, `EMAIL_FROM` | For email codes | See [Turn on emails](#turn-on-emails). Set both, or none |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Optional | The seed creates this admin if it does not exist |
| `TRUST_PROXY_HOPS` | Optional | Proxies in front of the API. Default is 3 on Render and 1 elsewhere. If it is wrong, users share one rate limit |
| `ENABLE_WORKER` | Optional | `false` turns the reminder job off |

Never commit a `.env` file. Everything in `mobile/.env` that starts with
`EXPO_PUBLIC_` ends up inside the app, and everything in `web/.env` ends up in the
website, so never put a secret there.

## Database

There are 17 tables. See the [ERD](backend/docs/ERD.md) for the diagram, every
column, the delete rules and the indexes.

| Command (in `backend/`) | What it does |
| --- | --- |
| `npm run migrate` | Apply migrations. Safe for production |
| `npm run migrate:status` | Show which migrations are missing |
| `npm run migrate:dev` | Create a new migration. **Local database only** |
| `npm run db:seed` | Add the starter meals and the optional admin. Safe to run again |
| `npm run prisma:studio` | Browse the data |

## API

All routes start with `/api/v1`. The full list, with request and response formats,
is in the [Swagger docs](https://macromate-lsko.onrender.com/api/v1/docs).

| Area | Route |
| --- | --- |
| Login and account | `/auth`, `/users`, `/settings` |
| Food | `/meals`, `/diary`, `/recipes`, `/meal-plans` |
| Body | `/water`, `/weight`, `/nutrition` |
| Statistics | `/analytics` |
| Notifications and photos | `/notifications`, `/uploads` |
| Admin | `/admin` |

Most routes need a login token: `Authorization: Bearer <access token>`.

Every reply has the same shape:

```json
{ "success": true, "message": "Meal created", "data": {} }
```

```json
{ "success": false, "message": "Validation failed", "errors": [{ "field": "email", "message": "Invalid email address" }] }
```

Lists may also include `meta` with the page and total. Health checks have no
prefix: `GET /health` and `GET /health/ready`.

## Tests

The backend tests need their own PostgreSQL database, because they write to it.
They refuse to run against a database that is not on your computer.

```bash
cd backend
export TEST_DATABASE_URL="postgresql://macro:macro_dev_password@localhost:5432/macromate_test"
npm test
npm run typecheck
```

Check the website with:

```bash
cd web
npm test
npm run build
```

The phone app has no automated tests yet. Check it with:

```bash
cd mobile
npx tsc --noEmit
npm run lint
```

## Deploy the backend

The live API runs on [Render](https://render.com) from `backend/Dockerfile`. Each
time it starts, it applies new migrations first. If a migration fails, the new
version does not start.

To set up your own:

1. Create a PostgreSQL database, and a Redis database if you want reminders.
2. On Render, create a **Web Service** from this repository. Choose **Docker** and
   set the root directory to `backend`.
3. Add the [settings](#settings) above. Leave **Docker Command** empty.
4. Set the **Health Check Path** to `/health/ready`.
5. Run `npm run db:seed` once from your computer, with `DATABASE_URL` set to the new
   database, to add the starter meals and your admin.

On Render's free plan, the server sleeps when nobody is using it, and **reminders are not sent while it
sleeps**. Use a paid plan for reminders.

## Deploy the website

On Render, create a **Static Site** from this repository:

| Setting | Value |
| --- | --- |
| Root Directory | `web` |
| Build Command | `npm ci && npm run build` |
| Publish Directory | `dist` |
| Environment variable | `VITE_API_URL` = your API address, ending with `/api/v1` |

Then, in the site's settings:

1. **Redirects/Rewrites:** source `/*`, destination `/index.html`, action **Rewrite**.
   Without it, opening or reloading any page but the first shows "Not Found".
2. **Headers:** path `/*`, name `X-Frame-Options`, value `DENY`. This stops other
   websites from showing yours inside theirs.

Last, set `CLIENT_ORIGIN` on the API to the website's address, without a `/` at the
end. The phone app does not need it.

## Turn on emails

Emails are sent by [Brevo](https://www.brevo.com), which has a free plan. Until this
is set up, both apps hide "Forgot password?" and email verification, and everything
else works.

1. In Brevo, add and verify a sender under **Senders**.
2. Create an API key under **SMTP & API**, in the **API keys & MCP** tab. An SMTP
   key does not work here, because Render's free plan blocks SMTP.
3. Set these on the API:

| Name | Example |
| --- | --- |
| `BREVO_API_KEY` | The key from step 2. Keep it secret |
| `EMAIL_FROM` | `Macro <you@example.com>`, the sender from step 1 |

Verifying is asked for, not forced: people can use Macro before they verify.

**If you update an older server:** phones with an older app cannot change their password
until they install the new one, because the old app does not ask for the code.

## Build the Android app

Builds run on Expo's servers with [EAS](https://docs.expo.dev/build/introduction/).
You need to be logged in to an Expo account that can access the project.

```bash
cd mobile
npm run build:android:preview       # APK for testing
npm run build:android:production    # APK for release
```

EAS does not use your `mobile/.env` file. To build for another server, set
`EXPO_PUBLIC_API_URL` in the project's environment variables on expo.dev.

Before each release, increase `version` in `mobile/app.json`. Keep the package name
`com.elijahdev10.macro` and the same signing key, or phones will refuse the update.

**Publish it for people to download:** on GitHub, open **Releases > Draft a new release**,
add a tag such as `v1.1.0`, and attach the APK. Name the file exactly `macro.apk`, so the
download link at the top of this page always gives the newest version.

**Push notifications** use Firebase. `mobile/google-services.json` is public and
belongs in the repository. The Firebase **service account key** is secret. Upload it
on expo.dev under **Credentials**, and never commit it.

## Security

- Passwords are hashed with Argon2id.
- Login tokens last 15 minutes. Refresh tokens work once and only their hash is
  stored. If an old one is used again, all of that user's sessions end.
- Five wrong passwords lock an account for 15 minutes.
- On the phone, tokens are kept in secure storage (Keystore or Keychain). On the
  website, they are in the browser's storage, and the page only runs its own scripts.
- Email codes have 6 digits, last 10 minutes and work once. Each allows 5 tries, a new
  one can be sent after a minute, and a user gets at most 5 an hour for each purpose.
  Only a keyed hash is stored.
- All input is checked, and users can only reach their own data.
- Rate limits: 300 requests a minute for each address, and 30 attempts per 15
  minutes for login, sign-up and password routes.
- In production, the API will not start with a placeholder `JWT_SECRET`.

Found a security problem? Please contact the author privately instead of opening a
public issue.

## Known limits

- There are only 8 shared meals.
- With email turned on, changing a password needs the emailed code. Someone who signed up
  with a wrong address cannot get it, so check the address before you help them.
- Reminders arrive on the phone only. The website can change their times.
- The **imperial** option is saved, but the app still shows kg and cm.
- If you run the phone app in a browser with Expo, pop-up messages do not appear, so delete buttons do nothing.
- Rate limits and the dashboard cache live in the server's memory, so run only one
  copy of the API for now.
- The GitHub workflows in `backend/.github` and `mobile/.github` do not run. GitHub
  only reads workflows from the main folder of a repository.

## Problems and fixes

| Problem | Fix |
| --- | --- |
| Every request returns 404 | `EXPO_PUBLIC_API_URL` must end with `/api/v1` |
| The app cannot reach a local API | Use the right address from [the table above](#2-start-the-app), and keep the phone on the same Wi-Fi |
| `column does not exist` in the log | Migrations are missing. Run `npm run migrate` |
| `JWT_SECRET looks like a placeholder` | Set a real secret |
| `P3005` during a migration | The database has tables but no migration history. Back it up, then follow [Prisma's baselining guide](https://pris.ly/d/migrate-baseline) |
| Links on the website show "Not Found" | Add the [rewrite rule](#deploy-the-website) |
| The website says it could not reach the server | `CLIENT_ORIGIN` on the API must be the website's exact address, without a `/` at the end |
| A change is on GitHub but not live | Open the API's **Events** on Render. If the deploy failed, Render keeps the old version running. The deploy log says why |
| No email arrives | Check spam, then the API log. Check that the sender is verified in Brevo, and that Brevo's **Authorized IPs** setting is not blocking your server |
| No notifications arrive | Check the Firebase key on expo.dev, and use a real build on a real phone |

## Author

Elijah Peter · [@elijah571](https://github.com/elijah571)

## License

No license has been chosen for this project yet. The file `mobile/LICENSE` comes from
the Expo starter template and covers only that template.
