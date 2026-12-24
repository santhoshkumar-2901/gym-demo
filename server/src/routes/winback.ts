import { Router } from 'express';
import { z } from 'zod';
import { FollowUpReason, Role } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { toIstDateString } from '../lib/ist.js';
import {
  buildWhatsAppLink,
  classifyMember,
  DEFAULT_WINBACK_CONFIG,
  evaluateFollowUpOutcome,
  WinBackRulesConfig,
} from '../lib/winback.js';
import { rateLimit, requireAuth, requireRole } from '../middleware/auth.js';

export const winbackRouter = Router();

winbackRouter.use(requireAuth, requireRole(Role.OWNER, Role.TRAINER));

async function getGymConfig(gymId: string): Promise<WinBackRulesConfig> {
  const settings = await prisma.gymSettings.findUnique({ where: { gymId } });
  if (!settings) return DEFAULT_WINBACK_CONFIG;
  return {
    slippingNoVisitDays: settings.slippingNoVisitDays,
    slippingVisitRatio: settings.slippingVisitRatio,
    expiringWithinDays: settings.expiringWithinDays,
    lapsedWithinDays: settings.lapsedWithinDays,
    cameBackWithinDays: settings.cameBackWithinDays,
    recoveryWindowDays: settings.recoveryWindowDays,
  };
}

function buildDefaultMessage(name: string, flags: string[]): string {
  const first = name.split(' ')[0] || name;
  if (flags.includes('EXPIRING')) {
    return `Hi ${first}, your gym plan is ending soon. Drop by the desk or reply here and we'll keep your routine going without interruption.`;
  }
  if (flags.includes('LAPSED')) {
    return `Hi ${first}, we missed seeing you at the gym! Want to restart this week? Reply and we'll get your plan sorted.`;
  }
  return `Hi ${first}, haven't seen you on the floor this week — everything okay? Let's get a session in soon.`;
}

winbackRouter.get('/today', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const todayIst = toIstDateString(new Date());
    const config = await getGymConfig(auth.gymId);

    const members = await prisma.user.findMany({
      where: {
        gymId: auth.gymId,
        role: Role.MEMBER,
        ...(auth.role === Role.TRAINER ? { assignedTrainerId: auth.userId } : {}),
      },
      select: {
        id: true,
        name: true,
        phone: true,
        whatsappOptIn: true,
        optOutAt: true,
        createdAt: true,
        assignedTrainer: { select: { id: true, name: true } },
        memberships: {
          orderBy: { endDate: 'desc' },
          select: { startDate: true, endDate: true, plan: { select: { name: true } } },
        },
        attendance: {
          orderBy: { checkedInAt: 'desc' },
          take: 90,
          select: { istDate: true, checkedInAt: true },
        },
        followUpsMember: {
          orderBy: { sentAt: 'desc' },
          take: 10,
          select: { id: true, reason: true, message: true, sentAt: true },
        },
        ...(auth.role === Role.OWNER
          ? {
              payments: {
                orderBy: { paidAt: 'desc' },
                select: { id: true, amountPaise: true, paidAt: true },
              },
            }
          : {}),
      },
    });

    const flaggedList = [];
    let totalPaidAfterFollowUpPaise = 0;
    let totalCameBackCount = 0;
    let totalFollowUpsCount = 0;

    for (const m of members) {
      const latestMembership = m.memberships[0] ?? null;
      const latestEndIst = latestMembership ? toIstDateString(latestMembership.endDate) : null;
      const activeMembershipEndIst = latestEndIst && latestEndIst >= todayIst ? latestEndIst : null;

      const classification = classifyMember({
        todayIst,
        memberCreatedAtIst: toIstDateString(m.createdAt),
        activeMembershipEndIst,
        lastMembershipEndIst: latestEndIst,
        attendanceIstDates: m.attendance.map((a) => a.istDate),
        config,
      });

      const latestFollowUp = m.followUpsMember[0] ?? null;
      let latestOutcome: { cameBack: boolean; paidAfterFollowUpPaise: number } | null = null;

      if (latestFollowUp) {
        totalFollowUpsCount++;
        const memberPayments = 'payments' in m && Array.isArray(m.payments) ? m.payments : [];
        latestOutcome = evaluateFollowUpOutcome({
          sentAt: latestFollowUp.sentAt,
          attendanceDates: m.attendance.map((a) => a.checkedInAt),
          payments: memberPayments,
          config,
        });
        if (latestOutcome.cameBack) totalCameBackCount++;
        if (auth.role === Role.OWNER) {
          totalPaidAfterFollowUpPaise += latestOutcome.paidAfterFollowUpPaise;
        }
      }

      if (classification.flags.length > 0) {
        const suggestedMessage = buildDefaultMessage(m.name, classification.flags);
        const whatsappUrl = buildWhatsAppLink(m.phone, suggestedMessage, m.whatsappOptIn, m.optOutAt);

        flaggedList.push({
          memberId: m.id,
          name: m.name,
          phone: m.phone,
          assignedTrainer: m.assignedTrainer,
          planName: latestMembership?.plan.name ?? null,
          whatsappOptIn: m.whatsappOptIn,
          optOutAt: m.optOutAt,
          ...classification,
          suggestedMessage,
          whatsappUrl,
          latestFollowUp: latestFollowUp
            ? {
                id: latestFollowUp.id,
                reason: latestFollowUp.reason,
                sentAt: latestFollowUp.sentAt,
                cameBack: latestOutcome?.cameBack ?? false,
                ...(auth.role === Role.OWNER
                  ? { paidAfterFollowUpPaise: latestOutcome?.paidAfterFollowUpPaise ?? 0 }
                  : {}),
              }
            : null,
        });
      }
    }

    res.json({
      todayIst,
      config,
      summary: {
        flaggedCount: flaggedList.length,
        slippingCount: flaggedList.filter((i) => i.flags.includes('SLIPPING')).length,
        expiringCount: flaggedList.filter((i) => i.flags.includes('EXPIRING')).length,
        lapsedCount: flaggedList.filter((i) => i.flags.includes('LAPSED')).length,
        totalFollowUpsCount,
        totalCameBackCount,
        ...(auth.role === Role.OWNER ? { totalPaidAfterFollowUpPaise } : {}),
      },
      items: flaggedList,
    });
  } catch (err) {
    next(err);
  }
});

const createFollowUpSchema = z.object({
  memberId: z.string().min(1),
  reason: z.nativeEnum(FollowUpReason),
  message: z.string().trim().min(1).max(1000),
});

winbackRouter.post('/follow-ups', rateLimit('follow_ups', 60, 60_000), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const parsed = createFollowUpSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid follow-up payload' });
      return;
    }

    const member = await prisma.user.findFirst({
      where: {
        id: parsed.data.memberId,
        gymId: auth.gymId,
        role: Role.MEMBER,
        ...(auth.role === Role.TRAINER ? { assignedTrainerId: auth.userId } : {}),
      },
    });
    if (!member) {
      res.status(404).json({ error: 'Member not found' });
      return;
    }

    if (!member.whatsappOptIn || member.optOutAt !== null) {
      res.status(400).json({ error: 'Member has opted out of WhatsApp follow-ups.' });
      return;
    }

    const whatsappUrl = buildWhatsAppLink(
      member.phone,
      parsed.data.message,
      member.whatsappOptIn,
      member.optOutAt
    );

    const followUp = await prisma.followUp.create({
      data: {
        gymId: auth.gymId,
        memberId: member.id,
        sentByUserId: auth.userId,
        reason: parsed.data.reason,
        message: parsed.data.message,
      },
    });

    res.status(201).json({ followUp, whatsappUrl });
  } catch (err) {
    next(err);
  }
});

winbackRouter.get('/settings', requireRole(Role.OWNER), async (req, res, next) => {
  try {
    const config = await getGymConfig(req.auth!.gymId);
    res.json({ settings: config });
  } catch (err) {
    next(err);
  }
});

const settingsSchema = z.object({
  slippingNoVisitDays: z.number().int().min(1).max(30),
  slippingVisitRatio: z.number().min(0.1).max(0.95),
  expiringWithinDays: z.number().int().min(1).max(30),
  lapsedWithinDays: z.number().int().min(1).max(180),
  cameBackWithinDays: z.number().int().min(1).max(30),
  recoveryWindowDays: z.number().int().min(1).max(60),
});

winbackRouter.patch('/settings', requireRole(Role.OWNER), async (req, res, next) => {
  try {
    const parsed = settingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid settings values' });
      return;
    }

    const settings = await prisma.gymSettings.upsert({
      where: { gymId: req.auth!.gymId },
      create: { gymId: req.auth!.gymId, ...parsed.data },
      update: parsed.data,
    });

    res.json({ settings });
  } catch (err) {
    next(err);
  }
});
