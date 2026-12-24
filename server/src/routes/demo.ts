import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma.js';
import { rateLimit } from '../middleware/auth.js';

export const demoRouter = Router();

const demoSchema = z.object({
  gymName: z.string().trim().min(2).max(120),
  ownerName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(24),
  city: z.string().trim().max(80).optional().default(''),
});

demoRouter.post('/', rateLimit('demo', 10, 60_000), async (req, res, next) => {
  try {
    const parsed = demoSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide valid gym name, your name, and WhatsApp number.' });
      return;
    }

    const record = await prisma.demoRequest.create({
      data: {
        gymName: parsed.data.gymName,
        ownerName: parsed.data.ownerName,
        phone: parsed.data.phone,
        city: parsed.data.city || null,
      },
    });

    res.status(201).json({ id: record.id, ok: true });
  } catch (err) {
    next(err);
  }
});
