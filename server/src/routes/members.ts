import { Router } from 'express';
import { z } from 'zod';
import { Role } from '@prisma/client';
import { prisma } from '../lib/prisma.js';
import { hashPassword } from '../lib/crypto.js';
import { rateLimit, requireAuth, requireRole } from '../middleware/auth.js';
import { toIstDateString } from '../lib/ist.js';

export const membersRouter = Router();

membersRouter.use(requireAuth, requireRole(Role.OWNER, Role.TRAINER));

membersRouter.get('/', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    const members = await prisma.user.findMany({
      where: {
        gymId: auth.gymId,
        role: Role.MEMBER,
        ...(auth.role === Role.TRAINER ? { assignedTrainerId: auth.userId } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search, mode: 'insensitive' } },
                { phone: { contains: search } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        assignedTrainerId: true,
        whatsappOptIn: true,
        optOutAt: true,
        createdAt: true,
        assignedTrainer: { select: { id: true, name: true } },
        memberships: {
          orderBy: { endDate: 'desc' },
          take: 1,
          select: {
            id: true,
            startDate: true,
            endDate: true,
            plan: { select: { id: true, name: true } },
          },
        },
        attendance: {
          orderBy: { checkedInAt: 'desc' },
          take: 1,
          select: { istDate: true, checkedInAt: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      members: members.map((m) => ({
        ...m,
        latestMembership: m.memberships[0]
          ? {
              id: m.memberships[0].id,
              planName: m.memberships[0].plan.name,
              startDateIst: toIstDateString(m.memberships[0].startDate),
              endDateIst: toIstDateString(m.memberships[0].endDate),
            }
          : null,
        lastVisitIst: m.attendance[0]?.istDate ?? null,
        memberships: undefined,
        attendance: undefined,
      })),
    });
  } catch (err) {
    next(err);
  }
});

const createMemberSchema = z.object({
  name: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(8).max(20),
  email: z.string().trim().email().optional().or(z.literal('')),
  password: z.string().min(6).max(100).optional(),
  assignedTrainerId: z.string().optional().nullable(),
  whatsappOptIn: z.boolean().optional().default(true),
});

membersRouter.post('/', requireRole(Role.OWNER), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const parsed = createMemberSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid member data', details: parsed.error.flatten() });
      return;
    }

    const { name, phone, email, password, assignedTrainerId, whatsappOptIn } = parsed.data;

    if (assignedTrainerId) {
      const trainer = await prisma.user.findFirst({
        where: { id: assignedTrainerId, gymId: auth.gymId, role: Role.TRAINER },
      });
      if (!trainer) {
        res.status(400).json({ error: 'Assigned trainer not found in this gym' });
        return;
      }
    }

    const passwordHash = await hashPassword(password || phone.slice(-6) || 'member123');
    const member = await prisma.user.create({
      data: {
        gymId: auth.gymId,
        role: Role.MEMBER,
        name,
        phone,
        email: email ? email.toLowerCase() : null,
        passwordHash,
        assignedTrainerId: assignedTrainerId || null,
        whatsappOptIn,
        optOutAt: whatsappOptIn ? null : new Date(),
      },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        whatsappOptIn: true,
        assignedTrainerId: true,
      },
    });

    res.status(201).json({ member });
  } catch (err: unknown) {
    if (typeof err === 'object' && err !== null && 'code' in err && (err as { code: string }).code === 'P2002') {
      res.status(409).json({ error: 'A member with this phone or email already exists in your gym.' });
      return;
    }
    next(err);
  }
});

const importCsvSchema = z.object({
  csv: z.string().min(1).max(200_000),
});

membersRouter.post('/import-csv', requireRole(Role.OWNER), rateLimit('csv_import', 10, 60_000), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const parsed = importCsvSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'CSV content is required' });
      return;
    }

    const lines = parsed.data.csv
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) {
      res.status(400).json({ error: 'CSV is empty' });
      return;
    }
    if (lines.length > 501) {
      res.status(400).json({ error: 'CSV import is limited to 500 rows per batch.' });
      return;
    }

    const header = lines[0].toLowerCase().split(',').map((h) => h.trim());
    const hasHeader = header.includes('name') && header.includes('phone');
    const dataLines = hasHeader ? lines.slice(1) : lines;
    const nameIdx = hasHeader ? header.indexOf('name') : 0;
    const phoneIdx = hasHeader ? header.indexOf('phone') : 1;
    const emailIdx = hasHeader ? header.indexOf('email') : 2;

    let created = 0;
    let skipped = 0;
    const defaultHash = await hashPassword('member123');

    for (const line of dataLines) {
      const cols = line.split(',').map((c) => c.trim());
      const name = cols[nameIdx] ?? '';
      const phone = cols[phoneIdx] ?? '';
      const email = emailIdx >= 0 ? cols[emailIdx] || null : null;

      if (name.length < 2 || phone.length < 8) {
        skipped++;
        continue;
      }

      try {
        await prisma.user.create({
          data: {
            gymId: auth.gymId,
            role: Role.MEMBER,
            name,
            phone,
            email: email ? email.toLowerCase() : null,
            passwordHash: defaultHash,
            whatsappOptIn: true,
          },
        });
        created++;
      } catch {
        skipped++;
      }
    }

    res.json({ created, skipped });
  } catch (err) {
    next(err);
  }
});

membersRouter.get('/:id', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const member = await prisma.user.findFirst({
      where: {
        id: String(req.params.id),
        gymId: auth.gymId,
        role: Role.MEMBER,
        ...(auth.role === Role.TRAINER ? { assignedTrainerId: auth.userId } : {}),
      },
      select: {
        id: true,
        name: true,
        phone: true,
        email: true,
        assignedTrainerId: true,
        whatsappOptIn: true,
        optOutAt: true,
        createdAt: true,
        memberships: {
          orderBy: { endDate: 'desc' },
          select: {
            id: true,
            startDate: true,
            endDate: true,
            plan: { select: { id: true, name: true, durationDays: true } },
          },
        },
        attendance: {
          orderBy: { checkedInAt: 'desc' },
          take: 30,
          select: { id: true, istDate: true, checkedInAt: true, source: true },
        },
        notesForMember: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            body: true,
            createdAt: true,
            authorUser: { select: { name: true, role: true } },
          },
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

const updateMemberSchema = z.object({
  whatsappOptIn: z.boolean().optional(),
  assignedTrainerId: z.string().nullable().optional(),
});

membersRouter.patch('/:id', requireRole(Role.OWNER), async (req, res, next) => {
  try {
    const auth = req.auth!;
    const parsed = updateMemberSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid update payload' });
      return;
    }

    if (parsed.data.assignedTrainerId) {
      const trainer = await prisma.user.findFirst({
        where: { id: parsed.data.assignedTrainerId, gymId: auth.gymId, role: Role.TRAINER },
      });
      if (!trainer) {
        res.status(400).json({ error: 'Assigned trainer not found in this gym' });
        return;
      }
    }

    const existing = await prisma.user.findFirst({
      where: { id: String(req.params.id), gymId: auth.gymId, role: Role.MEMBER },
    });
    if (!existing) {
      res.status(404).json({ error: 'Member not found' });
      return;
    }

    const updated = await prisma.user.update({
      where: { id: existing.id },
      data: {
        ...(parsed.data.whatsappOptIn !== undefined
          ? {
              whatsappOptIn: parsed.data.whatsappOptIn,
              optOutAt: parsed.data.whatsappOptIn ? null : new Date(),
            }
          : {}),
        ...(parsed.data.assignedTrainerId !== undefined
          ? { assignedTrainerId: parsed.data.assignedTrainerId }
          : {}),
      },
      select: { id: true, whatsappOptIn: true, optOutAt: true, assignedTrainerId: true },
    });

    res.json({ member: updated });
  } catch (err) {
    next(err);
  }
});

const noteSchema = z.object({
  body: z.string().trim().min(1).max(1000),
});

membersRouter.post('/:id/notes', async (req, res, next) => {
  try {
    const auth = req.auth!;
    const parsed = noteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Note body is required' });
      return;
    }

    const member = await prisma.user.findFirst({
      where: {
        id: String(req.params.id),
        gymId: auth.gymId,
        role: Role.MEMBER,
        ...(auth.role === Role.TRAINER ? { assignedTrainerId: auth.userId } : {}),
      },
    });
    if (!member) {
      res.status(404).json({ error: 'Member not found' });
      return;
    }

    const note = await prisma.note.create({
      data: {
        gymId: auth.gymId,
        memberId: member.id,
        authorUserId: auth.userId,
        body: parsed.data.body,
      },
      include: { authorUser: { select: { name: true, role: true } } },
    });

    res.status(201).json({ note });
  } catch (err) {
    next(err);
  }
});
