# Training Load Tracker

A MERN web app for logging training sessions and keeping an eye on how quickly your workload is changing. Each session gets a load score, and the dashboard compares your last 7 days with your last 28 days using the acute:chronic workload ratio (ACWR).

Built as the practical challenge for the Frigga Cloud Labs Software Developer Intern application.

- Repository: https://github.com/Gungun123405/training-load-tracker
- Demo video: https://drive.google.com/file/d/1pS8oLLea7WtXtRiXP3aflSl8S1cKq_v-/view?usp=sharing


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
- Dashboard with acute load, chronic load, the ratio, a status label (low, optimal, caution, high), a 28-day progress indicator, and weekly and daily load charts.
- Every user sees only their own data.
- Time-zone aware: each user's time zone is detected at registration, so "today" and "the last 7 days" mean the right thing for them.
- Input validation on the client, in the controllers and in the database schema, with one consistent JSON error format.

## Technologies

| Layer | Technology |
|---|---|
| Database | MongoDB (Atlas) with Mongoose |
| Backend | Node.js, Express 5 |
| Frontend | React 18, Vite, React Router, Recharts |
| Auth | bcryptjs, jsonwebtoken |
| Testing | Jest, Supertest, mongodb-memory-server |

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

## Application architecture

```
Browser (React)  ──►  Express API  ──►  MongoDB
pages, forms,         routes, auth,      users and
charts                validation,        training logs
                      ACWR maths
```

A request to add a session travels like this:

1. The React form calls the API through `client/src/services/api.js`, which attaches the JWT.
2. `middleware/auth.js` verifies the token and loads the user into `req.user`.
3. `logController.js` whitelists the allowed fields, checks the date against the user's own "today", and saves the log with the user's id.
4. Any error is thrown as an `AppError` or a library error and caught by the central `errorHandler`, which returns `{ message, details }`.

The summary endpoint uses a MongoDB aggregation (`$match`, `$group`, `$sum`, `$multiply`, `$sort`, `$project`) to total load per day. A separate pure function, `utils/acwr.js`, fills in rest days and computes the ratio, so the maths is unit-tested without a database.

### Project structure

```
training-load-tracker/
├── client/
│   └── src/
│       ├── pages/         Login, Register, Dashboard, Logs
│       ├── components/    LogForm, LogList, StatusCard, LoadCharts, Navbar
│       ├── context/       AuthContext
│       ├── services/      api.js (all server calls)
│       └── utils/
├── server/
│   ├── config/            database connection
│   ├── models/            User, TrainingLog
│   ├── routes/            auth, logs, summary
│   ├── controllers/       auth, logs, summary
│   ├── middleware/        auth (protect), errorHandler
│   ├── utils/             acwr.js, dates.js, AppError, generateToken
│   └── tests/             unit tests and API tests
├── docs/screenshots/      images used in this README
├── AI_LOG.md              detailed Code0 usage log
└── README.md
```

### API endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | no | Create an account |
| POST | `/api/auth/login` | no | Log in, returns a token |
| GET | `/api/auth/me` | yes | Current user |
| POST | `/api/logs` | yes | Create a session |
| GET | `/api/logs` | yes | List sessions (`sport`, `from`, `to`, `page`, `limit`) |
| GET / PUT / DELETE | `/api/logs/:id` | yes | Read, update, delete one session |
| GET | `/api/summary` | yes | Acute, chronic, ratio, status, last 28 days |
| GET | `/api/summary/weekly?weeks=8` | yes | Total load per 7-day block |
| GET | `/health`, `/ready` | no | Liveness and readiness (database connected) |

## Setup and installation

### Prerequisites

- Node.js 20 or later (22 recommended) and npm
- A free MongoDB Atlas cluster (M0), or a local MongoDB
- Git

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

No client configuration is needed in development. Vite forwards `/api` requests to the server on port 5000. For a deployed API, set `VITE_API_URL` (see `client/.env.example`).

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

## Testing

```bash
cd server
npm test
```

The suite has two parts:

- **Unit tests** for the ACWR calculator and date helpers: equal days, spikes, rest days counted as zero, zero chronic load, insufficient history, status boundaries, day arithmetic across month and leap-year boundaries, and the same instant giving different dates in different time zones.
- **API tests** (Supertest with an in-memory MongoDB, so your real data is never touched): registration and login, validation failures, password limits, rejection of NoSQL-injection-style input, token tampering, ownership isolation (one user gets 404 for another user's log, which stays unchanged), and summary values checked against a hand calculation.

The first run downloads a MongoDB binary, so it can take a few minutes. The API tests pass `runtimeAdapters` when connecting, which works around a MongoDB driver 7.6 issue that appears under Jest.

The React client has no automated tests; it was tested manually using the checklist below.

### Manual test checklist

- [x] Register, log out, log in
- [x] Add, edit and delete a session
- [x] Validation errors shown for RPE above 10, a future date, and an unknown sport
- [x] A second user cannot see or change the first user's sessions
- [x] Filters and pagination on the Logs page
- [x] Dashboard values match a hand calculation (acute 214.29, chronic 153.39, ratio 1.4 for the sample data)
- [x] Expired or invalid token logs the user out

## AI development experience: how I used Code0

I used the Code0 VS Code extension (running on the GitHub Copilot CLI) as a reviewer and a tutor, not as a code generator. For concepts I did not know, I asked it to explain, wrote the code myself, and then verified the result independently with my own tests or hand calculations. Where a suggestion did not reproduce, I said so and made no change, or made only a small defensive one. The full log, with my exact prompts and what I checked, is in [AI_LOG.md](AI_LOG.md).

I also used a general-purpose AI chat assistant for planning and for guidance while building. Every file in this repository is code I have read and can explain.

| # | Task | How Code0 helped | What I verified myself | Outcome |
|---|---|---|---|---|
| 1 | Review `db.js` and `server.js` for failure cases | It pointed out that `/health` returns OK even when MongoDB is down | Reasoned through the failure modes and tested the new route | Added a `/ready` endpoint and connection-event logging. I chose not to add startup retries or graceful shutdown for v1 |
| 2 | Security review of register and login | It flagged missing rate limiting and bcrypt's 72-byte password limit | Reproduced the 72-byte problem: registered with 72 "a" characters plus "X", then logged in with 72 "a" plus "Y" and it succeeded. Retested after the fix | Added a byte-length check to register and login. Rate limiting deferred and listed below |
| 3 | Review of the training log controller | It found no authorization holes and raised three low-severity input-handling points | Ran a two-user ownership test, then tested each finding. Two could not be reproduced as failures | Added body-shape validation and a bounded page parameter, and a UTC fallback for time zones, as defensive changes |
| 4 | Understand time zones in JavaScript | It explained `Intl.DateTimeFormat` with `timeZone`, the `en-CA` format and DST pitfalls | Formatted one instant in four zones in the Node console and confirmed an invalid zone throws | Time-zone-aware "today" and calendar-date arithmetic done in UTC |
| 5 | Understand MongoDB aggregation | It explained the pipeline stages and why `aggregate()` does not cast ids | Calculated the expected acute, chronic and ratio by hand and compared them with the API | Summary endpoints whose numbers match the hand calculation |

A sixth review, of the React client's API service and authentication context, is recorded in [AI_LOG.md](AI_LOG.md) (Entry 6).

## Design decisions

- **Calendar dates stored as `YYYY-MM-DD` strings,** not timestamps. Grouping by day is then always correct, whatever time zone the server runs in.
- **ACWR is calculated on request,** not stored. It is derived data, and storing it would leave stale numbers after any edit or delete.
- **Not-found and not-yours both return 404,** so one user cannot discover another user's ids.
- **Writable fields are whitelisted,** which blocks mass assignment of fields like `user`.
- **The same vague message for a wrong email or a wrong password,** so the API does not reveal which emails have accounts.

## Known limitations

- **No rate limiting** on the auth endpoints (found in my Code0 security review and deferred). Behind a proxy, `trust proxy` would also need configuring.
- **The JWT is stored in `localStorage`,** which is readable by injected scripts. httpOnly cookies would be safer.
- **Logging out in one browser tab does not update other open tabs.** Their next request fails and they are logged out then (found in the Code0 review of the client).
- **No automated tests for the React client;** it was tested manually.
- **No refresh tokens, password reset or email verification.** Tokens simply expire after 7 days.
- **The time zone is detected once at registration** from the browser, and there is no settings page to change it yet.
- **ACWR is a contested heuristic.** The status bands are conventions, and the app is not medical advice.
- **The set of sports is fixed** (football, run, gym, other).
- **Integration tests use a driver workaround** (`runtimeAdapters`) because of a MongoDB driver 7.6 issue under Jest.
- **No deployment, Docker setup or CI pipeline** in this version. Atlas must allow the server's IP address.

## Future work

- Exponentially weighted ACWR, which avoids the cliff when an old hard day leaves the window
- Weekly training monotony and strain
- Daily wellness check-ins (sleep, soreness) shown next to load
- Sport-specific fields (distance, pace)
- CSV import and export
- Dockerfile, GitHub Actions CI and a free-tier deployment
- Rate limiting and httpOnly cookie sessions
- Cross-tab session synchronisation using the browser `storage` event
