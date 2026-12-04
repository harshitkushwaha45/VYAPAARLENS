# VYAPAARLENS
### *See Your Business. Grow Smarter.*

VyapaarLens is an AI Automation & Business Operations platform built to help traditional Indian retail businesses modernize operations, recover capital locked in slow-moving and dead stock, analyze multi-outlet sales, and run consent-verified customer engagement.

---

## Architecture: Two Connected Products

1. **Product A — VyapaarLens Agency Website (`apps/agency`, port `5173`)**
   - Public-facing commercial website with 11 pages: Homepage, About Us, Services (9 core services), Industry Solutions (7 verticals), VyapaarLens Retail showcase, How It Works, Pricing, Request a Demo / Free Consultation, Contact Us, Privacy Policy, and Terms & Conditions.
   - Connected directly to `POST /api/public/leads` for real lead & consultation capture.

2. **Product B — VyapaarLens Retail SaaS (`apps/retail`, port `5174`)**
   - Multi-tenant retail operations & business intelligence SaaS with strict tenant isolation and RBAC (`PLATFORM_ADMIN`, `BUSINESS_OWNER`, `STORE_MANAGER`, `STAFF_MEMBER`, `READ_ONLY_ANALYST`).
   - Includes Guided 7-Step Onboarding, BI Dashboard, Product & Variant Matrix, Transactional Inventory & Movement Ledger, CSV/Excel Import Centre, Inventory Intelligence & Dead Stock Recovery Copilot (with margin-floor safeguard & owner approval), Sales Analytics & CSV/PDF Reports, Bilingual EN/HI Read-Only AI Business Insights Assistant, Consent-First CRM & WhatsApp/Email Campaigns, Public Digital Storefront (`/s/:slug`), and Platform Administrator Console (`/admin`).

3. **Backend API (`apps/api`, port `4000`)**
   - Modular monolith built with Node.js, Express.js, TypeScript, Prisma ORM, and PostgreSQL.
   - Shared types, permissions, and INR formatting live in `packages/shared`.

---

## Quick Start (Local Development)

1. Copy `.env.example` to `.env` (already prepared if using local defaults):
   ```bash
   cp .env.example .env
   ```
2. Install dependencies and build shared package:
   ```bash
   npm install
   npm --workspace=@vyapaarlens/shared run build
   ```
3. Start PostgreSQL locally (runs PostgreSQL 16 on `127.0.0.1:5433`, storing data in `%LOCALAPPDATA%/vyapaarlens-pg` outside OneDrive):
   ```bash
   npm run db:local
   ```
4. Push Prisma schema and seed roles, platform admin, templates, and clearly marked `[DEMO]` businesses:
   ```bash
   npx prisma db push --schema=apps/api/prisma/schema.prisma
   npm run db:seed
   ```
5. Start API + Agency Website + Retail SaaS concurrently:
   ```bash
   npm run dev
   ```
   - Agency Website: `http://localhost:5173`
   - Retail SaaS App: `http://localhost:5174`
   - API Health Check: `http://localhost:4000/api/public/health`

6. Run End-to-End Acceptance Tests:
   ```bash
   npm test
   ```

---

## Documentation Index

- [SETUP_GUIDE.md](./SETUP_GUIDE.md) — Local environment, database, AI, and messaging setup
- [DATABASE_SCHEMA.md](./DATABASE_SCHEMA.md) — All 26+ PostgreSQL/Prisma entities, indexes, and tenant isolation model
- [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) — REST endpoints, headers, RBAC permissions, and error formats
- [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md) — Deploying Frontends to Vercel, Backend to Render, and PostgreSQL to Supabase/Neon
- [.env.example](./.env.example) — Complete environment variable reference

---

## Honest Integration Modes (No Fake Connections)

- **Core Calculations**: Inventory valuation, stock ageing, velocity, stock cover, gross profit/margin, and dead-stock candidate scoring execute deterministically in TypeScript/SQL without requiring any AI API keys.
- **AI Business Insights Assistant**: Supports OpenAI, Google Gemini, and Anthropic via `src/services/ai/aiProvider.ts`. When no API key is configured (`AI_DEFAULT_PROVIDER=none`), the platform uses its read-only bilingual (`en` / `hi`) deterministic backend analytics responder.
- **WhatsApp & Email Campaigns**: Uses official WhatsApp Business Cloud API and Resend adapters. Without live credentials, dispatches are explicitly executed and recorded as `SIMULATED`.
- **Background Jobs**: Supports BullMQ + Redis when `REDIS_URL` and `ENABLE_BULLMQ=true` are provided; otherwise uses an in-process fallback.
