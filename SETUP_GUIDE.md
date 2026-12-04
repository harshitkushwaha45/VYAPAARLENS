# VYAPAARLENS — LOCAL SETUP GUIDE

## Prerequisites

- **Node.js**: v20+ (verified on v24.12.0)
- **npm**: v10+ (verified on v11.6.2)
- **PostgreSQL**: Either an external PostgreSQL 15/16/17 server OR the built-in local PostgreSQL runner (`npm run db:local` powered by `embedded-postgres`).

---

## Step 1: Environment Configuration

1. Copy `.env.example` to `.env` at the repository root:
   ```bash
   cp .env.example .env
   ```
2. Update `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` with strong random strings.
3. Keep `DATABASE_URL` pointing to `postgresql://postgres:vyapaarlens_dev@127.0.0.1:5433/vyapaarlens` if using `npm run db:local`, or set your own PostgreSQL connection URI.

---

## Step 2: Install Dependencies & Build Shared Library

```bash
npm install
npm --workspace=@vyapaarlens/shared run build
```

---

## Step 3: Start PostgreSQL, Push Schema & Seed Data

In Terminal 1 (leave running if using local embedded Postgres):
```bash
npm run db:local
```

In Terminal 2:
```bash
npx prisma generate --schema=apps/api/prisma/schema.prisma
npx prisma db push --schema=apps/api/prisma/schema.prisma
npm run db:seed
```

### Seeded Accounts Created by `npm run db:seed`

> **Note**: Demonstration businesses are strictly flagged `isDemo: true` and are completely isolated from newly registered real customer accounts.

- **Platform Admin**: `admin@vyapaarlens.in` / `ChangeMe!Admin123` (or value in `.env`)
- **Demo Business A (Clothing)**: `demo.clothing@vyapaarlens.in` / `DemoRetail!2026`
- **Demo Business B (Footwear)**: `demo.footwear@vyapaarlens.in` / `DemoFootwear!2026`

---

## Step 4: Run Applications

Run everything together:
```bash
npm run dev
```

Or run individually:
- Backend API (`:4000`): `npm run dev:api`
- Agency Website (`:5173`): `npm run dev:agency`
- Retail SaaS App (`:5174`): `npm run dev:retail`

---

## Step 5: Optional External Integrations

### AI Providers (Optional)
Set `AI_DEFAULT_PROVIDER` to `openai`, `gemini`, or `anthropic` and supply the matching API key (`OPENAI_API_KEY`, `GEMINI_API_KEY`, or `ANTHROPIC_API_KEY`). If unset (`none`), the AI Business Insights Assistant runs 100% locally via verified backend analytics in English & Hindi.

### Official WhatsApp Business Cloud API (Optional)
Set `WHATSAPP_PROVIDER=whatsapp_cloud` along with `WHATSAPP_CLOUD_API_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID` from Meta Business Manager. Without these credentials, campaigns run safely in `SIMULATED` mode.

### Email via Resend (Optional)
Set `EMAIL_PROVIDER=resend`, `RESEND_API_KEY`, and `EMAIL_FROM`. Without credentials, password resets and email campaigns run in `SIMULATED` mode.

---

## Step 6: Run Verification Tests & Production Build

```bash
npm run build
npm test
```
