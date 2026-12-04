import crypto from 'node:crypto';
import { parse as parseCsv } from 'csv-parse/sync';
import * as XLSX from 'xlsx';
import type { ImportType } from '@prisma/client';
import { prisma } from '../../lib/prisma.js';
import { AppError } from '../../middleware/errorHandler.js';

export interface TemplateField {
  key: string;
  label: string;
  required: boolean;
  aliases: string[];
  example: string;
}

export const IMPORT_TEMPLATES: Record<ImportType, TemplateField[]> = {
  PRODUCTS: [
    { key: 'sku', label: 'Product SKU', required: true, aliases: ['sku', 'product_sku', 'item_code'], example: 'SHIRT-001' },
    { key: 'name', label: 'Product Name', required: true, aliases: ['name', 'product_name', 'item_name'], example: "Men's Oxford Casual Shirt" },
    { key: 'category', label: 'Category', required: false, aliases: ['category', 'category_name'], example: 'Men Shirts' },
    { key: 'brand', label: 'Brand', required: false, aliases: ['brand', 'brand_name'], example: 'VastraCraft' },
    { key: 'supplier', label: 'Supplier', required: false, aliases: ['supplier', 'vendor'], example: 'Surat Textile Mills' },
    { key: 'barcode', label: 'Barcode', required: false, aliases: ['barcode', 'ean'], example: '890100100101' },
    { key: 'purchaseCost', label: 'Purchase Cost', required: false, aliases: ['purchase_cost', 'cost', 'cost_price', 'cp'], example: '520' },
    { key: 'sellingPrice', label: 'Selling Price', required: true, aliases: ['selling_price', 'price', 'sp', 'rate'], example: '999' },
    { key: 'mrp', label: 'MRP', required: false, aliases: ['mrp'], example: '1299' },
    { key: 'description', label: 'Description', required: false, aliases: ['description', 'desc'], example: 'Cotton casual shirt' },
  ],
  VARIANTS: [
    { key: 'productSku', label: 'Parent Product SKU', required: true, aliases: ['product_sku', 'parent_sku'], example: 'SHIRT-001' },
    { key: 'sku', label: 'Variant SKU', required: true, aliases: ['variant_sku', 'sku'], example: 'SHIRT-001-BLK-M' },
    { key: 'variantName', label: 'Variant Name', required: true, aliases: ['variant_name', 'variant'], example: 'Black / M' },
    { key: 'size', label: 'Size', required: false, aliases: ['size'], example: 'M' },
    { key: 'color', label: 'Color', required: false, aliases: ['color', 'colour'], example: 'Black' },
    { key: 'design', label: 'Design', required: false, aliases: ['design', 'pattern'], example: 'Solid' },
    { key: 'purchaseCost', label: 'Purchase Cost', required: false, aliases: ['purchase_cost', 'cost'], example: '520' },
    { key: 'sellingPrice', label: 'Selling Price', required: false, aliases: ['selling_price', 'price'], example: '999' },
  ],
  INVENTORY: [
    { key: 'variantSku', label: 'Variant SKU', required: true, aliases: ['variant_sku', 'sku'], example: 'SHIRT-001-BLK-M' },
    { key: 'storeCode', label: 'Store Code', required: false, aliases: ['store_code', 'outlet_code', 'store'], example: 'JPR-01' },
    { key: 'quantity', label: 'Stock Quantity', required: true, aliases: ['quantity', 'current_stock', 'stock', 'qty'], example: '25' },
    { key: 'reorderThreshold', label: 'Reorder Threshold', required: false, aliases: ['reorder_threshold', 'min_stock'], example: '5' },
    { key: 'receivedDate', label: 'Receipt Date (YYYY-MM-DD)', required: false, aliases: ['received_date', 'receipt_date', 'last_received_at'], example: '2026-11-15' },
  ],
  SALES: [
    { key: 'invoiceNumber', label: 'Invoice / Bill Number', required: true, aliases: ['invoice_number', 'bill_no', 'invoice', 'bill_number'], example: 'INV-2026-1001' },
    { key: 'soldAt', label: 'Sale Date (YYYY-MM-DD)', required: true, aliases: ['sold_at', 'sale_date', 'date', 'bill_date'], example: '2026-11-28' },
    { key: 'storeCode', label: 'Store Code', required: false, aliases: ['store_code', 'outlet_code'], example: 'JPR-01' },
    { key: 'variantSku', label: 'Variant SKU', required: true, aliases: ['variant_sku', 'sku'], example: 'SHIRT-001-BLK-M' },
    { key: 'quantity', label: 'Quantity Sold', required: true, aliases: ['quantity', 'qty', 'units'], example: '2' },
    { key: 'unitPrice', label: 'Unit Selling Price', required: true, aliases: ['unit_price', 'price', 'rate'], example: '999' },
    { key: 'discountAmount', label: 'Discount Amount', required: false, aliases: ['discount', 'discount_amount'], example: '0' },
    { key: 'paymentMethod', label: 'Payment Method', required: false, aliases: ['payment_method', 'payment'], example: 'UPI' },
    { key: 'customerMobile', label: 'Customer Mobile', required: false, aliases: ['customer_mobile', 'mobile', 'phone'], example: '9829100001' },
    { key: 'customerName', label: 'Customer Name', required: false, aliases: ['customer_name'], example: 'Amitabh Joshi' },
  ],
  SALE_ITEMS: [
    { key: 'invoiceNumber', label: 'Existing Invoice Number', required: true, aliases: ['invoice_number', 'bill_no'], example: 'INV-2026-1001' },
    { key: 'storeCode', label: 'Store Code', required: false, aliases: ['store_code'], example: 'JPR-01' },
    { key: 'variantSku', label: 'Variant SKU', required: true, aliases: ['variant_sku', 'sku'], example: 'SHIRT-001-BLK-M' },
    { key: 'quantity', label: 'Quantity', required: true, aliases: ['quantity', 'qty'], example: '1' },
    { key: 'unitPrice', label: 'Unit Price', required: true, aliases: ['unit_price', 'price'], example: '999' },
    { key: 'discountAmount', label: 'Line Discount', required: false, aliases: ['discount', 'discount_amount'], example: '0' },
  ],
  CUSTOMERS: [
    { key: 'name', label: 'Customer Name', required: true, aliases: ['name', 'customer_name', 'full_name'], example: 'Amitabh Joshi' },
    { key: 'mobile', label: 'Mobile Number', required: true, aliases: ['mobile', 'phone', 'whatsapp'], example: '9829100001' },
    { key: 'email', label: 'Email (Optional)', required: false, aliases: ['email'], example: 'amitabh@example.com' },
    { key: 'city', label: 'City', required: false, aliases: ['city'], example: 'Jaipur' },
    { key: 'whatsappConsent', label: 'WhatsApp Consent (YES/NO)', required: false, aliases: ['whatsapp_consent', 'consent'], example: 'YES' },
    { key: 'preferredCategories', label: 'Preferred Categories', required: false, aliases: ['preferred_categories', 'categories'], example: 'Men Shirts' },
  ],
};

export function parseSpreadsheetBuffer(buffer: Buffer, fileName: string) {
  const ext = fileName.toLowerCase().split('.').pop();
  const fileHash = crypto.createHash('sha256').update(buffer).digest('hex');

  let rows: Record<string, unknown>[] = [];
  if (ext === 'csv') {
    const text = buffer.toString('utf8').replace(/^\uFEFF/, '');
    rows = parseCsv(text, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
    }) as Record<string, unknown>[];
  } else if (ext === 'xlsx' || ext === 'xls') {
    const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });
    const firstSheet = workbook.SheetNames[0];
    if (!firstSheet) throw new AppError(400, 'Uploaded workbook has no sheets.', 'EMPTY_FILE');
    const sheet = workbook.Sheets[firstSheet];
    rows = XLSX.utils.sheet_to_json(sheet, { defval: '' }) as Record<string, unknown>[];
  } else {
    throw new AppError(400, 'Only CSV (.csv) and Excel (.xlsx, .xls) files are supported.', 'UNSUPPORTED_FILE');
  }

  const headers = rows.length > 0 ? Object.keys(rows[0]) : [];
  return { fileHash, headers, rows };
}

export function suggestColumnMapping(headers: string[], importType: ImportType): Record<string, string> {
  const fields = IMPORT_TEMPLATES[importType];
  const mapping: Record<string, string> = {};

  const normalize = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

  for (const field of fields) {
    const targetNames = [field.key, field.label, ...field.aliases].map(normalize);
    const match = headers.find((h) => targetNames.includes(normalize(h)));
    if (match) mapping[field.key] = match;
  }
  return mapping;
}

export function buildTemplateCsv(importType: ImportType): string {
  const fields = IMPORT_TEMPLATES[importType];
  const header = fields.map((f) => f.key).join(',');
  const sample = fields.map((f) => `"${f.example.replace(/"/g, '""')}"`).join(',');
  return `${header}\n${sample}\n`;
}

export function buildTemplateXlsx(importType: ImportType): Buffer {
  const fields = IMPORT_TEMPLATES[importType];
  const row: Record<string, string> = {};
  for (const f of fields) row[f.key] = f.example;
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet([row]);
  XLSX.utils.book_append_sheet(wb, ws, importType);
  return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
}

interface ValidationErrorItem {
  rowNumber: number;
  field: string;
  rawValue: string;
  message: string;
  rawRow: Record<string, unknown>;
}

function getMappedVal(row: Record<string, unknown>, mapping: Record<string, string>, key: string): string {
  const col = mapping[key] || key;
  const raw = row[col];
  if (raw === undefined || raw === null) return '';
  if (raw instanceof Date) return raw.toISOString().slice(0, 10);
  return String(raw).trim();
}

function parseOptionalDate(val: string): Date | null | 'INVALID' {
  if (!val) return null;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return 'INVALID';
  return d;
}

export async function validateAndExecuteImport(params: {
  businessId: string;
  userId: string;
  storeId?: string;
  importType: ImportType;
  fileName: string;
  buffer: Buffer;
  columnMapping: Record<string, string>;
  dryRun: boolean;
  skipInvalidRows: boolean;
}) {
  const { businessId, userId, importType, fileName, buffer, columnMapping, dryRun, skipInvalidRows } = params;
  const { fileHash, headers, rows } = parseSpreadsheetBuffer(buffer, fileName);

  if (rows.length === 0) {
    throw new AppError(400, 'Uploaded file contains zero data rows.', 'EMPTY_FILE');
  }

  const previousSameFile = await prisma.importJob.findFirst({
    where: { businessId, fileHash, status: { in: ['IMPORTED', 'PARTIAL'] } },
    orderBy: { createdAt: 'desc' },
  });

  const [stores, existingProducts, existingVariants, existingSales] = await Promise.all([
    prisma.store.findMany({ where: { businessId } }),
    prisma.product.findMany({ where: { businessId }, select: { id: true, sku: true, purchaseCost: true, sellingPrice: true } }),
    prisma.productVariant.findMany({
      where: { businessId },
      select: { id: true, sku: true, productId: true, purchaseCost: true, sellingPrice: true },
    }),
    prisma.sale.findMany({
      where: { businessId },
      select: { id: true, storeId: true, invoiceNumber: true },
    }),
  ]);

  const defaultStore =
    (params.storeId ? stores.find((s) => s.id === params.storeId) : null) ||
    stores.find((s) => s.isPrimary) ||
    stores[0];

  const storeByCode = new Map(stores.map((s) => [s.code.toUpperCase(), s]));
  const productBySku = new Map(existingProducts.map((p) => [p.sku.toUpperCase(), p]));
  const productById = new Map(existingProducts.map((p) => [p.id, p]));
  const variantBySku = new Map(existingVariants.map((v) => [v.sku.toUpperCase(), v]));
  const existingInvoiceKeys = new Set(existingSales.map((s) => `${s.storeId}::${s.invoiceNumber.toUpperCase()}`));

  const errors: ValidationErrorItem[] = [];
  const validRows: Array<{ rowNumber: number; data: Record<string, unknown> }> = [];

  const seenSkusInFile = new Set<string>();
  const seenInvoicesInFile = new Set<string>();
  const seenMobilesInFile = new Set<string>();

  for (let i = 0; i < rows.length; i++) {
    const rowNumber = i + 2; // +1 for 1-based, +1 for header row
    const rawRow = rows[i];
    const rowErrors: ValidationErrorItem[] = [];

    const addErr = (field: string, rawValue: string, message: string) => {
      rowErrors.push({ rowNumber, field, rawValue, message, rawRow });
    };

    if (importType === 'PRODUCTS') {
      const sku = getMappedVal(rawRow, columnMapping, 'sku').toUpperCase();
      const name = getMappedVal(rawRow, columnMapping, 'name');
      const spRaw = getMappedVal(rawRow, columnMapping, 'sellingPrice');
      const cpRaw = getMappedVal(rawRow, columnMapping, 'purchaseCost');
      const mrpRaw = getMappedVal(rawRow, columnMapping, 'mrp');

      if (!sku) addErr('sku', sku, 'Product SKU is required.');
      else if (seenSkusInFile.has(sku)) addErr('sku', sku, 'Duplicate Product SKU in uploaded file.');
      if (!name) addErr('name', name, 'Product Name is required.');

      const sellingPrice = Number(spRaw);
      if (!spRaw || Number.isNaN(sellingPrice) || sellingPrice <= 0) {
        addErr('sellingPrice', spRaw, 'Selling Price must be a positive number.');
      }
      const purchaseCost = cpRaw ? Number(cpRaw) : null;
      if (cpRaw && (Number.isNaN(purchaseCost!) || purchaseCost! < 0)) {
        addErr('purchaseCost', cpRaw, 'Purchase Cost cannot be negative or non-numeric.');
      }
      const mrp = mrpRaw ? Number(mrpRaw) : null;
      if (mrpRaw && (Number.isNaN(mrp!) || mrp! <= 0)) {
        addErr('mrp', mrpRaw, 'MRP must be a positive number.');
      }

      if (rowErrors.length === 0) {
        seenSkusInFile.add(sku);
        validRows.push({
          rowNumber,
          data: {
            sku,
            name,
            category: getMappedVal(rawRow, columnMapping, 'category'),
            brand: getMappedVal(rawRow, columnMapping, 'brand'),
            supplier: getMappedVal(rawRow, columnMapping, 'supplier'),
            barcode: getMappedVal(rawRow, columnMapping, 'barcode'),
            description: getMappedVal(rawRow, columnMapping, 'description'),
            purchaseCost,
            sellingPrice,
            mrp,
          },
        });
      }
    } else if (importType === 'VARIANTS') {
      const productSku = getMappedVal(rawRow, columnMapping, 'productSku').toUpperCase();
      const sku = getMappedVal(rawRow, columnMapping, 'sku').toUpperCase();
      const variantName = getMappedVal(rawRow, columnMapping, 'variantName');
      const spRaw = getMappedVal(rawRow, columnMapping, 'sellingPrice');
      const cpRaw = getMappedVal(rawRow, columnMapping, 'purchaseCost');

      if (!productSku || !productBySku.has(productSku)) {
        addErr('productSku', productSku, 'Parent Product SKU not found in your catalog.');
      }
      if (!sku) addErr('sku', sku, 'Variant SKU is required.');
      else if (seenSkusInFile.has(sku)) addErr('sku', sku, 'Duplicate Variant SKU in uploaded file.');
      if (!variantName) addErr('variantName', variantName, 'Variant Name is required.');

      const sellingPrice = spRaw ? Number(spRaw) : null;
      if (spRaw && (Number.isNaN(sellingPrice!) || sellingPrice! <= 0)) {
        addErr('sellingPrice', spRaw, 'Variant Selling Price must be positive.');
      }
      const purchaseCost = cpRaw ? Number(cpRaw) : null;
      if (cpRaw && (Number.isNaN(purchaseCost!) || purchaseCost! < 0)) {
        addErr('purchaseCost', cpRaw, 'Variant Purchase Cost cannot be negative.');
      }

      if (rowErrors.length === 0) {
        seenSkusInFile.add(sku);
        validRows.push({
          rowNumber,
          data: {
            productId: productBySku.get(productSku)!.id,
            sku,
            variantName,
            size: getMappedVal(rawRow, columnMapping, 'size'),
            color: getMappedVal(rawRow, columnMapping, 'color'),
            design: getMappedVal(rawRow, columnMapping, 'design'),
            purchaseCost,
            sellingPrice,
          },
        });
      }
    } else if (importType === 'INVENTORY') {
      const variantSku = getMappedVal(rawRow, columnMapping, 'variantSku').toUpperCase();
      const storeCode = getMappedVal(rawRow, columnMapping, 'storeCode').toUpperCase();
      const qtyRaw = getMappedVal(rawRow, columnMapping, 'quantity');
      const reorderRaw = getMappedVal(rawRow, columnMapping, 'reorderThreshold');
      const recRaw = getMappedVal(rawRow, columnMapping, 'receivedDate');

      const variant = variantBySku.get(variantSku);
      if (!variantSku || !variant) {
        addErr('variantSku', variantSku, 'Unknown Variant SKU. Import products/variants first.');
      }

      const targetStore = storeCode ? storeByCode.get(storeCode) : defaultStore;
      if (!targetStore) {
        addErr('storeCode', storeCode, 'Unknown Store Code and no default store selected.');
      }

      const quantity = Number(qtyRaw);
      if (qtyRaw === '' || !Number.isInteger(quantity) || quantity < 0) {
        addErr('quantity', qtyRaw, 'Stock Quantity must be a non-negative integer.');
      }
      const reorderThreshold = reorderRaw ? Number(reorderRaw) : 5;
      if (reorderRaw && (!Number.isInteger(reorderThreshold) || reorderThreshold < 0)) {
        addErr('reorderThreshold', reorderRaw, 'Reorder threshold must be a non-negative integer.');
      }
      const receivedDate = parseOptionalDate(recRaw);
      if (receivedDate === 'INVALID') {
        addErr('receivedDate', recRaw, 'Invalid Receipt Date format (expected YYYY-MM-DD).');
      }

      if (rowErrors.length === 0) {
        validRows.push({
          rowNumber,
          data: {
            variantId: variant!.id,
            storeId: targetStore!.id,
            quantity,
            reorderThreshold,
            receivedDate: receivedDate === 'INVALID' ? null : receivedDate,
          },
        });
      }
    } else if (importType === 'SALES') {
      const invoiceNumber = getMappedVal(rawRow, columnMapping, 'invoiceNumber').toUpperCase();
      const soldAtRaw = getMappedVal(rawRow, columnMapping, 'soldAt');
      const storeCode = getMappedVal(rawRow, columnMapping, 'storeCode').toUpperCase();
      const variantSku = getMappedVal(rawRow, columnMapping, 'variantSku').toUpperCase();
      const qtyRaw = getMappedVal(rawRow, columnMapping, 'quantity');
      const priceRaw = getMappedVal(rawRow, columnMapping, 'unitPrice');
      const discRaw = getMappedVal(rawRow, columnMapping, 'discountAmount');

      const targetStore = storeCode ? storeByCode.get(storeCode) : defaultStore;
      if (!targetStore) addErr('storeCode', storeCode, 'Store code not found.');

      if (!invoiceNumber) addErr('invoiceNumber', invoiceNumber, 'Invoice Number is required.');
      else if (targetStore) {
        const key = `${targetStore.id}::${invoiceNumber}`;
        if (existingInvoiceKeys.has(key)) {
          addErr('invoiceNumber', invoiceNumber, 'Duplicate transaction: invoice already exists in this store.');
        }
      }

      const soldAt = parseOptionalDate(soldAtRaw);
      if (!soldAtRaw || !soldAt || soldAt === 'INVALID') {
        addErr('soldAt', soldAtRaw, 'Valid Sale Date is required (e.g. YYYY-MM-DD).');
      }

      const variant = variantBySku.get(variantSku);
      if (!variantSku || !variant) {
        addErr('variantSku', variantSku, 'Unknown Variant SKU.');
      }

      const quantity = Number(qtyRaw);
      if (!qtyRaw || !Number.isInteger(quantity) || quantity <= 0) {
        addErr('quantity', qtyRaw, 'Quantity sold must be a positive integer.');
      }

      const unitPrice = Number(priceRaw);
      if (!priceRaw || Number.isNaN(unitPrice) || unitPrice <= 0) {
        addErr('unitPrice', priceRaw, 'Unit Selling Price must be a positive number.');
      }

      const discountAmount = discRaw ? Number(discRaw) : 0;
      if (discRaw && (Number.isNaN(discountAmount) || discountAmount < 0)) {
        addErr('discountAmount', discRaw, 'Discount amount cannot be negative.');
      }

      if (rowErrors.length === 0 && targetStore) {
        const invKey = `${targetStore.id}::${invoiceNumber}`;
        seenInvoicesInFile.add(invKey);
        validRows.push({
          rowNumber,
          data: {
            invoiceNumber,
            soldAt,
            storeId: targetStore.id,
            variant: variant!,
            quantity,
            unitPrice,
            discountAmount,
            paymentMethod: getMappedVal(rawRow, columnMapping, 'paymentMethod') || 'CASH',
            customerMobile: getMappedVal(rawRow, columnMapping, 'customerMobile'),
            customerName: getMappedVal(rawRow, columnMapping, 'customerName'),
          },
        });
      }
    } else if (importType === 'SALE_ITEMS') {
      const invoiceNumber = getMappedVal(rawRow, columnMapping, 'invoiceNumber').toUpperCase();
      const storeCode = getMappedVal(rawRow, columnMapping, 'storeCode').toUpperCase();
      const variantSku = getMappedVal(rawRow, columnMapping, 'variantSku').toUpperCase();
      const qtyRaw = getMappedVal(rawRow, columnMapping, 'quantity');
      const priceRaw = getMappedVal(rawRow, columnMapping, 'unitPrice');
      const discRaw = getMappedVal(rawRow, columnMapping, 'discountAmount');

      const targetStore = storeCode ? storeByCode.get(storeCode) : defaultStore;
      if (!targetStore) addErr('storeCode', storeCode, 'Store code not found.');
      const existingSale = targetStore
        ? existingSales.find(
            (s) => s.storeId === targetStore.id && s.invoiceNumber.toUpperCase() === invoiceNumber
          )
        : undefined;
      if (!invoiceNumber || !existingSale) {
        addErr('invoiceNumber', invoiceNumber, 'Referenced invoice does not exist in this store.');
      }
      const variant = variantBySku.get(variantSku);
      if (!variantSku || !variant) addErr('variantSku', variantSku, 'Unknown Variant SKU.');

      const quantity = Number(qtyRaw);
      if (!qtyRaw || !Number.isInteger(quantity) || quantity <= 0) {
        addErr('quantity', qtyRaw, 'Quantity must be a positive integer.');
      }
      const unitPrice = Number(priceRaw);
      if (!priceRaw || Number.isNaN(unitPrice) || unitPrice <= 0) {
        addErr('unitPrice', priceRaw, 'Unit Price must be positive.');
      }
      const discountAmount = discRaw ? Number(discRaw) : 0;

      if (rowErrors.length === 0 && existingSale && variant && targetStore) {
        validRows.push({
          rowNumber,
          data: {
            saleId: existingSale.id,
            storeId: targetStore.id,
            variant,
            quantity,
            unitPrice,
            discountAmount,
          },
        });
      }
    } else if (importType === 'CUSTOMERS') {
      const name = getMappedVal(rawRow, columnMapping, 'name');
      const mobile = getMappedVal(rawRow, columnMapping, 'mobile').replace(/\s+/g, '');
      const email = getMappedVal(rawRow, columnMapping, 'email');

      if (!name) addErr('name', name, 'Customer Name is required.');
      if (!mobile || !/^[0-9+\-]{8,15}$/.test(mobile)) {
        addErr('mobile', mobile, 'Valid mobile number is required.');
      } else if (seenMobilesInFile.has(mobile)) {
        addErr('mobile', mobile, 'Duplicate customer mobile in uploaded file.');
      }

      if (rowErrors.length === 0) {
        seenMobilesInFile.add(mobile);
        validRows.push({
          rowNumber,
          data: {
            name,
            mobile,
            email: email || null,
            city: getMappedVal(rawRow, columnMapping, 'city') || null,
            whatsappConsent: getMappedVal(rawRow, columnMapping, 'whatsappConsent').toUpperCase(),
            preferredCategories: getMappedVal(rawRow, columnMapping, 'preferredCategories')
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean),
          },
        });
      }
    }

    errors.push(...rowErrors);
  }

  if (dryRun) {
    return {
      dryRun: true,
      duplicateFileWarning: previousSameFile
        ? `An identical file (${previousSameFile.fileName}) was already imported on ${previousSameFile.createdAt.toISOString()}.`
        : null,
      headers,
      totalRows: rows.length,
      validRows: validRows.length,
      errorRows: errors.length,
      errors: errors.slice(0, 100),
      previewSample: validRows.slice(0, 10).map((r) => ({ rowNumber: r.rowNumber, ...r.data })),
    };
  }

  if (errors.length > 0 && !skipInvalidRows) {
    const failedJob = await prisma.importJob.create({
      data: {
        businessId,
        storeId: defaultStore?.id ?? null,
        uploadedByUserId: userId,
        importType,
        fileName,
        fileHash,
        status: 'FAILED',
        columnMappingJson: columnMapping as object,
        totalRows: rows.length,
        validRows: validRows.length,
        importedRows: 0,
        skippedRows: rows.length,
        errorRows: errors.length,
        completedAt: new Date(),
        errors: {
          create: errors.slice(0, 200).map((e) => ({
            businessId,
            rowNumber: e.rowNumber,
            field: e.field,
            rawValue: e.rawValue,
            message: e.message,
            rawRowJson: e.rawRow as object,
          })),
        },
      },
      include: { errors: true },
    });
    return { dryRun: false, job: failedJob };
  }

  // Execute valid records inside a database transaction
  let importedCount = 0;

  await prisma.$transaction(async (tx) => {
    if (importType === 'PRODUCTS') {
      for (const item of validRows) {
        const d = item.data as {
          sku: string;
          name: string;
          category: string;
          brand: string;
          supplier: string;
          barcode: string;
          description: string;
          purchaseCost: number | null;
          sellingPrice: number;
          mrp: number | null;
        };

        let categoryId: string | null = null;
        if (d.category) {
          const slug = d.category.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'cat';
          const cat = await tx.category.upsert({
            where: { businessId_slug: { businessId, slug } },
            update: {},
            create: { businessId, name: d.category, slug },
          });
          categoryId = cat.id;
        }

        let brandId: string | null = null;
        if (d.brand) {
          const b = await tx.brand.upsert({
            where: { businessId_name: { businessId, name: d.brand } },
            update: {},
            create: { businessId, name: d.brand },
          });
          brandId = b.id;
        }

        let supplierId: string | null = null;
        if (d.supplier) {
          const sup = await tx.supplier.upsert({
            where: { businessId_name: { businessId, name: d.supplier } },
            update: {},
            create: { businessId, name: d.supplier },
          });
          supplierId = sup.id;
        }

        const existingProd = await tx.product.findUnique({
          where: { businessId_sku: { businessId, sku: d.sku } },
        });

        if (existingProd) {
          await tx.product.update({
            where: { id: existingProd.id },
            data: {
              name: d.name,
              categoryId: categoryId ?? existingProd.categoryId,
              brandId: brandId ?? existingProd.brandId,
              supplierId: supplierId ?? existingProd.supplierId,
              purchaseCost: d.purchaseCost ?? existingProd.purchaseCost,
              sellingPrice: d.sellingPrice,
              mrp: d.mrp ?? existingProd.mrp,
            },
          });
        } else {
          const prod = await tx.product.create({
            data: {
              businessId,
              categoryId,
              brandId,
              supplierId,
              sku: d.sku,
              name: d.name,
              barcode: d.barcode || null,
              description: d.description || null,
              purchaseCost: d.purchaseCost,
              sellingPrice: d.sellingPrice,
              mrp: d.mrp,
            },
          });
          await tx.productVariant.create({
            data: {
              businessId,
              productId: prod.id,
              sku: `${d.sku}-STD`,
              variantName: 'Standard',
              purchaseCost: d.purchaseCost,
              sellingPrice: d.sellingPrice,
            },
          });
        }
        importedCount += 1;
      }
    } else if (importType === 'VARIANTS') {
      for (const item of validRows) {
        const d = item.data as {
          productId: string;
          sku: string;
          variantName: string;
          size: string;
          color: string;
          design: string;
          purchaseCost: number | null;
          sellingPrice: number | null;
        };
        await tx.productVariant.upsert({
          where: { businessId_sku: { businessId, sku: d.sku } },
          update: {
            variantName: d.variantName,
            size: d.size || null,
            color: d.color || null,
            design: d.design || null,
            ...(d.purchaseCost !== null ? { purchaseCost: d.purchaseCost } : {}),
            ...(d.sellingPrice !== null ? { sellingPrice: d.sellingPrice } : {}),
          },
          create: {
            businessId,
            productId: d.productId,
            sku: d.sku,
            variantName: d.variantName,
            size: d.size || null,
            color: d.color || null,
            design: d.design || null,
            purchaseCost: d.purchaseCost,
            sellingPrice: d.sellingPrice,
          },
        });
        importedCount += 1;
      }
    } else if (importType === 'INVENTORY') {
      for (const item of validRows) {
        const d = item.data as {
          variantId: string;
          storeId: string;
          quantity: number;
          reorderThreshold: number;
          receivedDate: Date | null;
        };
        const existingInv = await tx.inventory.findUnique({
          where: {
            businessId_storeId_productVariantId: {
              businessId,
              storeId: d.storeId,
              productVariantId: d.variantId,
            },
          },
        });
        const prevQty = existingInv?.currentStock ?? 0;
        const delta = d.quantity - prevQty;

        if (existingInv) {
          await tx.inventory.update({
            where: { id: existingInv.id },
            data: {
              currentStock: d.quantity,
              reorderThreshold: d.reorderThreshold,
              ...(d.receivedDate ? { lastReceivedAt: d.receivedDate } : {}),
            },
          });
        } else {
          await tx.inventory.create({
            data: {
              businessId,
              storeId: d.storeId,
              productVariantId: d.variantId,
              openingStock: d.quantity,
              currentStock: d.quantity,
              reorderThreshold: d.reorderThreshold,
              lastReceivedAt: d.receivedDate,
            },
          });
        }

        if (delta !== 0) {
          await tx.inventoryMovement.create({
            data: {
              businessId,
              storeId: d.storeId,
              productVariantId: d.variantId,
              userId,
              previousQuantity: prevQty,
              changeQuantity: delta,
              newQuantity: d.quantity,
              reason: existingInv ? (delta > 0 ? 'ADJUSTMENT_ADD' : 'ADJUSTMENT_SUB') : 'OPENING_STOCK',
              referenceType: 'IMPORT',
              notes: `Stock updated via ${fileName}`,
            },
          });
        }
        importedCount += 1;
      }
    } else if (importType === 'SALES') {
      // Group rows by storeId + invoiceNumber so multi-line bills become 1 Sale + N SaleItems!
      const grouped = new Map<string, typeof validRows>();
      for (const vr of validRows) {
        const d = vr.data as { storeId: string; invoiceNumber: string };
        const key = `${d.storeId}::${d.invoiceNumber}`;
        const list = grouped.get(key) ?? [];
        list.push(vr);
        grouped.set(key, list);
      }

      for (const group of grouped.values()) {
        const first = group[0].data as {
          invoiceNumber: string;
          soldAt: Date;
          storeId: string;
          paymentMethod: string;
          customerMobile: string;
          customerName: string;
        };

        let customerId: string | null = null;
        let existingCustomerLastPurchase: Date | null = null;
        if (first.customerMobile) {
          const cust = await tx.customer.upsert({
            where: { businessId_mobile: { businessId, mobile: first.customerMobile } },
            update: {},
            create: {
              businessId,
              name: first.customerName || `Customer ${first.customerMobile.slice(-4)}`,
              mobile: first.customerMobile,
            },
          });
          customerId = cust.id;
          existingCustomerLastPurchase = cust.lastPurchaseAt;
        }

        let subtotal = 0;
        let discountTotal = 0;
        const saleItemData: Array<{
          businessId: string;
          productId: string;
          productVariantId: string;
          quantity: number;
          unitPrice: number;
          discountAmount: number;
          lineTotal: number;
          unitCostAtSale: number | null;
        }> = [];

        for (const line of group) {
          const ld = line.data as {
            variant: {
              id: string;
              productId: string;
              purchaseCost: unknown;
              sellingPrice: unknown;
            };
            quantity: number;
            unitPrice: number;
            discountAmount: number;
          };
          const prod = productById.get(ld.variant.productId);
          const cost =
            ld.variant.purchaseCost !== null
              ? Number(ld.variant.purchaseCost)
              : prod?.purchaseCost !== null && prod?.purchaseCost !== undefined
                ? Number(prod.purchaseCost)
                : null;
          const lineTotal = Math.max(0, ld.unitPrice * ld.quantity - ld.discountAmount);
          subtotal += ld.unitPrice * ld.quantity;
          discountTotal += ld.discountAmount;

          saleItemData.push({
            businessId,
            productId: ld.variant.productId,
            productVariantId: ld.variant.id,
            quantity: ld.quantity,
            unitPrice: ld.unitPrice,
            discountAmount: ld.discountAmount,
            lineTotal,
            unitCostAtSale: cost,
          });

          // Update lastSoldAt if inventory row exists (do not invent negative stock on historical imports)
          const inv = await tx.inventory.findUnique({
            where: {
              businessId_storeId_productVariantId: {
                businessId,
                storeId: first.storeId,
                productVariantId: ld.variant.id,
              },
            },
          });
          if (inv && (!inv.lastSoldAt || inv.lastSoldAt < first.soldAt)) {
            await tx.inventory.update({
              where: { id: inv.id },
              data: { lastSoldAt: first.soldAt },
            });
          }
        }

        const totalAmount = Math.max(0, subtotal - discountTotal);
        await tx.sale.create({
          data: {
            businessId,
            storeId: first.storeId,
            customerId,
            createdByUserId: userId,
            invoiceNumber: first.invoiceNumber,
            soldAt: first.soldAt,
            subtotal,
            discountAmount: discountTotal,
            totalAmount,
            paymentMethod: first.paymentMethod,
            channel: 'IMPORT',
            items: { create: saleItemData },
          },
        });

        if (customerId) {
          const shouldUpdateLastPurchase =
            !existingCustomerLastPurchase || first.soldAt > existingCustomerLastPurchase;
          await tx.customer.update({
            where: { id: customerId },
            data: {
              totalSpend: { increment: totalAmount },
              orderCount: { increment: 1 },
              ...(shouldUpdateLastPurchase ? { lastPurchaseAt: first.soldAt } : {}),
            },
          });
        }
        importedCount += group.length;
      }
    } else if (importType === 'SALE_ITEMS') {
      for (const item of validRows) {
        const d = item.data as {
          saleId: string;
          variant: { id: string; productId: string; purchaseCost: unknown };
          quantity: number;
          unitPrice: number;
          discountAmount: number;
        };
        const lineTotal = Math.max(0, d.unitPrice * d.quantity - d.discountAmount);
        const parentProd = productById.get(d.variant.productId);
        const unitCost =
          d.variant.purchaseCost !== null
            ? Number(d.variant.purchaseCost)
            : parentProd?.purchaseCost !== null && parentProd?.purchaseCost !== undefined
              ? Number(parentProd.purchaseCost)
              : null;
        await tx.saleItem.create({
          data: {
            businessId,
            saleId: d.saleId,
            productId: d.variant.productId,
            productVariantId: d.variant.id,
            quantity: d.quantity,
            unitPrice: d.unitPrice,
            discountAmount: d.discountAmount,
            lineTotal,
            unitCostAtSale: unitCost,
          },
        });
        await tx.sale.update({
          where: { id: d.saleId },
          data: {
            subtotal: { increment: d.unitPrice * d.quantity },
            discountAmount: { increment: d.discountAmount },
            totalAmount: { increment: lineTotal },
          },
        });
        importedCount += 1;
      }
    } else if (importType === 'CUSTOMERS') {
      for (const item of validRows) {
        const d = item.data as {
          name: string;
          mobile: string;
          email: string | null;
          city: string | null;
          whatsappConsent: string;
          preferredCategories: string[];
        };
        const customer = await tx.customer.upsert({
          where: { businessId_mobile: { businessId, mobile: d.mobile } },
          update: {
            name: d.name,
            ...(d.email ? { email: d.email } : {}),
            ...(d.city ? { city: d.city } : {}),
            ...(d.preferredCategories.length > 0 ? { preferredCategories: d.preferredCategories } : {}),
          },
          create: {
            businessId,
            name: d.name,
            mobile: d.mobile,
            email: d.email,
            city: d.city,
            preferredCategories: d.preferredCategories,
          },
        });

        if (d.whatsappConsent === 'YES' || d.whatsappConsent === 'OPTED_IN') {
          await tx.customerConsent.upsert({
            where: {
              businessId_customerId_channel: {
                businessId,
                customerId: customer.id,
                channel: 'WHATSAPP',
              },
            },
            update: { status: 'OPTED_IN', source: 'IMPORT', consentedAt: new Date() },
            create: {
              businessId,
              customerId: customer.id,
              channel: 'WHATSAPP',
              status: 'OPTED_IN',
              source: 'IMPORT',
              consentedAt: new Date(),
              recordedByUserId: userId,
            },
          });
        }
        importedCount += 1;
      }
    }
  });

  const jobStatus =
    errors.length === 0 ? 'IMPORTED' : importedCount > 0 ? 'PARTIAL' : 'FAILED';

  const job = await prisma.importJob.create({
    data: {
      businessId,
      storeId: defaultStore?.id ?? null,
      uploadedByUserId: userId,
      importType,
      fileName,
      fileHash,
      status: jobStatus,
      columnMappingJson: columnMapping as object,
      totalRows: rows.length,
      validRows: validRows.length,
      importedRows: importedCount,
      skippedRows: errors.length,
      errorRows: errors.length,
      completedAt: new Date(),
      errors:
        errors.length > 0
          ? {
              create: errors.slice(0, 200).map((e) => ({
                businessId,
                rowNumber: e.rowNumber,
                field: e.field,
                rawValue: e.rawValue,
                message: e.message,
                rawRowJson: e.rawRow as object,
              })),
            }
          : undefined,
    },
    include: { errors: true },
  });

  return { dryRun: false, job };
}
