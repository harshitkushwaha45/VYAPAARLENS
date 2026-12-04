export const BUSINESS_CATEGORIES = [
  'CLOTHING',
  'FOOTWEAR',
  'FASHION_BOUTIQUE',
  'GROCERY',
  'SUPERMARKET',
  'COSMETICS',
  'ELECTRONICS',
  'MOBILE_SHOP',
  'WHOLESALE',
  'DISTRIBUTOR',
  'OTHER_RETAIL',
] as const;

export type BusinessCategory = (typeof BUSINESS_CATEGORIES)[number];

export const BUSINESS_CATEGORY_LABELS: Record<BusinessCategory, string> = {
  CLOTHING: 'Clothing Store',
  FOOTWEAR: 'Footwear Shop',
  FASHION_BOUTIQUE: 'Fashion Boutique',
  GROCERY: 'Grocery & Kirana Store',
  SUPERMARKET: 'Supermarket',
  COSMETICS: 'Cosmetics & Beauty',
  ELECTRONICS: 'Electronics Retailer',
  MOBILE_SHOP: 'Mobile & Accessories Shop',
  WHOLESALE: 'Wholesaler',
  DISTRIBUTOR: 'Distributor',
  OTHER_RETAIL: 'Other Retail Business',
};

export const USER_ROLES = [
  'PLATFORM_ADMIN',
  'BUSINESS_OWNER',
  'STORE_MANAGER',
  'STAFF_MEMBER',
  'READ_ONLY_ANALYST',
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export type Permission =
  | 'business:manage'
  | 'team:manage'
  | 'stores:write'
  | 'stores:read'
  | 'products:write'
  | 'products:read'
  | 'inventory:write'
  | 'inventory:read'
  | 'imports:write'
  | 'imports:read'
  | 'sales:write'
  | 'sales:read'
  | 'analytics:read'
  | 'reports:export'
  | 'deadstock:approve'
  | 'customers:write'
  | 'customers:read'
  | 'campaigns:approve'
  | 'campaigns:draft'
  | 'campaigns:read'
  | 'ai:query'
  | 'platform:admin';

export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  PLATFORM_ADMIN: [
    'platform:admin',
    'business:manage',
    'team:manage',
    'stores:write',
    'stores:read',
    'products:write',
    'products:read',
    'inventory:write',
    'inventory:read',
    'imports:write',
    'imports:read',
    'sales:write',
    'sales:read',
    'analytics:read',
    'reports:export',
    'deadstock:approve',
    'customers:write',
    'customers:read',
    'campaigns:approve',
    'campaigns:draft',
    'campaigns:read',
    'ai:query',
  ],
  BUSINESS_OWNER: [
    'business:manage',
    'team:manage',
    'stores:write',
    'stores:read',
    'products:write',
    'products:read',
    'inventory:write',
    'inventory:read',
    'imports:write',
    'imports:read',
    'sales:write',
    'sales:read',
    'analytics:read',
    'reports:export',
    'deadstock:approve',
    'customers:write',
    'customers:read',
    'campaigns:approve',
    'campaigns:draft',
    'campaigns:read',
    'ai:query',
  ],
  STORE_MANAGER: [
    'stores:read',
    'products:write',
    'products:read',
    'inventory:write',
    'inventory:read',
    'imports:write',
    'imports:read',
    'sales:write',
    'sales:read',
    'analytics:read',
    'reports:export',
    'customers:write',
    'customers:read',
    'campaigns:draft',
    'campaigns:read',
    'ai:query',
  ],
  STAFF_MEMBER: [
    'stores:read',
    'products:read',
    'inventory:write',
    'inventory:read',
    'sales:write',
    'sales:read',
    'customers:write',
    'customers:read',
  ],
  READ_ONLY_ANALYST: [
    'stores:read',
    'products:read',
    'inventory:read',
    'imports:read',
    'sales:read',
    'analytics:read',
    'reports:export',
    'customers:read',
    'campaigns:read',
    'ai:query',
  ],
};

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export const STOCK_HEALTH_LABELS = [
  'HEALTHY',
  'MONITOR',
  'SLOW_MOVING',
  'NEEDS_ATTENTION',
  'DEAD_STOCK_CANDIDATE',
] as const;

export type StockHealthLabel = (typeof STOCK_HEALTH_LABELS)[number];

export const STOCK_HEALTH_DISPLAY: Record<StockHealthLabel, string> = {
  HEALTHY: 'Healthy',
  MONITOR: 'Monitor',
  SLOW_MOVING: 'Slow Moving',
  NEEDS_ATTENTION: 'Needs Attention',
  DEAD_STOCK_CANDIDATE: 'Dead Stock Candidate',
};

export const MOVEMENT_REASONS = [
  'OPENING_STOCK',
  'STOCK_RECEIVED',
  'SALE',
  'RETURN_IN',
  'DAMAGED',
  'ADJUSTMENT_ADD',
  'ADJUSTMENT_SUB',
  'TRANSFER_OUT',
  'TRANSFER_IN',
] as const;

export type MovementReason = (typeof MOVEMENT_REASONS)[number];

export function formatINR(amount: number | string | null | undefined): string {
  if (amount === null || amount === undefined || Number.isNaN(Number(amount))) {
    return '₹0';
  }
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(Number(amount));
}

export function formatNumberIN(value: number | string | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '0';
  }
  return new Intl.NumberFormat('en-IN').format(Number(value));
}

export const BRAND = {
  name: 'VyapaarLens',
  productName: 'VyapaarLens Retail',
  tagline: 'See Your Business. Grow Smarter.',
  agencyHeadline: 'Transform Your Traditional Business Into an Intelligent Business.',
  agencySubtitle:
    'Understand your inventory, improve business operations, automate customer engagement and make smarter decisions with VyapaarLens.',
} as const;
