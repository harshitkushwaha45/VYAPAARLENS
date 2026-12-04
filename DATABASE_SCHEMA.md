# VYAPAARLENS — DATABASE SCHEMA DOCUMENTATION

Database Engine: **PostgreSQL** via **Prisma ORM** (`apps/api/prisma/schema.prisma`).

## Multi-Tenant Isolation Model

Every tenant-owned operational entity carries a non-null `businessId` foreign key referencing `Business(id)` with `onDelete: Cascade` and composite indexes starting with `businessId`.

Request authorization middleware (`requireBusinessContext` in `apps/api/src/middleware/auth.ts`):
1. Validates the signed JWT access token (`requireAuth`).
2. Resolves `businessId` from `x-business-id` header or user's default membership.
3. Queries `BusinessMembership` for `(businessId, userId)` — rejects with `403 TENANT_ACCESS_DENIED` if the user does not hold an active membership.
4. Rejects access if `Business.status` is `SUSPENDED` or `DEACTIVATED`.

## Entities Implemented (26 Core Entities + Operational Extensions)

### Tenant, Authentication & RBAC
1. **`Business`**: Tenant root entity storing profile, category (`BusinessCategory`), `slug`, `status`, onboarding step/completion, storefront visibility, `marginFloorPercent`, `slowMovingDays`, `deadStockDays`, `isDemo` flag (strictly separates demo tenants from real customer accounts), and extensible `industryConfigJson`.
2. **`Store`**: Physical outlets/branches belonging to a `Business` (`@@unique([businessId, code])`).
3. **`User`**: Global identity record (`email`, `passwordHash`, `isPlatformAdmin`, `preferredLang`, `isActive`).
4. **`Role`**: Canonical RBAC definition (`PLATFORM_ADMIN`, `BUSINESS_OWNER`, `STORE_MANAGER`, `STAFF_MEMBER`, `READ_ONLY_ANALYST`) with `permissionsJson`.
5. **`BusinessMembership`**: Links `User` to `Business` and `Role` (`@@unique([businessId, userId])`).
- *Supporting*: **`PasswordResetToken`** (SHA-256 hashed single-use reset tokens with expiration).

### Catalog, Suppliers & Inventory Ledger
6. **`Category`**: Tenant-scoped product categories (`@@unique([businessId, slug])`).
7. **`Brand`**: Tenant-scoped brands (`@@unique([businessId, name])`).
8. **`Supplier`**: Tenant-scoped suppliers/vendors (`@@unique([businessId, name])`).
9. **`Product`**: Base product master with `sku`, `barcode`, `purchaseCost`, `sellingPrice`, `mrp`, `season`, `status`, and extensible `industryAttributes`.
10. **`ProductVariant`**: Independent SKUs for size/colour/design/model combinations (`@@unique([businessId, sku])`).
11. **`Inventory`**: Store-level stock snapshot (`@@unique([businessId, storeId, productVariantId])`) tracking `openingStock`, `currentStock`, `reorderThreshold`, `lastReceivedAt` (nullable so receipt-date stock age is never fabricated), `lastSoldAt`, plus future industry fields (`batchNumber`, `expiryDate`, `serialNumber`).
12. **`InventoryMovement`**: Immutable stock audit ledger recording `previousQuantity`, `changeQuantity`, `newQuantity`, `reason` (`OPENING_STOCK`, `STOCK_RECEIVED`, `SALE`, `RETURN_IN`, `DAMAGED`, `ADJUSTMENT_ADD`, `ADJUSTMENT_SUB`, `TRANSFER_OUT`, `TRANSFER_IN`), `referenceType`, `referenceId`, `userId`, and `createdAt`.

### Sales & CRM
13. **`Customer`**: Tenant-scoped customer directory (`@@unique([businessId, mobile])`) with aggregated `totalSpend`, `orderCount`, `lastPurchaseAt`, `preferredCategories`, `isOptedOut`, and `deletedAt` for DPDP anonymization.
14. **`CustomerConsent`**: Explicit channel consent log (`WHATSAPP`, `EMAIL`, `SMS`) storing `status` (`OPTED_IN`, `OPTED_OUT`, `PENDING`), `source`, `consentedAt`, and `revokedAt`.
15. **`Sale`**: Billed sales header (`@@unique([businessId, storeId, invoiceNumber])` prevents duplicate invoice imports!).
16. **`SaleItem`**: Line-item detail storing `quantity`, `unitPrice`, `discountAmount`, `lineTotal`, and nullable `unitCostAtSale` (gross margin is computed only where reliable cost exists).

### CSV / Excel Import Engine
17. **`ImportJob`**: Tracks import type (`PRODUCTS`, `VARIANTS`, `INVENTORY`, `SALES`, `SALE_ITEMS`, `CUSTOMERS`), `fileName`, `fileHash` (duplicate file warning), `columnMappingJson`, row counts, and `status`.
18. **`ImportError`**: Row-level validation failures (`rowNumber`, `field`, `rawValue`, `message`, `rawRowJson`).

### Automation, Campaigns & Intelligence
19. **`CampaignTemplate`**: System or tenant-owned WhatsApp/Email templates with placeholders.
20. **`Campaign`**: Draft, approval-gated promotional/reactivation campaigns storing `targetCount`, `consentedCount`, `deliveryMode` (`SIMULATED` / `LIVE`), and `approvedByUserId`.
21. **`Automation`**: Configured workflow automation rules (`LOW_STOCK`, `DEAD_STOCK_DETECTED`, `INACTIVE_CUSTOMER`, `N8N_WEBHOOK`, etc.).
22. **`BusinessReport`**: Saved audit trail of exported CSV/PDF reports and filter snapshots.
23. **`AIInsight`**: Persisted read-only AI Assistant queries, language (`en`/`hi`), provider used, and grounded evidence JSON.
- *Supporting*: **`DeadStockRecommendation`** (Action type, cost/retail lockup, suggested discount/price, `marginFloorPct`, `belowMarginFloor`, recovery range `estimatedRecoveryMin`–`Max`, and owner approval tracking).

### Platform Administration, Subscriptions & Agency Leads
24. **`Subscription`**: Tenant plan, status (`TRIAL`, `ACTIVE`, `PAST_DUE`, `CANCELLED`, `SUSPENDED`), `priceInr`, `maxStores`, `maxUsers`.
25. **`Lead`**: Public Agency website consultation, product demo, contact, and partnership enquiries with CRM pipeline status (`NEW`, `CONTACTED`, `DEMO_SCHEDULED`, `CONVERTED`, `CLOSED`).
26. **`AuditLog`**: Security and operational audit trail (`action`, `entityType`, `entityId`, `metadataJson`, `ipAddress`, `userAgent`).
- *Supporting*: **`SupportTicket`**, **`SystemSetting`**.
