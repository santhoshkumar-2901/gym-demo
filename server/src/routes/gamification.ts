import { Router } from 'express';
import { z } from 'zod';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { addIstDays, toIstDateString } from '../lib/ist.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const gamificationRouter = Router();

gamificationRouter.use(requireAuth);

function computeLevel(points: number): { level: string; nextThreshold: number } {
  if (points >= 1000) return { level: 'Elite', nextThreshold: 1000 };
  if (points >= 600) return { level: 'Advanced', nextThreshold: 1000 };
  if (points >= 300) return { level: 'Dedicated', nextThreshold: 600 };
  if (points >= 100) return { level: 'Consistent', nextThreshold: 300 };
  return { level: 'Beginner', nextThreshold: 100 };
}

gamificationRouter.get('/overview', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const todayIst = toIstDateString(new Date());
    const sevenAgoIst = addIstDays(todayIst, -6);
    const thirtyAgoIst = addIstDays(todayIst, -29);

    const [pointEvents, badges, challenges, leaderboardMembers] = await Promise.all([
      prisma.pointEvent.findMany({
        where: { gymId: auth.gymId, ...(auth.role === Role.MEMBER ? { memberId: auth.userId } : {}) },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
      auth.role === Role.MEMBER
        ? prisma.memberBadge.findMany({
            where: { gymId: auth.gymId, memberId: auth.userId },
            orderBy: { earnedAt: 'desc' },
          })
        : Promise.resolve([]),
      prisma.challenge.findMany({
        where: { gymId: auth.gymId, active: true },
        include: {
          entries: {
            select: { memberId: true, completed: true },
          },
          _count: { select: { entries: true } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.user.findMany({
        where: { gymId: auth.gymId, role: Role.MEMBER, leaderboardOptIn: true },
        select: {
          id: true,
          name: true,
          pointEvents: {
            where: { istDate: { gte: thirtyAgoIst } },
            select: { points: true, istDate: true },
          },
        },
      }),
    ]);

    const myPoints = pointEvents
      .filter((e) => e.memberId === auth.userId)
      .reduce((s, e) => s + e.points, 0);

    const weeklyLeaderboard = leaderboardMembers
      .map((m) => ({
        memberId: m.id,
        name: m.name,
        points: m.pointEvents
          .filter((e) => e.istDate >= sevenAgoIst)
          .reduce((s, e) => s + e.points, 0),
      }))
      .sort((a, b) => b.points - a.points)
      .slice(0, 10);

    const monthlyLeaderboard = leaderboardMembers
      .map((m) => ({
        memberId: m.id,
        name: m.name,
        points: m.pointEvents.reduce((s, e) => s + e.points, 0),
      }))
      .sort((a, b) => b.points - a.points)
      .slice(0, 10);

    res.json({
      myPoints,
      ...computeLevel(myPoints),
      badges,
      recentPoints: pointEvents.slice(0, 10),
      challenges: challenges.map((c) => ({
        ...c,
        joined: c.entries.some((e) => e.memberId === auth.userId),
        completed: c.entries.some((e) => e.memberId === auth.userId && e.completed),
        participantsCount: c._count.entries,
        entries: undefined,
      })),
      weeklyLeaderboard,
      monthlyLeaderboard,
    });
  } catch (err) {
    next(err);
  }
});

const createChallengeSchema = z.object({
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().min(5).max(300),
  durationDays: z.number().int().min(7).max(90).default(7),
  targetCount: z.number().int().min(2).max(60).default(4),
  metric: z.enum(['ATTENDANCE', 'WORKOUT']).default('ATTENDANCE'),
  pointsReward: z.number().int().min(25).max(1000).default(150),
});

gamificationRouter.post('/challenges', requireRole(Role.OWNER), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const parsed = createChallengeSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid challenge payload' });
      return;
    }

    const startDateIst = toIstDateString(new Date());
    const endDateIst = addIstDays(startDateIst, parsed.data.durationDays);

    const challenge = await prisma.challenge.create({
      data: {
        gymId: auth.gymId,
        ...parsed.data,
        startDateIst,
        endDateIst,
      },
    });
    res.status(201).json({ challenge });
  } catch (err) {
    next(err);
  }
});

gamificationRouter.post('/challenges/:id/join', requireRole(Role.MEMBER), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const challenge = await prisma.challenge.findFirst({
      where: { id: String(req.params.id), gymId: auth.gymId, active: true },
    });
    if (!challenge) {
      res.status(404).json({ error: 'Challenge not found' });
      return;
    }

    const entry = await prisma.challengeEntry.upsert({
      where: { challengeId_memberId: { challengeId: challenge.id, memberId: auth.userId } },
      create: { gymId: auth.gymId, challengeId: challenge.id, memberId: auth.userId },
      update: {},
    });

    res.status(201).json({ entry });
  } catch (err) {
    next(err);
  }
});

// --- NOTIFICATIONS ---

gamificationRouter.get('/notifications', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const notifications = await prisma.notification.findMany({
      where: {
        gymId: auth.gymId,
        OR: [{ userId: null }, { userId: auth.userId }],
      },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
    res.json({ notifications });
  } catch (err) {
    next(err);
  }
});

const announcementSchema = z.object({
  title: z.string().trim().min(2).max(120),
  body: z.string().trim().min(2).max(500),
});

gamificationRouter.post('/notifications', requireRole(Role.OWNER, Role.TRAINER), async (req, res, next) => {
  try {
    const parsed = announcementSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Title and message are required' });
      return;
    }

    const notification = await prisma.notification.create({
      data: {
        gymId: req.auth!.gymId,
        userId: null,
        title: parsed.data.title,
        body: parsed.data.body,
        category: 'ANNOUNCEMENT',
      },
    });
    res.status(201).json({ notification });
  } catch (err) {
    next(err);
  }
});
