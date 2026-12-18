# BriefReady Deployment Guide

This guide covers clean production deployment for **BriefReady** using:
- **Frontend:** Vercel (`client/`)
- **Backend:** Render (`server/`)
- **Database:** MongoDB Atlas *(optional — required only for cloud persistence; the app falls back to browser `localStorage` when MongoDB is unavailable)*

---

## 1. Repository Layout & Entry Points

- **Frontend Root:** `client/`
  - Entry HTML: `client/index.html` → `client/src/main.jsx`
  - Build command: `npm run build` (runs `vite build`)
  - Output directory: `client/dist`
  - SPA routing config: `client/vercel.json` (and root `vercel.json`)
- **Backend Root:** `server/`
  - Entry point: `server/src/index.js` (loads `server/src/app.js`)
  - Start command: `npm start` (runs `node src/index.js`)
  - Health-check endpoint: `GET /api/health`
  - Port binding: `process.env.PORT` (defaults to `5000` locally)
- **Node.js Compatibility:** Node **20 LTS** or **22 LTS** (`engines.node` is set to `^20.0.0 || >=22.0.0` in `package.json`, `client/package.json`, and `server/package.json`; Vite `6.4.6` requires `^18.0.0 || ^20.0.0 || >=22.0.0`, and the backend uses `fetch`, `AbortSignal.timeout`, and `node --test`).

> **Note on duplicate root files:** The repository currently contains duplicate root-level `src/`, `tests/`, `index.html`, and `vite.config.js` alongside `client/` and `server/`. Always target `client/` for Vercel and `server/` for Render so the active workspaces are built and started.

---

## 2. Backend Deployment on Render

Create a **Web Service** on Render connected to the GitHub repository (`krishnabagri-source/BriefReady`):

| Setting | Value |
| --- | --- |
| **Root Directory** | `server` |
| **Runtime / Environment** | `Node` |
| **Node Version** | `20` (or `22`) via Render `NODE_VERSION` env var if needed |
| **Build Command** | `npm install` |
| **Start Command** | `npm start` |
| **Health Check Path** | `/api/health` |

### Render Environment Variables (Names Only)

Configure these in **Render Dashboard → Environment**:

| Variable | Required | Purpose |
| --- | --- | --- |
| `NODE_ENV` | Recommended | Set to `production` |
| `CORS_ORIGIN` | **Required** | Comma-separated allowed frontend origins without trailing slashes (e.g., your production Vercel origin and optional wildcard preview pattern such as `https://your-app-*.vercel.app`). |
| `AI_PROVIDER` | **Required** for live AI | One of `openai`, `anthropic`, or `gemini` (defaults to `gemini` if unset). |
| `OPENAI_API_KEY` | Conditional | Required if `AI_PROVIDER=openai`. |
| `OPENAI_MODEL` | Optional | Defaults to `gpt-4o-mini`. |
| `ANTHROPIC_API_KEY` | Conditional | Required if `AI_PROVIDER=anthropic`. |
| `ANTHROPIC_MODEL` | Optional | Defaults to `claude-3-5-sonnet-latest`. |
| `GEMINI_API_KEY` | Conditional | Required if `AI_PROVIDER=gemini`. |
| `GEMINI_MODEL` | Optional | Defaults to `gemini-2.5-flash` (use an active model such as `gemini-2.5-flash` or `gemini-3-flash-preview`). |
| `MONGODB_URI` | Optional | MongoDB Atlas connection string. Leave unset (or omit) to run in stateless AI mode with browser `localStorage` fallback. |
| `PORT` | Auto-set by Render | Do not hardcode; Render injects `PORT` automatically and `server/src/config/env.js` reads `Number(process.env.PORT) || 5000`. |

> **Note:** If no valid API key is set for the selected `AI_PROVIDER`, the backend starts and responds `200 OK` on `/api/health` with `aiConfigured: false`, and AI endpoints return labeled demo output instead of calling an LLM.

---

## 3. MongoDB Atlas Setup (Optional — For Cloud Sync)

MongoDB is **not required** for `/api/health` or AI endpoints (`/api/briefs/analyze`, `/api/briefs/clarifications`, `/api/briefs/chat`). However, it **is required** for:
- `dbConnected: true` in `GET /api/health`
- Cloud CRUD endpoints (`/api/briefs`, `GET/POST/PUT/DELETE`)
- The frontend storage badge showing **`Saved to cloud`** instead of **`Saved on this device only`**

To enable cloud persistence:
1. Create a MongoDB Atlas project and cluster (M0 free tier works).
2. Create a database user with read/write access to your target database (e.g. `briefready`).
3. Under **Network Access**, allow connections from your Render service (Render outbound IPs, or `0.0.0.0/0` if dynamic IPs are used, paired with a strong database password).
4. Copy the Atlas SRV connection string (`mongodb+srv://...` specifying the database name and `retryWrites=true&w=majority`).
5. Set `MONGODB_URI` in **Render → Environment** and redeploy the backend.
6. Confirm `GET /api/health` returns `"dbConnected": true`.

---

## 4. Frontend Deployment on Vercel

Import the GitHub repository into Vercel and configure the project as follows:

### Recommended Configuration (`Root Directory = client`)

| Setting | Value |
| --- | --- |
| **Root Directory** | `client` |
| **Framework Preset** | `Vite` |
| **Install Command** | `npm install` |
| **Build Command** | `npm run build` |
| **Output Directory** | `dist` |
| **Node.js Version** | `20.x` or `22.x` |

*(Why `Root Directory = client` is recommended: it prevents Vercel from accidentally detecting the duplicate root-level `vite.config.js` / `index.html`, and directly uses `client/vercel.json` for SPA route rewrites.)*

### Alternative Configuration (`Root Directory = .`)

If Vercel's Root Directory must remain at `.` (repo root):
- **Build Command:** `npm run build --prefix client`
- **Output Directory:** `client/dist`
- **SPA Routing:** Handled by root `vercel.json`

### Vercel Environment Variables (Names Only)

Configure in **Vercel Dashboard → Project Settings → Environment Variables** (for Production and Preview as needed):

| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_API_BASE_URL` | **Required** | Full Render backend base URL ending in `/api` (no trailing slash), e.g. `https://<your-render-service>.onrender.com/api`. |

> **Important:** Vite embeds `VITE_*` variables at **build time**. Any change to `VITE_API_BASE_URL` in Vercel requires triggering a new Vercel deployment.

---

## 5. Local Testing Instructions

1. **Create local `.env` files from templates (never commit `.env` files):**
   - Copy `client/.env.example` to `client/.env` and ensure `VITE_API_BASE_URL=http://localhost:5000/api`.
   - Copy `server/.env.example` to `server/.env` and set `PORT`, `CORS_ORIGIN`, `AI_PROVIDER`, and your chosen AI API key (plus `MONGODB_URI` if testing MongoDB locally).
2. **Install dependencies:**
   ```bash
   npm run install:all
   ```
   *(Or install separately with `npm install --prefix client` and `npm install --prefix server`.)*
3. **Run backend tests:**
   ```bash
   npm test --prefix server
   ```
4. **Run frontend production build check:**
   ```bash
   npm run build --prefix client
   ```
5. **Run frontend and backend locally:**
   - Combined: `npm run dev` (from repo root)
   - Separately: `npm run dev:server` (port `5000`) and `npm run dev:client` (port `5173`)
6. **Verify local endpoints:**
   - `GET http://localhost:5000/api/health` returns `200 OK` with `"ok": true`.
   - Open `http://localhost:5173` and analyze a sample client request to confirm live backend connectivity.

---

## 6. Production Verification Checklist

Run these checks after deploying both Render and Vercel:

- [ ] **Backend direct health check:** `GET https://<render-url>/api/health` returns `HTTP 200` with `"ok": true`, expected `"aiProvider"`, `"aiConfigured": true`, and `"dbConnected": true` (if MongoDB Atlas is configured).
- [ ] **CORS preflight check:** Sending `OPTIONS https://<render-url>/api/health` with headers `Origin: https://<vercel-domain>`, `Access-Control-Request-Method: GET`, and `Access-Control-Request-Headers: content-type,x-device-id` returns `HTTP 204` with `Access-Control-Allow-Origin: https://<vercel-domain>`.
- [ ] **Frontend bundle API URL:** In browser DevTools → Network, requests target `https://<render-url>/api/...` (never `localhost:5000`).
- [ ] **No console/network errors:** Loading `/` and navigating to `/settings` → clicking **Check Cloud Sync** produces zero CORS or `4xx`/`5xx` network errors in DevTools.
- [ ] **End-to-end brief analysis:** Submitting a request on `/brief/new` returns a real AI analysis (no `"Backend API is offline—running local demo analysis."` banner).
- [ ] **Storage status:** Top bar/Settings show **`Saved to cloud`** when MongoDB Atlas is configured (or **`Saved on this device only`** intentionally when running stateless).
- [ ] **SPA route reload:** Refreshing `https://<vercel-domain>/settings` and `https://<vercel-domain>/briefs` returns `HTTP 200` and loads the React app (not a Vercel `404`).

---

## 7. Troubleshooting

- **`403 CORS_FORBIDDEN` or missing `Access-Control-Allow-Origin` in browser console:**
  - Verify `CORS_ORIGIN` on Render includes the exact Vercel origin (`https://...`, matching protocol and subdomain, no trailing slash).
  - If using Vercel preview/branch deployments, add a wildcard pattern (e.g. `https://<project>-*.vercel.app`) to `CORS_ORIGIN` on Render and redeploy.
- **UI shows `"Backend API is offline—running local demo analysis."`:**
  - Check DevTools Network/Console for blocked CORS preflight, DNS failure, or `VITE_API_BASE_URL` still pointing to `localhost:5000`.
  - Check if Render free-tier service was waking from sleep (Axios client timeout is `45000` ms). Retry once the Render instance is warm.
- **UI shows `"Saved on this device only"` even when `/api/health` returns `200 OK`:**
  - Inspect `/api/health` JSON: if `"dbConnected": false`, `MONGODB_URI` is missing, malformed, or blocked by MongoDB Atlas Network Access. `/api/briefs/*` CRUD endpoints return `503 DB_UNAVAILABLE` until MongoDB connects.
- **UI shows `"No LLM API key is configured on the server"`:**
  - Verify `AI_PROVIDER` on Render matches the API key variable you set (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, or `GEMINI_API_KEY`) and is not a placeholder value.
- **Direct navigation or refresh on `/settings` or `/briefs` returns Vercel `404`:**
  - Confirm `client/vercel.json` (or root `vercel.json`) is present in the deployed commit and Vercel's **Root Directory** matches the deployed config.
- **Protecting `.env` secrets in Git:**
  - `.gitignore` excludes `.env` and `.env.*` (except `.env.example`). If `.env` files were ever tracked previously, untrack them with `git rm --cached client/.env server/.env` and rotate any exposed credentials immediately.
