import { NextFunction, Request, Response } from 'express';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { constantTimeEqual, sha256Hex } from '../lib/crypto.js';

export interface AuthContext {
  userId: string;
  gymId: string;
  role: Role;
  name: string;
  csrfToken: string;
  sessionId: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export const SESSION_COOKIE_NAME = 'retain_session';

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
    if (!rawToken || typeof rawToken !== 'string') {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }

    const tokenHash = sha256Hex(rawToken);
    const session = await prisma.session.findUnique({
      where: { tokenHash },
      include: {
        user: {
          select: { id: true, gymId: true, role: true, name: true },
        },
      },
    });

    if (!session || session.expiresAt <= new Date()) {
      if (session) {
        await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
      }
      res.status(401).json({ error: 'Session expired' });
      return;
    }

    // Verify CSRF token on all state-changing requests
    if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(req.method)) {
      const headerToken = req.header('x-csrf-token') ?? '';
      if (!headerToken || !constantTimeEqual(headerToken, session.csrfToken)) {
        res.status(403).json({ error: 'Invalid CSRF token' });
        return;
      }
    }

    req.auth = {
      userId: session.user.id,
      gymId: session.user.gymId,
      role: session.user.role,
      name: session.user.name,
      csrfToken: session.csrfToken,
      sessionId: session.id,
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.auth) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    if (!roles.includes(req.auth.role)) {
      res.status(403).json({ error: 'Forbidden for your role' });
      return;
    }
    next();
  };
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(keyPrefix: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const now = Date.now();

    if (rateBuckets.size > 1000) {
      for (const [k, v] of rateBuckets) {
        if (v.resetAt <= now) rateBuckets.delete(k);
      }
    }

    const bucket = rateBuckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }

    if (bucket.count >= maxRequests) {
      res.status(429).json({ error: 'Too many requests. Please try again shortly.' });
      return;
    }

    bucket.count += 1;
    next();
  };
}
