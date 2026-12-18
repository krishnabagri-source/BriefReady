# BriefReady — Plan Better. Build Smarter.

> **Philosophy:** *Clarity before code.*

BriefReady turns vague client project messages into clear, structured, human-reviewed project briefs—preserving the client's original wording verbatim, exposing hidden requirements, dependencies, ambiguities, and scope conflicts, guiding interactive clarification via Q&A cards and an AI Clarification Assistant chat, and never auto-assuming missing answers.

---

## Key Capabilities

1. **Landing Page & Workspace Routing (`/` → `/dashboard`)**
   - Standalone landing page (`/`) introducing BriefReady, its zero-auto-assumptions guarantee, and quick CTAs into the workspace (`/dashboard`), brief creation (`/brief/new`), or sample e-commerce walkthrough (`/brief/new?sample=1`).
2. **Enhanced AI Requirement Analysis (`/brief/:id/analyze`)**
   - Separates **Confirmed** requirements (with verbatim `sourceQuote` validation), **Unclear** wording, and **Missing** details.
   - Surfaces **Hidden Requirements**, **Dependencies**, **Scope Warnings**, and **Assumptions Flagged for Human Review** (`needsHumanReview: true`, never auto-confirmed).
   - Evaluates a transparent 7-category completeness score (Goal, Scope, Features, Timeline, Budget, Content Ownership, Acceptance Criteria).
3. **Interactive Clarification Q&A & AI Chatbot (`/brief/:id/clarify`)**
   - Quick-select chips, custom client answers, and explicit `Mark as Pending` controls.
   - **AI Clarification Assistant Chat** (`POST /api/briefs/chat`): explains ambiguities, suggests follow-up questions, and stages proposed updates from user replies with explicit **Approve & Apply to Brief** / **Keep Pending** confirmation.
4. **Deliverables Checklist, Revision History & 14-Section Export (`/brief/:id/checklist`, `/brief/:id/export`)**
   - Approves/dismisses AI-suggested deliverables separately from confirmed deliverables, supports drag/keyboard reordering, tracks **Revision History** (`revisions`), and exports plain text, Markdown, print view, or A4 PDF (`jspdf`).
5. **Cloud Persistence with Graceful Local Fallback (`/briefs`, `/history`, `/settings`)**
   - Persists briefs, clarification answers, and revision history to MongoDB via `X-Device-Id` browser isolation when `MONGODB_URI` is connected, and automatically falls back to browser `localStorage` when MongoDB is unconfigured or offline.

---

## Project Structure

```text
BriefReady/
  package.json               # Root scripts (delegates to client/ and server/)
  vercel.json                # Root Vercel SPA rewrite config
  DEPLOYMENT_GUIDE.md        # Step-by-step Render, Vercel, and MongoDB Atlas guide
  client/                    # Frontend workspace (React 18 + Vite 6)
    .env.example             # Frontend env template (VITE_API_BASE_URL)
    vercel.json              # Vercel SPA fallback rewrite (/(.*) -> /index.html)
    package.json
    vite.config.js
    src/
      components/            # Sidebar, TopBar, StickyStepper, ClarificationChat, etc.
      context/               # BriefContext & ThemeContext
      data/                  # Sample e-commerce request & analysis
      layouts/               # AppLayout shell
      pages/                 # LandingPage, DashboardPage, InputPage, AnalyzePage, ClarifyPage, ChecklistPage, ExportPage, BriefsListPage, SettingsPage
      services/              # apiClient.js (Axios + URL normalization) & storageAdapter.js
      utils/                 # deviceId, pdfExporter, vagueTerms & offline fallback
  server/                    # Backend workspace (Node.js + Express + Mongoose)
    .env.example             # Backend env template
    package.json
    src/
      app.js                 # Express app, Helmet, CORS, rate limiting, routes
      index.js               # Server startup & DB initialization
      config/                # env.js (CORS & env parsing), db.js, logger.js
      controllers/           # briefController.js (/api/health & /api/briefs/*)
      middleware/            # deviceId, errorHandler, rateLimiter, sanitize
      models/                # Brief.js (Mongoose schema incl. revisions)
      prompts/               # systemPrompts.js
      routes/                # briefRoutes.js
      schemas/               # analysisSchema.js (Ajv validation & normalization)
      services/ai/           # aiService.js & demoFallback.js
      validators/            # briefValidators.js (Zod)
    tests/                   # Node test runner suites (cors, security/schema, Round 2)
```

*(Note: Legacy root-level `src/`, `tests/`, `index.html`, and `vite.config.js` remain untouched from the initial phase; active frontend and backend builds run from `client/` and `server/`.)*

---

## Environment Variables

Copy the `.env.example` templates locally (never commit `.env` files):

### Frontend (`client/.env.example`)
| Variable | Required | Description |
| --- | --- | --- |
| `VITE_API_BASE_URL` | Yes (production) | Full backend API base URL ending in `/api` (e.g., `http://localhost:5000/api` locally, or `https://<your-render-service>.onrender.com/api` in Vercel). |

### Backend (`server/.env.example`)
| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | Listening port (defaults to `5000`; injected automatically by Render). |
| `NODE_ENV` | Recommended | `development` locally, `production` on Render. |
| `CORS_ORIGIN` | Yes (production) | Comma-separated allowed frontend origins without trailing slashes (supports wildcard DNS-label patterns like `https://<your-app>-*.vercel.app`). |
| `MONGODB_URI` | Optional | MongoDB Atlas connection string. If omitted/offline, `/api/health`, `/api/briefs/analyze`, `/api/briefs/clarifications`, and `/api/briefs/chat` still work statelessly with `localStorage` persistence on the client. |
| `AI_PROVIDER` | Recommended | `gemini`, `openai`, or `anthropic` (defaults to `gemini`). |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | Conditional | Required if `AI_PROVIDER=gemini` (model defaults to `gemini-2.5-flash`, with automatic fallback if a model returns 400/404). |
| `OPENAI_API_KEY` / `OPENAI_MODEL` | Conditional | Required if `AI_PROVIDER=openai` (model defaults to `gpt-4o-mini`). |
| `ANTHROPIC_API_KEY` / `ANTHROPIC_MODEL` | Conditional | Required if `AI_PROVIDER=anthropic` (model defaults to `claude-3-5-sonnet-latest`). |

---

## Running Locally

Requires **Node.js 20 LTS** or **22 LTS** (`engines.node`: `^20.0.0 || >=22.0.0`).

1. **Install dependencies:**
   ```bash
   npm ci --prefix client
   npm ci --prefix server
   ```
   *(Or `npm run install:all` from the repository root.)*

2. **Create local `.env` files:**
   - Copy `client/.env.example` to `client/.env`.
   - Copy `server/.env.example` to `server/.env` and set your AI key (or leave placeholders to test in labeled Demo mode).

3. **Run backend and frontend:**
   ```bash
   npm run dev:server   # Starts Express API on http://localhost:5000
   npm run dev:client   # Starts Vite dev server on http://localhost:5173
   ```
   *(Or run both together with `npm run dev` if root `node_modules` are installed.)*

4. **Run tests and production build:**
   ```bash
   npm test --prefix server
   npm run build --prefix client
   ```

---

## Deployment Summary (Render + Vercel)

- **Backend (Render Web Service):**
  - **Root Directory:** `server`
  - **Build Command:** `npm ci` (or `npm install`)
  - **Start Command:** `npm start`
  - **Health Check Path:** `/api/health`
  - **Environment Variables:** Set `NODE_ENV=production`, `CORS_ORIGIN` (your exact Vercel origin + optional `https://<app>-*.vercel.app`), `AI_PROVIDER` + matching API key, and optionally `MONGODB_URI`.
- **Frontend (Vercel):**
  - **Root Directory:** `client` (uses `client/vercel.json` for SPA route rewrites)
  - **Build Command:** `npm run build`
  - **Output Directory:** `dist`
  - **Environment Variables:** Set `VITE_API_BASE_URL=https://<your-render-service>.onrender.com/api` and redeploy so Vite embeds it at build time.

See [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) for the complete verification checklist and troubleshooting steps.

---

## Implementation Status & Disclosure Notes

- **Implemented & Verified in Codebase:**
  - Landing Page (`/`), Workspace Dashboard (`/dashboard`), 5-step Brief flow, Enhanced AI Intelligence (`hiddenRequirements`, `dependencies`, `assumptions`), AI Clarification Chat (`POST /api/briefs/chat` with explicit user approval), Deliverables Checklist, Revision History, 14-section PDF/Markdown/text export, CORS/env hardening, and `localStorage` fallback.
- **External / Dashboard Dependencies (Not Provisioned Inside Repository):**
  - Live **MongoDB Atlas** cloud persistence (`"Saved to cloud"`) requires configuring `MONGODB_URI` in Render; without it, the backend runs in stateless AI mode (`dbConnected: false`) and the frontend displays `"Saved on this device only"`.
  - Live **LLM responses** require a valid `GEMINI_API_KEY`, `OPENAI_API_KEY`, or `ANTHROPIC_API_KEY` configured on Render; without one, the backend returns labeled deterministic demo data (`isDemo: true`).
  - **Vercel & Render production synchronization** requires setting `VITE_API_BASE_URL` on Vercel to your active Render backend URL (e.g., `https://<your-render-service>.onrender.com/api`) and setting `CORS_ORIGIN` on Render to your deployed Vercel origin, then redeploying both services.
