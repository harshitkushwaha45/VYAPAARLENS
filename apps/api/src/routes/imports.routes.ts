import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import { z } from 'zod';
import type { ImportType } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { recordAuditLog } from '../lib/audit.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import {
  requireAuth,
  requireBusinessContext,
  requirePermission,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import {
  IMPORT_TEMPLATES,
  buildTemplateCsv,
  buildTemplateXlsx,
  parseSpreadsheetBuffer,
  suggestColumnMapping,
  validateAndExecuteImport,
} from '../services/imports/importEngine.js';

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

router.use(requireAuth, requireBusinessContext);

const importTypeEnum = z.enum([
  'PRODUCTS',
  'VARIANTS',
  'INVENTORY',
  'SALES',
  'SALE_ITEMS',
  'CUSTOMERS',
]);

router.get(
  '/templates',
  requirePermission('imports:read'),
  asyncHandler(async (_req, res) => {
    res.json({ success: true, data: IMPORT_TEMPLATES });
  })
);

router.get(
  '/templates/:importType',
  requirePermission('imports:read'),
  asyncHandler(async (req, res) => {
    const importType = importTypeEnum.parse(req.params.importType.toUpperCase()) as ImportType;
    const format = req.query.format === 'xlsx' ? 'xlsx' : 'csv';

    if (format === 'xlsx') {
      const buf = buildTemplateXlsx(importType);
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="vyapaarlens-${importType.toLowerCase()}-template.xlsx"`
      );
      return res.send(buf);
    }

    const csv = buildTemplateCsv(importType);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="vyapaarlens-${importType.toLowerCase()}-template.csv"`
    );
    return res.send(csv);
  })
);

router.post(
  '/inspect',
  requirePermission('imports:write'),
  upload.single('file') as unknown as RequestHandler,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (!req.file) throw new AppError(400, 'Please upload a CSV or Excel file.', 'FILE_REQUIRED');
    const importType = importTypeEnum.parse((req.body.importType || 'PRODUCTS').toUpperCase()) as ImportType;
    const parsed = parseSpreadsheetBuffer(req.file.buffer, req.file.originalname);
    const suggestedMapping = suggestColumnMapping(parsed.headers, importType);

    const duplicateFile = await prisma.importJob.findFirst({
      where: {
        businessId: req.auth!.businessId!,
        fileHash: parsed.fileHash,
        status: { in: ['IMPORTED', 'PARTIAL'] },
      },
      select: { id: true, fileName: true, createdAt: true },
    });

    res.json({
      success: true,
      data: {
        fileName: req.file.originalname,
        fileHash: parsed.fileHash,
        totalRows: parsed.rows.length,
        headers: parsed.headers,
        suggestedMapping,
        requiredFields: IMPORT_TEMPLATES[importType],
        sampleRows: parsed.rows.slice(0, 8),
        duplicateFileWarning: duplicateFile
          ? `Identical file "${duplicateFile.fileName}" was already imported on ${duplicateFile.createdAt.toISOString()}.`
          : null,
      },
    });
  })
);

router.post(
  '/run',
  requirePermission('imports:write'),
  upload.single('file') as unknown as RequestHandler,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    if (!req.file) throw new AppError(400, 'Please upload a CSV or Excel file.', 'FILE_REQUIRED');
    const importType = importTypeEnum.parse(String(req.body.importType || '').toUpperCase()) as ImportType;
    const dryRun = req.body.dryRun === 'true' || req.body.dryRun === true;
    const skipInvalidRows =
      req.body.skipInvalidRows === 'true' || req.body.skipInvalidRows === true;
    const storeId = typeof req.body.storeId === 'string' && req.body.storeId ? req.body.storeId : undefined;

    let columnMapping: Record<string, string> = {};
    if (typeof req.body.columnMapping === 'string' && req.body.columnMapping.trim()) {
      columnMapping = JSON.parse(req.body.columnMapping);
    }

    const result = await validateAndExecuteImport({
      businessId: req.auth!.businessId!,
      userId: req.auth!.userId,
      storeId,
      importType,
      fileName: req.file.originalname,
      buffer: req.file.buffer,
      columnMapping,
      dryRun,
      skipInvalidRows,
    });

    if (!dryRun && 'job' in result && result.job) {
      await recordAuditLog({
        businessId: req.auth!.businessId!,
        userId: req.auth!.userId,
        action: 'IMPORT_EXECUTED',
        entityType: 'ImportJob',
        entityId: result.job.id,
        metadata: {
          importType,
          status: result.job.status,
          importedRows: result.job.importedRows,
          errorRows: result.job.errorRows,
        },
        req,
      });
    }

    res.status(dryRun ? 200 : 201).json({ success: true, data: result });
  })
);

router.get(
  '/',
  requirePermission('imports:read'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const jobs = await prisma.importJob.findMany({
      where: { businessId: req.auth!.businessId! },
      include: {
        store: { select: { name: true, code: true } },
        uploadedBy: { select: { fullName: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json({ success: true, data: jobs });
  })
);

router.get(
  '/:jobId',
  requirePermission('imports:read'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const job = await prisma.importJob.findFirst({
      where: { id: req.params.jobId, businessId: req.auth!.businessId! },
      include: {
        errors: { orderBy: { rowNumber: 'asc' } },
        store: { select: { name: true, code: true } },
      },
    });
    if (!job) throw new AppError(404, 'Import job not found.', 'NOT_FOUND');
    res.json({ success: true, data: job });
  })
);

export default router;
