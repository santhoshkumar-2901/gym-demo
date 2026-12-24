import { Router } from 'express';
import { z } from 'zod';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const paymentsRouter = Router();

paymentsRouter.use(requireAuth, requireRole(Role.OWNER));

paymentsRouter.get('/', async (req, res, next) => {
  try {
    const payments = await prisma.payment.findMany({
      where: { gymId: req.auth!.gymId },
      include: {
        member: { select: { id: true, name: true, phone: true } },
        membership: { select: { id: true, plan: { select: { name: true } } } },
      },
      orderBy: { paidAt: 'desc' },
      take: 100,
    });
    res.json({ payments });
  } catch (err) {
    next(err);
  }
});

const createPaymentSchema = z.object({
  memberId: z.string().min(1),
  membershipId: z.string().optional(),
  amountPaise: z.number().int().min(100).max(50_000_000),
  method: z.enum(['CASH', 'UPI', 'CARD', 'BANK']).default('UPI'),
  reference: z.string().trim().max(120).optional(),
  paidAt: z.string().optional(),
});

paymentsRouter.post('/', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const parsed = createPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid payment payload' });
      return;
    }

    const member = await prisma.user.findFirst({
      where: { id: parsed.data.memberId, gymId: auth.gymId, role: Role.MEMBER },
    });
    if (!member) {
      res.status(404).json({ error: 'Member not found in your gym' });
      return;
    }

    if (parsed.data.membershipId) {
      const membership = await prisma.membership.findFirst({
        where: { id: parsed.data.membershipId, gymId: auth.gymId, memberId: member.id },
      });
      if (!membership) {
        res.status(404).json({ error: 'Membership not found for this member' });
        return;
      }
    }

    const paidAt = parsed.data.paidAt ? new Date(parsed.data.paidAt) : new Date();
    if (Number.isNaN(paidAt.getTime())) {
      res.status(400).json({ error: 'Invalid paidAt date' });
      return;
    }

    const count = await prisma.payment.count({ where: { gymId: auth.gymId } });
    const payment = await prisma.payment.create({
      data: {
        gymId: auth.gymId,
        memberId: member.id,
        membershipId: parsed.data.membershipId || null,
        amountPaise: parsed.data.amountPaise,
        method: parsed.data.method,
        receiptNumber: `REC-${String(count + 1).padStart(4, '0')}`,
        reference: parsed.data.reference || null,
        paidAt,
      },
    });

    res.status(201).json({ payment });
  } catch (err) {
    next(err);
  }
});
