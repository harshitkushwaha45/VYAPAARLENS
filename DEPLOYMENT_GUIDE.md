# VYAPAARLENS — PRODUCTION DEPLOYMENT GUIDE

Target stack:
- **PostgreSQL**: Supabase or Neon (Managed PostgreSQL)
- **Backend API (`apps/api`)**: Render (Web Service)
- **Agency Website (`apps/agency`)**: Vercel
- **Retail SaaS App (`apps/retail`)**: Vercel

---

## 1. Managed PostgreSQL (Neon or Supabase)

1. Create a PostgreSQL database in Neon or Supabase.
2. Copy the PostgreSQL connection string (`postgresql://USER:PASSWORD@HOST:5432/vyapaarlens?sslmode=require`).
3. Run schema push and initial system seed (roles, templates, platform admin) against the production database:
   ```bash
   DATABASE_URL="<PROD_URL>" npx prisma db push --schema=apps/api/prisma/schema.prisma
   DATABASE_URL="<PROD_URL>" npm run db:seed
   ```
   *(Review `apps/api/prisma/seed.ts` before running in production if you do not want `[DEMO]` sample tenants seeded into production.)*

---

## 2. Backend API on Render (`apps/api`)

A blueprint file `render.yaml` is included at the repository root.

1. Connect the Git repository to Render as a **Web Service** (or Blueprint).
2. Root directory: `.` (monorepo root so `@vyapaarlens/shared` resolves cleanly).
3. Build command:
   ```bash
   npm install && npm --workspace=@vyapaarlens/shared run build && npx prisma generate --schema=apps/api/prisma/schema.prisma && npm --workspace=@vyapaarlens/api run build
   ```
4. Start command:
   ```bash
   npx prisma db push --schema=apps/api/prisma/schema.prisma && npm --workspace=@vyapaarlens/api run start
   ```
5. Health Check Path: `/api/public/health`
6. Set Environment Variables on Render:
   - `NODE_ENV=production`
   - `DATABASE_URL=<Neon or Supabase URL>`
   - `JWT_ACCESS_SECRET=<64-char random secret>`
   - `JWT_REFRESH_SECRET=<64-char random secret>`
   - `PLATFORM_ADMIN_EMAIL=<your admin email>`
   - `PLATFORM_ADMIN_PASSWORD=<strong admin password>`
   - `AGENCY_APP_URL=https://vyapaarlens.in`
   - `RETAIL_APP_URL=https://app.vyapaarlens.in`
   - `CORS_ORIGINS=https://vyapaarlens.in,https://www.vyapaarlens.in,https://app.vyapaarlens.in`
   - Optional integrations: `REDIS_URL`, `ENABLE_BULLMQ`, `AI_DEFAULT_PROVIDER`, `OPENAI_API_KEY`, `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `WHATSAPP_PROVIDER`, `WHATSAPP_CLOUD_API_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `EMAIL_PROVIDER`, `RESEND_API_KEY`, `EMAIL_FROM`, `N8N_WEBHOOK_BASE_URL`.

---

## 3. Agency Website on Vercel (`apps/agency`)

1. Import the repository into Vercel as Project 1 (e.g., `vyapaarlens-agency`).
2. Set **Root Directory** to `apps/agency` (or configure monorepo build command from root: `npm --workspace=@vyapaarlens/shared run build && npm --workspace=@vyapaarlens/agency run build`, output directory `dist`).
3. `apps/agency/vercel.json` handles SPA client-side routing rewrites automatically.
4. Set Environment Variables in Vercel:
   - `VITE_API_BASE_URL=https://<your-render-api>.onrender.com/api`
   - `VITE_RETAIL_URL=https://app.vyapaarlens.in`

---

## 4. Retail SaaS App on Vercel (`apps/retail`)

1. Import the same repository into Vercel as Project 2 (e.g., `vyapaarlens-retail`).
2. Set **Root Directory** to `apps/retail` (build from monorepo root if needed: `npm --workspace=@vyapaarlens/shared run build && npm --workspace=@vyapaarlens/retail run build`, output directory `dist`).
3. `apps/retail/vercel.json` handles SPA rewrites including `/s/:slug` storefronts and `/admin`.
4. Set Environment Variables in Vercel:
   - `VITE_API_BASE_URL=https://<your-render-api>.onrender.com/api`
   - `VITE_AGENCY_URL=https://vyapaarlens.in`

---

## 5. Production Readiness Checklist

- Verify `/api/public/health` returns `200 OK` and `database.connected: true`.
- Confirm `NODE_ENV=production` is set so simulated password-reset tokens are never returned in API JSON responses.
- Verify CORS origins only include your exact production domains.
- Change the default Platform Admin password immediately after first login.
