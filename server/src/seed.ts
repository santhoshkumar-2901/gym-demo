import 'dotenv/config';
import { Role, FollowUpReason, FitnessGoal, SessionStatus } from '@prisma/client';
import { prisma } from './lib/prisma.js';
import { hashPassword, generateOpaqueToken } from './lib/crypto.js';
import { addIstDays, toIstDateString } from './lib/ist.js';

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
  const todayIst = toIstDateString(new Date());

  // GYM A: Ironworks Fitness
  const gymA = await prisma.gym.create({
    data: {
      name: 'Ironworks Fitness',
      slug: 'ironworks',
      city: 'Bengaluru',
      phone: '+91 80 4123 9900',
      address: '100 Feet Road, Indiranagar, Bengaluru',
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
      specialty: 'Strength & Hypertrophy',
      workSchedule: 'Mon–Sat · 6:00 AM – 2:00 PM',
      passwordHash: trainerHash,
    },
  });

  const trainerB = await prisma.user.create({
    data: {
      gymId: gymA.id,
      role: Role.TRAINER,
      name: 'Coach Priya',
      email: 'priya@ironworks.in',
      phone: '9800000003',
      specialty: 'Fat Loss & Conditioning',
      workSchedule: 'Mon–Sat · 2:00 PM – 10:00 PM',
      passwordHash: trainerHash,
    },
  });

  const monthlyPlanA = await prisma.plan.create({
    data: { gymId: gymA.id, name: 'Monthly Strength', durationDays: 30, pricePaise: 250000 },
  });
  const quarterlyPlanA = await prisma.plan.create({
    data: { gymId: gymA.id, name: 'Quarterly Transformation', durationDays: 90, pricePaise: 650000 },
  });
  await prisma.plan.createMany({
    data: [
      { gymId: gymA.id, name: 'Half-Yearly Pro', durationDays: 180, pricePaise: 1150000 },
      { gymId: gymA.id, name: 'Annual Elite', durationDays: 365, pricePaise: 2000000 },
    ],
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
      heightCm: 176,
      currentWeightKg: 81.5,
      targetWeightKg: 75,
      fitnessGoal: FitnessGoal.MUSCLE_BUILDING,
      ptBalance: 6,
      createdAt: daysAgo(45),
    },
  });
  const rohanMembership = await prisma.membership.create({
    data: {
      gymId: gymA.id,
      memberId: slippingMember.id,
      planId: monthlyPlanA.id,
      totalPricePaise: monthlyPlanA.pricePaise,
      startDate: daysAgo(15),
      endDate: daysFromNow(15),
    },
  });
  // Partial payment (₹1,500 paid of ₹2,500 -> ₹1,000 due)
  await prisma.payment.create({
    data: {
      gymId: gymA.id,
      memberId: slippingMember.id,
      membershipId: rohanMembership.id,
      amountPaise: 150000,
      method: 'UPI',
      receiptNumber: 'IRW-0001',
      paidAt: daysAgo(15),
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
      heightCm: 164,
      currentWeightKg: 62,
      targetWeightKg: 58,
      fitnessGoal: FitnessGoal.WEIGHT_LOSS,
      ptBalance: 4,
      createdAt: daysAgo(60),
    },
  });
  const expiringMembership = await prisma.membership.create({
    data: {
      gymId: gymA.id,
      memberId: expiringMember.id,
      planId: monthlyPlanA.id,
      totalPricePaise: monthlyPlanA.pricePaise,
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
      receiptNumber: 'IRW-0002',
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
      assignedTrainerId: trainerB.id,
      heightCm: 180,
      currentWeightKg: 88,
      targetWeightKg: 82,
      fitnessGoal: FitnessGoal.ENDURANCE_IMPROVEMENT,
      createdAt: daysAgo(90),
    },
  });
  const sidMembership = await prisma.membership.create({
    data: {
      gymId: gymA.id,
      memberId: lapsedMember.id,
      planId: quarterlyPlanA.id,
      totalPricePaise: quarterlyPlanA.pricePaise,
      startDate: daysAgo(100),
      endDate: daysAgo(10),
    },
  });
  await prisma.payment.create({
    data: {
      gymId: gymA.id,
      memberId: lapsedMember.id,
      membershipId: sidMembership.id,
      amountPaise: 650000,
      method: 'CARD',
      receiptNumber: 'IRW-0003',
      paidAt: daysAgo(100),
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
      heightCm: 168,
      currentWeightKg: 60,
      targetWeightKg: 60,
      fitnessGoal: FitnessGoal.STRENGTH_DEVELOPMENT,
      ptBalance: 8,
      createdAt: daysAgo(35),
    },
  });
  const meeraMembership = await prisma.membership.create({
    data: {
      gymId: gymA.id,
      memberId: activeMember.id,
      planId: monthlyPlanA.id,
      totalPricePaise: monthlyPlanA.pricePaise,
      startDate: daysAgo(10),
      endDate: daysFromNow(20),
    },
  });
  await prisma.payment.create({
    data: {
      gymId: gymA.id,
      memberId: activeMember.id,
      membershipId: meeraMembership.id,
      amountPaise: 250000,
      method: 'UPI',
      receiptNumber: 'IRW-0004',
      paidAt: daysAgo(10),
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

  // Workout & Diet Plans for Gym A
  const workoutPlan = await prisma.workoutPlan.create({
    data: {
      gymId: gymA.id,
      trainerId: trainerA.id,
      title: 'Upper / Lower Hypertrophy Split',
      goal: 'Muscle Building',
      exercises: [
        { name: 'Barbell Bench Press', sets: 4, reps: '8–10', restSec: 90, notes: 'Controlled eccentric' },
        { name: 'Bent-Over Barbell Row', sets: 4, reps: '8–10', restSec: 90, notes: 'Full scapular squeeze' },
        { name: 'Overhead Dumbbell Press', sets: 3, reps: '10–12', restSec: 60, notes: 'Brace core' },
        { name: 'Romanian Deadlift', sets: 3, reps: '10', restSec: 90, notes: 'Hinge at hips' },
      ],
    },
  });

  const rohanWorkoutAssign = await prisma.workoutAssignment.create({
    data: { gymId: gymA.id, memberId: slippingMember.id, workoutPlanId: workoutPlan.id },
  });
  await prisma.workoutAssignment.create({
    data: { gymId: gymA.id, memberId: activeMember.id, workoutPlanId: workoutPlan.id },
  });

  await prisma.workoutLog.create({
    data: {
      gymId: gymA.id,
      memberId: slippingMember.id,
      assignmentId: rohanWorkoutAssign.id,
      istDate: toIstDateString(daysAgo(9)),
      durationMin: 55,
      notes: 'Felt strong on bench press.',
    },
  });

  const dietPlan = await prisma.dietPlan.create({
    data: {
      gymId: gymA.id,
      trainerId: trainerA.id,
      title: '2,400 kcal High-Protein Indian Plan',
      calories: 2400,
      meals: [
        { time: '07:30 AM', label: 'Pre-Workout', items: 'Banana + Black Coffee + 5 Almonds' },
        { time: '09:30 AM', label: 'Breakfast', items: '4 Egg Whites + 2 Whole Eggs + 2 Multigrain Toast' },
        { time: '01:30 PM', label: 'Lunch', items: '180g Chicken Breast / Paneer + 150g Rice + Dal + Salad' },
        { time: '05:30 PM', label: 'Evening Snack', items: '1 Scoop Whey + Roasted Chana' },
        { time: '08:30 PM', label: 'Dinner', items: '150g Grilled Fish / Tofu + 2 Phulka + Stir-fry Veggies' },
      ],
    },
  });

  await prisma.dietAssignment.createMany({
    data: [
      { gymId: gymA.id, memberId: slippingMember.id, dietPlanId: dietPlan.id },
      { gymId: gymA.id, memberId: activeMember.id, dietPlanId: dietPlan.id },
    ],
  });

  // PT Sessions
  await prisma.ptSession.createMany({
    data: [
      {
        gymId: gymA.id,
        trainerId: trainerA.id,
        memberId: slippingMember.id,
        scheduledAt: daysFromNow(1),
        status: SessionStatus.SCHEDULED,
        notes: 'Focus on squat depth and bracing',
      },
      {
        gymId: gymA.id,
        trainerId: trainerA.id,
        memberId: activeMember.id,
        scheduledAt: daysAgo(1),
        status: SessionStatus.COMPLETED,
        notes: 'Hit new 5RM on deadlift',
      },
    ],
  });

  // Measurements & PRs
  await prisma.bodyMeasurement.createMany({
    data: [
      { gymId: gymA.id, memberId: slippingMember.id, istDate: toIstDateString(daysAgo(30)), weightKg: 83.2, waistCm: 89 },
      { gymId: gymA.id, memberId: slippingMember.id, istDate: toIstDateString(daysAgo(14)), weightKg: 82.1, waistCm: 87.5 },
      { gymId: gymA.id, memberId: slippingMember.id, istDate: todayIst, weightKg: 81.5, waistCm: 87 },
    ],
  });
  await prisma.personalRecord.createMany({
    data: [
      { gymId: gymA.id, memberId: slippingMember.id, exercise: 'Barbell Bench Press', valueLabel: '80 kg × 5', weightKg: 80, reps: 5, istDate: toIstDateString(daysAgo(9)) },
      { gymId: gymA.id, memberId: activeMember.id, exercise: 'Deadlift', valueLabel: '110 kg × 3', weightKg: 110, reps: 3, istDate: toIstDateString(daysAgo(1)) },
    ],
  });

  // Gamification: Challenges, Points, Badges
  const challenge = await prisma.challenge.create({
    data: {
      gymId: gymA.id,
      title: '7-Day Consistency Streak',
      description: 'Check in at least 4 times in 7 days to earn +150 bonus points.',
      durationDays: 7,
      targetCount: 4,
      metric: 'ATTENDANCE',
      pointsReward: 150,
      startDateIst: addIstDays(todayIst, -3),
      endDateIst: addIstDays(todayIst, 4),
    },
  });
  await prisma.challengeEntry.createMany({
    data: [
      { gymId: gymA.id, challengeId: challenge.id, memberId: slippingMember.id },
      { gymId: gymA.id, challengeId: challenge.id, memberId: activeMember.id, completed: true },
      { gymId: gymA.id, challengeId: challenge.id, memberId: expiringMember.id },
    ],
  });

  await prisma.pointEvent.createMany({
    data: [
      { gymId: gymA.id, memberId: slippingMember.id, points: 50, reason: 'Check-in & Workout', istDate: toIstDateString(daysAgo(9)) },
      { gymId: gymA.id, memberId: activeMember.id, points: 250, reason: '5-day streak + Challenge bonus', istDate: todayIst },
      { gymId: gymA.id, memberId: expiringMember.id, points: 140, reason: '4x Weekly Attendance', istDate: toIstDateString(daysAgo(1)) },
    ],
  });

  await prisma.memberBadge.createMany({
    data: [
      { gymId: gymA.id, memberId: slippingMember.id, code: 'FIRST_PR', title: 'First Personal Record' },
      { gymId: gymA.id, memberId: activeMember.id, code: 'CONSISTENT_5', title: '5-Day Consistency' },
    ],
  });

  await prisma.notification.createMany({
    data: [
      {
        gymId: gymA.id,
        userId: null,
        title: 'Sunday Mobility Workshop',
        body: 'Join Coach Kabir at 9:00 AM this Sunday for a 45-minute hip & shoulder mobility clinic.',
        category: 'ANNOUNCEMENT',
      },
      {
        gymId: gymA.id,
        userId: slippingMember.id,
        title: 'New Workout Plan Assigned',
        body: 'Coach Kabir assigned "Upper / Lower Hypertrophy Split" to your profile.',
        category: 'WORKOUT',
      },
    ],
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

  console.log('Database seeded with full Gym Management & Fitness MVP data.');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
