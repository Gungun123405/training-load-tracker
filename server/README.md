# Server (Express + MongoDB)

REST API for the Training Load Tracker. Full documentation is in the [root README](../README.md).

## Run

```bash
npm install
cp .env.example .env     # on Windows: copy .env.example .env, then fill in the values
npm run dev              # http://localhost:5000
npm test                 # unit and API tests (first run downloads a MongoDB binary)
```

Required variables (see `.env.example`): `PORT`, `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`.