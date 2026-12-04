import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import {
  requireAuth,
  requireBusinessContext,
  requirePermission,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import { runBusinessInsightsQuery } from '../services/ai/businessInsightsAssistant.js';
import { getIntegrationStatus } from '../config/env.js';

const router = Router();
router.use(requireAuth, requireBusinessContext);

router.get(
  '/history',
  requirePermission('ai:query'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const insights = await prisma.aIInsight.findMany({
      where: { businessId: req.auth!.businessId! },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    res.json({
      success: true,
      data: {
        aiStatus: getIntegrationStatus().ai,
        insights,
      },
    });
  })
);

router.post(
  '/query',
  requirePermission('ai:query'),
  asyncHandler(async (req: AuthenticatedRequest, res) => {
    const input = z
      .object({
        question: z.string().trim().min(2).max(500),
        language: z.enum(['en', 'hi']).default('en'),
        provider: z.enum(['none', 'openai', 'gemini', 'anthropic']).optional(),
      })
      .parse(req.body);

    const result = await runBusinessInsightsQuery({
      businessId: req.auth!.businessId!,
      userId: req.auth!.userId,
      question: input.question,
      language: input.language,
      preferredProvider: input.provider,
    });

    res.json({ success: true, data: result });
  })
);

export default router;
