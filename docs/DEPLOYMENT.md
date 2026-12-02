# Deployment Guide — Task-Flow

This checklist walks through deploying **Task-Flow** across **Supabase** (PostgreSQL + Auth) and **Vercel** (two projects: Express Serverless Backend API + React SPA Frontend).

---

## 1. Supabase (Database & Authentication)

1. Confirm your initial Prisma migration has been applied to the production Supabase database:
   ```bash
   cd backend
   npx prisma migrate deploy
   ```
2. In **Supabase Dashboard -> Authentication -> URL Configuration**:
   - Set **Site URL** to your production Vercel frontend domain (e.g., `https://task-flow.vercel.app`).
   - Add **Redirect URLs**:
     - `https://task-flow.vercel.app/**`
     - `http://localhost:5173/**` (for local development)

---

## 2. Backend API (Vercel Express Backend)

[backend/vercel.json](../backend/vercel.json) builds TypeScript (`dist/app.js`) and [backend/app.mjs](../backend/app.mjs) exposes the compiled Express application for Vercel without re-typechecking raw `.ts` source under different compiler defaults.

1. Create a new project in **Vercel** connected to your GitHub repository.
2. Set **Root Directory** to `backend`.
3. Confirm settings (auto-picked up from [backend/vercel.json](../backend/vercel.json)):
   - **Framework Preset:** Express
   - **Build Command:** `npx prisma generate && npm run build`
4. Configure **Environment Variables** in this backend Vercel project:
   - `NODE_ENV=production`
   - `ALLOWED_ORIGINS=https://your-frontend-domain.vercel.app`
   - `DATABASE_URL=<supabase-transaction-pooler-connection-string>` (port `6543` with `?pgbouncer=true`)
   - `DIRECT_URL=<supabase-direct-connection-string>`
   - `SUPABASE_URL=https://<your-ref>.supabase.co`
   - `SUPABASE_JWT_SECRET=<your-supabase-jwt-secret>`
   - `GEMINI_API_KEY=<your-gemini-api-key>` *(optional)*
   - `GEMINI_MODEL=gemini-flash-lite-latest`
5. Deploy and verify the health endpoint:
   ```bash
   curl https://your-backend-domain.vercel.app/api/v1/health
   ```
   Expected response: `{"success":true,"data":{"status":"ok","database":"connected","timestamp":"..."}}`.

---

## 3. Frontend SPA (Vercel)

[frontend/vercel.json](../frontend/vercel.json) provides the SPA rewrite rule so direct navigation or refreshes on `/`, `/tasks`, `/time-logs`, `/analytics`, `/settings`, `/login`, and `/signup` load cleanly.

1. Create a second project in **Vercel** connected to the same GitHub repository.
2. Set **Root Directory** to `frontend`.
3. Confirm Vite defaults:
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Configure **Environment Variables** in this frontend Vercel project:
   - `VITE_API_URL=https://your-backend-domain.vercel.app/api/v1`
   - `VITE_SUPABASE_URL=https://<your-ref>.supabase.co`
   - `VITE_SUPABASE_ANON_KEY=<your-supabase-anon-key>`
5. Deploy, then copy the live frontend Vercel URL into `ALLOWED_ORIGINS` on the backend Vercel project (redeploy backend if updated) and into `Site URL` / `Redirect URLs` in Supabase Auth.

---

## 4. Production Smoke Test Checklist

1. Open the Vercel frontend URL and verify `/` and `/login` render cleanly.
2. Sign up / log in with a test account and verify `GET /api/v1/users/me` returns `200` (no CORS errors).
3. Create a task (test **Refine with AI** if `GEMINI_API_KEY` is configured).
4. Click **Start** on a task, hard-refresh the browser (`Ctrl+R`), and confirm the active timer bar keeps counting from server `startedAt`.
5. Click **Stop**, verify the entry appears under **Time Logs**, and check **Daily Dashboard** and **Analytics**.
6. Update `README.md` with your live Vercel demo URL (and optional reviewer credentials if desired).
