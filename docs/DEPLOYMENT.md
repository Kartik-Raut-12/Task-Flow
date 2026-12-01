# Deployment Guide — Task-Flow

This checklist walks through deploying **Task-Flow** across **Supabase** (PostgreSQL + Auth), **Render** (Express REST API), and **Vercel** (React SPA).

---

## 1. Supabase (Database & Authentication)

1. Confirm your initial Prisma migration has been applied to the production Supabase database:
   ```bash
   cd backend
   npx prisma migrate deploy
   ```
   *(When deploying via Render with `render.yaml`, `npx prisma migrate deploy` also runs automatically on boot.)*
2. In **Supabase Dashboard -> Authentication -> URL Configuration**:
   - Set **Site URL** to your production Vercel domain (e.g., `https://task-flow.vercel.app`).
   - Add **Redirect URLs**:
     - `https://task-flow.vercel.app/**`
     - `http://localhost:5173/**` (for local development)

---

## 2. Backend API (Render)

[render.yaml](../render.yaml) is pre-configured for the Express service (`rootDir: backend`).

1. Create a new **Blueprint** or **Web Service** in Render connected to your GitHub repository.
2. Confirm the build & start settings:
   - **Root Directory:** `backend`
   - **Build Command:** `npm ci && npx prisma generate && npm run build`
   - **Start Command:** `npx prisma migrate deploy && npm start`
   - **Health Check Path:** `/api/v1/health`
3. Configure **Environment Variables** in Render:
   - `NODE_ENV=production`
   - `ALLOWED_ORIGINS=https://your-vercel-domain.vercel.app`
   - `DATABASE_URL=<supabase-pooled-connection-string>`
   - `DIRECT_URL=<supabase-direct-connection-string>`
   - `SUPABASE_URL=https://<your-ref>.supabase.co`
   - `SUPABASE_JWT_SECRET=<your-supabase-jwt-secret>`
   - `GEMINI_API_KEY=<your-gemini-api-key>` *(optional)*
   - `GEMINI_MODEL=gemini-flash-lite-latest`
4. After deployment, verify:
   ```bash
   curl https://your-render-service.onrender.com/api/v1/health
   ```
   Expected response: `{"success":true,"data":{"status":"ok","database":"connected","timestamp":"..."}}`.

---

## 3. Frontend SPA (Vercel)

[frontend/vercel.json](../frontend/vercel.json) provides the SPA rewrite rule so direct navigation or refreshes on `/tasks`, `/time-logs`, `/analytics`, `/settings`, `/login`, and `/signup` load cleanly.

1. Import the GitHub repository in **Vercel**.
2. Set **Root Directory** to `frontend`.
3. Confirm Vite defaults:
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Configure **Environment Variables** in Vercel:
   - `VITE_API_URL=https://your-render-service.onrender.com/api/v1`
   - `VITE_SUPABASE_URL=https://<your-ref>.supabase.co`
   - `VITE_SUPABASE_ANON_KEY=<your-supabase-anon-key>`
5. Deploy, then copy the live Vercel URL back into `backend` `ALLOWED_ORIGINS` on Render and `Site URL` in Supabase Auth.

---

## 4. Production Smoke Test Checklist

1. Open the Vercel URL and verify `/login` renders cleanly.
2. Sign up / log in with a test account and verify `GET /api/v1/users/me` returns `200` (no CORS errors).
3. Create a task (test **Refine with AI** if `GEMINI_API_KEY` is configured).
4. Click **Start** on a task, hard-refresh the browser (`Ctrl+R`), and confirm the active timer bar keeps counting from server `startedAt`.
5. Click **Stop**, verify the entry appears under **Time Logs**, and check **Daily Dashboard** and **Analytics**.
6. Update `README.md` with your live Vercel demo URL (and optional reviewer credentials if desired).
