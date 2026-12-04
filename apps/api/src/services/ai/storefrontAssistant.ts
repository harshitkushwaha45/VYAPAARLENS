import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../middleware/errorHandler.js';

export async function queryStorefrontAssistant(slug: string, userQuery: string) {
  const business = await prisma.business.findUnique({
    where: { slug },
    include: {
      stores: { where: { isActive: true } },
    },
  });

  if (
    !business ||
    !business.storefrontEnabled ||
    business.status === 'DEACTIVATED' ||
    business.status === 'SUSPENDED'
  ) {
    throw new AppError(404, 'Storefront not found.', 'STOREFRONT_NOT_FOUND');
  }

  const q = userQuery.toLowerCase();

  // Contact / location queries answered strictly from verified business records
  if (
    q.includes('contact') ||
    q.includes('phone') ||
    q.includes('whatsapp') ||
    q.includes('address') ||
    q.includes('location') ||
    q.includes('where') ||
    q.includes('संपर्क') ||
    q.includes('पता')
  ) {
    const storeDetails = business.stores
      .map((s) => `${s.name} (${s.city}${s.address ? `, ${s.address}` : ''})`)
      .join('; ');
    return {
      reply: `You can reach ${business.name} on mobile/WhatsApp at ${business.whatsappNumber || business.mobile}. Store locations: ${storeDetails || business.city}.`,
      matchedProducts: [],
      contactInfo: {
        phone: business.mobile,
        whatsapp: business.whatsappNumber || business.mobile,
        city: business.city,
        address: business.address,
        stores: business.stores.map((s) => ({ name: s.name, city: s.city, address: s.address })),
      },
    };
  }

  // Extract optional max price ("under 1000", "below ₹1,500")
  const priceMatch = q.match(/(?:under|below|less than|<=|max|₹|rs\.?)\s*([0-9,]+)/i);
  const maxPrice = priceMatch ? Number(priceMatch[1].replace(/,/g, '')) : null;

  const products = await prisma.product.findMany({
    where: {
      businessId: business.id,
      status: 'ACTIVE',
      ...(maxPrice && !Number.isNaN(maxPrice) ? { sellingPrice: { lte: maxPrice } } : {}),
    },
    include: {
      category: { select: { name: true } },
      variants: {
        where: { status: 'ACTIVE' },
        include: {
          inventories: {
            select: {
              currentStock: true,
              store: { select: { name: true, city: true } },
            },
          },
        },
      },
    },
    take: 50,
  });

  const keywords = q
    .replace(/(?:under|below|less than|<=|max)\s*[₹rs.\s]*[0-9,]+/gi, ' ')
    .replace(/\b(show|me|do|you|have|anything|in|for|the|with|price|rs)\b|₹/gi, ' ')
    .split(/\s+/)
    .map((w) => w.trim().replace(/^['"]|['"]$/g, ''))
    .filter((w) => w.length >= 2 && !/^[0-9,]+$/.test(w))
    .map((w) => (w.length > 4 && w.endsWith('s') ? w.slice(0, -1) : w));

  const scored = products
    .map((p) => {
      const haystack = [
        p.name,
        p.description || '',
        p.category?.name || '',
        ...p.variants.map((v) => `${v.variantName} ${v.color || ''} ${v.size || ''}`),
      ]
        .join(' ')
        .toLowerCase();

      const hits = keywords.filter((kw) => haystack.includes(kw)).length;
      const availableVariants = p.variants
        .map((v) => ({
          sku: v.sku,
          variantName: v.variantName,
          color: v.color,
          size: v.size,
          sellingPrice: Number(v.sellingPrice ?? p.sellingPrice),
          stock: v.inventories.reduce((sum, inv) => sum + inv.currentStock, 0),
        }))
        .filter((v) => v.stock > 0);

      return {
        product: p,
        hits,
        availableVariants,
      };
    })
    .filter((item) => (keywords.length === 0 ? true : item.hits > 0))
    .sort((a, b) => b.hits - a.hits)
    .slice(0, 6);

  if (scored.length === 0) {
    return {
      reply: `No exact matching active products were found in ${business.name}'s current catalogue${maxPrice ? ` under ₹${maxPrice}` : ''}. Please contact the store on ${business.whatsappNumber || business.mobile} for latest arrivals.`,
      matchedProducts: [],
    };
  }

  const summaryLines = scored.map((m) => {
    const price = Number(m.product.sellingPrice);
    const inStockCount = m.availableVariants.reduce((sum, v) => sum + v.stock, 0);
    const variantColors = Array.from(
      new Set(m.availableVariants.map((v) => v.color).filter(Boolean))
    ).join(', ');
    return `• ${m.product.name} — ₹${price} (${inStockCount > 0 ? `${inStockCount} units in stock` : 'currently out of stock'}${variantColors ? `; colours: ${variantColors}` : ''})`;
  });

  return {
    reply: `Here is what is currently in ${business.name}'s verified catalogue${maxPrice ? ` under ₹${maxPrice}` : ''}:\n${summaryLines.join('\n')}`,
    matchedProducts: scored.map((m) => ({
      id: m.product.id,
      name: m.product.name,
      sellingPrice: Number(m.product.sellingPrice),
      category: m.product.category?.name ?? null,
      availableVariants: m.availableVariants,
    })),
  };
}
