import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { Router } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { BUSINESS_CATEGORIES, ROLE_PERMISSIONS, type UserRole } from '@vyapaarlens/shared';
import { env, getIntegrationStatus } from '../config/env.js';
import { prisma } from '../lib/prisma.js';
import { recordAuditLog } from '../lib/audit.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import {
  requireAuth,
  signAccessToken,
  signRefreshToken,
  type AuthenticatedRequest,
  type AuthTokenPayload,
} from '../middleware/auth.js';
import { sendEmailMessage } from '../services/messaging/emailAdapter.js';

const router = Router();

function makeSlug(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const suffix = crypto.randomBytes(2).toString('hex');
  return `${base || 'business'}-${suffix}`;
}

const registerSchema = z.object({
  businessName: z.string().trim().min(2, 'Business name is required').max(160),
  ownerName: z.string().trim().min(2, 'Owner name is required').max(120),
  mobile: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s]{8,16}$/, 'Enter a valid mobile number'),
  email: z.string().trim().email('Enter a valid email address'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(100),
  businessCategory: z.enum(BUSINESS_CATEGORIES),
  city: z.string().trim().min(2, 'City is required').max(80),
  plannedOutlets: z.coerce.number().int().min(1).max(200).default(1),
});

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const input = registerSchema.parse(req.body);
    const normalizedEmail = input.email.toLowerCase();

    const existingUser = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });
    if (existingUser) {
      throw new AppError(409, 'An account with this email already exists.', 'EMAIL_EXISTS');
    }

    const ownerRole = await prisma.role.findUnique({ where: { code: 'BUSINESS_OWNER' } });
    if (!ownerRole) {
      throw new AppError(500, 'System roles are not seeded. Run database seed.', 'ROLES_MISSING');
    }

    const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_SALT_ROUNDS);
    const slug = makeSlug(input.businessName);

    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          fullName: input.ownerName,
          email: normalizedEmail,
          mobile: input.mobile,
          passwordHash,
          isActive: true,
        },
      });

      const business = await tx.business.create({
        data: {
          name: input.businessName,
          slug,
          ownerName: input.ownerName,
          mobile: input.mobile,
          email: normalizedEmail,
          category: input.businessCategory,
          city: input.city,
          plannedOutlets: input.plannedOutlets,
          status: 'ONBOARDING',
          onboardingStep: 2,
          onboardingCompleted: false,
          isDemo: false,
        },
      });

      await tx.businessMembership.create({
        data: {
          businessId: business.id,
          userId: user.id,
          roleId: ownerRole.id,
          roleCode: 'BUSINESS_OWNER',
          acceptedAt: new Date(),
        },
      });

      await tx.subscription.create({
        data: {
          businessId: business.id,
          planCode: 'TRIAL_STARTER',
          planName: '14-Day Free Retail Trial',
          status: 'TRIAL',
          billingCycle: 'MONTHLY',
          priceInr: 0,
          maxStores: Math.max(3, input.plannedOutlets),
          maxUsers: 10,
          endsAt: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        },
      });

      return { user, business };
    });

    await recordAuditLog({
      businessId: created.business.id,
      userId: created.user.id,
      action: 'BUSINESS_REGISTERED',
      entityType: 'Business',
      entityId: created.business.id,
      metadata: { category: input.businessCategory, city: input.city },
      req,
    });

    const payload: AuthTokenPayload = {
      userId: created.user.id,
      email: created.user.email,
      isPlatformAdmin: false,
      defaultBusinessId: created.business.id,
    };

    res.status(201).json({
      success: true,
      data: {
        accessToken: signAccessToken(payload),
        refreshToken: signRefreshToken(payload),
        user: {
          id: created.user.id,
          fullName: created.user.fullName,
          email: created.user.email,
          mobile: created.user.mobile,
          isPlatformAdmin: false,
          preferredLang: created.user.preferredLang,
        },
        activeBusiness: {
          id: created.business.id,
          name: created.business.name,
          slug: created.business.slug,
          category: created.business.category,
          city: created.business.city,
          status: created.business.status,
          onboardingStep: created.business.onboardingStep,
          onboardingCompleted: created.business.onboardingCompleted,
          role: 'BUSINESS_OWNER',
          isDemo: false,
        },
        permissions: ROLE_PERMISSIONS.BUSINESS_OWNER,
      },
    });
  })
);

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const input = loginSchema.parse(req.body);
    const normalizedEmail = input.email.toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
      include: {
        memberships: {
          where: { isActive: true },
          include: {
            business: {
              select: {
                id: true,
                name: true,
                slug: true,
                category: true,
                city: true,
                status: true,
                onboardingStep: true,
                onboardingCompleted: true,
                isDemo: true,
              },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
      throw new AppError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
    }

    if (!user.isActive) {
      throw new AppError(403, 'Your user account has been deactivated.', 'ACCOUNT_DEACTIVATED');
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const activeMembership = user.memberships.find(
      (m) => m.business.status !== 'DEACTIVATED' && m.business.status !== 'SUSPENDED'
    );

    if (!user.isPlatformAdmin && user.memberships.length > 0 && !activeMembership) {
      throw new AppError(
        403,
        'Your business account is currently suspended or deactivated. Please contact VyapaarLens support.',
        'BUSINESS_INACTIVE'
      );
    }

    const payload: AuthTokenPayload = {
      userId: user.id,
      email: user.email,
      isPlatformAdmin: user.isPlatformAdmin,
      defaultBusinessId: activeMembership?.businessId ?? null,
    };

    await recordAuditLog({
      businessId: activeMembership?.businessId ?? null,
      userId: user.id,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user.id,
      req,
    });

    const role: UserRole | null = user.isPlatformAdmin
      ? 'PLATFORM_ADMIN'
      : ((activeMembership?.roleCode as UserRole) ?? null);

    res.json({
      success: true,
      data: {
        accessToken: signAccessToken(payload),
        refreshToken: signRefreshToken(payload),
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          mobile: user.mobile,
          isPlatformAdmin: user.isPlatformAdmin,
          preferredLang: user.preferredLang,
        },
        memberships: user.memberships.map((m) => ({
          businessId: m.businessId,
          role: m.roleCode,
          business: m.business,
        })),
        activeBusiness: activeMembership
          ? {
              ...activeMembership.business,
              role: activeMembership.roleCode,
            }
          : null,
        permissions: role ? ROLE_PERMISSIONS[role] : [],
      },
    });
  })
);

router.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const refreshToken = z.object({ refreshToken: z.string().min(1) }).parse(req.body).refreshToken;
    let decoded: AuthTokenPayload;
    try {
      decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as AuthTokenPayload;
    } catch {
      throw new AppError(401, 'Invalid or expired refresh token.', 'INVALID_REFRESH_TOKEN');
    }

    const user = await prisma.user.findUnique({ where: { id: decoded.userId } });
    if (!user || !user.isActive) {
      throw new AppError(401, 'User account not active.', 'UNAUTHORIZED');
    }

    const payload: AuthTokenPayload = {
      userId: user.id,
      email: user.email,
      isPlatformAdmin: user.isPlatformAdmin,
      defaultBusinessId: decoded.defaultBusinessId ?? null,
    };

    res.json({
      success: true,
      data: {
        accessToken: signAccessToken(payload),
        refreshToken: signRefreshToken(payload),
      },
    });
  })
);

router.post(
  '/forgot-password',
  asyncHandler(async (req, res) => {
    const { email } = z.object({ email: z.string().trim().email() }).parse(req.body);
    const user = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });

    let simulatedResetToken: string | undefined;

    if (user && user.isActive) {
      const rawToken = crypto.randomBytes(24).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

      await prisma.passwordResetToken.create({
        data: {
          userId: user.id,
          tokenHash,
          expiresAt: new Date(Date.now() + env.PASSWORD_RESET_EXPIRES_MINUTES * 60 * 1000),
        },
      });

      const resetUrl = `${env.RETAIL_APP_URL}/reset-password?token=${rawToken}`;
      const dispatch = await sendEmailMessage({
        to: user.email,
        subject: 'Reset your VyapaarLens password',
        html: `<p>Hello ${user.fullName},</p><p>Use the link below to reset your password (expires in ${env.PASSWORD_RESET_EXPIRES_MINUTES} minutes):</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
        text: `Reset your password: ${resetUrl}`,
      });

      if (dispatch.mode === 'SIMULATED' && env.NODE_ENV !== 'production') {
        simulatedResetToken = rawToken;
      }

      await recordAuditLog({
        userId: user.id,
        action: 'PASSWORD_RESET_REQUESTED',
        entityType: 'User',
        entityId: user.id,
        metadata: { emailMode: dispatch.mode },
        req,
      });
    }

    res.json({
      success: true,
      data: {
        message:
          'If an active account exists for that email, password reset instructions have been issued.',
        ...(simulatedResetToken
          ? {
              developmentNote:
                'Email provider is in SIMULATED mode. Use this development token on /reset-password.',
              simulatedResetToken,
            }
          : {}),
      },
    });
  })
);

router.post(
  '/reset-password',
  asyncHandler(async (req, res) => {
    const { token, newPassword } = z
      .object({
        token: z.string().min(10),
        newPassword: z.string().min(8).max(100),
      })
      .parse(req.body);

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const record = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });

    if (!record || record.usedAt || record.expiresAt < new Date()) {
      throw new AppError(400, 'Reset token is invalid or has expired.', 'INVALID_RESET_TOKEN');
    }

    const passwordHash = await bcrypt.hash(newPassword, env.BCRYPT_SALT_ROUNDS);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
    ]);

    await recordAuditLog({
      userId: record.userId,
      action: 'PASSWORD_RESET_COMPLETED',
      entityType: 'User',
      entityId: record.userId,
      req,
    });

    res.json({
      success: true,
      data: { message: 'Password updated successfully. You may now log in.' },
    });
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const user = await prisma.user.findUniqueOrThrow({
      where: { id: req.auth!.userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        mobile: true,
        isPlatformAdmin: true,
        preferredLang: true,
        lastLoginAt: true,
        memberships: {
          where: { isActive: true },
          include: {
            business: {
              select: {
                id: true,
                name: true,
                slug: true,
                category: true,
                city: true,
                status: true,
                onboardingStep: true,
                onboardingCompleted: true,
                isDemo: true,
              },
            },
          },
        },
      },
    });

    const requestedBusinessId =
      (req.headers['x-business-id'] as string | undefined) || req.auth!.businessId;
    const activeMembership =
      user.memberships.find((m) => m.businessId === requestedBusinessId) || user.memberships[0];

    const role: UserRole | null = user.isPlatformAdmin
      ? (activeMembership?.roleCode as UserRole) || 'PLATFORM_ADMIN'
      : ((activeMembership?.roleCode as UserRole) ?? null);

    res.json({
      success: true,
      data: {
        user: {
          id: user.id,
          fullName: user.fullName,
          email: user.email,
          mobile: user.mobile,
          isPlatformAdmin: user.isPlatformAdmin,
          preferredLang: user.preferredLang,
          lastLoginAt: user.lastLoginAt,
        },
        memberships: user.memberships.map((m) => ({
          businessId: m.businessId,
          role: m.roleCode,
          business: m.business,
        })),
        activeBusiness: activeMembership
          ? {
              ...activeMembership.business,
              role: activeMembership.roleCode,
            }
          : null,
        permissions: role ? ROLE_PERMISSIONS[role] : [],
        integrations: getIntegrationStatus(),
      },
    });
  })
);

router.patch(
  '/preferences',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const { preferredLang } = z
      .object({ preferredLang: z.enum(['en', 'hi']) })
      .parse(req.body);
    await prisma.user.update({
      where: { id: req.auth!.userId },
      data: { preferredLang },
    });
    res.json({ success: true, data: { preferredLang } });
  })
);

router.post(
  '/logout',
  requireAuth,
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    await recordAuditLog({
      businessId: req.auth?.businessId ?? null,
      userId: req.auth?.userId ?? null,
      action: 'USER_LOGOUT',
      entityType: 'User',
      entityId: req.auth?.userId ?? null,
      req,
    });
    res.json({ success: true, data: { message: 'Logged out successfully.' } });
  })
);

export default router;
