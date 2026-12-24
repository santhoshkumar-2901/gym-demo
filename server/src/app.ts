import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { authRouter } from './routes/auth.js';
import { demoRouter } from './routes/demo.js';
import { membersRouter } from './routes/members.js';
import { plansRouter } from './routes/plans.js';
import { paymentsRouter } from './routes/payments.js';
import { checkinRouter } from './routes/checkin.js';
import { winbackRouter } from './routes/winback.js';
import { ownerRouter } from './routes/owner.js';
import { coachingRouter } from './routes/coaching.js';
import { memberRouter } from './routes/member.js';
import { gamificationRouter } from './routes/gamification.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);

  app.use(
    cors({
      origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.use('/api/auth', authRouter);
  app.use('/api/demo-requests', demoRouter);
  app.use('/api/members', membersRouter);
  app.use('/api/plans', plansRouter);
  app.use('/api/payments', paymentsRouter);
  app.use('/api/checkin', checkinRouter);
  app.use('/api/winback', winbackRouter);
  app.use('/api/owner', ownerRouter);
  app.use('/api/coaching', coachingRouter);
  app.use('/api/member', memberRouter);
  app.use('/api/gamification', gamificationRouter);

  if (process.env.NODE_ENV === 'production' && process.env.VERCEL !== '1') {
    const __dirname = path.dirname(fileURLToPath(import.meta.url));
    const clientDist = path.resolve(__dirname, '../../client/dist');
    app.use(express.static(clientDist));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}
