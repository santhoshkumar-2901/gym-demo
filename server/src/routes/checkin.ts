import { Router } from 'express';
import { z } from 'zod';
import QRCode from 'qrcode';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { signQrToken, verifyQrToken } from '../lib/crypto.js';
import { toIstDateString } from '../lib/ist.js';
import { computeStreakDays } from '../lib/winback.js';
import { rateLimit, requireAuth, requireRole } from '../middleware/auth.js';

export const checkinRouter = Router();

checkinRouter.use(requireAuth);

// Desk QR token (Owner & Trainer)
checkinRouter.get('/qr-desk', requireRole(Role.OWNER, Role.TRAINER), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const gym = await prisma.gym.findUnique({
      where: { id: auth.gymId },
      include: { settings: true },
    });
    if (!gym) {
      res.status(404).json({ error: 'Gym not found' });
      return;
    }

    const ttlSeconds = gym.settings?.qrTtlSeconds ?? 45;
    const token = signQrToken(gym.id, gym.qrSecret);
    const qrDataUrl = await QRCode.toDataURL(token, {
      margin: 2,
      width: 320,
      color: { dark: '#000000', light: '#FFFFFF' },
    });

    res.json({
      token,
      qrDataUrl,
      ttlSeconds,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  } catch (err) {
    next(err);
  }
});

// Member scans QR token
const scanSchema = z.object({
  token: z.string().min(10),
});

checkinRouter.post(
  '/scan',
  requireRole(Role.MEMBER),
  rateLimit('qr_scan', 20, 60_000),
  async (req, res, next) => {
    try {
      const auth = req.auth!;
      const parsed = scanSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: 'QR token is required' });
        return;
      }

      const gym = await prisma.gym.findUnique({
        where: { id: auth.gymId },
        include: { settings: true },
      });
      if (!gym) {
        res.status(404).json({ error: 'Gym not found' });
        return;
      }

      const ttlSeconds = gym.settings?.qrTtlSeconds ?? 45;
      const check = verifyQrToken(parsed.data.token, auth.gymId, gym.qrSecret, ttlSeconds);
      if (!check.valid) {
        res.status(400).json({ error: check.reason });
        return;
      }

      const now = new Date();
      const istDate = toIstDateString(now);

      const existingToday = await prisma.attendance.findUnique({
        where: {
          gymId_memberId_istDate: {
            gymId: auth.gymId,
            memberId: auth.userId,
            istDate,
          },
        },
      });

      const attendance = await prisma.attendance.upsert({
        where: {
          gymId_memberId_istDate: {
            gymId: auth.gymId,
            memberId: auth.userId,
            istDate,
          },
        },
        create: {
          gymId: auth.gymId,
          memberId: auth.userId,
          checkedInAt: now,
          istDate,
          source: 'QR',
        },
        update: {},
      });

      if (!existingToday) {
        await prisma.pointEvent.create({
          data: {
            gymId: auth.gymId,
            memberId: auth.userId,
            points: 15,
            reason: 'QR Gym Check-In',
            istDate,
          },
        });
      }

      res.json({
        ok: true,
        istDate,
        checkedInAt: attendance.checkedInAt,
      });
    } catch (err) {
      next(err);
    }
  }
);

// Member self-view: profile, streak, plan expiry, recent attendance
checkinRouter.get('/me', requireRole(Role.MEMBER), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const todayIst = toIstDateString(new Date());

    const [member, memberships, attendance] = await Promise.all([
      prisma.user.findFirst({
        where: { id: auth.userId, gymId: auth.gymId },
        select: { id: true, name: true, phone: true, whatsappOptIn: true },
      }),
      prisma.membership.findMany({
        where: { gymId: auth.gymId, memberId: auth.userId },
        include: { plan: { select: { name: true } } },
        orderBy: { endDate: 'desc' },
        take: 1,
      }),
      prisma.attendance.findMany({
        where: { gymId: auth.gymId, memberId: auth.userId },
        orderBy: { istDate: 'desc' },
        take: 60,
        select: { id: true, istDate: true, checkedInAt: true },
      }),
    ]);

    const istDates = attendance.map((a) => a.istDate);
    const streakDays = computeStreakDays(istDates, todayIst);
    const latestMembership = memberships[0]
      ? {
          planName: memberships[0].plan.name,
          endDateIst: toIstDateString(memberships[0].endDate),
          active: toIstDateString(memberships[0].endDate) >= todayIst,
        }
      : null;

    res.json({
      member,
      todayIst,
      checkedInToday: istDates.includes(todayIst),
      streakDays,
      latestMembership,
      recentAttendance: attendance.slice(0, 14),
    });
  } catch (err) {
    next(err);
  }
});
