import type { Request } from 'express';
import { prisma } from './prisma.js';

export async function recordAuditLog(params: {
  businessId?: string | null;
  userId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  req?: Request;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        businessId: params.businessId ?? null,
        userId: params.userId ?? null,
        action: params.action,
        entityType: params.entityType,
        entityId: params.entityId ?? null,
        metadataJson: params.metadata ? (params.metadata as object) : undefined,
        ipAddress: params.req?.ip ?? null,
        userAgent: params.req?.get('user-agent') ?? null,
      },
    });
  } catch (err) {
    console.error('[audit] Failed to persist audit log:', err);
  }
}
