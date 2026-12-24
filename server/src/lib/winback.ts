import { addIstDays, diffIstDays, toIstDateString } from './ist.js';

export interface WinBackRulesConfig {
  slippingNoVisitDays: number;
  slippingVisitRatio: number;
  expiringWithinDays: number;
  lapsedWithinDays: number;
  cameBackWithinDays: number;
  recoveryWindowDays: number;
}

export const DEFAULT_WINBACK_CONFIG: WinBackRulesConfig = {
  slippingNoVisitDays: 7,
  slippingVisitRatio: 0.5,
  expiringWithinDays: 7,
  lapsedWithinDays: 30,
  cameBackWithinDays: 7,
  recoveryWindowDays: 14,
};

export type WinBackFlag = 'SLIPPING' | 'EXPIRING' | 'LAPSED';

export interface MemberClassificationInput {
  todayIst: string;
  memberCreatedAtIst: string;
  activeMembershipEndIst: string | null;
  lastMembershipEndIst: string | null;
  attendanceIstDates: string[]; // unique or unsorted IST YYYY-MM-DD strings
  config: WinBackRulesConfig;
}

export interface MemberClassificationResult {
  flags: WinBackFlag[];
  daysSinceLastVisit: number | null;
  last7DaysVisits: number;
  usualWeeklyVisits: number;
  daysUntilExpiry: number | null;
  daysSinceLapse: number | null;
  streakDays: number;
}

export function computeStreakDays(uniqueSortedDescDates: string[], todayIst: string): number {
  if (uniqueSortedDescDates.length === 0) return 0;
  const latest = uniqueSortedDescDates[0];
  const gapFromToday = diffIstDays(latest, todayIst);
  // Streak is alive if checked in today or yesterday
  if (gapFromToday > 1) return 0;

  let streak = 1;
  for (let i = 1; i < uniqueSortedDescDates.length; i++) {
    const diff = diffIstDays(uniqueSortedDescDates[i], uniqueSortedDescDates[i - 1]);
    if (diff === 1) {
      streak++;
    } else {
      break;
    }
  }
  return streak;
}

export function classifyMember(input: MemberClassificationInput): MemberClassificationResult {
  const { todayIst, memberCreatedAtIst, activeMembershipEndIst, lastMembershipEndIst, config } = input;
  const uniqueDescDates = Array.from(new Set(input.attendanceIstDates)).sort((a, b) => (a > b ? -1 : a < b ? 1 : 0));

  const lastVisitIst = uniqueDescDates[0] ?? null;
  const daysSinceLastVisit = lastVisitIst ? diffIstDays(lastVisitIst, todayIst) : null;

  const sevenDaysAgo = addIstDays(todayIst, -6); // today + prior 6 days = 7 days
  const twentyEightDaysAgo = addIstDays(todayIst, -27);

  const last7DaysVisits = uniqueDescDates.filter((d) => d >= sevenDaysAgo && d <= todayIst).length;
  const last28DaysVisits = uniqueDescDates.filter((d) => d >= twentyEightDaysAgo && d <= todayIst).length;
  const usualWeeklyVisits = Number((last28DaysVisits / 4).toFixed(2));

  const streakDays = computeStreakDays(uniqueDescDates, todayIst);
  const flags: WinBackFlag[] = [];

  const hasActivePlan = activeMembershipEndIst !== null && activeMembershipEndIst >= todayIst;
  const daysUntilExpiry = hasActivePlan ? diffIstDays(todayIst, activeMembershipEndIst) : null;
  const daysSinceLapse =
    !hasActivePlan && lastMembershipEndIst ? diffIstDays(lastMembershipEndIst, todayIst) : null;

  if (hasActivePlan) {
    const memberTenureDays = diffIstDays(memberCreatedAtIst, todayIst);
    const noVisitSlip = daysSinceLastVisit !== null
      ? daysSinceLastVisit >= config.slippingNoVisitDays
      : memberTenureDays >= config.slippingNoVisitDays;

    // Only evaluate weekly pace drop once member has >= 14 days tenure and >= 2 visits in trailing 28 days
    const paceDropSlip =
      memberTenureDays >= 14 &&
      last28DaysVisits >= 2 &&
      last7DaysVisits < usualWeeklyVisits * config.slippingVisitRatio;

    if (noVisitSlip || paceDropSlip) {
      flags.push('SLIPPING');
    }

    if (daysUntilExpiry !== null && daysUntilExpiry >= 0 && daysUntilExpiry <= config.expiringWithinDays) {
      flags.push('EXPIRING');
    }
  } else if (daysSinceLapse !== null && daysSinceLapse >= 1 && daysSinceLapse <= config.lapsedWithinDays) {
    flags.push('LAPSED');
  }

  return {
    flags,
    daysSinceLastVisit,
    last7DaysVisits,
    usualWeeklyVisits,
    daysUntilExpiry,
    daysSinceLapse,
    streakDays,
  };
}

export interface FollowUpOutcomeInput {
  sentAt: Date;
  attendanceDates: Date[];
  payments: { paidAt: Date; amountPaise: number }[];
  config: WinBackRulesConfig;
}

export interface FollowUpOutcomeResult {
  cameBack: boolean;
  paidAfterFollowUpPaise: number;
}

export function evaluateFollowUpOutcome(input: FollowUpOutcomeInput): FollowUpOutcomeResult {
  const sentIst = toIstDateString(input.sentAt);
  const cameBackEndIst = addIstDays(sentIst, input.config.cameBackWithinDays);
  const recoveryEndIst = addIstDays(sentIst, input.config.recoveryWindowDays);

  const cameBack = input.attendanceDates.some((d) => {
    const ist = toIstDateString(d);
    return d >= input.sentAt && ist >= sentIst && ist <= cameBackEndIst;
  });

  const paidAfterFollowUpPaise = input.payments
    .filter((p) => {
      const ist = toIstDateString(p.paidAt);
      return p.paidAt >= input.sentAt && ist >= sentIst && ist <= recoveryEndIst;
    })
    .reduce((sum, p) => sum + p.amountPaise, 0);

  return { cameBack, paidAfterFollowUpPaise };
}

export function normalizePhoneForWhatsApp(phone: string): string | null {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return null;
}

export function buildWhatsAppLink(
  phone: string,
  message: string,
  whatsappOptIn: boolean,
  optOutAt: Date | null
): string | null {
  if (!whatsappOptIn || optOutAt !== null) return null;
  const normalized = normalizePhoneForWhatsApp(phone);
  if (!normalized) return null;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}
