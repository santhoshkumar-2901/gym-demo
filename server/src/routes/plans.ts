import { Router } from 'express';
import { z } from 'zod';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const plansRouter = Router();

plansRouter.use(requireAuth, requireRole(Role.OWNER));

plansRouter.get('/', async (req, res, next) => {
  try {
    const plans = await prisma.plan.findMany({
      where: { gymId: req.auth!.gymId },
      orderBy: { durationDays: 'asc' },
    });
    res.json({ plans });
  } catch (err) {
    next(err);
  }
});

const createPlanSchema = z.object({
  name: z.string().trim().min(2).max(100),
  durationDays: z.number().int().min(1).max(1095),
  pricePaise: z.number().int().min(100).max(50_000_000),
});

plansRouter.post('/', async (req, res, next) => {
  try {
    const parsed = createPlanSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid plan details' });
      return;
    }

    const plan = await prisma.plan.create({
      data: {
        gymId: req.auth!.gymId,
        name: parsed.data.name,
        durationDays: parsed.data.durationDays,
        pricePaise: parsed.data.pricePaise,
      },
    });
    res.status(201).json({ plan });
  } catch (err) {
    next(err);
  }
});

const assignMembershipSchema = z.object({
  memberId: z.string().min(1),
  planId: z.string().min(1),
  startDate: z.string().optional(), // ISO date string
  recordPayment: z.boolean().optional().default(true),
  paidPaise: z.number().int().min(100).optional(), // optional partial payment
  method: z.enum(['CASH', 'UPI', 'CARD', 'BANK']).optional().default('UPI'),
  reference: z.string().max(120).optional(),
});

plansRouter.post('/memberships', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const parsed = assignMembershipSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid membership payload' });
      return;
    }

    const { memberId, planId, startDate, recordPayment, paidPaise, method, reference } = parsed.data;

    const start = startDate ? new Date(startDate) : new Date();
    if (Number.isNaN(start.getTime())) {
      res.status(400).json({ error: 'Invalid startDate' });
      return;
    }

    const [member, plan] = await Promise.all([
      prisma.user.findFirst({ where: { id: memberId, gymId: auth.gymId, role: Role.MEMBER } }),
      prisma.plan.findFirst({ where: { id: planId, gymId: auth.gymId } }),
    ]);

    if (!member || !plan) {
      res.status(404).json({ error: 'Member or plan not found in your gym' });
      return;
    }

    const end = new Date(start.getTime() + plan.durationDays * 24 * 60 * 60 * 1000);

    const result = await prisma.$transaction(async (tx) => {
      const membership = await tx.membership.create({
        data: {
          gymId: auth.gymId,
          memberId: member.id,
          planId: plan.id,
          totalPricePaise: plan.pricePaise,
          startDate: start,
          endDate: end,
        },
      });

      let payment = null;
      if (recordPayment) {
        const count = await tx.payment.count({ where: { gymId: auth.gymId } });
        const initialAmount = paidPaise ? Math.min(paidPaise, plan.pricePaise) : plan.pricePaise;
        payment = await tx.payment.create({
          data: {
            gymId: auth.gymId,
            memberId: member.id,
            membershipId: membership.id,
            amountPaise: initialAmount,
            method,
            receiptNumber: `REC-${String(count + 1).padStart(4, '0')}`,
            reference: reference || null,
          },
        });
      }

      return { membership, payment };
    });

    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});
