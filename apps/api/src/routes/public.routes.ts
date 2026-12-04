import { Router } from 'express';
import { z } from 'zod';
import { BUSINESS_CATEGORIES } from '@vyapaarlens/shared';
import { prisma } from '../lib/prisma.js';
import { getIntegrationStatus } from '../config/env.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import { recordAuditLog } from '../lib/audit.js';
import { queryStorefrontAssistant } from '../services/ai/storefrontAssistant.js';

const router = Router();

router.get(
  '/health',
  asyncHandler(async (_req, res) => {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      success: true,
      status: 'ok',
      timestamp: new Date().toISOString(),
      integrations: getIntegrationStatus(),
    });
  })
);

const createLeadSchema = z.object({
  leadType: z.enum(['CONSULTATION', 'PRODUCT_DEMO', 'CONTACT', 'PARTNERSHIP']),
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  businessName: z.string().trim().min(2, 'Business name is required').max(160),
  mobile: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{8,16}$/, 'Enter a valid mobile number'),
  email: z.string().trim().email('Enter a valid email address'),
  city: z.string().trim().min(2, 'City is required').max(80),
  businessCategory: z.enum(BUSINESS_CATEGORIES).optional(),
  outletsCount: z.coerce.number().int().min(1).max(500).optional(),
  serviceInterest: z.string().trim().max(200).optional(),
  message: z.string().trim().max(2000).optional(),
  sourcePage: z.string().trim().max(120).optional(),
});

router.post(
  '/leads',
  asyncHandler(async (req, res) => {
    const parsed = createLeadSchema.parse(req.body);
    const lead = await prisma.lead.create({
      data: {
        leadType: parsed.leadType,
        fullName: parsed.fullName,
        businessName: parsed.businessName,
        mobile: parsed.mobile,
        email: parsed.email.toLowerCase(),
        city: parsed.city,
        businessCategory: parsed.businessCategory,
        outletsCount: parsed.outletsCount,
        serviceInterest: parsed.serviceInterest,
        message: parsed.message,
        sourcePage: parsed.sourcePage ?? 'agency-website',
      },
    });

    await recordAuditLog({
      action: 'LEAD_SUBMITTED',
      entityType: 'Lead',
      entityId: lead.id,
      metadata: { leadType: lead.leadType, businessName: lead.businessName, city: lead.city },
      req,
    });

    res.status(201).json({
      success: true,
      data: {
        id: lead.id,
        leadType: lead.leadType,
        status: lead.status,
        message:
          'Thank you! Our VyapaarLens team has received your request and will contact you shortly.',
      },
    });
  })
);

router.get(
  '/storefront/:slug',
  asyncHandler(async (req, res) => {
    const { slug } = req.params;
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const categorySlug = typeof req.query.category === 'string' ? req.query.category.trim() : '';

    const business = await prisma.business.findUnique({
      where: { slug },
      select: {
        id: true,
        name: true,
        slug: true,
        category: true,
        city: true,
        state: true,
        address: true,
        whatsappNumber: true,
        mobile: true,
        tagline: true,
        storefrontEnabled: true,
        status: true,
        isDemo: true,
        stores: {
          where: { isActive: true },
          select: { id: true, name: true, city: true, address: true, phone: true },
        },
        categories: {
          where: { isActive: true },
          select: { id: true, name: true, slug: true },
        },
      },
    });

    if (
      !business ||
      !business.storefrontEnabled ||
      business.status === 'DEACTIVATED' ||
      business.status === 'SUSPENDED'
    ) {
      throw new AppError(404, 'Digital storefront not found or not enabled.', 'STOREFRONT_NOT_FOUND');
    }

    const products = await prisma.product.findMany({
      where: {
        businessId: business.id,
        status: 'ACTIVE',
        ...(categorySlug ? { category: { slug: categorySlug } } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { description: { contains: search, mode: 'insensitive' } },
                { sku: { contains: search, mode: 'insensitive' } },
                {
                  variants: {
                    some: {
                      OR: [
                        { color: { contains: search, mode: 'insensitive' } },
                        { size: { contains: search, mode: 'insensitive' } },
                      ],
                    },
                  },
                },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        name: true,
        sku: true,
        description: true,
        sellingPrice: true,
        mrp: true,
        imageUrl: true,
        category: { select: { name: true, slug: true } },
        brand: { select: { name: true } },
        variants: {
          where: { status: 'ACTIVE' },
          select: {
            id: true,
            sku: true,
            variantName: true,
            size: true,
            color: true,
            design: true,
            sellingPrice: true,
            inventories: {
              select: {
                currentStock: true,
                store: { select: { id: true, name: true, city: true } },
              },
            },
          },
        },
      },
      orderBy: { name: 'asc' },
      take: 60,
    });

    res.json({
      success: true,
      data: {
        business: {
          name: business.name,
          slug: business.slug,
          category: business.category,
          city: business.city,
          state: business.state,
          address: business.address,
          whatsappNumber: business.whatsappNumber || business.mobile,
          mobile: business.mobile,
          tagline: business.tagline,
          isDemo: business.isDemo,
        },
        stores: business.stores,
        categories: business.categories,
        products: products.map((p) => ({
          id: p.id,
          name: p.name,
          sku: p.sku,
          description: p.description,
          sellingPrice: Number(p.sellingPrice),
          mrp: p.mrp ? Number(p.mrp) : null,
          imageUrl: p.imageUrl,
          category: p.category,
          brand: p.brand,
          variants: p.variants.map((v) => ({
            id: v.id,
            sku: v.sku,
            variantName: v.variantName,
            size: v.size,
            color: v.color,
            design: v.design,
            sellingPrice: Number(v.sellingPrice ?? p.sellingPrice),
            totalStock: v.inventories.reduce((acc, inv) => acc + inv.currentStock, 0),
            inStockStores: v.inventories
              .filter((inv) => inv.currentStock > 0)
              .map((inv) => ({
                storeName: inv.store.name,
                city: inv.store.city,
                stock: inv.currentStock,
              })),
          })),
        })),
      },
    });
  })
);

const storefrontChatSchema = z.object({
  query: z.string().trim().min(1).max(400),
});

router.post(
  '/storefront/:slug/assistant',
  asyncHandler(async (req, res) => {
    const { slug } = req.params;
    const { query } = storefrontChatSchema.parse(req.body);
    const result = await queryStorefrontAssistant(slug, query);
    res.json({ success: true, data: result });
  })
);

export default router;
