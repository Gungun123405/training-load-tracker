# Training Load Tracker

[![CI](https://github.com/Gungun123405/training-load-tracker/actions/workflows/ci.yml/badge.svg)](https://github.com/Gungun123405/training-load-tracker/actions/workflows/ci.yml)

A MERN web app for logging training sessions and keeping an eye on how quickly your workload is changing. Each session gets a load score, and the dashboard compares your last 7 days with your last 28 days using the acute:chronic workload ratio (ACWR), calculated two ways: a rolling window and an exponentially weighted moving average (EWMA).

> ## Deployed on AWS
> **Live demo: https://gungun-tracker.duckdns.org**
>
> The full stack (React app, Express API and MongoDB) runs on an **AWS EC2** instance in Mumbai, orchestrated with **Docker Compose**, served through **nginx**, and secured with **HTTPS** (automatic certificates from Caddy). Interactive API docs: https://gungun-tracker.duckdns.org/docs
>
> Demo login (fictional data): `demo@example.com` / `DemoPass123`
>
> The demo runs on AWS free-plan credits, so it may go offline when they end. Please use fictional data only. See [Deployment](#deployment-on-aws) for how it is set up.

Built as the practical challenge for the Frigga Cloud Labs Software Developer Intern application.

- Repository: https://github.com/Gungun123405/training-load-tracker
- Live demo: https://gungun-tracker.duckdns.org

## The problem it solves

Athletes and regular gym-goers often ramp up training faster than their bodies adapt, and a sudden jump in load is a common reason for overuse injuries. Most people don't track this. This app turns simple session logs into one number that answers: *"Is this week much harder than what I'm used to?"*

## Screenshots

| Dashboard | Charts |
|---|---|
| ![Dashboard](docs/screenshots/Dashboard1.png) | ![Weekly and daily load charts](docs/screenshots/Dashboard2.png) |

| Logs | Login |
|---|---|
| ![Logs](docs/screenshots/Logs.png) | ![Login](docs/screenshots/LogIn.png) |

## Features

- Register and log in with email and password. Passwords are hashed with bcrypt and sessions use signed JWTs.
- Log, edit and delete training sessions (date, sport, duration, RPE, notes), with filters by sport and date range and server-side pagination.
- Per-session load is computed as **RPE × minutes**.
- Dashboard with acute load, chronic load, the ratio computed two ways, a status label (low, optimal, caution, high), a 28-day progress indicator, and weekly and daily load charts.
- Every user sees only their own data.
- Time-zone aware: each user's time zone is detected at registration, so "today" and "the last 7 days" mean the right thing for them.
- Input validation on the client, in the controllers and in the database schema, with one consistent JSON error format.
- Rate limiting on the API (stricter on login and register), security headers with helmet, and same-origin CORS by default.
- Interactive API documentation (OpenAPI and Swagger UI) at `/docs`.
- One-command Docker Compose setup, and a live HTTPS deployment on AWS EC2.

## Technologies

| Layer | Technology |
|---|---|
| Database | MongoDB (Atlas, or a container) with Mongoose |
| Backend | Node.js, Express 5, helmet, express-rate-limit |
| Frontend | React 18, Vite, React Router, Recharts |
| Auth | bcryptjs, jsonwebtoken |
| API docs | OpenAPI 3, Swagger UI |
| Containers and hosting | Docker, Docker Compose, nginx, Caddy (HTTPS), AWS EC2 |
| Backend tests | Jest, Supertest, mongodb-memory-server |
| Frontend tests | Vitest, React Testing Library |
| CI | GitHub Actions |

## How the ACWR works

1. **Load** of a session = RPE (how hard it felt, 0 to 10) × duration in minutes.
2. Sessions are added up **per calendar day**. Days with no session count as 0.
3. **Acute load** = average daily load over the last 7 days. **Chronic load** = average daily load over the last 28 days.
4. **Ratio** = acute ÷ chronic.

| Ratio | Status |
|---|---|
| below 0.8 | low |
| 0.8 to 1.3 | optimal |
| above 1.3 up to 1.5 | caution |
| above 1.5 | high |

Two more statuses: `insufficient_data` (the user's first log is less than 28 days old, so the ratio is not meaningful yet) and `no_recent_load` (chronic load is 0, so there is no ratio).

These bands are conventions from the sports-science literature, not medical thresholds. ACWR is a screening heuristic and its statistical validity is debated by researchers. The app presents it as a workload-trend indicator, not as an injury predictor or medical advice.

### Two ways of calculating the ratio

The dashboard shows two versions side by side.

- **Rolling window (main):** a plain average of the last 7 days divided by a plain average of the last 28 days. Easy to explain, but a hard session counts fully for 28 days and then vanishes all at once.
- **Exponentially weighted (EWMA):** each day updates a running average, `ewma = alpha × today's load + (1 − alpha) × yesterday's ewma`, with `alpha = 2 / (N + 1)` (0.25 for the 7-day average, about 0.069 for the 28-day one). Recent days count for more and old days fade out gradually. The calculation walks forward from the first log, or from 84 days ago if that is later, and starts from the average load of the first week. Days with no session count as 0.

The two use the same status bands, which are conventions calibrated for the rolling version, so treat the EWMA status as a second opinion. An EWMA depends on its starting value, so it is less reliable on short histories (starting from a single day's load gave a noticeably different ratio on my sample data, which is why I start from the first week's average). No status is shown until 28 days of history exist.

## Application architecture

```
Browser (React)  ──►  Caddy  ──►  nginx  ──►  Express API  ──►  MongoDB
pages, forms,         HTTPS       serves      routes, auth,      users and
charts                (live       the app,    validation,        training logs
                      demo)       proxies     rate limits,
                                  /api        ACWR maths
```

Locally, and in the plain Docker setup, Caddy is not used and the browser talks to nginx (or the Vite dev server) directly.

A request to add a session travels like this:

1. The React form calls the API through `client/src/services/api.js`, which attaches the JWT.
2. `middleware/auth.js` verifies the token and loads the user into `req.user`.
3. `logController.js` whitelists the allowed fields, checks the date against the user's own "today", and saves the log with the user's id.
4. Any error is thrown as an `AppError` or a library error and caught by the central `errorHandler`, which returns `{ message, details }`.

The summary endpoint uses a MongoDB aggregation (`$match`, `$group`, `$sum`, `$multiply`, `$sort`, `$project`) to total load per day. Two separate pure functions, `utils/acwr.js` (rolling) and `utils/ewma.js` (exponentially weighted), fill in rest days and compute the ratios, so the maths is unit-tested without a database.

### Project structure

```
training-load-tracker/
├── client/
│   ├── src/
│   │   ├── pages/         Login, Register, Dashboard, Logs
│   │   ├── components/    LogForm, LogList, StatusCard, LoadCharts, Navbar
│   │   ├── context/       AuthContext
│   │   ├── services/      api.js (all server calls)
│   │   └── utils/
│   ├── Dockerfile         builds the app and serves it with nginx
│   └── nginx.conf         serves the app and forwards /api and /docs to the server
├── server/
│   ├── config/            database connection
│   ├── models/            User, TrainingLog
│   ├── routes/            auth, logs, summary
│   ├── controllers/       auth, logs, summary
│   ├── middleware/        auth (protect), errorHandler, rateLimit
│   ├── utils/             acwr.js, ewma.js, dates.js, AppError, generateToken
│   ├── docs/              openapi.js (the API description)
│   ├── tests/             unit tests and API tests
│   └── Dockerfile
├── .github/workflows/ci.yml   continuous integration (tests, build, Docker smoke test)
├── docs/screenshots/      images used in this README
├── docker-compose.yml     app, API and MongoDB together
├── docker-compose.https.yml, Caddyfile   adds automatic HTTPS (needs a domain name)
├── AI_LOG.md              detailed Code0 usage log
└── README.md
```

### API endpoints

The full, interactive description is at `/docs` (https://gungun-tracker.duckdns.org/docs on the live demo).

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | no | Create an account |
| POST | `/api/auth/login` | no | Log in, returns a token |
| GET | `/api/auth/me` | yes | Current user |
| POST | `/api/logs` | yes | Create a session |
| GET | `/api/logs` | yes | List sessions (`sport`, `from`, `to`, `page`, `limit`) |
| GET / PUT / DELETE | `/api/logs/:id` | yes | Read, update, delete one session |
| GET | `/api/summary` | yes | Rolling and EWMA ratios, status, last 28 days |
| GET | `/api/summary/weekly?weeks=8` | yes | Total load per 7-day block |
| GET | `/health`, `/ready` | no | Liveness and readiness (database connected) |
| GET | `/docs` | no | Interactive API documentation |

## Deployment on AWS

The live demo runs on a single AWS EC2 instance using the same `docker-compose.yml` as local development, plus an overlay file that adds HTTPS.

**What is running**

- EC2 instance: `t3.small`, Ubuntu Server 24.04 LTS, region `ap-south-1` (Mumbai), with an Elastic IP so the address stays fixed.
- Four containers on one Docker network: `caddy` (HTTPS and certificates), `client` (nginx serving the React build and proxying `/api` and `/docs`), `server` (Express) and `mongo` (MongoDB 7 with a named volume).
- Security group: only ports **80** (certificate checks and redirect to HTTPS) and **443** are open. The SSH rule is removed after setup, the API port is bound to the instance's own loopback address, and MongoDB is not published at all.
- Secrets live in a `.env` file on the server (never in the repository), and the JWT secret is a random 64-character value.
- The API trusts two proxy hops (`TRUST_PROXY=2`, Caddy then nginx) so the rate limiter sees real client addresses instead of container addresses.
- The domain is a free DuckDNS subdomain pointing at the Elastic IP.

**How it was deployed**

1. Created an AWS account on the free plan and added a zero-spend budget alert.
2. Launched the EC2 instance with a key pair and a security group allowing HTTP, HTTPS and (temporarily) SSH.
3. Attached an Elastic IP and enlarged the root volume to 20 GiB.
4. Installed Docker and the Compose plugin from Docker's official apt repository.
5. Cloned the repository, created `.env` from `.env.example` (random `JWT_SECRET`), and ran `docker compose up -d --build`.
6. Checked that the containers were healthy and loaded fictional demo data through the public API.
7. Pointed a free DuckDNS name at the Elastic IP, set `DOMAIN` in `.env`, and restarted with `docker-compose.https.yml` so Caddy obtains and renews the certificate automatically.
8. Removed the SSH rule.

**To update the running server:** open the SSH rule again, connect, run `git pull` and `docker compose -f docker-compose.yml -f docker-compose.https.yml up -d --build` in the project folder, then close the rule.

## Setup and installation (running it yourself)

### Prerequisites

- Node.js 20 or later (22 recommended) and npm
- A free MongoDB Atlas cluster (M0), or a local MongoDB
- Git
- Docker Desktop (optional, only for the Docker route below)

### 1. Clone

```bash
git clone https://github.com/Gungun123405/training-load-tracker.git
cd training-load-tracker
```

### 2. Database

In MongoDB Atlas, create a free cluster and a database user. Under **Network Access**, add your current IP address (or `0.0.0.0/0` for local testing; this is not recommended for production). Copy the connection string and add a database name, for example `/trainingtracker`, before the `?`.

If the server fails to start with "Could not connect to any servers", your IP is not on the Atlas allow list.

### 3. Server

```bash
cd server
npm install
cp .env.example .env      # on Windows: copy .env.example .env
```

Edit `server/.env`:

```
PORT=5000
MONGO_URI=mongodb+srv://USER:PASSWORD@CLUSTER.mongodb.net/trainingtracker
JWT_SECRET=replace_with_a_long_random_string
JWT_EXPIRES_IN=7d
```

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 4. Client

```bash
cd ../client
npm install
```

No client configuration is needed in development. Vite forwards `/api` requests to the server on port 5000. For a deployed API on a different address, set `VITE_API_URL` (see `client/.env.example`) and `CORS_ORIGIN` on the server.

## Running the application

Use two terminals.

```bash
# terminal 1
cd server
npm run dev        # API on http://localhost:5000

# terminal 2
cd client
npm run dev        # app on http://localhost:5173
```

Open http://localhost:5173, register an account, and add a few sessions on the Logs page. The dashboard fills in as you add data. The ratio only becomes a real status after 28 days of history, and until then it shows "Not enough data" with a progress bar. To see a populated dashboard quickly, log sessions with dates across the last five weeks.

### Run with Docker (alternative)

This starts MongoDB, the API and the web app together, with no Atlas account needed.

```bash
cp .env.example .env     # on Windows: copy .env.example .env, then set JWT_SECRET inside it
docker compose up --build
```

- Web app: http://localhost:8080 (nginx serves the React build and forwards `/api` and `/docs` to the server)
- API: http://localhost:5000 (reachable from your own machine only)
- MongoDB runs in its own container with a named volume, so data survives restarts. Stop with `docker compose down`; add `-v` to delete the data too.
- The Docker database starts empty, so register a new account there.
- The database container is not published to the host and has no authentication, which is fine for local use.

To add HTTPS on a server, set `DOMAIN` in `.env` to a domain name that points at it (and keep `CLIENT_PORT` at `8080` so Caddy can use ports 80 and 443), then start with both files:

```bash
docker compose -f docker-compose.yml -f docker-compose.https.yml up -d --build
```

## Testing

```bash
cd server
npm test        # unit tests and API tests

cd ../client
npm test        # component tests
```

- **Backend unit tests** for the ACWR and EWMA calculators, the date helpers and the rate limiter: equal days, spikes, rest days counted as zero, zero chronic load, insufficient history, status boundaries, a hand-calculated EWMA and a closed-form check, a hard day fading gradually instead of dropping out of the window, day arithmetic across month and leap-year boundaries, the same instant giving different dates in different time zones, and requests over the limit getting a 429.
- **Backend API tests** (Supertest with an in-memory MongoDB, so your real data is never touched): registration and login, validation failures, password limits, rejection of NoSQL-injection-style input, token tampering, ownership isolation (one user gets 404 for another user's log, which stays unchanged), and summary values checked against a hand calculation.
- **Frontend component tests** (Vitest and React Testing Library): the status card in each state, the log form (load preview, payload, server errors, edit mode), the login page, the error box, and the date and status helpers.

The first backend run downloads a MongoDB binary, so it can take a few minutes. The API tests pass `runtimeAdapters` when connecting, which works around a MongoDB driver 7.6 issue that appears under Jest.

### Continuous integration

A GitHub Actions workflow (`.github/workflows/ci.yml`) runs on every push to `main` and `tier2` and on pull requests to `main`:

1. **Server tests:** `npm ci` and `npm test` on Node 22 (the MongoDB binary used by the API tests is cached between runs).
2. **Client tests and build:** `npm ci`, `npm test` and `npm run build`.
3. **Docker Compose smoke test:** validates both compose files, builds the images, starts the whole stack, and checks that the web app loads, the API reports `ready`, `/docs` is reachable through nginx, and a protected route returns 401 without a token.

The pipeline runs the tests but does not deploy; deployment to the server is still done by hand.

### Manual test checklist

- [x] Register, log out, log in
- [x] Add, edit and delete a session
- [x] Validation errors shown for RPE above 10, a future date, and an unknown sport
- [x] A second user cannot see or change the first user's sessions
- [x] Filters and pagination on the Logs page
- [x] Dashboard values match a hand calculation (acute 214.29, chronic 153.39, rolling ratio 1.4 for the sample data)
- [x] Expired or invalid token logs the user out
- [x] The Docker Compose stack starts with every container healthy
- [x] The deployed app on EC2 serves the web app and the API docs
- [x] The live site is served over HTTPS with a valid certificate

## AI development experience: how I used Code0

I used the Code0 VS Code extension (running on the GitHub Copilot CLI) as a reviewer and a tutor, not as a code generator. For concepts I did not know, I asked it to explain, wrote the code myself, and then verified the result independently with my own tests or hand calculations. Where a suggestion did not reproduce, I said so and made no change, or made only a small defensive one. The full log, with my exact prompts and what I checked, is in [AI_LOG.md](AI_LOG.md).

I also used a general-purpose AI chat assistant for planning and for guidance while building. Every file in this repository is code I have read and can explain.

| # | Task | How Code0 helped | What I verified myself | Outcome |
|---|---|---|---|---|
| 1 | Review `db.js` and `server.js` for failure cases | It pointed out that `/health` returns OK even when MongoDB is down | Reasoned through the failure modes and tested the new route | Added a `/ready` endpoint and connection-event logging. I chose not to add startup retries or graceful shutdown for v1 |
| 2 | Security review of register and login | It flagged missing rate limiting and bcrypt's 72-byte password limit | Reproduced the 72-byte problem: registered with 72 "a" characters plus "X", then logged in with 72 "a" plus "Y" and it succeeded. Retested after the fix | Added a byte-length check to register and login, and later added the rate limiting it recommended |
| 3 | Review of the training log controller | It found no authorization holes and raised three low-severity input-handling points | Ran a two-user ownership test, then tested each finding. Two could not be reproduced as failures | Added body-shape validation and a bounded page parameter, and a UTC fallback for time zones, as defensive changes |
| 4 | Understand time zones in JavaScript | It explained `Intl.DateTimeFormat` with `timeZone`, the `en-CA` format and DST pitfalls | Formatted one instant in four zones in the Node console and confirmed an invalid zone throws | Time-zone-aware "today" and calendar-date arithmetic done in UTC |
| 5 | Understand MongoDB aggregation | It explained the pipeline stages and why `aggregate()` does not cast ids | Calculated the expected acute, chronic and ratio by hand and compared them with the API | Summary endpoints whose numbers match the hand calculation |

A sixth review, of the React client's API service and authentication context, is recorded in [AI_LOG.md](AI_LOG.md) (Entry 6).

## Design decisions

- **Calendar dates stored as `YYYY-MM-DD` strings,** not timestamps. Grouping by day is then always correct, whatever time zone the server runs in.
- **Both ratios are calculated on request,** not stored. They are derived data, and storing them would leave stale numbers after any edit or delete.
- **The EWMA starts from the average of the first week,** not from a single day, because one day's load is a poor starting value.
- **Not-found and not-yours both return 404,** so one user cannot discover another user's ids.
- **Writable fields are whitelisted,** which blocks mass assignment of fields like `user`.
- **The same vague message for a wrong email or a wrong password,** so the API does not reveal which emails have accounts.
- **Only the reverse proxy is public in the deployment.** The API and the database are not reachable from the internet, and nginx forwards only the allowed paths.

## Known limitations

- **It is a single-server deployment:** no load balancing or autoscaling, MongoDB runs in a container without authentication, and there are no managed backups or monitoring. If the instance is lost, the data is lost.
- **The rate limiter keeps its counters in memory,** so they reset when the server restarts and would not be shared across several server instances.
- **The demo runs on AWS free-plan credits** and will stop when they run out.
- **The JWT is stored in `localStorage`,** which is readable by injected scripts. httpOnly cookies would be safer.
- **Logging out in one browser tab does not update other open tabs.** Their next request fails and they are logged out then (found in the Code0 review of the client).
- **The client tests cover key components and pages,** not every screen, and there are no end-to-end browser tests.
- **The EWMA status uses bands calibrated for the rolling ratio** and is less reliable on short histories.
- **No refresh tokens, password reset or email verification.** Tokens simply expire after 7 days.
- **The time zone is detected once at registration** from the browser, and there is no settings page to change it yet.
- **ACWR is a contested heuristic.** The status bands are conventions, and the app is not medical advice.
- **The set of sports is fixed** (football, run, gym, other).
- **Integration tests use a driver workaround** (`runtimeAdapters`) because of a MongoDB driver 7.6 issue under Jest.
- **Deployment is manual:** CI runs the tests and a Docker smoke test, but a passing build does not update the server.

## Future work

- Automatic deployment to the server from CI after the tests pass
- A managed database with backups, and monitoring and alerts
- Weekly training monotony and strain
- Daily wellness check-ins (sleep, soreness) shown next to load
- Sport-specific fields (distance, pace)
- CSV import and export
- httpOnly cookie sessions and cross-tab session synchronisation
