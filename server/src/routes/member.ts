import { Router } from 'express';
import { z } from 'zod';
import { FitnessGoal, Role } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { toIstDateString } from '../lib/ist.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const memberRouter = Router();

memberRouter.use(requireAuth, requireRole(Role.MEMBER));

memberRouter.get('/hub', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const todayIst = toIstDateString(new Date());

    const [profile, activeWorkouts, activeDiets, workoutLogs, measurements, prs, ptSessions] =
      await Promise.all([
        prisma.user.findFirst({
          where: { id: auth.userId, gymId: auth.gymId },
          select: {
            id: true,
            name: true,
            phone: true,
            email: true,
            heightCm: true,
            currentWeightKg: true,
            targetWeightKg: true,
            fitnessGoal: true,
            ptBalance: true,
            whatsappOptIn: true,
            leaderboardOptIn: true,
            assignedTrainer: { select: { name: true, specialty: true } },
          },
        }),
        prisma.workoutAssignment.findMany({
          where: { gymId: auth.gymId, memberId: auth.userId, isActive: true },
          include: { workoutPlan: true },
          orderBy: { assignedAt: 'desc' },
        }),
        prisma.dietAssignment.findMany({
          where: { gymId: auth.gymId, memberId: auth.userId, isActive: true },
          include: { dietPlan: true },
          orderBy: { assignedAt: 'desc' },
        }),
        prisma.workoutLog.findMany({
          where: { gymId: auth.gymId, memberId: auth.userId },
          orderBy: { loggedAt: 'desc' },
          take: 30,
        }),
        prisma.bodyMeasurement.findMany({
          where: { gymId: auth.gymId, memberId: auth.userId },
          orderBy: { istDate: 'asc' },
          take: 30,
        }),
        prisma.personalRecord.findMany({
          where: { gymId: auth.gymId, memberId: auth.userId },
          orderBy: { createdAt: 'desc' },
          take: 30,
        }),
        prisma.ptSession.findMany({
          where: { gymId: auth.gymId, memberId: auth.userId },
          include: { trainer: { select: { name: true } } },
          orderBy: { scheduledAt: 'desc' },
          take: 10,
        }),
      ]);

    res.json({
      todayIst,
      profile,
      activeWorkouts,
      activeDiets,
      completedTodayIds: workoutLogs.filter((l) => l.istDate === todayIst).map((l) => l.assignmentId),
      workoutLogs,
      measurements,
      prs,
      ptSessions,
    });
  } catch (err) {
    next(err);
  }
});

const profileUpdateSchema = z.object({
  heightCm: z.number().min(100).max(250).optional(),
  currentWeightKg: z.number().min(25).max(300).optional(),
  targetWeightKg: z.number().min(25).max(300).optional(),
  fitnessGoal: z.nativeEnum(FitnessGoal).optional(),
  whatsappOptIn: z.boolean().optional(),
  leaderboardOptIn: z.boolean().optional(),
});

memberRouter.patch('/profile', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid profile values' });
      return;
    }

    const updated = await prisma.user.update({
      where: { id: auth.userId },
      data: {
        ...parsed.data,
        ...(parsed.data.whatsappOptIn !== undefined
          ? { optOutAt: parsed.data.whatsappOptIn ? null : new Date() }
          : {}),
      },
      select: {
        heightCm: true,
        currentWeightKg: true,
        targetWeightKg: true,
        fitnessGoal: true,
        whatsappOptIn: true,
        leaderboardOptIn: true,
      },
    });

    res.json({ profile: updated });
  } catch (err) {
    next(err);
  }
});

const completeWorkoutSchema = z.object({
  durationMin: z.number().int().min(5).max(300).optional(),
  notes: z.string().trim().max(300).optional(),
});

memberRouter.post('/workouts/:assignmentId/complete', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const parsed = completeWorkoutSchema.safeParse(req.body || {});
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid workout log' });
      return;
    }

    const assignment = await prisma.workoutAssignment.findFirst({
      where: { id: String(req.params.assignmentId), gymId: auth.gymId, memberId: auth.userId },
    });
    if (!assignment) {
      res.status(404).json({ error: 'Workout assignment not found' });
      return;
    }

    const todayIst = toIstDateString(new Date());
    const existing = await prisma.workoutLog.findUnique({
      where: {
        gymId_memberId_assignmentId_istDate: {
          gymId: auth.gymId,
          memberId: auth.userId,
          assignmentId: assignment.id,
          istDate: todayIst,
        },
      },
    });

    if (existing) {
      res.json({ log: existing, pointsAwarded: 0 });
      return;
    }

    const log = await prisma.$transaction(async (tx) => {
      const created = await tx.workoutLog.create({
        data: {
          gymId: auth.gymId,
          memberId: auth.userId,
          assignmentId: assignment.id,
          istDate: todayIst,
          durationMin: parsed.data.durationMin ?? 45,
          notes: parsed.data.notes || null,
        },
      });

      await tx.pointEvent.create({
        data: {
          gymId: auth.gymId,
          memberId: auth.userId,
          points: 25,
          reason: 'Completed assigned workout',
          istDate: todayIst,
        },
      });

      return created;
    });

    res.status(201).json({ log, pointsAwarded: 25 });
  } catch (err) {
    next(err);
  }
});

const measurementSchema = z.object({
  weightKg: z.number().min(25).max(300),
  bodyFatPct: z.number().min(3).max(65).optional(),
  chestCm: z.number().min(40).max(200).optional(),
  waistCm: z.number().min(40).max(200).optional(),
  armCm: z.number().min(15).max(80).optional(),
});

memberRouter.post('/measurements', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const parsed = measurementSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid measurement values' });
      return;
    }

    const todayIst = toIstDateString(new Date());
    const measurement = await prisma.$transaction(async (tx) => {
      const m = await tx.bodyMeasurement.create({
        data: {
          gymId: auth.gymId,
          memberId: auth.userId,
          istDate: todayIst,
          ...parsed.data,
        },
      });

      await tx.user.update({
        where: { id: auth.userId },
        data: { currentWeightKg: parsed.data.weightKg },
      });

      return m;
    });

    res.status(201).json({ measurement });
  } catch (err) {
    next(err);
  }
});

const prSchema = z.object({
  exercise: z.string().trim().min(2).max(100),
  valueLabel: z.string().trim().min(1).max(60),
  weightKg: z.number().min(1).max(600).optional(),
  reps: z.number().int().min(1).max(200).optional(),
});

memberRouter.post('/prs', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const parsed = prSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid PR payload' });
      return;
    }

    const todayIst = toIstDateString(new Date());
    const pr = await prisma.$transaction(async (tx) => {
      const created = await tx.personalRecord.create({
        data: {
          gymId: auth.gymId,
          memberId: auth.userId,
          istDate: todayIst,
          ...parsed.data,
        },
      });

      await tx.pointEvent.create({
        data: {
          gymId: auth.gymId,
          memberId: auth.userId,
          points: 30,
          reason: `New PR: ${parsed.data.exercise}`,
          istDate: todayIst,
        },
      });

      await tx.memberBadge.upsert({
        where: { memberId_code: { memberId: auth.userId, code: 'FIRST_PR' } },
        create: {
          gymId: auth.gymId,
          memberId: auth.userId,
          code: 'FIRST_PR',
          title: 'First Personal Record',
        },
        update: {},
      });

      return created;
    });

    res.status(201).json({ pr });
  } catch (err) {
    next(err);
  }
});
