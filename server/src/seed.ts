import 'dotenv/config';
import { Role, FollowUpReason } from '@prisma/client';
import { prisma } from './lib/prisma.js';
import { hashPassword, generateOpaqueToken } from './lib/crypto.js';
import { toIstDateString } from './lib/ist.js';

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

export async function seedDatabase() {
  const existing = await prisma.gym.findUnique({ where: { slug: 'ironworks' } });
  if (existing) {
    console.log('Seed already exists.');
    return;
  }

  const ownerHash = await hashPassword('owner123');
  const trainerHash = await hashPassword('trainer123');
  const memberHash = await hashPassword('member123');

  // GYM A: Ironworks Fitness
  const gymA = await prisma.gym.create({
    data: {
      name: 'Ironworks Fitness',
      slug: 'ironworks',
      city: 'Bengaluru',
      qrSecret: generateOpaqueToken(),
      settings: { create: {} },
    },
  });

  const ownerA = await prisma.user.create({
    data: {
      gymId: gymA.id,
      role: Role.OWNER,
      name: 'Vikram Rao',
      email: 'owner@ironworks.in',
      phone: '9800000001',
      passwordHash: ownerHash,
    },
  });

  const trainerA = await prisma.user.create({
    data: {
      gymId: gymA.id,
      role: Role.TRAINER,
      name: 'Coach Kabir',
      email: 'kabir@ironworks.in',
      phone: '9800000002',
      passwordHash: trainerHash,
    },
  });

  const monthlyPlanA = await prisma.plan.create({
    data: {
      gymId: gymA.id,
      name: 'Monthly Strength',
      durationDays: 30,
      pricePaise: 250000, // ₹2,500
    },
  });

  const quarterlyPlanA = await prisma.plan.create({
    data: {
      gymId: gymA.id,
      name: 'Quarterly Transformation',
      durationDays: 90,
      pricePaise: 650000, // ₹6,500
    },
  });

  // 1. Slipping member (no visit in 9 days, active plan)
  const slippingMember = await prisma.user.create({
    data: {
      gymId: gymA.id,
      role: Role.MEMBER,
      name: 'Rohan Kulkarni',
      email: 'rohan@ironworks.in',
      phone: '9811111101',
      passwordHash: memberHash,
      assignedTrainerId: trainerA.id,
      createdAt: daysAgo(45),
    },
  });
  await prisma.membership.create({
    data: {
      gymId: gymA.id,
      memberId: slippingMember.id,
      planId: monthlyPlanA.id,
      startDate: daysAgo(15),
      endDate: daysFromNow(15),
    },
  });
  await prisma.attendance.create({
    data: {
      gymId: gymA.id,
      memberId: slippingMember.id,
      checkedInAt: daysAgo(9),
      istDate: toIstDateString(daysAgo(9)),
    },
  });

  // 2. Expiring member (plan ends in 4 days) + followed up + paid after follow-up!
  const expiringMember = await prisma.user.create({
    data: {
      gymId: gymA.id,
      role: Role.MEMBER,
      name: 'Ananya Nair',
      email: 'ananya@ironworks.in',
      phone: '9811111102',
      passwordHash: memberHash,
      assignedTrainerId: trainerA.id,
      createdAt: daysAgo(60),
    },
  });
  const expiringMembership = await prisma.membership.create({
    data: {
      gymId: gymA.id,
      memberId: expiringMember.id,
      planId: monthlyPlanA.id,
      startDate: daysAgo(26),
      endDate: daysFromNow(4),
    },
  });
  await prisma.attendance.createMany({
    data: [1, 2, 4, 6].map((d) => ({
      gymId: gymA.id,
      memberId: expiringMember.id,
      checkedInAt: daysAgo(d),
      istDate: toIstDateString(daysAgo(d)),
    })),
  });
  await prisma.followUp.create({
    data: {
      gymId: gymA.id,
      memberId: expiringMember.id,
      sentByUserId: ownerA.id,
      reason: FollowUpReason.EXPIRING,
      message: 'Hi Ananya, your plan is ending soon. Drop by the desk to renew.',
      sentAt: daysAgo(3),
    },
  });
  await prisma.payment.create({
    data: {
      gymId: gymA.id,
      memberId: expiringMember.id,
      membershipId: expiringMembership.id,
      amountPaise: 250000,
      method: 'UPI',
      paidAt: daysAgo(1),
    },
  });

  // 3. Lapsed member (ended 10 days ago)
  const lapsedMember = await prisma.user.create({
    data: {
      gymId: gymA.id,
      role: Role.MEMBER,
      name: 'Siddharth Verma',
      email: 'sid@ironworks.in',
      phone: '9811111103',
      passwordHash: memberHash,
      createdAt: daysAgo(90),
    },
  });
  await prisma.membership.create({
    data: {
      gymId: gymA.id,
      memberId: lapsedMember.id,
      planId: quarterlyPlanA.id,
      startDate: daysAgo(100),
      endDate: daysAgo(10),
    },
  });

  // 4. Consistent active member (not flagged)
  const activeMember = await prisma.user.create({
    data: {
      gymId: gymA.id,
      role: Role.MEMBER,
      name: 'Meera Iyer',
      email: 'meera@ironworks.in',
      phone: '9811111104',
      passwordHash: memberHash,
      assignedTrainerId: trainerA.id,
      createdAt: daysAgo(35),
    },
  });
  await prisma.membership.create({
    data: {
      gymId: gymA.id,
      memberId: activeMember.id,
      planId: monthlyPlanA.id,
      startDate: daysAgo(10),
      endDate: daysFromNow(20),
    },
  });
  await prisma.attendance.createMany({
    data: [0, 1, 2, 4, 5].map((d) => ({
      gymId: gymA.id,
      memberId: activeMember.id,
      checkedInAt: daysAgo(d),
      istDate: toIstDateString(daysAgo(d)),
    })),
  });

  // GYM B: Apex Barbell (for tenant isolation)
  const gymB = await prisma.gym.create({
    data: {
      name: 'Apex Barbell',
      slug: 'apex',
      city: 'Mumbai',
      qrSecret: generateOpaqueToken(),
      settings: { create: {} },
    },
  });

  await prisma.user.create({
    data: {
      gymId: gymB.id,
      role: Role.OWNER,
      name: 'Devika Shah',
      email: 'owner@apex.in',
      phone: '9900000001',
      passwordHash: ownerHash,
    },
  });

  await prisma.user.create({
    data: {
      gymId: gymB.id,
      role: Role.MEMBER,
      name: 'Karan Malhotra',
      email: 'karan@apex.in',
      phone: '9911111101',
      passwordHash: memberHash,
    },
  });

  console.log('Database seeded with Gym A (ironworks) and Gym B (apex).');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
