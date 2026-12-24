import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { generateOpaqueToken, sha256Hex, verifyPassword } from '../lib/crypto.js';
import { rateLimit, requireAuth, SESSION_COOKIE_NAME } from '../middleware/auth.js';

export const authRouter = Router();

const loginSchema = z.object({
  gymSlug: z.string().trim().min(1),
  identifier: z.string().trim().min(1), // email or phone
  password: z.string().min(1),
});

authRouter.post('/login', rateLimit('login', 20, 60_000), async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Gym code, email/phone, and password are required.' });
      return;
    }

    const { gymSlug, identifier, password } = parsed.data;
    const gym = await prisma.gym.findUnique({ where: { slug: gymSlug.toLowerCase() } });
    if (!gym) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const user = await prisma.user.findFirst({
      where: {
        gymId: gym.id,
        OR: [{ email: identifier.toLowerCase() }, { phone: identifier }],
      },
    });

    if (!user || !(await verifyPassword(user.passwordHash, password))) {
      res.status(401).json({ error: 'Invalid credentials' });
      return;
    }

    const rawSessionToken = generateOpaqueToken();
    const csrfToken = generateOpaqueToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

    await prisma.session.create({
      data: {
        tokenHash: sha256Hex(rawSessionToken),
        csrfToken,
        userId: user.id,
        gymId: gym.id,
        expiresAt,
      },
    });

    res.cookie(SESSION_COOKIE_NAME, rawSessionToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      expires: expiresAt,
      path: '/',
    });

    res.json({
      user: {
        id: user.id,
        gymId: user.gymId,
        gymName: gym.name,
        gymSlug: gym.slug,
        role: user.role,
        name: user.name,
      },
      csrfToken,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/me', requireAuth, async (req, res, next) => {
  try {
    const auth = req.auth!;
    const gym = await prisma.gym.findUnique({
      where: { id: auth.gymId },
      select: { id: true, name: true, slug: true },
    });
    res.json({
      user: {
        id: auth.userId,
        gymId: auth.gymId,
        gymName: gym?.name ?? '',
        gymSlug: gym?.slug ?? '',
        role: auth.role,
        name: auth.name,
      },
      csrfToken: auth.csrfToken,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', requireAuth, async (req, res, next) => {
  try {
    await prisma.session.delete({ where: { id: req.auth!.sessionId } }).catch(() => {});
    res.clearCookie(SESSION_COOKIE_NAME, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
