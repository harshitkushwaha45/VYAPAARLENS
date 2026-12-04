import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { recordAuditLog } from '../lib/audit.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import {
  requireAuth,
  requireBusinessContext,
  requirePermission,
  type AuthenticatedRequest,
} from '../middleware/auth.js';

const router = Router();
router.use(requireAuth, requireBusinessContext);

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'category'
  );
}

// --- Categories, Brands, Suppliers ---
router.get(
  '/meta',
  requirePermission('products:read'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const [categories, brands, suppliers] = await Promise.all([
      prisma.category.findMany({ where: { businessId }, orderBy: { name: 'asc' } }),
      prisma.brand.findMany({ where: { businessId }, orderBy: { name: 'asc' } }),
      prisma.supplier.findMany({ where: { businessId }, orderBy: { name: 'asc' } }),
    ]);
    res.json({ success: true, data: { categories, brands, suppliers } });
  })
);

router.post(
  '/categories',
  requirePermission('products:write'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const { name, description } = z
      .object({ name: z.string().trim().min(1).max(100), description: z.string().max(300).optional() })
      .parse(req.body);
    const category = await prisma.category.create({
      data: { businessId, name, slug: slugify(name), description },
    });
    res.status(201).json({ success: true, data: category });
  })
);

router.post(
  '/brands',
  requirePermission('products:write'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const { name } = z.object({ name: z.string().trim().min(1).max(100) }).parse(req.body);
    const brand = await prisma.brand.create({ data: { businessId, name } });
    res.status(201).json({ success: true, data: brand });
  })
);

router.post(
  '/suppliers',
  requirePermission('products:write'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const input = z
      .object({
        name: z.string().trim().min(2).max(140),
        contactPerson: z.string().trim().max(100).optional(),
        mobile: z.string().trim().max(20).optional(),
        email: z.string().trim().email().optional().or(z.literal('')),
        city: z.string().trim().max(80).optional(),
        gstin: z.string().trim().max(25).optional(),
      })
      .parse(req.body);
    const supplier = await prisma.supplier.create({
      data: {
        businessId,
        ...input,
        email: input.email || null,
      },
    });
    res.status(201).json({ success: true, data: supplier });
  })
);

// --- Products & Variants ---
router.get(
  '/products',
  requirePermission('products:read'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const categoryId = typeof req.query.categoryId === 'string' ? req.query.categoryId : '';
    const status = typeof req.query.status === 'string' ? req.query.status : '';

    const products = await prisma.product.findMany({
      where: {
        businessId,
        ...(categoryId ? { categoryId } : {}),
        ...(status ? { status: status as 'ACTIVE' | 'INACTIVE' | 'ARCHIVED' } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { sku: { contains: search, mode: 'insensitive' } },
                { barcode: { contains: search, mode: 'insensitive' } },
                {
                  variants: {
                    some: {
                      OR: [
                        { sku: { contains: search, mode: 'insensitive' } },
                        { variantName: { contains: search, mode: 'insensitive' } },
                      ],
                    },
                  },
                },
              ],
            }
          : {}),
      },
      include: {
        category: { select: { id: true, name: true } },
        brand: { select: { id: true, name: true } },
        supplier: { select: { id: true, name: true } },
        variants: {
          include: {
            inventories: {
              select: {
                id: true,
                storeId: true,
                currentStock: true,
                reorderThreshold: true,
                store: { select: { id: true, name: true, code: true } },
              },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      data: products.map((p) => ({
        ...p,
        purchaseCost: p.purchaseCost !== null ? Number(p.purchaseCost) : null,
        sellingPrice: Number(p.sellingPrice),
        mrp: p.mrp !== null ? Number(p.mrp) : null,
        totalStock: p.variants.reduce(
          (acc, v) => acc + v.inventories.reduce((s, i) => s + i.currentStock, 0),
          0
        ),
        variants: p.variants.map((v) => ({
          ...v,
          purchaseCost: v.purchaseCost !== null ? Number(v.purchaseCost) : null,
          sellingPrice: v.sellingPrice !== null ? Number(v.sellingPrice) : null,
          totalStock: v.inventories.reduce((s, i) => s + i.currentStock, 0),
        })),
      })),
    });
  })
);

router.get(
  '/products/export/csv',
  requirePermission('products:read'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const variants = await prisma.productVariant.findMany({
      where: { businessId },
      include: {
        product: {
          include: { category: true, brand: true, supplier: true },
        },
        inventories: { select: { currentStock: true } },
      },
      orderBy: [{ product: { name: 'asc' } }, { sku: 'asc' }],
    });

    const headers = [
      'Product SKU',
      'Product Name',
      'Category',
      'Brand',
      'Supplier',
      'Variant SKU',
      'Variant Name',
      'Size',
      'Color',
      'Purchase Cost (INR)',
      'Selling Price (INR)',
      'Total Stock',
      'Status',
    ];

    const escapeCsv = (val: unknown) => {
      const s = val === null || val === undefined ? '' : String(val);
      return `"${s.replace(/"/g, '""')}"`;
    };

    const rows = variants.map((v) => {
      const stock = v.inventories.reduce((sum, i) => sum + i.currentStock, 0);
      const cost = v.purchaseCost ?? v.product.purchaseCost;
      const price = v.sellingPrice ?? v.product.sellingPrice;
      return [
        v.product.sku,
        v.product.name,
        v.product.category?.name ?? '',
        v.product.brand?.name ?? '',
        v.product.supplier?.name ?? '',
        v.sku,
        v.variantName,
        v.size ?? '',
        v.color ?? '',
        cost !== null ? Number(cost) : '',
        Number(price),
        stock,
        v.status,
      ]
        .map(escapeCsv)
        .join(',');
    });

    const csv = [headers.join(','), ...rows].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="vyapaarlens-products.csv"');
    res.send(csv);
  })
);

const variantInputSchema = z.object({
  sku: z.string().trim().min(1).max(80),
  barcode: z.string().trim().max(80).optional(),
  variantName: z.string().trim().min(1).max(120),
  size: z.string().trim().max(40).optional(),
  color: z.string().trim().max(40).optional(),
  design: z.string().trim().max(60).optional(),
  modelName: z.string().trim().max(80).optional(),
  purchaseCost: z.coerce.number().min(0).optional(),
  sellingPrice: z.coerce.number().positive().optional(),
  openingStock: z.coerce.number().int().min(0).optional(),
  storeId: z.string().optional(),
  reorderThreshold: z.coerce.number().int().min(0).default(5),
});

const createProductSchema = z.object({
  name: z.string().trim().min(2).max(180),
  sku: z.string().trim().min(1).max(80),
  barcode: z.string().trim().max(80).optional(),
  description: z.string().trim().max(1000).optional(),
  categoryName: z.string().trim().max(100).optional(),
  categoryId: z.string().optional(),
  brandName: z.string().trim().max(100).optional(),
  brandId: z.string().optional(),
  supplierId: z.string().optional(),
  purchaseCost: z.coerce.number().min(0).optional(),
  sellingPrice: z.coerce.number().positive(),
  mrp: z.coerce.number().positive().optional(),
  imageUrl: z.string().trim().max(500).optional(),
  season: z.string().trim().max(60).optional(),
  variants: z.array(variantInputSchema).optional(),
});

router.post(
  '/products',
  requirePermission('products:write'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const input = createProductSchema.parse(req.body);

    const product = await prisma.$transaction(async (tx) => {
      let categoryId = input.categoryId || null;
      if (!categoryId && input.categoryName) {
        const slug = slugify(input.categoryName);
        const cat = await tx.category.upsert({
          where: { businessId_slug: { businessId, slug } },
          update: {},
          create: { businessId, name: input.categoryName, slug },
        });
        categoryId = cat.id;
      }

      let brandId = input.brandId || null;
      if (!brandId && input.brandName) {
        const brand = await tx.brand.upsert({
          where: { businessId_name: { businessId, name: input.brandName } },
          update: {},
          create: { businessId, name: input.brandName },
        });
        brandId = brand.id;
      }

      if (input.supplierId) {
        const sup = await tx.supplier.findFirst({ where: { id: input.supplierId, businessId } });
        if (!sup) throw new AppError(404, 'Supplier not found in this business.', 'NOT_FOUND');
      }

      const created = await tx.product.create({
        data: {
          businessId,
          categoryId,
          brandId,
          supplierId: input.supplierId || null,
          name: input.name,
          sku: input.sku,
          barcode: input.barcode || null,
          description: input.description || null,
          purchaseCost: input.purchaseCost ?? null,
          sellingPrice: input.sellingPrice,
          mrp: input.mrp ?? null,
          imageUrl: input.imageUrl || null,
          season: input.season || null,
        },
      });

      const variantsToCreate =
        input.variants && input.variants.length > 0
          ? input.variants
          : [
              {
                sku: `${input.sku}-STD`,
                variantName: 'Standard',
                reorderThreshold: 5,
              },
            ];

      for (const v of variantsToCreate) {
        const variant = await tx.productVariant.create({
          data: {
            businessId,
            productId: created.id,
            sku: v.sku,
            barcode: v.barcode || null,
            variantName: v.variantName,
            size: v.size || null,
            color: v.color || null,
            design: v.design || null,
            modelName: v.modelName || null,
            purchaseCost: v.purchaseCost ?? input.purchaseCost ?? null,
            sellingPrice: v.sellingPrice ?? input.sellingPrice,
          },
        });

        if (v.storeId && v.openingStock !== undefined) {
          const store = await tx.store.findFirst({ where: { id: v.storeId, businessId } });
          if (!store) throw new AppError(404, 'Store not found in this business.', 'NOT_FOUND');

          await tx.inventory.create({
            data: {
              businessId,
              storeId: store.id,
              productVariantId: variant.id,
              openingStock: v.openingStock,
              currentStock: v.openingStock,
              reorderThreshold: v.reorderThreshold ?? 5,
              lastReceivedAt: v.openingStock > 0 ? new Date() : null,
            },
          });

          if (v.openingStock > 0) {
            await tx.inventoryMovement.create({
              data: {
                businessId,
                storeId: store.id,
                productVariantId: variant.id,
                userId: req.auth!.userId,
                previousQuantity: 0,
                changeQuantity: v.openingStock,
                newQuantity: v.openingStock,
                reason: 'OPENING_STOCK',
                referenceType: 'PRODUCT_CREATE',
                referenceId: created.id,
                notes: 'Initial opening stock upon product creation',
              },
            });
          }
        }
      }

      return tx.product.findUniqueOrThrow({
        where: { id: created.id },
        include: { variants: true, category: true, brand: true },
      });
    });

    await recordAuditLog({
      businessId,
      userId: req.auth!.userId,
      action: 'PRODUCT_CREATED',
      entityType: 'Product',
      entityId: product.id,
      metadata: { sku: product.sku, variantsCount: product.variants.length },
      req,
    });

    res.status(201).json({ success: true, data: product });
  })
);

router.patch(
  '/products/:productId',
  requirePermission('products:write'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const { productId } = req.params;
    const input = createProductSchema
      .partial()
      .extend({ status: z.enum(['ACTIVE', 'INACTIVE', 'ARCHIVED']).optional() })
      .parse(req.body);

    const existing = await prisma.product.findFirst({ where: { id: productId, businessId } });
    if (!existing) throw new AppError(404, 'Product not found in this business.', 'NOT_FOUND');

    const updated = await prisma.product.update({
      where: { id: productId },
      data: {
        name: input.name,
        barcode: input.barcode,
        description: input.description,
        purchaseCost: input.purchaseCost,
        sellingPrice: input.sellingPrice,
        mrp: input.mrp,
        imageUrl: input.imageUrl,
        season: input.season,
        status: input.status,
      },
      include: { variants: true, category: true, brand: true },
    });

    res.json({ success: true, data: updated });
  })
);

router.post(
  '/products/:productId/variants',
  requirePermission('products:write'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const businessId = req.auth!.businessId!;
    const { productId } = req.params;
    const input = variantInputSchema.parse(req.body);

    const product = await prisma.product.findFirst({ where: { id: productId, businessId } });
    if (!product) throw new AppError(404, 'Product not found in this business.', 'NOT_FOUND');

    const variant = await prisma.$transaction(async (tx) => {
      const created = await tx.productVariant.create({
        data: {
          businessId,
          productId,
          sku: input.sku,
          barcode: input.barcode || null,
          variantName: input.variantName,
          size: input.size || null,
          color: input.color || null,
          design: input.design || null,
          modelName: input.modelName || null,
          purchaseCost: input.purchaseCost ?? product.purchaseCost,
          sellingPrice: input.sellingPrice ?? product.sellingPrice,
        },
      });

      if (input.storeId && input.openingStock !== undefined) {
        const store = await tx.store.findFirst({ where: { id: input.storeId, businessId } });
        if (!store) throw new AppError(404, 'Store not found in this business.', 'NOT_FOUND');

        await tx.inventory.create({
          data: {
            businessId,
            storeId: store.id,
            productVariantId: created.id,
            openingStock: input.openingStock,
            currentStock: input.openingStock,
            reorderThreshold: input.reorderThreshold,
            lastReceivedAt: input.openingStock > 0 ? new Date() : null,
          },
        });

        if (input.openingStock > 0) {
          await tx.inventoryMovement.create({
            data: {
              businessId,
              storeId: store.id,
              productVariantId: created.id,
              userId: req.auth!.userId,
              previousQuantity: 0,
              changeQuantity: input.openingStock,
              newQuantity: input.openingStock,
              reason: 'OPENING_STOCK',
              notes: 'Opening stock added with variant creation',
            },
          });
        }
      }

      return created;
    });

    res.status(201).json({ success: true, data: variant });
  })
);

export default router;
