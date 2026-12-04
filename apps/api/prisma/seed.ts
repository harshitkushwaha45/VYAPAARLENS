import bcrypt from 'bcryptjs';
import { PrismaClient, BusinessCategory, MovementReason, ConsentChannel, ConsentStatus, UserRoleCode } from '@prisma/client';
import { ROLE_PERMISSIONS, USER_ROLES } from '@vyapaarlens/shared';
import { env } from '../src/config/env.js';

const prisma = new PrismaClient();

const ROLE_META: Record<UserRoleCode, { name: string; description: string }> = {
  PLATFORM_ADMIN: {
    name: 'Platform Administrator',
    description: 'Manages VyapaarLens SaaS tenants, subscriptions, leads, and system configuration.',
  },
  BUSINESS_OWNER: {
    name: 'Business Owner',
    description: 'Full access to business stores, catalog, inventory, financials, approvals, and team.',
  },
  STORE_MANAGER: {
    name: 'Store Manager',
    description: 'Manages daily inventory, imports, sales, analytics, and draft campaigns.',
  },
  STAFF_MEMBER: {
    name: 'Staff Member',
    description: 'Records sales, stock receipts, and customer details for assigned operations.',
  },
  READ_ONLY_ANALYST: {
    name: 'Read-only Analyst',
    description: 'Views dashboards, analytics, inventory intelligence, and exports reports.',
  },
};

async function seedRoles() {
  for (const code of USER_ROLES) {
    const meta = ROLE_META[code];
    await prisma.role.upsert({
      where: { code },
      update: {
        name: meta.name,
        description: meta.description,
        permissionsJson: ROLE_PERMISSIONS[code] as unknown as object,
      },
      create: {
        code,
        name: meta.name,
        description: meta.description,
        permissionsJson: ROLE_PERMISSIONS[code] as unknown as object,
        isSystem: true,
      },
    });
  }
}

async function seedPlatformAdmin() {
  const existing = await prisma.user.findUnique({
    where: { email: env.PLATFORM_ADMIN_EMAIL.toLowerCase() },
  });
  if (!existing) {
    const passwordHash = await bcrypt.hash(env.PLATFORM_ADMIN_PASSWORD, env.BCRYPT_SALT_ROUNDS);
    await prisma.user.create({
      data: {
        fullName: env.PLATFORM_ADMIN_NAME,
        email: env.PLATFORM_ADMIN_EMAIL.toLowerCase(),
        passwordHash,
        isPlatformAdmin: true,
        isActive: true,
      },
    });
    console.log(`[seed] Created Platform Admin: ${env.PLATFORM_ADMIN_EMAIL}`);
  }
}

async function seedSystemTemplatesAndSettings() {
  const settings = [
    {
      key: 'default_ageing_buckets',
      valueJson: [
        { label: '0-30 days', min: 0, max: 30 },
        { label: '31-60 days', min: 31, max: 60 },
        { label: '61-90 days', min: 61, max: 90 },
        { label: '91-180 days', min: 91, max: 180 },
        { label: 'Above 180 days', min: 181, max: null },
      ],
      description: 'Default stock ageing bucket boundaries in days.',
    },
    {
      key: 'supported_languages',
      valueJson: ['en', 'hi'],
      description: 'Supported UI & AI insight languages.',
    },
  ];

  for (const item of settings) {
    await prisma.systemSetting.upsert({
      where: { key: item.key },
      update: { valueJson: item.valueJson as object, description: item.description },
      create: {
        key: item.key,
        valueJson: item.valueJson as object,
        description: item.description,
      },
    });
  }

  const templates = [
    {
      name: 'New Arrival Showcase (WhatsApp)',
      channel: ConsentChannel.WHATSAPP,
      category: 'NEW_ARRIVAL',
      body: 'Namaste {{customer_name}}, fresh {{category_name}} arrivals have landed at {{business_name}}! Starting at ₹{{starting_price}}. Visit {{store_city}} store or reply to reserve your size. Reply STOP to opt out.',
      variables: ['customer_name', 'category_name', 'business_name', 'starting_price', 'store_city'],
    },
    {
      name: 'Approved Price-Drop Offer (WhatsApp)',
      channel: ConsentChannel.WHATSAPP,
      category: 'PRICE_DROP',
      body: 'Hi {{customer_name}}, special member price on {{product_name}} at {{business_name}} — now ₹{{offer_price}} (limited stock). Valid till {{valid_till}}. Reply STOP to unsubscribe.',
      variables: ['customer_name', 'product_name', 'business_name', 'offer_price', 'valid_till'],
    },
    {
      name: 'Customer Reactivation (WhatsApp)',
      channel: ConsentChannel.WHATSAPP,
      category: 'REACTIVATION',
      body: 'Namaste {{customer_name}}, we missed seeing you at {{business_name}}! Enjoy an exclusive ₹{{voucher_amount}} loyalty benefit on your next visit this week. Reply STOP to opt out.',
      variables: ['customer_name', 'business_name', 'voucher_amount'],
    },
    {
      name: 'Seasonal Collection Email',
      channel: ConsentChannel.EMAIL,
      category: 'PROMOTIONAL',
      subject: 'New Season Edit at {{business_name}}',
      body: 'Hello {{customer_name}},\n\nExplore our latest seasonal arrivals in {{category_name}} at {{business_name}}.\n\nWarm regards,\n{{business_name}} Team',
      variables: ['customer_name', 'business_name', 'category_name'],
    },
  ];

  for (const tpl of templates) {
    const exists = await prisma.campaignTemplate.findFirst({
      where: { businessId: null, name: tpl.name },
    });
    if (!exists) {
      await prisma.campaignTemplate.create({
        data: {
          businessId: null,
          name: tpl.name,
          channel: tpl.channel,
          category: tpl.category,
          subject: tpl.subject ?? null,
          body: tpl.body,
          variables: tpl.variables,
          isSystem: true,
        },
      });
    }
  }
}

async function seedDemoBusinessA() {
  const existing = await prisma.business.findUnique({
    where: { slug: 'shree-vastra-emporium-demo' },
  });
  if (existing) return;

  const ownerRole = await prisma.role.findUniqueOrThrow({ where: { code: 'BUSINESS_OWNER' } });
  const managerRole = await prisma.role.findUniqueOrThrow({ where: { code: 'STORE_MANAGER' } });
  const passwordHash = await bcrypt.hash('DemoRetail!2026', env.BCRYPT_SALT_ROUNDS);

  const owner = await prisma.user.upsert({
    where: { email: 'demo.clothing@vyapaarlens.in' },
    update: {},
    create: {
      fullName: 'Rajesh Agarwal (Demo Owner)',
      email: 'demo.clothing@vyapaarlens.in',
      mobile: '9829011223',
      passwordHash,
      isActive: true,
    },
  });

  const manager = await prisma.user.upsert({
    where: { email: 'manager.clothing@vyapaarlens.in' },
    update: {},
    create: {
      fullName: 'Priya Sharma (Demo Manager)',
      email: 'manager.clothing@vyapaarlens.in',
      mobile: '9829011224',
      passwordHash,
      isActive: true,
    },
  });

  const business = await prisma.business.create({
    data: {
      name: 'Shree Vastra Emporium [DEMO]',
      slug: 'shree-vastra-emporium-demo',
      ownerName: 'Rajesh Agarwal',
      mobile: '9829011223',
      email: 'demo.clothing@vyapaarlens.in',
      category: BusinessCategory.CLOTHING,
      city: 'Jaipur',
      state: 'Rajasthan',
      address: '42 Johari Bazaar Main Road, Jaipur',
      plannedOutlets: 2,
      status: 'ACTIVE',
      onboardingStep: 7,
      onboardingCompleted: true,
      storefrontEnabled: true,
      whatsappNumber: '919829011223',
      tagline: 'Demo Clothing Retailer — Men, Women & Festive Ethnic Wear',
      marginFloorPercent: 12,
      slowMovingDays: 45,
      deadStockDays: 90,
      isDemo: true,
    },
  });

  await prisma.subscription.create({
    data: {
      businessId: business.id,
      planCode: 'GROWTH',
      planName: 'Growth Retail Plan (Demo)',
      status: 'ACTIVE',
      billingCycle: 'MONTHLY',
      priceInr: 4999,
      maxStores: 3,
      maxUsers: 15,
    },
  });

  await prisma.businessMembership.createMany({
    data: [
      {
        businessId: business.id,
        userId: owner.id,
        roleId: ownerRole.id,
        roleCode: 'BUSINESS_OWNER',
        acceptedAt: new Date(),
      },
      {
        businessId: business.id,
        userId: manager.id,
        roleId: managerRole.id,
        roleCode: 'STORE_MANAGER',
        acceptedAt: new Date(),
      },
    ],
  });

  const store1 = await prisma.store.create({
    data: {
      businessId: business.id,
      name: 'Johari Bazaar Flagship',
      code: 'JPR-01',
      city: 'Jaipur',
      address: '42 Johari Bazaar, Jaipur',
      phone: '9829011223',
      managerName: 'Rajesh Agarwal',
      isPrimary: true,
    },
  });

  const store2 = await prisma.store.create({
    data: {
      businessId: business.id,
      name: 'MI Road Outlet',
      code: 'JPR-02',
      city: 'Jaipur',
      address: '108 MI Road, Jaipur',
      phone: '9829011224',
      managerName: 'Priya Sharma',
      isPrimary: false,
    },
  });

  const catShirts = await prisma.category.create({
    data: { businessId: business.id, name: 'Men Shirts', slug: 'men-shirts' },
  });
  const catKurti = await prisma.category.create({
    data: { businessId: business.id, name: 'Women Kurtis', slug: 'women-kurtis' },
  });
  const catWinter = await prisma.category.create({
    data: { businessId: business.id, name: 'Winter Jackets', slug: 'winter-jackets' },
  });

  const brandA = await prisma.brand.create({
    data: { businessId: business.id, name: 'VastraCraft' },
  });
  const brandB = await prisma.brand.create({
    data: { businessId: business.id, name: 'JaipurLoom' },
  });

  const supplier1 = await prisma.supplier.create({
    data: {
      businessId: business.id,
      name: 'Surat Textile Mills Pvt Ltd',
      contactPerson: 'Vikram Patel',
      mobile: '9825012345',
      city: 'Surat',
    },
  });

  // Products & Variants
  const shirt = await prisma.product.create({
    data: {
      businessId: business.id,
      categoryId: catShirts.id,
      brandId: brandA.id,
      supplierId: supplier1.id,
      name: "Men's Oxford Casual Shirt",
      sku: 'SVE-SHIRT-001',
      barcode: '890100100101',
      description: '100% breathable cotton casual shirt suited for everyday & semi-formal wear.',
      purchaseCost: 520,
      sellingPrice: 999,
      mrp: 1299,
      season: 'All-Season',
    },
  });

  const shirtVariants = await Promise.all(
    [
      { sku: 'SVE-SHIRT-001-BLK-M', variantName: 'Black / M', size: 'M', color: 'Black', s1: 22, s2: 12 },
      { sku: 'SVE-SHIRT-001-BLK-L', variantName: 'Black / L', size: 'L', color: 'Black', s1: 4, s2: 3 },
      { sku: 'SVE-SHIRT-001-BLU-M', variantName: 'Blue / M', size: 'M', color: 'Blue', s1: 18, s2: 9 },
      { sku: 'SVE-SHIRT-001-BLU-XL', variantName: 'Blue / XL', size: 'XL', color: 'Blue', s1: 2, s2: 6 },
    ].map((v) =>
      prisma.productVariant.create({
        data: {
          businessId: business.id,
          productId: shirt.id,
          sku: v.sku,
          variantName: v.variantName,
          size: v.size,
          color: v.color,
          purchaseCost: 520,
          sellingPrice: 999,
        },
      }).then((created) => ({ ...created, s1: v.s1, s2: v.s2 }))
    )
  );

  const kurti = await prisma.product.create({
    data: {
      businessId: business.id,
      categoryId: catKurti.id,
      brandId: brandB.id,
      supplierId: supplier1.id,
      name: 'Jaipur Handblock Linen Kurti',
      sku: 'SVE-KURTI-014',
      barcode: '890100100201',
      description: 'Festive handblock printed kurti in lightweight linen blend.',
      purchaseCost: 680,
      sellingPrice: 1399,
      mrp: 1699,
      season: 'Festive',
    },
  });

  const kurtiVariantM = await prisma.productVariant.create({
    data: {
      businessId: business.id,
      productId: kurti.id,
      sku: 'SVE-KURTI-014-MRN-M',
      variantName: 'Maroon / M',
      size: 'M',
      color: 'Maroon',
      purchaseCost: 680,
      sellingPrice: 1399,
    },
  });

  // Slow-moving / Dead-stock Jacket
  const jacket = await prisma.product.create({
    data: {
      businessId: business.id,
      categoryId: catWinter.id,
      brandId: brandA.id,
      supplierId: supplier1.id,
      name: 'Quilted Nehru Winter Jacket',
      sku: 'SVE-JKT-089',
      barcode: '890100100890',
      description: 'Heavy padded winter jacket carried over from previous winter season.',
      purchaseCost: 1150,
      sellingPrice: 2199,
      mrp: 2799,
      season: 'Winter',
    },
  });

  const jacketVariantL = await prisma.productVariant.create({
    data: {
      businessId: business.id,
      productId: jacket.id,
      sku: 'SVE-JKT-089-OLV-L',
      variantName: 'Olive / L',
      size: 'L',
      color: 'Olive',
      purchaseCost: 1150,
      sellingPrice: 2199,
    },
  });

  const daysAgo = (days: number) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

  // Inventory & Movements
  for (const sv of shirtVariants) {
    await prisma.inventory.create({
      data: {
        businessId: business.id,
        storeId: store1.id,
        productVariantId: sv.id,
        openingStock: sv.s1 + 10,
        currentStock: sv.s1,
        reorderThreshold: 5,
        lastReceivedAt: daysAgo(18),
        lastSoldAt: daysAgo(1),
      },
    });
    await prisma.inventory.create({
      data: {
        businessId: business.id,
        storeId: store2.id,
        productVariantId: sv.id,
        openingStock: sv.s2 + 6,
        currentStock: sv.s2,
        reorderThreshold: 5,
        lastReceivedAt: daysAgo(22),
        lastSoldAt: daysAgo(3),
      },
    });
    await prisma.inventoryMovement.create({
      data: {
        businessId: business.id,
        storeId: store1.id,
        productVariantId: sv.id,
        userId: owner.id,
        previousQuantity: 0,
        changeQuantity: sv.s1 + 10,
        newQuantity: sv.s1 + 10,
        reason: MovementReason.OPENING_STOCK,
        notes: 'Initial demo catalog opening stock',
      },
    });
  }

  await prisma.inventory.create({
    data: {
      businessId: business.id,
      storeId: store1.id,
      productVariantId: kurtiVariantM.id,
      openingStock: 40,
      currentStock: 24,
      reorderThreshold: 6,
      lastReceivedAt: daysAgo(25),
      lastSoldAt: daysAgo(2),
    },
  });

  // Dead stock candidate: 34 units received 135 days ago, last sold 108 days ago
  await prisma.inventory.create({
    data: {
      businessId: business.id,
      storeId: store1.id,
      productVariantId: jacketVariantL.id,
      openingStock: 36,
      currentStock: 34,
      reorderThreshold: 4,
      lastReceivedAt: daysAgo(135),
      lastSoldAt: daysAgo(108),
    },
  });
  await prisma.inventoryMovement.create({
    data: {
      businessId: business.id,
      storeId: store1.id,
      productVariantId: jacketVariantL.id,
      userId: owner.id,
      previousQuantity: 0,
      changeQuantity: 36,
      newQuantity: 36,
      reason: MovementReason.STOCK_RECEIVED,
      notes: 'Winter seasonal batch receipt',
      createdAt: daysAgo(135),
    },
  });

  // Customers + Consent
  const cust1 = await prisma.customer.create({
    data: {
      businessId: business.id,
      name: 'Amitabh Joshi',
      mobile: '9829100001',
      email: 'amitabh.j@example.com',
      city: 'Jaipur',
      preferredCategories: ['Men Shirts'],
      totalSpend: 4995,
      orderCount: 3,
      lastPurchaseAt: daysAgo(1),
    },
  });
  await prisma.customerConsent.create({
    data: {
      businessId: business.id,
      customerId: cust1.id,
      channel: ConsentChannel.WHATSAPP,
      status: ConsentStatus.OPTED_IN,
      source: 'INVOICE',
      consentedAt: daysAgo(40),
    },
  });

  const cust2 = await prisma.customer.create({
    data: {
      businessId: business.id,
      name: 'Neha Rathore',
      mobile: '9829100002',
      city: 'Jaipur',
      preferredCategories: ['Women Kurtis'],
      totalSpend: 2798,
      orderCount: 2,
      lastPurchaseAt: daysAgo(55),
    },
  });
  await prisma.customerConsent.create({
    data: {
      businessId: business.id,
      customerId: cust2.id,
      channel: ConsentChannel.WHATSAPP,
      status: ConsentStatus.OPTED_IN,
      source: 'INVOICE',
      consentedAt: daysAgo(55),
    },
  });

  // Realistic sales history over past 20 days + 1 old jacket sale 108 days ago
  const sampleSales = [
    { days: 0, inv: 'INV-DEMO-1001', store: store1, customer: cust1, variant: shirtVariants[0], product: shirt, qty: 2, price: 999, cost: 520 },
    { days: 1, inv: 'INV-DEMO-1002', store: store1, customer: cust1, variant: shirtVariants[1], product: shirt, qty: 3, price: 999, cost: 520 },
    { days: 2, inv: 'INV-DEMO-1003', store: store1, customer: cust2, variant: kurtiVariantM, product: kurti, qty: 2, price: 1399, cost: 680 },
    { days: 5, inv: 'INV-DEMO-1004', store: store2, customer: null, variant: shirtVariants[2], product: shirt, qty: 4, price: 999, cost: 520 },
    { days: 12, inv: 'INV-DEMO-1005', store: store1, customer: null, variant: kurtiVariantM, product: kurti, qty: 5, price: 1399, cost: 680 },
    { days: 108, inv: 'INV-DEMO-0912', store: store1, customer: null, variant: jacketVariantL, product: jacket, qty: 2, price: 2199, cost: 1150 },
  ];

  for (const s of sampleSales) {
    const total = s.qty * s.price;
    await prisma.sale.create({
      data: {
        businessId: business.id,
        storeId: s.store.id,
        customerId: s.customer?.id ?? null,
        createdByUserId: owner.id,
        invoiceNumber: s.inv,
        soldAt: daysAgo(s.days),
        subtotal: total,
        totalAmount: total,
        paymentMethod: 'UPI',
        channel: 'POS',
        items: {
          create: [
            {
              businessId: business.id,
              productId: s.product.id,
              productVariantId: s.variant.id,
              quantity: s.qty,
              unitPrice: s.price,
              lineTotal: total,
              unitCostAtSale: s.cost,
            },
          ],
        },
      },
    });
  }

  console.log('[seed] Created Demo Business A: Shree Vastra Emporium [DEMO]');
}

async function seedDemoBusinessB() {
  const existing = await prisma.business.findUnique({
    where: { slug: 'kadam-footwear-hub-demo' },
  });
  if (existing) return;

  const ownerRole = await prisma.role.findUniqueOrThrow({ where: { code: 'BUSINESS_OWNER' } });
  const passwordHash = await bcrypt.hash('DemoFootwear!2026', env.BCRYPT_SALT_ROUNDS);

  const owner = await prisma.user.upsert({
    where: { email: 'demo.footwear@vyapaarlens.in' },
    update: {},
    create: {
      fullName: 'Suresh Kulkarni (Demo Owner)',
      email: 'demo.footwear@vyapaarlens.in',
      mobile: '9822055443',
      passwordHash,
      isActive: true,
    },
  });

  const business = await prisma.business.create({
    data: {
      name: 'Kadam Footwear Hub [DEMO]',
      slug: 'kadam-footwear-hub-demo',
      ownerName: 'Suresh Kulkarni',
      mobile: '9822055443',
      email: 'demo.footwear@vyapaarlens.in',
      category: BusinessCategory.FOOTWEAR,
      city: 'Pune',
      state: 'Maharashtra',
      plannedOutlets: 1,
      status: 'ACTIVE',
      onboardingStep: 7,
      onboardingCompleted: true,
      storefrontEnabled: true,
      whatsappNumber: '919822055443',
      tagline: 'Demo Footwear Store — Sports, Ethnic & Formal Shoes',
      isDemo: true,
    },
  });

  await prisma.subscription.create({
    data: {
      businessId: business.id,
      planCode: 'STARTER',
      planName: 'Starter Retail Plan (Demo)',
      status: 'TRIAL',
      billingCycle: 'MONTHLY',
      priceInr: 2499,
      maxStores: 1,
      maxUsers: 5,
    },
  });

  await prisma.businessMembership.create({
    data: {
      businessId: business.id,
      userId: owner.id,
      roleId: ownerRole.id,
      roleCode: 'BUSINESS_OWNER',
      acceptedAt: new Date(),
    },
  });

  const store = await prisma.store.create({
    data: {
      businessId: business.id,
      name: 'FC Road Main Store',
      code: 'PUN-01',
      city: 'Pune',
      isPrimary: true,
    },
  });

  const cat = await prisma.category.create({
    data: { businessId: business.id, name: 'Running Shoes', slug: 'running-shoes' },
  });

  const prod = await prisma.product.create({
    data: {
      businessId: business.id,
      categoryId: cat.id,
      name: 'StridePro Mesh Runner',
      sku: 'KFH-RUN-101',
      purchaseCost: 950,
      sellingPrice: 1799,
    },
  });

  const variant = await prisma.productVariant.create({
    data: {
      businessId: business.id,
      productId: prod.id,
      sku: 'KFH-RUN-101-UK9',
      variantName: 'Black / UK 9',
      size: 'UK 9',
      color: 'Black',
      purchaseCost: 950,
      sellingPrice: 1799,
    },
  });

  await prisma.inventory.create({
    data: {
      businessId: business.id,
      storeId: store.id,
      productVariantId: variant.id,
      openingStock: 20,
      currentStock: 16,
      reorderThreshold: 5,
      lastReceivedAt: new Date(Date.now() - 10 * 86400_000),
      lastSoldAt: new Date(Date.now() - 2 * 86400_000),
    },
  });

  console.log('[seed] Created Demo Business B: Kadam Footwear Hub [DEMO]');
}

async function main() {
  await seedRoles();
  await seedPlatformAdmin();
  await seedSystemTemplatesAndSettings();
  await seedDemoBusinessA();
  await seedDemoBusinessB();
  console.log('[seed] Database seed completed successfully.');
}

main()
  .catch((err) => {
    console.error('[seed] Failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
