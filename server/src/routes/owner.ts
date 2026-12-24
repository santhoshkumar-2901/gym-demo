import { Router } from 'express';
import { z } from 'zod';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { hashPassword } from '../lib/crypto.js';
import { addIstDays, toIstDateString } from '../lib/ist.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const ownerRouter = Router();

ownerRouter.use(requireAuth, requireRole(Role.OWNER));

ownerRouter.get('/overview', async (req, res, next) => {
  try {
    const gymId = req.auth!.gymId;
    const todayIst = toIstDateString(new Date());
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const sevenDaysLaterIst = addIstDays(todayIst, 7);

    const [members, memberships, payments, todaysAttendance, trainers] = await Promise.all([
      prisma.user.findMany({
        where: { gymId, role: Role.MEMBER },
        select: { id: true, name: true, phone: true, createdAt: true },
      }),
      prisma.membership.findMany({
        where: { gymId },
        include: {
          member: { select: { id: true, name: true, phone: true } },
          plan: { select: { name: true, pricePaise: true } },
          payments: { select: { amountPaise: true } },
        },
        orderBy: { endDate: 'desc' },
      }),
      prisma.payment.findMany({
        where: { gymId, paidAt: { gte: monthStart } },
        select: { amountPaise: true },
      }),
      prisma.attendance.findMany({
        where: { gymId, istDate: todayIst },
        include: { member: { select: { id: true, name: true, phone: true } } },
        orderBy: { checkedInAt: 'desc' },
      }),
      prisma.user.count({ where: { gymId, role: Role.TRAINER } }),
    ]);

    const latestByMember = new Map<string, (typeof memberships)[number]>();
    for (const m of memberships) {
      if (!latestByMember.has(m.memberId)) latestByMember.set(m.memberId, m);
    }

    let activeMembers = 0;
    let expiredMemberships = 0;
    let upcomingRenewals = 0;
    let outstandingDuesPaise = 0;
    const pendingDuesList: {
      membershipId: string;
      memberId: string;
      memberName: string;
      phone: string;
      planName: string;
      totalPricePaise: number;
      paidPaise: number;
      duePaise: number;
      endDateIst: string;
    }[] = [];

    for (const m of latestByMember.values()) {
      const endIst = toIstDateString(m.endDate);
      if (endIst >= todayIst) {
        activeMembers++;
        if (endIst <= sevenDaysLaterIst) upcomingRenewals++;
      } else {
        expiredMemberships++;
      }
    }

    for (const m of memberships) {
      const total = m.totalPricePaise > 0 ? m.totalPricePaise : m.plan.pricePaise;
      const paid = m.payments.reduce((s, p) => s + p.amountPaise, 0);
      const due = Math.max(0, total - paid);
      if (due > 0) {
        outstandingDuesPaise += due;
        pendingDuesList.push({
          membershipId: m.id,
          memberId: m.memberId,
          memberName: m.member.name,
          phone: m.member.phone,
          planName: m.plan.name,
          totalPricePaise: total,
          paidPaise: paid,
          duePaise: due,
          endDateIst: toIstDateString(m.endDate),
        });
      }
    }

    const newRegistrations = members.filter((m) => m.createdAt >= thirtyDaysAgo).length;
    const monthlyCollectionsPaise = payments.reduce((s, p) => s + p.amountPaise, 0);

    res.json({
      todayIst,
      kpis: {
        totalMembers: members.length,
        activeMembers,
        newRegistrations,
        expiredMemberships,
        todaysAttendance: todaysAttendance.length,
        monthlyCollectionsPaise,
        outstandingDuesPaise,
        upcomingRenewals,
        totalTrainers: trainers,
      },
      todaysAttendance,
      pendingDuesList,
    });
  } catch (err) {
    next(err);
  }
});

ownerRouter.get('/trainers', async (req, res, next) => {
  try {
    const trainers = await prisma.user.findMany({
      where: { gymId: req.auth!.gymId, role: Role.TRAINER },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        specialty: true,
        workSchedule: true,
        _count: { select: { assignedMembers: true, workoutsAuthored: true, dietsAuthored: true } },
      },
      orderBy: { name: 'asc' },
    });
    res.json({ trainers });
  } catch (err) {
    next(err);
  }
});

const createTrainerSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(20),
  email: z.string().trim().email().optional().or(z.literal('')),
  password: z.string().min(6).max(100).optional(),
  specialty: z.string().trim().max(120).optional(),
  workSchedule: z.string().trim().max(120).optional(),
});

ownerRouter.post('/trainers', async (req, res, next) => {
  try {
    const parsed = createTrainerSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid trainer details' });
      return;
    }

    const trainer = await prisma.user.create({
      data: {
        gymId: req.auth!.gymId,
        role: Role.TRAINER,
        name: parsed.data.name,
        phone: parsed.data.phone,
        email: parsed.data.email ? parsed.data.email.toLowerCase() : null,
        specialty: parsed.data.specialty || null,
        workSchedule: parsed.data.workSchedule || null,
        passwordHash: await hashPassword(parsed.data.password || 'trainer123'),
      },
      select: { id: true, name: true, phone: true, email: true, specialty: true, workSchedule: true },
    });

    res.status(201).json({ trainer });
  } catch (err: unknown) {
    if (typeof err === 'object' && err !== null && 'code' in err && (err as { code: string }).code === 'P2002') {
      res.status(409).json({ error: 'A user with this phone or email already exists.' });
      return;
    }
    next(err);
  }
});

ownerRouter.get('/attendance', async (req, res, next) => {
  try {
    const records = await prisma.attendance.findMany({
      where: { gymId: req.auth!.gymId },
      include: { member: { select: { id: true, name: true, phone: true } } },
      orderBy: { checkedInAt: 'desc' },
      take: 100,
    });
    res.json({ records });
  } catch (err) {
    next(err);
  }
});

const manualAttendanceSchema = z.object({
  memberId: z.string().min(1),
  istDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  note: z.string().trim().max(200).optional(),
});

ownerRouter.post('/attendance/manual', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const parsed = manualAttendanceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid memberId is required' });
      return;
    }

    const member = await prisma.user.findFirst({
      where: { id: parsed.data.memberId, gymId: auth.gymId, role: Role.MEMBER },
    });
    if (!member) {
      res.status(404).json({ error: 'Member not found' });
      return;
    }

    const istDate = parsed.data.istDate || toIstDateString(new Date());
    const record = await prisma.attendance.upsert({
      where: {
        gymId_memberId_istDate: { gymId: auth.gymId, memberId: member.id, istDate },
      },
      create: {
        gymId: auth.gymId,
        memberId: member.id,
        istDate,
        source: 'MANUAL',
        note: parsed.data.note || 'Manual desk entry',
      },
      update: {
        source: 'MANUAL',
        note: parsed.data.note || 'Manual correction',
      },
    });

    await prisma.auditLog.create({
      data: {
        gymId: auth.gymId,
        actorId: auth.userId,
        action: 'MANUAL_ATTENDANCE',
        targetId: member.id,
        meta: { istDate, note: parsed.data.note },
      },
    });

    res.status(201).json({ record });
  } catch (err) {
    next(err);
  }
});

ownerRouter.post('/attendance/:id/checkout', async (req, res, next) => {
  try {
    const existing = await prisma.attendance.findFirst({
      where: { id: String(req.params.id), gymId: req.auth!.gymId },
    });
    if (!existing) {
      res.status(404).json({ error: 'Attendance record not found' });
      return;
    }

    const updated = await prisma.attendance.update({
      where: { id: existing.id },
      data: { checkedOutAt: new Date() },
    });
    res.json({ record: updated });
  } catch (err) {
    next(err);
  }
});

ownerRouter.get('/reports', async (req, res, next) => {
  try {
    const gymId = req.auth!.gymId;
    const todayIst = toIstDateString(new Date());
    const sevenAgoIst = addIstDays(todayIst, -6);
    const thirtyAgoIst = addIstDays(todayIst, -29);
    const yearAgoIst = addIstDays(todayIst, -364);

    const [attendance, payments, memberships] = await Promise.all([
      prisma.attendance.findMany({
        where: { gymId, istDate: { gte: yearAgoIst } },
        select: { istDate: true },
      }),
      prisma.payment.findMany({
        where: { gymId, paidAt: { gte: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000) } },
        select: { amountPaise: true, paidAt: true, method: true },
      }),
      prisma.membership.findMany({
        where: { gymId },
        include: { plan: { select: { name: true } } },
      }),
    ]);

    const dailyAttendance = attendance.filter((a) => a.istDate === todayIst).length;
    const weeklyAttendance = attendance.filter((a) => a.istDate >= sevenAgoIst).length;
    const monthlyAttendance = attendance.filter((a) => a.istDate >= thirtyAgoIst).length;
    const yearlyAttendance = attendance.length;

    const sumPaymentsSince = (days: number) => {
      const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      return payments.filter((p) => p.paidAt >= cutoff).reduce((s, p) => s + p.amountPaise, 0);
    };

    const planCounts = new Map<string, number>();
    for (const m of memberships) {
      planCounts.set(m.plan.name, (planCounts.get(m.plan.name) ?? 0) + 1);
    }

    res.json({
      attendance: { daily: dailyAttendance, weekly: weeklyAttendance, monthly: monthlyAttendance, yearly: yearlyAttendance },
      revenuePaise: {
        daily: sumPaymentsSince(1),
        weekly: sumPaymentsSince(7),
        monthly: sumPaymentsSince(30),
        yearly: sumPaymentsSince(365),
      },
      planBreakdown: Array.from(planCounts.entries()).map(([planName, count]) => ({ planName, count })),
    });
  } catch (err) {
    next(err);
  }
});

ownerRouter.get('/oversight', async (req, res, next) => {
  try {
    const gymId = req.auth!.gymId;
    const [workoutPlans, dietPlans, auditLogs] = await Promise.all([
      prisma.workoutPlan.findMany({
        where: { gymId },
        include: {
          trainer: { select: { name: true } },
          _count: { select: { assignments: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.dietPlan.findMany({
        where: { gymId },
        include: {
          trainer: { select: { name: true } },
          _count: { select: { assignments: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.auditLog.findMany({
        where: { gymId },
        include: { actor: { select: { name: true, role: true } } },
        orderBy: { createdAt: 'desc' },
        take: 25,
      }),
    ]);
    res.json({ workoutPlans, dietPlans, auditLogs });
  } catch (err) {
    next(err);
  }
});

ownerRouter.get('/settings', async (req, res, next) => {
  try {
    const gym = await prisma.gym.findUnique({
      where: { id: req.auth!.gymId },
      include: { settings: true },
    });
    res.json({ gym });
  } catch (err) {
    next(err);
  }
});

const updateGymSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  city: z.string().trim().max(80).optional(),
  phone: z.string().trim().max(30).optional(),
  address: z.string().trim().max(240).optional(),
});

ownerRouter.patch('/settings', async (req, res, next) => {
  try {
    const parsed = updateGymSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid gym details' });
      return;
    }
    const gym = await prisma.gym.update({
      where: { id: req.auth!.gymId },
      data: parsed.data,
      select: { id: true, name: true, slug: true, city: true, phone: true, address: true },
    });
    res.json({ gym });
  } catch (err) {
    next(err);
  }
});
