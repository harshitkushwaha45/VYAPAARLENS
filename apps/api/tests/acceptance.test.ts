import request from 'supertest';
import * as XLSX from 'xlsx';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { env } from '../src/config/env.js';

const app = createApp();

describe('VyapaarLens End-to-End Acceptance Suite', () => {
  const suffix = Date.now().toString().slice(-6);
  const emailA = `owner.a.${suffix}@vyapaarlens-test.in`;
  const emailB = `owner.b.${suffix}@vyapaarlens-test.in`;
  const staffEmailA = `staff.a.${suffix}@vyapaarlens-test.in`;

  let tokenA = '';
  let businessIdA = '';
  let storeIdA = '';
  let storeIdA2 = '';
  let productIdA = '';
  let variantIdA = '';

  let tokenB = '';
  let businessIdB = '';
  let staffTokenA = '';
  let adminToken = '';
  let createdLeadId = '';
  let createdRecommendationId = '';

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    // Cleanup test businesses, users, and test lead cleanly
    if (createdLeadId) {
      await prisma.lead.deleteMany({ where: { id: createdLeadId } });
    }
    if (businessIdA) {
      await prisma.business.deleteMany({ where: { id: businessIdA } });
    }
    if (businessIdB) {
      await prisma.business.deleteMany({ where: { id: businessIdB } });
    }
    await prisma.user.deleteMany({
      where: { email: { in: [emailA, emailB, staffEmailA] } },
    });
    await prisma.$disconnect();
  });

  it('1. Public Health & Agency Lead Capture works', async () => {
    const health = await request(app).get('/api/public/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');

    const leadRes = await request(app).post('/api/public/leads').send({
      leadType: 'PRODUCT_DEMO',
      fullName: 'Vikram Mehta',
      businessName: 'Mehta Textiles',
      mobile: '9820011223',
      email: 'vikram@mehtatextiles.in',
      city: 'Ahmedabad',
      businessCategory: 'CLOTHING',
      outletsCount: 2,
      message: 'Need dead stock tracking across 2 stores',
    });
    expect(leadRes.status).toBe(201);
    expect(leadRes.body.data.id).toBeTruthy();
    createdLeadId = leadRes.body.data.id;
  });

  it('2. Retailer Registration creates clean business with ZERO fabricated metrics', async () => {
    const regA = await request(app).post('/api/auth/register').send({
      businessName: `Test Alpha Clothing ${suffix}`,
      ownerName: 'Alpha Owner',
      mobile: '9811100001',
      email: emailA,
      password: 'Password123!',
      businessCategory: 'CLOTHING',
      city: 'Jaipur',
      plannedOutlets: 2,
    });
    expect(regA.status).toBe(201);
    tokenA = regA.body.data.accessToken;
    businessIdA = regA.body.data.activeBusiness.id;

    // Dashboard must explicitly show hasData: false and 0 revenue
    const dash = await request(app)
      .get('/api/analytics/dashboard')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(dash.status).toBe(200);
    expect(dash.body.data.hasData).toBe(false);
    expect(dash.body.data.kpis.periodRevenue).toBe(0);

    // Register isolated second tenant Business B
    const regB = await request(app).post('/api/auth/register').send({
      businessName: `Test Beta Footwear ${suffix}`,
      ownerName: 'Beta Owner',
      mobile: '9811100002',
      email: emailB,
      password: 'Password123!',
      businessCategory: 'FOOTWEAR',
      city: 'Pune',
      plannedOutlets: 1,
    });
    expect(regB.status).toBe(201);
    tokenB = regB.body.data.accessToken;
    businessIdB = regB.body.data.activeBusiness.id;
  });

  it('3. Multi-Tenant Isolation blocks Business A from accessing Business B across all resources', async () => {
    for (const path of [
      '/api/catalog/products',
      '/api/inventory',
      '/api/sales',
      '/api/crm/customers',
    ]) {
      const crossTenant = await request(app)
        .get(path)
        .set('Authorization', `Bearer ${tokenA}`)
        .set('x-business-id', businessIdB);
      expect(crossTenant.status).toBe(403);
      expect(crossTenant.body.error.code).toBe('TENANT_ACCESS_DENIED');
    }

    // Business A cannot access Platform Admin endpoints
    const nonAdmin = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(nonAdmin.status).toBe(403);
  });

  it('4. Adds stores, products, and variants with transactional opening stock', async () => {
    const s1 = await request(app)
      .post('/api/business/stores')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Main Store', code: 'ALP-01', city: 'Jaipur', isPrimary: true });
    expect(s1.status).toBe(201);
    storeIdA = s1.body.data.id;

    const s2 = await request(app)
      .post('/api/business/stores')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'Mall Outlet', code: 'ALP-02', city: 'Jaipur' });
    expect(s2.status).toBe(201);
    storeIdA2 = s2.body.data.id;

    const prod = await request(app)
      .post('/api/catalog/products')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: "Men's Casual Linen Shirt",
        sku: 'ALP-LINEN-01',
        categoryName: 'Men Shirts',
        purchaseCost: 500,
        sellingPrice: 950,
        variants: [
          {
            sku: 'ALP-LINEN-01-BLK-M',
            variantName: 'Black / M',
            size: 'M',
            color: 'Black',
            storeId: storeIdA,
            openingStock: 10,
          },
        ],
      });
    expect(prod.status).toBe(201);
    productIdA = prod.body.data.id;
    variantIdA = prod.body.data.variants[0].id;

    // Add a second variant directly via POST /api/catalog/products/:id/variants
    const extraVariant = await request(app)
      .post(`/api/catalog/products/${productIdA}/variants`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        sku: 'ALP-LINEN-01-BLU-L',
        variantName: 'Blue / L',
        size: 'L',
        color: 'Blue',
        storeId: storeIdA,
        openingStock: 8,
      });
    expect(extraVariant.status).toBe(201);

    // Record a direct POS sale of 1 unit and verify atomic stock deduction (8 -> 7)
    const posSale = await request(app)
      .post('/api/sales')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        storeId: storeIdA,
        paymentMethod: 'UPI',
        items: [{ productVariantId: extraVariant.body.data.id, quantity: 1 }],
      });
    expect(posSale.status).toBe(201);

    const invAfterSale = await request(app)
      .get('/api/inventory')
      .set('Authorization', `Bearer ${tokenA}`)
      .query({ storeId: storeIdA });
    const blueItem = invAfterSale.body.data.items.find(
      (i: { variantSku: string }) => i.variantSku === 'ALP-LINEN-01-BLU-L'
    );
    expect(blueItem.currentStock).toBe(7);

    // Add a slow/dead-stock second product & variant
    const deadProd = await request(app)
      .post('/api/catalog/products')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Heavy Wool Overcoat',
        sku: 'ALP-COAT-99',
        categoryName: 'Winter Wear',
        purchaseCost: 1200,
        sellingPrice: 2200,
        variants: [
          {
            sku: 'ALP-COAT-99-BRN-XL',
            variantName: 'Brown / XL',
            size: 'XL',
            color: 'Brown',
          },
        ],
      });
    expect(deadProd.status).toBe(201);
  });

  it('5. Imports Inventory via Excel (.xlsx) and rejects invalid rows / duplicate sales', async () => {
    // Build an Excel workbook in memory for Inventory import (received 125 days ago for coat!)
    const oldDate = new Date(Date.now() - 125 * 86400_000).toISOString().slice(0, 10);
    const invSheet = XLSX.utils.json_to_sheet([
      {
        variant_sku: 'ALP-COAT-99-BRN-XL',
        store_code: 'ALP-01',
        quantity: 30,
        reorder_threshold: 4,
        received_date: oldDate,
      },
      {
        variant_sku: 'UNKNOWN-SKU-999',
        store_code: 'ALP-01',
        quantity: -5,
        reorder_threshold: 4,
        received_date: 'invalid-date',
      },
    ]);
    const invWb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(invWb, invSheet, 'Inventory');
    const invBuf = XLSX.write(invWb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;

    // Preview validation catches invalid row
    const previewRes = await request(app)
      .post('/api/imports/run')
      .set('Authorization', `Bearer ${tokenA}`)
      .field('importType', 'INVENTORY')
      .field('dryRun', 'true')
      .field(
        'columnMapping',
        JSON.stringify({
          variantSku: 'variant_sku',
          storeCode: 'store_code',
          quantity: 'quantity',
          reorderThreshold: 'reorder_threshold',
          receivedDate: 'received_date',
        })
      )
      .attach('file', invBuf, 'inventory-test.xlsx');
    expect(previewRes.status).toBe(200);
    expect(previewRes.body.data.validRows).toBe(1);
    expect(previewRes.body.data.errorRows).toBeGreaterThan(0);

    // Execute with skipInvalidRows = true -> imports valid coat stock, logs row error for invalid row
    const execRes = await request(app)
      .post('/api/imports/run')
      .set('Authorization', `Bearer ${tokenA}`)
      .field('importType', 'INVENTORY')
      .field('dryRun', 'false')
      .field('skipInvalidRows', 'true')
      .field(
        'columnMapping',
        JSON.stringify({
          variantSku: 'variant_sku',
          storeCode: 'store_code',
          quantity: 'quantity',
          reorderThreshold: 'reorder_threshold',
          receivedDate: 'received_date',
        })
      )
      .attach('file', invBuf, 'inventory-test.xlsx');
    expect(execRes.status).toBe(201);
    expect(execRes.body.data.job.status).toBe('PARTIAL');
    expect(execRes.body.data.job.importedRows).toBe(1);

    // Import historical sales via CSV + test duplicate invoice protection
    const todayIso = new Date().toISOString().slice(0, 10);
    const oldSaleIso = new Date(Date.now() - 105 * 86400_000).toISOString().slice(0, 10);
    const salesCsv = [
      'invoice_number,sold_at,store_code,variant_sku,quantity,unit_price,payment_method,customer_mobile,customer_name',
      `BILL-1001,${todayIso},ALP-01,ALP-LINEN-01-BLK-M,3,950,UPI,9829900011,Rohan Verma`,
      `BILL-0800,${oldSaleIso},ALP-01,ALP-COAT-99-BRN-XL,1,2200,CASH,,`,
    ].join('\n');

    const salesRes1 = await request(app)
      .post('/api/imports/run')
      .set('Authorization', `Bearer ${tokenA}`)
      .field('importType', 'SALES')
      .field('dryRun', 'false')
      .field('skipInvalidRows', 'false')
      .field(
        'columnMapping',
        JSON.stringify({
          invoiceNumber: 'invoice_number',
          soldAt: 'sold_at',
          storeCode: 'store_code',
          variantSku: 'variant_sku',
          quantity: 'quantity',
          unitPrice: 'unit_price',
          paymentMethod: 'payment_method',
          customerMobile: 'customer_mobile',
          customerName: 'customer_name',
        })
      )
      .attach('file', Buffer.from(salesCsv), 'sales.csv');
    expect(salesRes1.status).toBe(201);
    expect(salesRes1.body.data.job.importedRows).toBe(2);

    // Re-importing same sales CSV must reject duplicate invoice numbers!
    const salesResDup = await request(app)
      .post('/api/imports/run')
      .set('Authorization', `Bearer ${tokenA}`)
      .field('importType', 'SALES')
      .field('dryRun', 'false')
      .field('skipInvalidRows', 'false')
      .field(
        'columnMapping',
        JSON.stringify({
          invoiceNumber: 'invoice_number',
          soldAt: 'sold_at',
          storeCode: 'store_code',
          variantSku: 'variant_sku',
          quantity: 'quantity',
          unitPrice: 'unit_price',
          paymentMethod: 'payment_method',
        })
      )
      .attach('file', Buffer.from(salesCsv), 'sales.csv');
    expect(salesResDup.body.data.job.status).toBe('FAILED');
    expect(salesResDup.body.data.job.errorRows).toBe(2);
  });

  it('6. Transactional Inventory Transfer, Insufficient Stock Guard & Ledger Work', async () => {
    // Insufficient stock must fail cleanly
    const failTransfer = await request(app)
      .post('/api/inventory/transfer')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        fromStoreId: storeIdA,
        toStoreId: storeIdA2,
        productVariantId: variantIdA,
        quantity: 999,
      });
    expect(failTransfer.status).toBe(400);
    expect(failTransfer.body.error.code).toBe('INSUFFICIENT_STOCK');

    // Valid transfer of 4 units from ALP-01 to ALP-02
    const okTransfer = await request(app)
      .post('/api/inventory/transfer')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        fromStoreId: storeIdA,
        toStoreId: storeIdA2,
        productVariantId: variantIdA,
        quantity: 4,
        notes: 'Rebalancing size M',
      });
    expect(okTransfer.status).toBe(201);

    const movements = await request(app)
      .get('/api/inventory/movements')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(movements.status).toBe(200);
    expect(
      movements.body.data.some((m: { reason: string }) => m.reason === 'TRANSFER_OUT')
    ).toBe(true);
  });

  it('7. Inventory Intelligence detects Dead Stock, generates Copilot plan & enforces RBAC approval', async () => {
    const intel = await request(app)
      .get('/api/intelligence/overview')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(intel.status).toBe(200);
    expect(intel.body.data.totals.deadStockCandidateCount).toBeGreaterThanOrEqual(1);

    const gen = await request(app)
      .post('/api/intelligence/recommendations/generate')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(gen.status).toBe(201);
    expect(gen.body.data.generatedCount).toBeGreaterThanOrEqual(1);

    const recs = await request(app)
      .get('/api/intelligence/recommendations')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(recs.status).toBe(200);
    createdRecommendationId = recs.body.data[0].id;

    // Add a READ_ONLY_ANALYST team member and ensure they CANNOT approve discounts
    const addStaff = await request(app)
      .post('/api/business/team')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        fullName: 'Analyst User',
        email: staffEmailA,
        password: 'Password123!',
        roleCode: 'READ_ONLY_ANALYST',
      });
    expect(addStaff.status).toBe(201);

    const staffLogin = await request(app).post('/api/auth/login').send({
      email: staffEmailA,
      password: 'Password123!',
    });
    staffTokenA = staffLogin.body.data.accessToken;

    const analystApprove = await request(app)
      .post(`/api/intelligence/recommendations/${createdRecommendationId}/decision`)
      .set('Authorization', `Bearer ${staffTokenA}`)
      .send({ decision: 'APPROVED' });
    expect(analystApprove.status).toBe(403);
    expect(analystApprove.body.error.code).toBe('INSUFFICIENT_PERMISSIONS');

    // Business Owner approves plan cleanly
    const ownerApprove = await request(app)
      .post(`/api/intelligence/recommendations/${createdRecommendationId}/decision`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ decision: 'APPROVED', applyApprovedPrice: false });
    expect(ownerApprove.status).toBe(200);
    expect(ownerApprove.body.data.status).toBe('APPROVED');
  });

  it('8. Sales Analytics, AI Insights (EN & HI), CSV/PDF Exports & Digital Storefront work', async () => {
    const dash = await request(app)
      .get('/api/analytics/dashboard?preset=30d')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(dash.status).toBe(200);
    expect(dash.body.data.hasData).toBe(true);
    expect(dash.body.data.kpis.periodRevenue).toBe(3800); // (3 * 950) + (1 * 950)

    const csvExport = await request(app)
      .get('/api/analytics/export/csv?preset=30d')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(csvExport.status).toBe(200);
    expect(csvExport.text).toContain('Period Revenue');

    const pdfExport = await request(app)
      .get('/api/analytics/export/pdf?preset=30d')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(pdfExport.status).toBe(200);
    expect(pdfExport.headers['content-type']).toContain('application/pdf');

    // Bilingual AI Business Insights Assistant (deterministic without API key)
    const aiEn = await request(app)
      .post('/api/ai/query')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ question: 'Which products performed best this month?', language: 'en' });
    expect(aiEn.status).toBe(200);
    expect(aiEn.body.data.answer).toContain("Men's Casual Linen Shirt");

    const aiHi = await request(app)
      .post('/api/ai/query')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ question: 'धीमे और डेड स्टॉक में कितनी पूंजी अटकी है?', language: 'hi' });
    expect(aiHi.status).toBe(200);
    expect(aiHi.body.data.language).toBe('hi');

    // Enable storefront & verify AI shopping assistant
    await request(app)
      .patch('/api/business')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ storefrontEnabled: true });

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${tokenA}`);
    const slug = me.body.data.activeBusiness.slug;

    const sfChat = await request(app)
      .post(`/api/public/storefront/${slug}/assistant`)
      .send({ query: "Show me men's shirts under ₹1,000 in black" });
    expect(sfChat.status).toBe(200);
    expect(sfChat.body.data.reply).toContain("Men's Casual Linen Shirt");

    // Verify plural noun query without "men's" matches singular product name
    const sfPlural = await request(app)
      .post(`/api/public/storefront/${slug}/assistant`)
      .send({ query: 'Show me shirts under 1000' });
    expect(sfPlural.status).toBe(200);
    expect(sfPlural.body.data.reply).toContain("Men's Casual Linen Shirt");
  });

  it('9. CRM Consent Guard & Platform Admin Lead Review work', async () => {
    // Create customer with WhatsApp OPTED_IN and draft + approve + send simulated campaign
    const cust = await request(app)
      .post('/api/crm/customers')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Sneha Jain',
        mobile: '9829099887',
        whatsappConsent: 'OPTED_IN',
      });
    expect(cust.status).toBe(201);

    const camp = await request(app)
      .post('/api/campaigns')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({
        name: 'Festive Linen Drop',
        channel: 'WHATSAPP',
        segment: 'ALL_OPTED_IN',
        messagePreview: 'Hi {{customer_name}}, fresh linen shirts arrived at {{business_name}}!',
      });
    expect(camp.status).toBe(201);
    const campId = camp.body.data.id;

    // Sending before approval must fail
    const unapprovedSend = await request(app)
      .post(`/api/campaigns/${campId}/send`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(unapprovedSend.status).toBe(400);

    await request(app)
      .post(`/api/campaigns/${campId}/approve`)
      .set('Authorization', `Bearer ${tokenA}`);

    const sendOk = await request(app)
      .post(`/api/campaigns/${campId}/send`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(sendOk.status).toBe(200);
    expect(sendOk.body.data.status).toBe('SENT_SIMULATED');
    expect(sendOk.body.data.sentCount).toBe(1);

    // Customer opts out & DPDP anonymization works
    const optOut = await request(app)
      .post(`/api/crm/customers/${cust.body.data.id}/consent`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ channel: 'WHATSAPP', status: 'OPTED_OUT', source: 'SELF_OPT_OUT' });
    expect(optOut.status).toBe(200);

    const eraseRes = await request(app)
      .delete(`/api/crm/customers/${cust.body.data.id}`)
      .set('Authorization', `Bearer ${tokenA}`);
    expect(eraseRes.status).toBe(200);

    // Password reset flow works end-to-end for Business B owner
    const forgotRes = await request(app).post('/api/auth/forgot-password').send({ email: emailB });
    expect(forgotRes.status).toBe(200);
    const devResetToken = forgotRes.body.data.simulatedResetToken;
    expect(devResetToken).toBeTruthy();

    const resetRes = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: devResetToken, newPassword: 'NewPassword456!' });
    expect(resetRes.status).toBe(200);

    const reloginB = await request(app)
      .post('/api/auth/login')
      .send({ email: emailB, password: 'NewPassword456!' });
    expect(reloginB.status).toBe(200);

    // Platform Admin logs in and reviews leads
    const adminLogin = await request(app).post('/api/auth/login').send({
      email: env.PLATFORM_ADMIN_EMAIL,
      password: env.PLATFORM_ADMIN_PASSWORD,
    });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.data.accessToken;

    const adminLeads = await request(app)
      .get('/api/admin/leads')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(adminLeads.status).toBe(200);
    expect(adminLeads.body.data.some((l: { id: string }) => l.id === createdLeadId)).toBe(true);
  });

  it('10. Business A & Business B data are fully isolated across products, inventory, sales & customers (plus CSV product import)', async () => {
    // Test CSV Product Import on Business B + Store + Inventory + Sale + Customer
    const storeB = await request(app)
      .post('/api/business/stores')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ name: 'Beta Pune Outlet', code: 'BET-01', city: 'Pune', isPrimary: true });
    expect(storeB.status).toBe(201);

    const prodCsv = [
      'sku,name,category,purchase_cost,selling_price',
      'BETA-SNK-01,Secret Beta Sneaker,Running Shoes,1100,2499',
    ].join('\n');

    const prodImp = await request(app)
      .post('/api/imports/run')
      .set('Authorization', `Bearer ${tokenB}`)
      .field('importType', 'PRODUCTS')
      .field('dryRun', 'false')
      .field('skipInvalidRows', 'false')
      .field(
        'columnMapping',
        JSON.stringify({
          sku: 'sku',
          name: 'name',
          category: 'category',
          purchaseCost: 'purchase_cost',
          sellingPrice: 'selling_price',
        })
      )
      .attach('file', Buffer.from(prodCsv), 'beta-products.csv');
    expect(prodImp.status).toBe(201);
    expect(prodImp.body.data.job.importedRows).toBe(1);

    const prodsB = await request(app)
      .get('/api/catalog/products')
      .set('Authorization', `Bearer ${tokenB}`);
    const betaVariantId = prodsB.body.data[0].variants[0].id;

    await request(app)
      .post('/api/inventory/adjust')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        storeId: storeB.body.data.id,
        productVariantId: betaVariantId,
        reason: 'OPENING_STOCK',
        quantity: 12,
      });

    const custB = await request(app)
      .post('/api/crm/customers')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ name: 'Secret Beta Buyer', mobile: '9822099999' });
    expect(custB.status).toBe(201);

    const saleB = await request(app)
      .post('/api/sales')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({
        storeId: storeB.body.data.id,
        customerId: custB.body.data.id,
        invoiceNumber: 'BETA-INV-01',
        items: [{ productVariantId: betaVariantId, quantity: 1 }],
      });
    expect(saleB.status).toBe(201);

    // Business A queries must NEVER include Business B records
    const [listA, invA, salesA, custsA] = await Promise.all([
      request(app).get('/api/catalog/products').set('Authorization', `Bearer ${tokenA}`),
      request(app).get('/api/inventory').set('Authorization', `Bearer ${tokenA}`),
      request(app).get('/api/sales').set('Authorization', `Bearer ${tokenA}`),
      request(app).get('/api/crm/customers').set('Authorization', `Bearer ${tokenA}`),
    ]);
    expect(listA.body.data.map((p: { sku: string }) => p.sku)).not.toContain('BETA-SNK-01');
    expect(invA.body.data.items.map((i: { variantSku: string }) => i.variantSku)).not.toContain('BETA-SNK-01-STD');
    expect(salesA.body.data.map((s: { invoiceNumber: string }) => s.invoiceNumber)).not.toContain('BETA-INV-01');
    expect(custsA.body.data.map((c: { mobile: string }) => c.mobile)).not.toContain('9822099999');

    // Verify Platform Admin suspending Business B blocks Business B login
    await request(app)
      .patch(`/api/admin/businesses/${businessIdB}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'SUSPENDED' });

    const suspendedLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: emailB, password: 'NewPassword456!' });
    expect(suspendedLogin.status).toBe(403);
    expect(suspendedLogin.body.error.code).toBe('BUSINESS_INACTIVE');
  });
});
