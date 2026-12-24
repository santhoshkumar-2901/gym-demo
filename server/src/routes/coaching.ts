import { Router } from 'express';
import { z } from 'zod';
import { Role, SessionStatus } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const coachingRouter = Router();

coachingRouter.use(requireAuth, requireRole(Role.OWNER, Role.TRAINER));

// --- WORKOUT PLANS ---

coachingRouter.get('/workouts', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const plans = await prisma.workoutPlan.findMany({
      where: {
        gymId: auth.gymId,
        ...(auth.role === Role.TRAINER ? { trainerId: auth.userId } : {}),
      },
      include: {
        trainer: { select: { id: true, name: true } },
        assignments: {
          where: { isActive: true },
          include: { member: { select: { id: true, name: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ plans });
  } catch (err) {
    next(err);
  }
});

const exerciseSchema = z.object({
  name: z.string().trim().min(1).max(100),
  sets: z.number().int().min(1).max(20),
  reps: z.string().trim().min(1).max(30),
  restSec: z.number().int().min(10).max(600).default(60),
  notes: z.string().trim().max(200).optional().default(''),
});

const createWorkoutSchema = z.object({
  title: z.string().trim().min(2).max(120),
  goal: z.string().trim().max(80).optional().default('General Fitness'),
  exercises: z.array(exerciseSchema).min(1).max(30),
});

coachingRouter.post('/workouts', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const parsed = createWorkoutSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid workout plan payload' });
      return;
    }

    const plan = await prisma.workoutPlan.create({
      data: {
        gymId: auth.gymId,
        trainerId: auth.userId,
        title: parsed.data.title,
        goal: parsed.data.goal,
        exercises: parsed.data.exercises,
      },
    });
    res.status(201).json({ plan });
  } catch (err) {
    next(err);
  }
});

const assignPlanSchema = z.object({
  planId: z.string().min(1),
  memberIds: z.array(z.string().min(1)).min(1).max(100),
});

// Assign workout plan to 1 or more members while preserving previous assignment history
coachingRouter.post('/workouts/assign', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const parsed = assignPlanSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid assignment payload' });
      return;
    }

    const plan = await prisma.workoutPlan.findFirst({
      where: {
        id: parsed.data.planId,
        gymId: auth.gymId,
        ...(auth.role === Role.TRAINER ? { trainerId: auth.userId } : {}),
      },
    });
    if (!plan) {
      res.status(404).json({ error: 'Workout plan not found' });
      return;
    }

    const validMembers = await prisma.user.findMany({
      where: {
        id: { in: parsed.data.memberIds },
        gymId: auth.gymId,
        role: Role.MEMBER,
        ...(auth.role === Role.TRAINER ? { assignedTrainerId: auth.userId } : {}),
      },
      select: { id: true },
    });

    const validIds = validMembers.map((m) => m.id);
    if (validIds.length === 0) {
      res.status(404).json({ error: 'No eligible members found' });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.workoutAssignment.updateMany({
        where: { gymId: auth.gymId, memberId: { in: validIds }, isActive: true },
        data: { isActive: false, archivedAt: new Date() },
      });

      await tx.workoutAssignment.createMany({
        data: validIds.map((memberId) => ({
          gymId: auth.gymId,
          memberId,
          workoutPlanId: plan.id,
          isActive: true,
        })),
      });

      await tx.notification.createMany({
        data: validIds.map((memberId) => ({
          gymId: auth.gymId,
          userId: memberId,
          title: 'New Workout Plan Assigned',
          body: `${auth.name} assigned "${plan.title}" to your profile.`,
          category: 'WORKOUT',
        })),
      });
    });

    res.json({ assignedCount: validIds.length });
  } catch (err) {
    next(err);
  }
});

// --- DIET PLANS ---

coachingRouter.get('/diets', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const plans = await prisma.dietPlan.findMany({
      where: {
        gymId: auth.gymId,
        ...(auth.role === Role.TRAINER ? { trainerId: auth.userId } : {}),
      },
      include: {
        trainer: { select: { id: true, name: true } },
        assignments: {
          where: { isActive: true },
          include: { member: { select: { id: true, name: true } } },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ plans });
  } catch (err) {
    next(err);
  }
});

const mealSchema = z.object({
  time: z.string().trim().min(1).max(40),
  label: z.string().trim().min(1).max(60),
  items: z.string().trim().min(1).max(300),
});

const createDietSchema = z.object({
  title: z.string().trim().min(2).max(120),
  calories: z.number().int().min(800).max(8000).optional(),
  meals: z.array(mealSchema).min(1).max(12),
});

coachingRouter.post('/diets', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const parsed = createDietSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid diet plan payload' });
      return;
    }

    const plan = await prisma.dietPlan.create({
      data: {
        gymId: auth.gymId,
        trainerId: auth.userId,
        title: parsed.data.title,
        calories: parsed.data.calories ?? null,
        meals: parsed.data.meals,
      },
    });
    res.status(201).json({ plan });
  } catch (err) {
    next(err);
  }
});

coachingRouter.post('/diets/assign', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const parsed = assignPlanSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid assignment payload' });
      return;
    }

    const plan = await prisma.dietPlan.findFirst({
      where: {
        id: parsed.data.planId,
        gymId: auth.gymId,
        ...(auth.role === Role.TRAINER ? { trainerId: auth.userId } : {}),
      },
    });
    if (!plan) {
      res.status(404).json({ error: 'Diet plan not found' });
      return;
    }

    const validMembers = await prisma.user.findMany({
      where: {
        id: { in: parsed.data.memberIds },
        gymId: auth.gymId,
        role: Role.MEMBER,
        ...(auth.role === Role.TRAINER ? { assignedTrainerId: auth.userId } : {}),
      },
      select: { id: true },
    });

    const validIds = validMembers.map((m) => m.id);
    if (validIds.length === 0) {
      res.status(404).json({ error: 'No eligible members found' });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.dietAssignment.updateMany({
        where: { gymId: auth.gymId, memberId: { in: validIds }, isActive: true },
        data: { isActive: false, archivedAt: new Date() },
      });

      await tx.dietAssignment.createMany({
        data: validIds.map((memberId) => ({
          gymId: auth.gymId,
          memberId,
          dietPlanId: plan.id,
          isActive: true,
        })),
      });
    });

    res.json({ assignedCount: validIds.length });
  } catch (err) {
    next(err);
  }
});

// --- PT SESSIONS ---

coachingRouter.get('/sessions', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const sessions = await prisma.ptSession.findMany({
      where: {
        gymId: auth.gymId,
        ...(auth.role === Role.TRAINER ? { trainerId: auth.userId } : {}),
      },
      include: {
        member: { select: { id: true, name: true, ptBalance: true } },
        trainer: { select: { id: true, name: true } },
      },
      orderBy: { scheduledAt: 'desc' },
      take: 60,
    });
    res.json({ sessions });
  } catch (err) {
    next(err);
  }
});

const createSessionSchema = z.object({
  memberId: z.string().min(1),
  scheduledAt: z.string().min(1),
  notes: z.string().trim().max(300).optional(),
});

coachingRouter.post('/sessions', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const parsed = createSessionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid session payload' });
      return;
    }

    const scheduledAt = new Date(parsed.data.scheduledAt);
    if (Number.isNaN(scheduledAt.getTime())) {
      res.status(400).json({ error: 'Invalid scheduledAt date' });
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

    const session = await prisma.ptSession.create({
      data: {
        gymId: auth.gymId,
        trainerId: auth.role === Role.TRAINER ? auth.userId : member.assignedTrainerId || auth.userId,
        memberId: member.id,
        scheduledAt,
        notes: parsed.data.notes || null,
      },
      include: { member: { select: { id: true, name: true, ptBalance: true } } },
    });

    res.status(201).json({ session });
  } catch (err) {
    next(err);
  }
});

const updateSessionSchema = z.object({
  status: z.nativeEnum(SessionStatus),
  notes: z.string().trim().max(300).optional(),
});

coachingRouter.patch('/sessions/:id', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const parsed = updateSessionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid status' });
      return;
    }

    const existing = await prisma.ptSession.findFirst({
      where: {
        id: String(req.params.id),
        gymId: auth.gymId,
        ...(auth.role === Role.TRAINER ? { trainerId: auth.userId } : {}),
      },
    });
    if (!existing) {
      res.status(404).json({ error: 'Session not found' });
      return;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const session = await tx.ptSession.update({
        where: { id: existing.id },
        data: {
          status: parsed.data.status,
          ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
        },
      });

      if (existing.status !== SessionStatus.COMPLETED && parsed.data.status === SessionStatus.COMPLETED) {
        await tx.user.updateMany({
          where: { id: existing.memberId, gymId: auth.gymId, ptBalance: { gt: 0 } },
          data: { ptBalance: { decrement: 1 } },
        });
      }

      return session;
    });

    res.json({ session: updated });
  } catch (err) {
    next(err);
  }
});

// --- MEMBER PROGRESS VIEW FOR TRAINER/OWNER ---

coachingRouter.get('/member-progress/:memberId', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const member = await prisma.user.findFirst({
      where: {
        id: String(req.params.memberId),
        gymId: auth.gymId,
        role: Role.MEMBER,
        ...(auth.role === Role.TRAINER ? { assignedTrainerId: auth.userId } : {}),
      },
      select: {
        id: true,
        name: true,
        phone: true,
        heightCm: true,
        currentWeightKg: true,
        targetWeightKg: true,
        fitnessGoal: true,
        ptBalance: true,
        measurements: { orderBy: { istDate: 'desc' }, take: 20 },
        personalRecords: { orderBy: { createdAt: 'desc' }, take: 20 },
        workoutLogs: {
          orderBy: { loggedAt: 'desc' },
          take: 20,
          include: { assignment: { include: { workoutPlan: { select: { title: true } } } } },
        },
        workoutAssignments: {
          orderBy: { assignedAt: 'desc' },
          take: 10,
          include: { workoutPlan: { select: { id: true, title: true, version: true } } },
        },
        notesForMember: {
          orderBy: { createdAt: 'desc' },
          take: 20,
          include: { authorUser: { select: { name: true, role: true } } },
        },
      },
    });

    if (!member) {
      res.status(404).json({ error: 'Member not found' });
      return;
    }

    res.json({ member });
  } catch (err) {
    next(err);
  }
});
