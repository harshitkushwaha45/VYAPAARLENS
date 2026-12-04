# VYAPAARLENS — REST API DOCUMENTATION

Base URL (Local): `http://localhost:4000/api`

## Authentication & Tenant Headers

- **Bearer Auth**: `Authorization: Bearer <accessToken>`
- **Tenant Scope**: `x-business-id: <businessId>` (optional if user has a default business; strictly validated against `BusinessMembership` on every tenant request).
- **Error Envelope**:
  ```json
  {
    "success": false,
    "error": {
      "code": "TENANT_ACCESS_DENIED",
      "message": "Human readable message"
    }
  }
  ```

---

## 1. Public Endpoints (`/api/public`)

| Method | Path | Description |
| :--- | :--- | :--- |
| `GET` | `/api/public/health` | Database connectivity & integration status (`ai`, `whatsapp`, `email`, `redisBullMq`, `storage`, `n8n`). |
| `POST` | `/api/public/leads` | Agency website Consultation / Product Demo / Contact lead capture. |
| `GET` | `/api/public/storefront/:slug` | Public Digital Storefront catalogue (only if `storefrontEnabled=true`; excludes private costs/margins). |
| `POST` | `/api/public/storefront/:slug/assistant` | Read-only AI Shopping Assistant querying real storefront products, variants, and stock. |

---

## 2. Authentication Endpoints (`/api/auth`)

| Method | Path | Description |
| :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Registers Owner `User`, creates `Business`, `BusinessMembership` (`BUSINESS_OWNER`), and 14-day `TRIAL` subscription. |
| `POST` | `/api/auth/login` | Email + password login; returns `accessToken`, `refreshToken`, memberships, and permissions. |
| `POST` | `/api/auth/refresh` | Issues new access and refresh tokens. |
| `POST` | `/api/auth/forgot-password` | Generates SHA-256 reset token and sends reset instructions (returns dev token only when `EMAIL_PROVIDER=simulated` in non-production). |
| `POST` | `/api/auth/reset-password` | Resets user password using valid token. |
| `GET` | `/api/auth/me` | Returns authenticated user, memberships, active business, permissions, and integration status. |
| `PATCH` | `/api/auth/preferences` | Updates UI language preference (`en` or `hi`). |
| `POST` | `/api/auth/logout` | Logs logout audit event. |

---

## 3. Business, Stores & Team Endpoints (`/api/business`)

Requires `Authorization` + `x-business-id`.

| Method | Path | Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/business` | Any member | Business profile, subscription, stores, and data readiness counts. |
| `PATCH` | `/api/business` | `business:manage` | Update business thresholds (`marginFloorPercent`, `slowMovingDays`, `deadStockDays`), storefront toggle, onboarding status. |
| `GET` | `/api/business/stores` | `stores:read` | List business outlets. |
| `POST` | `/api/business/stores` | `stores:write` | Add store (enforces subscription `maxStores`). |
| `PATCH` | `/api/business/stores/:storeId` | `stores:write` | Edit store details or toggle active status. |
| `GET` | `/api/business/team` | `team:manage` | List business members & roles. |
| `POST` | `/api/business/team` | `team:manage` | Create/invite team member with role (`BUSINESS_OWNER`, `STORE_MANAGER`, `STAFF_MEMBER`, `READ_ONLY_ANALYST`). |
| `PATCH` | `/api/business/team/:membershipId` | `team:manage` | Change role or deactivate member (prevents locking out sole owner). |
| `GET` / `POST` | `/api/business/support-tickets` | Any member | Create or view support tickets. |

---

## 4. Catalog & Inventory Endpoints (`/api/catalog`, `/api/inventory`)

| Method | Path | Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/catalog/products` | `products:read` | Search/filter products with variants and store stock totals. |
| `POST` | `/api/catalog/products` | `products:write` | Create product + initial variants + optional opening stock transactionally. |
| `PATCH` | `/api/catalog/products/:productId` | `products:write` | Update product details or activate/deactivate status. |
| `POST` | `/api/catalog/products/:productId/variants` | `products:write` | Add variant with independent SKU and optional opening stock. |
| `GET` | `/api/catalog/products/export/csv` | `products:read` | Download variant catalog CSV. |
| `GET` | `/api/inventory` | `inventory:read` | Store-wise inventory with purchase-cost & potential retail valuations and low-stock flags. |
| `GET` | `/api/inventory/movements` | `inventory:read` | Immutable stock movement audit ledger. |
| `POST` | `/api/inventory/adjust` | `inventory:write` | Transactional stock adjustment (`OPENING_STOCK`, `STOCK_RECEIVED`, `RETURN_IN`, `DAMAGED`, `ADJUSTMENT_ADD`, `ADJUSTMENT_SUB`). |
| `POST` | `/api/inventory/transfer` | `inventory:write` | Transactional inter-store transfer (`TRANSFER_OUT` + `TRANSFER_IN`). |

---

## 5. CSV / Excel Import Centre (`/api/imports`)

| Method | Path | Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/imports/templates/:importType` | `imports:read` | Download `.csv` or `.xlsx` template for `PRODUCTS`, `VARIANTS`, `INVENTORY`, `SALES`, `SALE_ITEMS`, `CUSTOMERS`. |
| `POST` | `/api/imports/inspect` | `imports:write` | Inspect uploaded CSV/Excel file, return headers, sample rows, duplicate file check, and suggested column mapping. |
| `POST` | `/api/imports/run` | `imports:write` | Validate (`dryRun=true`) or execute (`dryRun=false`) import with duplicate bill/SKU/price/quantity guards. |
| `GET` | `/api/imports` & `/api/imports/:jobId` | `imports:read` | List import history and inspect row-level `ImportError` records. |

---

## 6. Inventory Intelligence & Dead Stock Copilot (`/api/intelligence`)

| Method | Path | Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/intelligence/overview` | `analytics:read` | Slow-moving velocity, stock ageing buckets (distinguishing receipt date vs last sale), stock cover days, and valuation. |
| `GET` | `/api/intelligence/recommendations` | `analytics:read` | List generated Dead Stock Copilot recommendations. |
| `POST` | `/api/intelligence/recommendations/generate` | `analytics:read` | Generate margin-floor-safe recovery recommendations (`DISCOUNT`, `BUNDLE`, `INTER_STORE_TRANSFER`). |
| `POST` | `/api/intelligence/recommendations/:id/decision` | `deadstock:approve` | Owner approval/rejection with explicit margin-floor override check and optional price update. |

---

## 7. Sales, BI Dashboard, Exports & AI Insights (`/api/sales`, `/api/analytics`, `/api/ai`)

| Method | Path | Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` / `POST` | `/api/sales` | `sales:read` / `sales:write` | List invoices or record POS sale with atomic stock deduction and movement logging. |
| `GET` | `/api/analytics/dashboard` | `analytics:read` | Full KPIs, date presets (`today`, `yesterday`, `7d`, `30d`, `90d`, `custom`), charts, and financial definitions. |
| `GET` | `/api/analytics/export/csv` & `/pdf` | `reports:export` | Download CSV or PDF executive report and log `BusinessReport`. |
| `GET` | `/api/ai/history` | `ai:query` | AI provider status and past assistant insights. |
| `POST` | `/api/ai/query` | `ai:query` | Read-only bilingual (`en`/`hi`) query grounded strictly in authenticated business data. |

---

## 8. CRM, Campaigns & Platform Admin (`/api/crm`, `/api/campaigns`, `/api/admin`)

| Method | Path | Permission | Description |
| :--- | :--- | :--- | :--- |
| `GET` / `POST` | `/api/crm/customers` | `customers:read` / `write` | List transaction-segmented customers or create customer with consent. |
| `POST` | `/api/crm/customers/:id/consent` | `customers:write` | Record opt-in or immediate opt-out. |
| `GET` / `DELETE` | `/api/crm/customers/:id/export` / `:id` | `customers:read` / `write` | DPDP customer data export & PII anonymization. |
| `GET` / `POST` | `/api/campaigns` | `campaigns:read` / `draft` | List or draft segment campaign with consent check. |
| `POST` | `/api/campaigns/:id/approve` & `/send` | `campaigns:approve` | Owner approval and WhatsApp/Email dispatch (`SIMULATED` or `LIVE`). |
| `GET` / `PATCH` | `/api/admin/*` | `PLATFORM_ADMIN` | Platform overview, tenant activation/suspension, subscription updates, user activation, agency leads CRM, tickets, settings. |
