import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { hasPermission, type Permission, type UserRole } from '@vyapaarlens/shared';
import { env } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { AppError } from './errorHandler.js';

export interface AuthTokenPayload {
  userId: string;
  email: string;
  isPlatformAdmin: boolean;
  defaultBusinessId?: string | null;
}

export interface AuthenticatedRequest extends Request {
  auth?: {
    userId: string;
    email: string;
    fullName: string;
    isPlatformAdmin: boolean;
    preferredLang: string;
    businessId: string | null;
    role: UserRole | null;
    businessName?: string;
    businessStatus?: string;
  };
}

export function signAccessToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export function signRefreshToken(payload: AuthTokenPayload): string {
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export async function requireAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw new AppError(401, 'Authentication token missing.', 'UNAUTHORIZED');
    }
    const token = authHeader.slice('Bearer '.length).trim();
    const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AuthTokenPayload;

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        email: true,
        fullName: true,
        isActive: true,
        isPlatformAdmin: true,
        preferredLang: true,
      },
    });

    if (!user || !user.isActive) {
      throw new AppError(401, 'User account is inactive or does not exist.', 'UNAUTHORIZED');
    }

    const requestedBusinessId =
      (req.headers['x-business-id'] as string | undefined) || decoded.defaultBusinessId || null;

    req.auth = {
      userId: user.id,
      email: user.email,
      fullName: user.fullName,
      isPlatformAdmin: user.isPlatformAdmin,
      preferredLang: user.preferredLang,
      businessId: requestedBusinessId,
      role: user.isPlatformAdmin ? 'PLATFORM_ADMIN' : null,
    };

    next();
  } catch (err) {
    if (err instanceof AppError) return next(err);
    return next(new AppError(401, 'Invalid or expired authentication token.', 'UNAUTHORIZED'));
  }
}

export async function requireBusinessContext(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
) {
  try {
    if (!req.auth) {
      throw new AppError(401, 'Authentication required.', 'UNAUTHORIZED');
    }

    const headerBusinessId = req.headers['x-business-id'] as string | undefined;
    let businessId = headerBusinessId || req.auth.businessId;

    if (!businessId) {
      const firstMembership = await prisma.businessMembership.findFirst({
        where: { userId: req.auth.userId, isActive: true },
        orderBy: { createdAt: 'asc' },
      });
      businessId = firstMembership?.businessId ?? null;
    }

    if (!businessId) {
      throw new AppError(403, 'No active business workspace associated with this account.', 'NO_BUSINESS');
    }

    const membership = await prisma.businessMembership.findUnique({
      where: {
        businessId_userId: {
          businessId,
          userId: req.auth.userId,
        },
      },
      include: {
        business: {
          select: {
            id: true,
            name: true,
            status: true,
          },
        },
      },
    });

    if (!membership || !membership.isActive) {
      throw new AppError(
        403,
        'Access denied: you do not belong to the requested business tenant.',
        'TENANT_ACCESS_DENIED'
      );
    }

    if (
      membership.business.status === 'SUSPENDED' ||
      membership.business.status === 'DEACTIVATED'
    ) {
      throw new AppError(
        403,
        `Business account is currently ${membership.business.status.toLowerCase()}. Please contact VyapaarLens support.`,
        'BUSINESS_INACTIVE'
      );
    }

    req.auth.businessId = membership.businessId;
    req.auth.role = membership.roleCode as UserRole;
    req.auth.businessName = membership.business.name;
    req.auth.businessStatus = membership.business.status;

    next();
  } catch (err) {
    next(err);
  }
}

export function requirePermission(permission: Permission) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    if (!req.auth || !req.auth.role) {
      return next(new AppError(403, 'Missing role context for this request.', 'FORBIDDEN'));
    }
    if (!hasPermission(req.auth.role, permission)) {
      return next(
        new AppError(
          403,
          `Permission "${permission}" is required for role ${req.auth.role}.`,
          'INSUFFICIENT_PERMISSIONS'
        )
      );
    }
    return next();
  };
}

export function requirePlatformAdmin(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
) {
  if (!req.auth?.isPlatformAdmin) {
    return next(
      new AppError(403, 'Platform Administrator privileges are required.', 'ADMIN_REQUIRED')
    );
  }
  req.auth.role = 'PLATFORM_ADMIN';
  return next();
}
