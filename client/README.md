# Client (React + Vite)

The web interface for the Training Load Tracker.

## Run

```bash
npm install
npm run dev
```

Open http://localhost:5173. The API server must be running on port 5000
(`cd ../server && npm run dev`). In development, Vite forwards `/api` requests to it.

## Structure

- `src/services/api.js`: every call to the server, with token handling and error handling
- `src/context/AuthContext.jsx`: who is logged in
- `src/pages/`: Login, Register, Dashboard, Logs
- `src/components/`: forms, lists, status card and charts
- `src/utils/format.js`: time zone and status helpers

## Production

Set `VITE_API_URL` (see `.env.example`) to the deployed API address, then `npm run build`.

## Limitations 

The React client has no automated tests; it was tested manually.
