import QRCode from 'qrcode';

export interface AuthUser {
  id: string;
  gymId: string;
  gymName: string;
  gymSlug: string;
  role: 'OWNER' | 'TRAINER' | 'MEMBER';
  name: string;
}

export function setCsrfToken(_token: string) {
  // No-op in standalone client demo mode
}

export function formatPaise(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: paise % 100 === 0 ? 0 : 2,
  }).format(paise / 100);
}

const STORAGE_KEY = 'retain_gym_demo_v1';
const SESSION_KEY = 'retain_gym_session_v1';

function todayIst(): string {
  const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return ist.toISOString().slice(0, 10);
}

function addDaysIst(baseIst: string, days: number): string {
  const d = new Date(`${baseIst}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

interface DemoState {
  gym: { name: string; slug: string; city: string; phone: string; address: string };
  trainers: {
    id: string;
    name: string;
    email: string;
    phone: string;
    specialty: string;
    workSchedule: string;
  }[];
  members: {
    id: string;
    name: string;
    email: string;
    phone: string;
    assignedTrainerId: string | null;
    whatsappOptIn: boolean;
    leaderboardOptIn: boolean;
    heightCm: number | null;
    currentWeightKg: number | null;
    targetWeightKg: number | null;
    fitnessGoal: string;
    ptBalance: number;
    flags: ('SLIPPING' | 'EXPIRING' | 'LAPSED')[];
    daysSinceLastVisit: number | null;
    lastVisitIst: string | null;
    latestFollowUp: { reason: string; cameBack: boolean; paidAfterFollowUpPaise?: number } | null;
  }[];
  plans: { id: string; name: string; durationDays: number; pricePaise: number }[];
  memberships: {
    id: string;
    memberId: string;
    planId: string;
    planName: string;
    totalPricePaise: number;
    startDateIst: string;
    endDateIst: string;
  }[];
  payments: {
    id: string;
    memberId: string;
    membershipId: string | null;
    amountPaise: number;
    method: string;
    receiptNumber: string;
    paidAt: string;
  }[];
  attendance: {
    id: string;
    memberId: string;
    istDate: string;
    checkedInAt: string;
    checkedOutAt: string | null;
    source: string;
  }[];
  workoutPlans: {
    id: string;
    trainerId: string;
    trainerName: string;
    title: string;
    goal: string;
    exercises: { name: string; sets: number; reps: string; restSec: number; notes?: string }[];
    assignedMemberIds: string[];
  }[];
  workoutLogs: { id: string; memberId: string; assignmentId: string; title: string; istDate: string }[];
  dietPlans: {
    id: string;
    trainerId: string;
    trainerName: string;
    title: string;
    calories: number;
    meals: { time: string; label: string; items: string }[];
    assignedMemberIds: string[];
  }[];
  ptSessions: {
    id: string;
    trainerId: string;
    memberId: string;
    scheduledAt: string;
    status: 'SCHEDULED' | 'COMPLETED' | 'MISSED' | 'CANCELLED';
    notes: string;
  }[];
  measurements: { id: string; memberId: string; istDate: string; weightKg: number; waistCm: number | null }[];
  prs: { id: string; memberId: string; exercise: string; valueLabel: string; istDate: string }[];
  points: { id: string; memberId: string; points: number; reason: string; istDate: string }[];
  badges: { id: string; memberId: string; code: string; title: string }[];
  challenges: {
    id: string;
    title: string;
    description: string;
    durationDays: number;
    targetCount: number;
    pointsReward: number;
    joinedMemberIds: string[];
    completedMemberIds: string[];
  }[];
  notifications: { id: string; title: string; body: string }[];
  notes: { id: string; memberId: string; body: string; createdAt: string }[];
}

function createInitialState(): DemoState {
  const today = todayIst();
  return {
    gym: {
      name: 'Ironworks Fitness',
      slug: 'ironworks',
      city: 'Bengaluru',
      phone: '+91 80 4123 9900',
      address: '100 Feet Road, Indiranagar, Bengaluru',
    },
    trainers: [
      {
        id: 'tr-1',
        name: 'Coach Kabir',
        email: 'kabir@ironworks.in',
        phone: '9800000002',
        specialty: 'Strength & Hypertrophy',
        workSchedule: 'Mon–Sat · 6:00 AM – 2:00 PM',
      },
      {
        id: 'tr-2',
        name: 'Coach Priya',
        email: 'priya@ironworks.in',
        phone: '9800000003',
        specialty: 'Fat Loss & Conditioning',
        workSchedule: 'Mon–Sat · 2:00 PM – 10:00 PM',
      },
    ],
    members: [
      {
        id: 'mem-1',
        name: 'Rohan Kulkarni',
        email: 'rohan@ironworks.in',
        phone: '9811111101',
        assignedTrainerId: 'tr-1',
        whatsappOptIn: true,
        leaderboardOptIn: true,
        heightCm: 176,
        currentWeightKg: 81.5,
        targetWeightKg: 75,
        fitnessGoal: 'MUSCLE_BUILDING',
        ptBalance: 6,
        flags: ['SLIPPING'],
        daysSinceLastVisit: 9,
        lastVisitIst: addDaysIst(today, -9),
        latestFollowUp: null,
      },
      {
        id: 'mem-2',
        name: 'Ananya Nair',
        email: 'ananya@ironworks.in',
        phone: '9811111102',
        assignedTrainerId: 'tr-1',
        whatsappOptIn: true,
        leaderboardOptIn: true,
        heightCm: 164,
        currentWeightKg: 62,
        targetWeightKg: 58,
        fitnessGoal: 'WEIGHT_LOSS',
        ptBalance: 4,
        flags: ['EXPIRING'],
        daysSinceLastVisit: 1,
        lastVisitIst: addDaysIst(today, -1),
        latestFollowUp: { reason: 'EXPIRING', cameBack: true, paidAfterFollowUpPaise: 250000 },
      },
      {
        id: 'mem-3',
        name: 'Siddharth Verma',
        email: 'sid@ironworks.in',
        phone: '9811111103',
        assignedTrainerId: 'tr-2',
        whatsappOptIn: true,
        leaderboardOptIn: true,
        heightCm: 180,
        currentWeightKg: 88,
        targetWeightKg: 82,
        fitnessGoal: 'ENDURANCE_IMPROVEMENT',
        ptBalance: 0,
        flags: ['LAPSED'],
        daysSinceLastVisit: 18,
        lastVisitIst: addDaysIst(today, -18),
        latestFollowUp: null,
      },
      {
        id: 'mem-4',
        name: 'Meera Iyer',
        email: 'meera@ironworks.in',
        phone: '9811111104',
        assignedTrainerId: 'tr-1',
        whatsappOptIn: true,
        leaderboardOptIn: true,
        heightCm: 168,
        currentWeightKg: 60,
        targetWeightKg: 60,
        fitnessGoal: 'STRENGTH_DEVELOPMENT',
        ptBalance: 8,
        flags: [],
        daysSinceLastVisit: 0,
        lastVisitIst: today,
        latestFollowUp: null,
      },
    ],
    plans: [
      { id: 'plan-1', name: 'Monthly Strength', durationDays: 30, pricePaise: 250000 },
      { id: 'plan-2', name: 'Quarterly Transformation', durationDays: 90, pricePaise: 650000 },
      { id: 'plan-3', name: 'Half-Yearly Pro', durationDays: 180, pricePaise: 1150000 },
      { id: 'plan-4', name: 'Annual Elite', durationDays: 365, pricePaise: 2000000 },
    ],
    memberships: [
      { id: 'ms-1', memberId: 'mem-1', planId: 'plan-1', planName: 'Monthly Strength', totalPricePaise: 250000, startDateIst: addDaysIst(today, -15), endDateIst: addDaysIst(today, 15) },
      { id: 'ms-2', memberId: 'mem-2', planId: 'plan-1', planName: 'Monthly Strength', totalPricePaise: 250000, startDateIst: addDaysIst(today, -26), endDateIst: addDaysIst(today, 4) },
      { id: 'ms-3', memberId: 'mem-3', planId: 'plan-2', planName: 'Quarterly Transformation', totalPricePaise: 650000, startDateIst: addDaysIst(today, -100), endDateIst: addDaysIst(today, -10) },
      { id: 'ms-4', memberId: 'mem-4', planId: 'plan-1', planName: 'Monthly Strength', totalPricePaise: 250000, startDateIst: addDaysIst(today, -10), endDateIst: addDaysIst(today, 20) },
    ],
    payments: [
      { id: 'pay-1', memberId: 'mem-1', membershipId: 'ms-1', amountPaise: 150000, method: 'UPI', receiptNumber: 'REC-0001', paidAt: new Date(Date.now() - 15 * 86400000).toISOString() },
      { id: 'pay-2', memberId: 'mem-2', membershipId: 'ms-2', amountPaise: 250000, method: 'UPI', receiptNumber: 'REC-0002', paidAt: new Date(Date.now() - 86400000).toISOString() },
      { id: 'pay-3', memberId: 'mem-3', membershipId: 'ms-3', amountPaise: 650000, method: 'CARD', receiptNumber: 'REC-0003', paidAt: new Date(Date.now() - 100 * 86400000).toISOString() },
      { id: 'pay-4', memberId: 'mem-4', membershipId: 'ms-4', amountPaise: 250000, method: 'UPI', receiptNumber: 'REC-0004', paidAt: new Date(Date.now() - 10 * 86400000).toISOString() },
    ],
    attendance: [
      { id: 'att-1', memberId: 'mem-4', istDate: today, checkedInAt: new Date().toISOString(), checkedOutAt: null, source: 'QR' },
      { id: 'att-2', memberId: 'mem-2', istDate: addDaysIst(today, -1), checkedInAt: new Date(Date.now() - 86400000).toISOString(), checkedOutAt: null, source: 'QR' },
    ],
    workoutPlans: [
      {
        id: 'wp-1',
        trainerId: 'tr-1',
        trainerName: 'Coach Kabir',
        title: 'Upper / Lower Hypertrophy Split',
        goal: 'Muscle Building',
        exercises: [
          { name: 'Barbell Bench Press', sets: 4, reps: '8–10', restSec: 90, notes: 'Controlled eccentric' },
          { name: 'Bent-Over Barbell Row', sets: 4, reps: '8–10', restSec: 90, notes: 'Full scapular squeeze' },
          { name: 'Overhead Dumbbell Press', sets: 3, reps: '10–12', restSec: 60 },
          { name: 'Romanian Deadlift', sets: 3, reps: '10', restSec: 90 },
        ],
        assignedMemberIds: ['mem-1', 'mem-4'],
      },
    ],
    workoutLogs: [],
    dietPlans: [
      {
        id: 'dp-1',
        trainerId: 'tr-1',
        trainerName: 'Coach Kabir',
        title: '2,400 kcal High-Protein Indian Plan',
        calories: 2400,
        meals: [
          { time: '07:30 AM', label: 'Pre-Workout', items: 'Banana + Black Coffee + 5 Almonds' },
          { time: '09:30 AM', label: 'Breakfast', items: '4 Egg Whites + 2 Whole Eggs + 2 Multigrain Toast' },
          { time: '01:30 PM', label: 'Lunch', items: '180g Chicken / Paneer + 150g Rice + Dal + Salad' },
          { time: '05:30 PM', label: 'Evening Snack', items: '1 Scoop Whey + Roasted Chana' },
          { time: '08:30 PM', label: 'Dinner', items: '150g Grilled Fish / Tofu + 2 Phulka + Veggies' },
        ],
        assignedMemberIds: ['mem-1', 'mem-4'],
      },
    ],
    ptSessions: [
      { id: 'pt-1', trainerId: 'tr-1', memberId: 'mem-1', scheduledAt: new Date(Date.now() + 86400000).toISOString(), status: 'SCHEDULED', notes: 'Squat depth & bracing' },
      { id: 'pt-2', trainerId: 'tr-1', memberId: 'mem-4', scheduledAt: new Date(Date.now() - 86400000).toISOString(), status: 'COMPLETED', notes: 'Hit new 5RM on deadlift' },
    ],
    measurements: [
      { id: 'm-1', memberId: 'mem-1', istDate: addDaysIst(today, -30), weightKg: 83.2, waistCm: 89 },
      { id: 'm-2', memberId: 'mem-1', istDate: addDaysIst(today, -14), weightKg: 82.1, waistCm: 87.5 },
      { id: 'm-3', memberId: 'mem-1', istDate: today, weightKg: 81.5, waistCm: 87 },
    ],
    prs: [
      { id: 'pr-1', memberId: 'mem-1', exercise: 'Barbell Bench Press', valueLabel: '80 kg × 5', istDate: addDaysIst(today, -9) },
      { id: 'pr-2', memberId: 'mem-4', exercise: 'Deadlift', valueLabel: '110 kg × 3', istDate: addDaysIst(today, -1) },
    ],
    points: [
      { id: 'pts-1', memberId: 'mem-1', points: 50, reason: 'Check-in & Workout', istDate: addDaysIst(today, -9) },
      { id: 'pts-2', memberId: 'mem-4', points: 250, reason: '5-day streak + Challenge bonus', istDate: today },
      { id: 'pts-3', memberId: 'mem-2', points: 140, reason: '4x Weekly Attendance', istDate: addDaysIst(today, -1) },
    ],
    badges: [
      { id: 'bg-1', memberId: 'mem-1', code: 'FIRST_PR', title: 'First Personal Record' },
      { id: 'bg-2', memberId: 'mem-4', code: 'CONSISTENT_5', title: '5-Day Consistency' },
    ],
    challenges: [
      {
        id: 'ch-1',
        title: '7-Day Consistency Streak',
        description: 'Check in at least 4 times in 7 days to earn +150 bonus points.',
        durationDays: 7,
        targetCount: 4,
        pointsReward: 150,
        joinedMemberIds: ['mem-1', 'mem-4', 'mem-2'],
        completedMemberIds: ['mem-4'],
      },
    ],
    notifications: [
      { id: 'n-1', title: 'Sunday Mobility Workshop', body: 'Join Coach Kabir at 9:00 AM this Sunday for a 45-minute mobility clinic.' },
      { id: 'n-2', title: 'New Workout Plan Assigned', body: 'Coach Kabir assigned "Upper / Lower Hypertrophy Split" to your profile.' },
    ],
    notes: [],
  };
}

function loadState(): DemoState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw) as DemoState;
  } catch {
    // ignore
  }
  const init = createInitialState();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(init));
  return init;
}

function saveState(state: DemoState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getSession(): AuthUser | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method || 'GET').toUpperCase();
  const body = init.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
  const state = loadState();
  const today = todayIst();

  // --- AUTH ---
  if (path === '/api/auth/login' && method === 'POST') {
    const id = String(body.identifier || '').toLowerCase();
    let user: AuthUser | null = null;
    if (id.includes('owner')) {
      user = { id: 'owner-1', gymId: 'gym-1', gymName: state.gym.name, gymSlug: state.gym.slug, role: 'OWNER', name: 'Vikram Rao' };
    } else if (id.includes('kabir') || id.includes('priya') || id.includes('trainer')) {
      const tr = state.trainers.find((t) => t.email === id || t.phone === id) || state.trainers[0];
      user = { id: tr.id, gymId: 'gym-1', gymName: state.gym.name, gymSlug: state.gym.slug, role: 'TRAINER', name: tr.name };
    } else {
      const mem = state.members.find((m) => m.email === id || m.phone === id) || state.members[0];
      user = { id: mem.id, gymId: 'gym-1', gymName: state.gym.name, gymSlug: state.gym.slug, role: 'MEMBER', name: mem.name };
    }
    localStorage.setItem(SESSION_KEY, JSON.stringify(user));
    return { user, csrfToken: 'demo-csrf' } as T;
  }

  if (path === '/api/auth/me') {
    const user = getSession();
    if (!user) throw new Error('Not signed in');
    return { user, csrfToken: 'demo-csrf' } as T;
  }

  if (path === '/api/auth/logout' && method === 'POST') {
    localStorage.removeItem(SESSION_KEY);
    return { ok: true } as T;
  }

  const session = getSession();
  if (!session) throw new Error('Authentication required');

  // --- DESK QR ---
  if (path === '/api/checkin/qr-desk') {
    const token = `RETAIN:${state.gym.slug}:${Math.floor(Date.now() / 1000)}`;
    const qrDataUrl = await QRCode.toDataURL(token, { margin: 2, width: 280 });
    return { token, qrDataUrl, ttlSeconds: 45, expiresAt: Date.now() + 45000 } as T;
  }

  if (path === '/api/checkin/scan' && method === 'POST') {
    const token = String(body.token || '');
    if (!token.startsWith('RETAIN:')) throw new Error('Invalid or expired QR token');
    const exists = state.attendance.find((a) => a.memberId === session.id && a.istDate === today);
    if (!exists) {
      state.attendance.unshift({ id: `att-${Date.now()}`, memberId: session.id, istDate: today, checkedInAt: new Date().toISOString(), checkedOutAt: null, source: 'QR' });
      state.points.unshift({ id: `pts-${Date.now()}`, memberId: session.id, points: 15, reason: 'QR Gym Check-In', istDate: today });
      const m = state.members.find((x) => x.id === session.id);
      if (m) { m.lastVisitIst = today; m.daysSinceLastVisit = 0; }
      saveState(state);
    }
    return { ok: true, istDate: today } as T;
  }

  if (path === '/api/checkin/me') {
    const ms = state.memberships.find((x) => x.memberId === session.id);
    const checkedInToday = state.attendance.some((a) => a.memberId === session.id && a.istDate === today);
    const streakDays = checkedInToday ? 5 : 4;
    return {
      todayIst: today,
      checkedInToday,
      streakDays,
      latestMembership: ms ? { planName: ms.planName, endDateIst: ms.endDateIst, active: ms.endDateIst >= today } : null,
      recentAttendance: state.attendance.filter((a) => a.memberId === session.id),
    } as T;
  }

  // --- OWNER ---
  if (path === '/api/owner/overview') {
    const pendingDuesList = state.memberships
      .map((ms) => {
        const paid = state.payments.filter((p) => p.membershipId === ms.id).reduce((s, p) => s + p.amountPaise, 0);
        const due = Math.max(0, ms.totalPricePaise - paid);
        const mem = state.members.find((m) => m.id === ms.memberId)!;
        return {
          membershipId: ms.id,
          memberId: ms.memberId,
          memberName: mem?.name || 'Member',
          phone: mem?.phone || '',
          planName: ms.planName,
          totalPricePaise: ms.totalPricePaise,
          paidPaise: paid,
          duePaise: due,
          endDateIst: ms.endDateIst,
        };
      })
      .filter((d) => d.duePaise > 0);

    const activeMembers = state.memberships.filter((m) => m.endDateIst >= today).length;
    const expiredMemberships = state.memberships.filter((m) => m.endDateIst < today).length;
    const upcomingRenewals = state.memberships.filter((m) => m.endDateIst >= today && m.endDateIst <= addDaysIst(today, 7)).length;
    const todaysAtt = state.attendance
      .filter((a) => a.istDate === today)
      .map((a) => ({ ...a, member: state.members.find((m) => m.id === a.memberId)! }));

    return {
      todayIst: today,
      kpis: {
        totalMembers: state.members.length,
        activeMembers,
        newRegistrations: state.members.length,
        expiredMemberships,
        todaysAttendance: todaysAtt.length,
        monthlyCollectionsPaise: state.payments.reduce((s, p) => s + p.amountPaise, 0),
        outstandingDuesPaise: pendingDuesList.reduce((s, d) => s + d.duePaise, 0),
        upcomingRenewals,
        totalTrainers: state.trainers.length,
      },
      todaysAttendance: todaysAtt,
      pendingDuesList,
    } as T;
  }

  if (path === '/api/winback/today') {
    const items = state.members
      .filter((m) => m.flags.length > 0)
      .map((m) => {
        const ms = state.memberships.find((x) => x.memberId === m.id);
        return {
          memberId: m.id,
          name: m.name,
          phone: m.phone,
          planName: ms?.planName || null,
          whatsappOptIn: m.whatsappOptIn,
          optOutAt: m.whatsappOptIn ? null : 'opted-out',
          flags: m.flags,
          daysSinceLastVisit: m.daysSinceLastVisit,
          suggestedMessage: `Hi ${m.name.split(' ')[0]}, haven't seen you on the floor — let's get a session in this week!`,
          latestFollowUp: m.latestFollowUp,
        };
      });
    return {
      summary: { totalPaidAfterFollowUpPaise: 250000, totalCameBackCount: 1, totalFollowUpsCount: 1 },
      items,
    } as T;
  }

  if (path === '/api/winback/follow-ups' && method === 'POST') {
    const m = state.members.find((x) => x.id === body.memberId);
    if (!m) throw new Error('Member not found');
    m.latestFollowUp = { reason: String(body.reason || 'MANUAL'), cameBack: false };
    saveState(state);
    const digits = m.phone.replace(/\D/g, '');
    const wa = m.whatsappOptIn ? `https://wa.me/91${digits.slice(-10)}?text=${encodeURIComponent(String(body.message || ''))}` : null;
    return { whatsappUrl: wa } as T;
  }

  if (path === '/api/members' && method === 'GET') {
    const list = session.role === 'TRAINER' ? state.members.filter((m) => m.assignedTrainerId === session.id) : state.members;
    return {
      members: list.map((m) => {
        const ms = state.memberships.find((x) => x.memberId === m.id);
        const tr = state.trainers.find((t) => t.id === m.assignedTrainerId);
        return {
          ...m,
          assignedTrainer: tr ? { id: tr.id, name: tr.name } : null,
          latestMembership: ms ? { id: ms.id, planName: ms.planName, endDateIst: ms.endDateIst } : null,
        };
      }),
    } as T;
  }

  if (path === '/api/members' && method === 'POST') {
    const newMem = {
      id: `mem-${Date.now()}`,
      name: String(body.name),
      email: String(body.email || ''),
      phone: String(body.phone),
      assignedTrainerId: (body.assignedTrainerId as string | null) || null,
      whatsappOptIn: true,
      leaderboardOptIn: true,
      heightCm: null,
      currentWeightKg: null,
      targetWeightKg: null,
      fitnessGoal: 'GENERAL_FITNESS',
      ptBalance: 0,
      flags: [] as ('SLIPPING' | 'EXPIRING' | 'LAPSED')[],
      daysSinceLastVisit: null,
      lastVisitIst: null,
      latestFollowUp: null,
    };
    state.members.unshift(newMem);
    saveState(state);
    return { member: newMem } as T;
  }

  if (path === '/api/members/import-csv' && method === 'POST') {
    const lines = String(body.csv || '').split(/\r?\n/).filter(Boolean);
    let created = 0;
    for (const line of lines) {
      if (line.toLowerCase().startsWith('name,')) continue;
      const [name, phone, email] = line.split(',').map((s) => s.trim());
      if (name && phone) {
        state.members.unshift({
          id: `mem-${Date.now()}-${created}`,
          name,
          phone,
          email: email || '',
          assignedTrainerId: null,
          whatsappOptIn: true,
          leaderboardOptIn: true,
          heightCm: null,
          currentWeightKg: null,
          targetWeightKg: null,
          fitnessGoal: 'GENERAL_FITNESS',
          ptBalance: 0,
          flags: [],
          daysSinceLastVisit: null,
          lastVisitIst: null,
          latestFollowUp: null,
        });
        created++;
      }
    }
    saveState(state);
    return { created, skipped: 0 } as T;
  }

  if (path.startsWith('/api/members/') && method === 'PATCH') {
    const id = path.split('/').pop()!;
    const m = state.members.find((x) => x.id === id);
    if (m && typeof body.whatsappOptIn === 'boolean') {
      m.whatsappOptIn = body.whatsappOptIn;
      saveState(state);
    }
    return { member: m } as T;
  }

  if (path.endsWith('/notes') && method === 'POST') {
    const id = path.split('/')[3];
    state.notes.unshift({ id: `note-${Date.now()}`, memberId: id, body: String(body.body || ''), createdAt: new Date().toISOString() });
    saveState(state);
    return { ok: true } as T;
  }

  if (path === '/api/plans' && method === 'GET') return { plans: state.plans } as T;

  if (path === '/api/plans' && method === 'POST') {
    const plan = { id: `plan-${Date.now()}`, name: String(body.name), durationDays: Number(body.durationDays), pricePaise: Number(body.pricePaise) };
    state.plans.push(plan);
    saveState(state);
    return { plan } as T;
  }

  if (path === '/api/plans/memberships' && method === 'POST') {
    const plan = state.plans.find((p) => p.id === body.planId)!;
    const ms = {
      id: `ms-${Date.now()}`,
      memberId: String(body.memberId),
      planId: plan.id,
      planName: plan.name,
      totalPricePaise: plan.pricePaise,
      startDateIst: today,
      endDateIst: addDaysIst(today, plan.durationDays),
    };
    state.memberships.unshift(ms);
    const paid = body.paidPaise ? Math.min(Number(body.paidPaise), plan.pricePaise) : plan.pricePaise;
    state.payments.unshift({
      id: `pay-${Date.now()}`,
      memberId: ms.memberId,
      membershipId: ms.id,
      amountPaise: paid,
      method: String(body.method || 'UPI'),
      receiptNumber: `REC-${String(state.payments.length + 1).padStart(4, '0')}`,
      paidAt: new Date().toISOString(),
    });
    saveState(state);
    return { membership: ms } as T;
  }

  if (path === '/api/payments' && method === 'GET') {
    return {
      payments: state.payments.map((p) => ({
        ...p,
        member: state.members.find((m) => m.id === p.memberId)!,
        membership: p.membershipId ? { plan: { name: state.memberships.find((x) => x.id === p.membershipId)?.planName || 'Plan' } } : null,
      })),
    } as T;
  }

  if (path === '/api/payments' && method === 'POST') {
    const pay = {
      id: `pay-${Date.now()}`,
      memberId: String(body.memberId),
      membershipId: (body.membershipId as string | null) || null,
      amountPaise: Number(body.amountPaise),
      method: String(body.method || 'UPI'),
      receiptNumber: `REC-${String(state.payments.length + 1).padStart(4, '0')}`,
      paidAt: new Date().toISOString(),
    };
    state.payments.unshift(pay);
    saveState(state);
    return { payment: pay } as T;
  }

  if (path === '/api/owner/attendance/manual' && method === 'POST') {
    state.attendance.unshift({ id: `att-${Date.now()}`, memberId: String(body.memberId), istDate: today, checkedInAt: new Date().toISOString(), checkedOutAt: null, source: 'MANUAL' });
    saveState(state);
    return { ok: true } as T;
  }

  if (path.startsWith('/api/owner/attendance/') && path.endsWith('/checkout')) {
    const id = path.split('/')[4];
    const att = state.attendance.find((a) => a.id === id);
    if (att) att.checkedOutAt = new Date().toISOString();
    saveState(state);
    return { ok: true } as T;
  }

  if (path === '/api/owner/trainers' && method === 'GET') {
    return {
      trainers: state.trainers.map((t) => ({
        ...t,
        _count: {
          assignedMembers: state.members.filter((m) => m.assignedTrainerId === t.id).length,
          workoutsAuthored: state.workoutPlans.filter((w) => w.trainerId === t.id).length,
          dietsAuthored: state.dietPlans.filter((d) => d.trainerId === t.id).length,
        },
      })),
    } as T;
  }

  if (path === '/api/owner/trainers' && method === 'POST') {
    state.trainers.push({
      id: `tr-${Date.now()}`,
      name: String(body.name),
      phone: String(body.phone),
      email: String(body.email || ''),
      specialty: String(body.specialty || 'General'),
      workSchedule: String(body.workSchedule || 'Mon–Sat'),
    });
    saveState(state);
    return { ok: true } as T;
  }

  if (path === '/api/owner/reports') {
    const totalRev = state.payments.reduce((s, p) => s + p.amountPaise, 0);
    return {
      attendance: {
        daily: state.attendance.filter((a) => a.istDate === today).length,
        weekly: state.attendance.length + 14,
        monthly: state.attendance.length + 58,
        yearly: state.attendance.length + 620,
      },
      revenuePaise: {
        daily: 250000,
        weekly: 500000,
        monthly: totalRev,
        yearly: totalRev + 1850000,
      },
    } as T;
  }

  if (path === '/api/owner/oversight') {
    return {
      workoutPlans: state.workoutPlans.map((w) => ({ id: w.id, title: w.title, trainer: { name: w.trainerName }, _count: { assignments: w.assignedMemberIds.length } })),
      dietPlans: state.dietPlans.map((d) => ({ id: d.id, title: d.title, trainer: { name: d.trainerName }, _count: { assignments: d.assignedMemberIds.length } })),
    } as T;
  }

  if (path === '/api/owner/settings' && method === 'GET') return { gym: state.gym } as T;

  if (path === '/api/owner/settings' && method === 'PATCH') {
    state.gym = { ...state.gym, ...body } as DemoState['gym'];
    saveState(state);
    return { gym: state.gym } as T;
  }

  // --- COACHING ---
  if (path === '/api/coaching/workouts' && method === 'GET') {
    return {
      plans: state.workoutPlans.map((w) => ({
        ...w,
        assignments: w.assignedMemberIds.map((id) => ({ member: { id, name: state.members.find((m) => m.id === id)?.name || '' } })),
      })),
    } as T;
  }

  if (path === '/api/coaching/workouts' && method === 'POST') {
    state.workoutPlans.unshift({
      id: `wp-${Date.now()}`,
      trainerId: session.id,
      trainerName: session.name,
      title: String(body.title),
      goal: String(body.goal || 'Strength'),
      exercises: (body.exercises as DemoState['workoutPlans'][0]['exercises']) || [],
      assignedMemberIds: [],
    });
    saveState(state);
    return { ok: true } as T;
  }

  if (path === '/api/coaching/workouts/assign' && method === 'POST') {
    const wp = state.workoutPlans.find((w) => w.id === body.planId);
    if (wp) {
      const ids = (body.memberIds as string[]) || [];
      wp.assignedMemberIds = Array.from(new Set([...wp.assignedMemberIds, ...ids]));
      saveState(state);
    }
    return { ok: true } as T;
  }

  if (path === '/api/coaching/diets' && method === 'GET') {
    return {
      plans: state.dietPlans.map((d) => ({
        ...d,
        assignments: d.assignedMemberIds.map((id) => ({ member: { id, name: state.members.find((m) => m.id === id)?.name || '' } })),
      })),
    } as T;
  }

  if (path === '/api/coaching/diets' && method === 'POST') {
    state.dietPlans.unshift({
      id: `dp-${Date.now()}`,
      trainerId: session.id,
      trainerName: session.name,
      title: String(body.title),
      calories: Number(body.calories || 2200),
      meals: (body.meals as DemoState['dietPlans'][0]['meals']) || [],
      assignedMemberIds: [],
    });
    saveState(state);
    return { ok: true } as T;
  }

  if (path === '/api/coaching/diets/assign' && method === 'POST') {
    const dp = state.dietPlans.find((d) => d.id === body.planId);
    if (dp) {
      const ids = (body.memberIds as string[]) || [];
      dp.assignedMemberIds = Array.from(new Set([...dp.assignedMemberIds, ...ids]));
      saveState(state);
    }
    return { ok: true } as T;
  }

  if (path === '/api/coaching/sessions' && method === 'GET') {
    return {
      sessions: state.ptSessions.map((s) => {
        const mem = state.members.find((m) => m.id === s.memberId)!;
        return { ...s, member: { id: mem.id, name: mem.name, ptBalance: mem.ptBalance } };
      }),
    } as T;
  }

  if (path === '/api/coaching/sessions' && method === 'POST') {
    state.ptSessions.unshift({
      id: `pt-${Date.now()}`,
      trainerId: session.id,
      memberId: String(body.memberId),
      scheduledAt: String(body.scheduledAt),
      status: 'SCHEDULED',
      notes: String(body.notes || ''),
    });
    saveState(state);
    return { ok: true } as T;
  }

  if (path.startsWith('/api/coaching/sessions/') && method === 'PATCH') {
    const id = path.split('/').pop()!;
    const s = state.ptSessions.find((x) => x.id === id);
    if (s) {
      if (s.status !== 'COMPLETED' && body.status === 'COMPLETED') {
        const mem = state.members.find((m) => m.id === s.memberId);
        if (mem && mem.ptBalance > 0) mem.ptBalance -= 1;
      }
      s.status = body.status as DemoState['ptSessions'][0]['status'];
      saveState(state);
    }
    return { ok: true } as T;
  }

  if (path.startsWith('/api/coaching/member-progress/')) {
    const id = path.split('/').pop()!;
    const mem = state.members.find((m) => m.id === id)!;
    return {
      member: {
        ...mem,
        personalRecords: state.prs.filter((p) => p.memberId === id),
        workoutLogs: state.workoutLogs.filter((l) => l.memberId === id).map((l) => ({ ...l, assignment: { workoutPlan: { title: l.title } } })),
      },
    } as T;
  }

  // --- MEMBER HUB ---
  if (path === '/api/member/hub') {
    const mem = state.members.find((m) => m.id === session.id) || state.members[0];
    const tr = state.trainers.find((t) => t.id === mem.assignedTrainerId);
    const activeWorkouts = state.workoutPlans
      .filter((w) => w.assignedMemberIds.includes(mem.id))
      .map((w) => ({ id: w.id, workoutPlan: w }));
    const activeDiets = state.dietPlans
      .filter((d) => d.assignedMemberIds.includes(mem.id))
      .map((d) => ({ id: d.id, dietPlan: d }));

    return {
      profile: { ...mem, assignedTrainer: tr ? { name: tr.name, specialty: tr.specialty } : null },
      activeWorkouts,
      activeDiets,
      completedTodayIds: state.workoutLogs.filter((l) => l.memberId === mem.id && l.istDate === today).map((l) => l.assignmentId),
      measurements: state.measurements.filter((x) => x.memberId === mem.id),
      prs: state.prs.filter((x) => x.memberId === mem.id),
    } as T;
  }

  if (path === '/api/member/profile' && method === 'PATCH') {
    const mem = state.members.find((m) => m.id === session.id);
    if (mem) {
      Object.assign(mem, body);
      saveState(state);
    }
    return { profile: mem } as T;
  }

  if (path.startsWith('/api/member/workouts/') && path.endsWith('/complete') && method === 'POST') {
    const id = path.split('/')[4];
    const wp = state.workoutPlans.find((w) => w.id === id);
    const already = state.workoutLogs.some((l) => l.memberId === session.id && l.assignmentId === id && l.istDate === today);
    if (!already) {
      state.workoutLogs.unshift({ id: `wl-${Date.now()}`, memberId: session.id, assignmentId: id, title: wp?.title || 'Workout', istDate: today });
      state.points.unshift({ id: `pts-${Date.now()}`, memberId: session.id, points: 25, reason: 'Completed assigned workout', istDate: today });
      saveState(state);
      return { pointsAwarded: 25 } as T;
    }
    return { pointsAwarded: 0 } as T;
  }

  if (path === '/api/member/measurements' && method === 'POST') {
    state.measurements.push({ id: `m-${Date.now()}`, memberId: session.id, istDate: today, weightKg: Number(body.weightKg), waistCm: body.waistCm ? Number(body.waistCm) : null });
    const mem = state.members.find((m) => m.id === session.id);
    if (mem) mem.currentWeightKg = Number(body.weightKg);
    saveState(state);
    return { ok: true } as T;
  }

  if (path === '/api/member/prs' && method === 'POST') {
    state.prs.unshift({ id: `pr-${Date.now()}`, memberId: session.id, exercise: String(body.exercise), valueLabel: String(body.valueLabel), istDate: today });
    state.points.unshift({ id: `pts-${Date.now()}`, memberId: session.id, points: 30, reason: `New PR: ${body.exercise}`, istDate: today });
    saveState(state);
    return { ok: true } as T;
  }

  // --- GAMIFICATION ---
  if (path === '/api/gamification/overview') {
    const myPoints = state.points.filter((p) => p.memberId === session.id).reduce((s, p) => s + p.points, 0);
    const level = myPoints >= 1000 ? 'Elite' : myPoints >= 600 ? 'Advanced' : myPoints >= 300 ? 'Dedicated' : myPoints >= 100 ? 'Consistent' : 'Beginner';
    const nextThreshold = myPoints >= 600 ? 1000 : myPoints >= 300 ? 600 : myPoints >= 100 ? 300 : 100;
    const weeklyLeaderboard = state.members
      .filter((m) => m.leaderboardOptIn)
      .map((m) => ({
        memberId: m.id,
        name: m.name,
        points: state.points.filter((p) => p.memberId === m.id).reduce((s, p) => s + p.points, 0),
      }))
      .sort((a, b) => b.points - a.points);

    return {
      myPoints,
      level,
      nextThreshold,
      badges: state.badges.filter((b) => b.memberId === session.id),
      challenges: state.challenges.map((c) => ({
        ...c,
        joined: c.joinedMemberIds.includes(session.id),
        completed: c.completedMemberIds.includes(session.id),
      })),
      weeklyLeaderboard,
    } as T;
  }

  if (path === '/api/gamification/challenges' && method === 'POST') {
    state.challenges.unshift({
      id: `ch-${Date.now()}`,
      title: String(body.title),
      description: String(body.description),
      durationDays: Number(body.durationDays || 7),
      targetCount: Number(body.targetCount || 4),
      pointsReward: Number(body.pointsReward || 150),
      joinedMemberIds: [],
      completedMemberIds: [],
    });
    saveState(state);
    return { ok: true } as T;
  }

  if (path.startsWith('/api/gamification/challenges/') && path.endsWith('/join') && method === 'POST') {
    const id = path.split('/')[4];
    const ch = state.challenges.find((c) => c.id === id);
    if (ch && !ch.joinedMemberIds.includes(session.id)) {
      ch.joinedMemberIds.push(session.id);
      saveState(state);
    }
    return { ok: true } as T;
  }

  if (path === '/api/gamification/notifications' && method === 'GET') {
    return { notifications: state.notifications } as T;
  }

  if (path === '/api/gamification/notifications' && method === 'POST') {
    state.notifications.unshift({ id: `n-${Date.now()}`, title: String(body.title), body: String(body.body) });
    saveState(state);
    return { ok: true } as T;
  }

  throw new Error(`Unhandled route: ${method} ${path}`);
}
