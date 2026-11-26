# FloodWatch – Flood Rescue Resource Optimization System
Built with React + Next.js (App Router).

## Run
```bash
npm install
npm run dev     # http://localhost:3000
```
## Setup for login + SOS
```bash
cp .env.example .env.local   # set AUTH_SECRET to a long random string
# RESPONDER_EMAILS=rescue@example.com  -> these accounts get the rescue-team view on /sos
```
Users and alerts are stored in `data/*.json` (created automatically, git-ignored).

## Structure
- `app/page.js` – landing page (server component)
- `app/dashboard/page.js` – dashboard page
- `app/how-it-works/page.js` – explanation of the algorithm
- `app/api/allocate/route.js` – API route that runs the optimizer
- `components/Optimizer.jsx` – React client component (useState, forms, fetch)
- `lib/allocate.js` – priority-weighted allocation algorithm
- `app/login/page.js` + `components/AuthForm.jsx` – login / register
- `app/sos/page.js` + `components/SosPanel.jsx` – SOS button, location sharing, alert list
- `app/api/auth/*` – register, login, logout routes
- `app/api/sos/route.js` – create (POST), list (GET), update status (PATCH) alerts
- `middleware.js` – redirects logged-out visitors from /dashboard and /sos to /login
- `lib/auth.js` – scrypt password hashing, signed session cookie
- `lib/db.js` – small JSON-file store (swap for a real DB in production)
