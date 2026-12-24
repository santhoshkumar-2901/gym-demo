import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildWhatsAppLink,
  classifyMember,
  DEFAULT_WINBACK_CONFIG,
  evaluateFollowUpOutcome,
} from '../src/lib/winback.js';
import { toIstDateString } from '../src/lib/ist.js';
import { signQrToken, verifyQrToken } from '../src/lib/crypto.js';

describe('IST & Win-back rules', () => {
  it('converts UTC timestamps to Asia/Kolkata calendar dates accurately', () => {
    // 2026-12-24 19:00 UTC is 2026-12-25 00:30 IST
    const d = new Date('2026-12-24T19:00:00.000Z');
    assert.equal(toIstDateString(d), '2026-12-25');
  });

  it('flags SLIPPING when active member has no visit for 7+ days', () => {
    const res = classifyMember({
      todayIst: '2026-12-25',
      memberCreatedAtIst: '2026-11-01',
      activeMembershipEndIst: '2027-01-10',
      lastMembershipEndIst: '2027-01-10',
      attendanceIstDates: ['2026-12-17'], // 8 days ago
      config: DEFAULT_WINBACK_CONFIG,
    });
    assert.ok(res.flags.includes('SLIPPING'));
    assert.equal(res.daysSinceLastVisit, 8);
  });

  it('flags SLIPPING when weekly visits drop under half of usual pace', () => {
    // 16 visits in prior 3 weeks -> 4.0/week usual; 1 visit in last 7 days (< 2.0)
    const res = classifyMember({
      todayIst: '2026-12-25',
      memberCreatedAtIst: '2026-11-01',
      activeMembershipEndIst: '2027-01-10',
      lastMembershipEndIst: '2027-01-10',
      attendanceIstDates: [
        '2026-12-23', // last 7 days: 1 visit (2 days ago)
        '2026-12-15', '2026-12-14', '2026-12-13', '2026-12-12', '2026-12-11',
        '2026-12-08', '2026-12-07', '2026-12-06', '2026-12-05', '2026-12-04',
        '2026-12-01', '2026-11-30', '2026-11-29', '2026-11-28', '2026-11-27',
      ],
      config: DEFAULT_WINBACK_CONFIG,
    });
    assert.ok(res.flags.includes('SLIPPING'));
    assert.equal(res.last7DaysVisits, 1);
  });

  it('flags EXPIRING when active plan ends within 7 days', () => {
    const res = classifyMember({
      todayIst: '2026-12-25',
      memberCreatedAtIst: '2026-11-01',
      activeMembershipEndIst: '2026-12-29',
      lastMembershipEndIst: '2026-12-29',
      attendanceIstDates: ['2026-12-24'],
      config: DEFAULT_WINBACK_CONFIG,
    });
    assert.deepEqual(res.flags, ['EXPIRING']);
    assert.equal(res.daysUntilExpiry, 4);
  });

  it('flags LAPSED when plan ended within last 30 days', () => {
    const res = classifyMember({
      todayIst: '2026-12-25',
      memberCreatedAtIst: '2026-09-01',
      activeMembershipEndIst: null,
      lastMembershipEndIst: '2026-12-10',
      attendanceIstDates: ['2026-12-09'],
      config: DEFAULT_WINBACK_CONFIG,
    });
    assert.deepEqual(res.flags, ['LAPSED']);
    assert.equal(res.daysSinceLapse, 15);
  });

  it('evaluates came back within 7 days and paid after follow-up within 14 days', () => {
    const sentAt = new Date('2026-12-10T10:00:00.000Z');
    const outcome = evaluateFollowUpOutcome({
      sentAt,
      attendanceDates: [new Date('2026-12-14T10:00:00.000Z')],
      payments: [
        { paidAt: new Date('2026-12-15T10:00:00.000Z'), amountPaise: 250000 },
        { paidAt: new Date('2026-12-30T10:00:00.000Z'), amountPaise: 500000 }, // > 14 days, excluded
      ],
      config: DEFAULT_WINBACK_CONFIG,
    });
    assert.equal(outcome.cameBack, true);
    assert.equal(outcome.paidAfterFollowUpPaise, 250000);
  });

  it('never generates wa.me link for opted-out members', () => {
    assert.equal(buildWhatsAppLink('9811111101', 'Hi!', false, null), null);
    assert.equal(buildWhatsAppLink('9811111101', 'Hi!', true, new Date()), null);
    const link = buildWhatsAppLink('9811111101', 'Hi Rohan', true, null);
    assert.ok(link?.startsWith('https://wa.me/919811111101?text='));
  });

  it('signs, verifies, and rejects expired/tampered/cross-gym QR tokens', () => {
    const secret = 'test-qr-secret';
    const now = 1_700_000_000;
    const token = signQrToken('gym-a', secret, now);

    assert.equal(verifyQrToken(token, 'gym-a', secret, 45, now + 20).valid, true);
    assert.equal(verifyQrToken(token, 'gym-a', secret, 45, now + 46).valid, false);
    assert.equal(verifyQrToken(token, 'gym-b', secret, 45, now + 10).valid, false);
    assert.equal(verifyQrToken(`${token}tampered`, 'gym-a', secret, 45, now + 10).valid, false);
  });
});
