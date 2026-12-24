import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Server } from 'node:http';
import 'dotenv/config';
import { createApp } from '../src/app.js';
import { prisma } from '../src/lib/prisma.js';
import { seedDatabase } from '../src/seed.js';

let server: Server;
let baseUrl = '';

async function login(gymSlug: string, identifier: string, password: string) {
  const res = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ gymSlug, identifier, password }),
  });
  assert.equal(res.status, 200, `Expected login 200 for ${identifier}@${gymSlug}`);
  const setCookie = res.headers.get('set-cookie') || '';
  const cookie = setCookie.split(';')[0];
  const body = (await res.json()) as { csrfToken: string; user: { id: string; gymId: string; role: string } };
  return { cookie, csrfToken: body.csrfToken, user: body.user };
}

describe('Tenant isolation, RBAC, and CSRF', () => {
  before(async () => {
    await seedDatabase();
    const app = createApp();
    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await prisma.$disconnect();
  });

  it('proves Gym A cannot read or mutate Gym B members or data', async () => {
    const ownerA = await login('ironworks', 'owner@ironworks.in', 'owner123');
    const ownerB = await login('apex', 'owner@apex.in', 'owner123');

    const resA = await fetch(`${baseUrl}/api/members`, {
      headers: { Cookie: ownerA.cookie },
    });
    assert.equal(resA.status, 200);
    const dataA = (await resA.json()) as { members: { id: string; name: string }[] };
    assert.ok(!dataA.members.some((m) => m.name === 'Karan Malhotra'));

    const resB = await fetch(`${baseUrl}/api/members`, {
      headers: { Cookie: ownerB.cookie },
    });
    assert.equal(resB.status, 200);
    const dataB = (await resB.json()) as { members: { id: string; name: string }[] };
    const karan = dataB.members.find((m) => m.name === 'Karan Malhotra');
    assert.ok(karan, 'Gym B should see Karan Malhotra');

    // Gym A tries to read Gym B member by ID -> 404
    const crossRead = await fetch(`${baseUrl}/api/members/${karan.id}`, {
      headers: { Cookie: ownerA.cookie },
    });
    assert.equal(crossRead.status, 404);

    // Gym A tries to log follow-up on Gym B member -> 404
    const crossFollowUp = await fetch(`${baseUrl}/api/winback/follow-ups`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: ownerA.cookie,
        'X-CSRF-Token': ownerA.csrfToken,
      },
      body: JSON.stringify({
        memberId: karan.id,
        reason: 'SLIPPING',
        message: 'Cross-tenant attempt',
      }),
    });
    assert.equal(crossFollowUp.status, 404);

    // Gym A tries to assign Gym B owner as trainer on Gym A member -> 400
    const rohan = dataA.members.find((m) => m.name === 'Rohan Kulkarni');
    assert.ok(rohan);
    const crossTrainerAssign = await fetch(`${baseUrl}/api/members/${rohan.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: ownerA.cookie,
        'X-CSRF-Token': ownerA.csrfToken,
      },
      body: JSON.stringify({ assignedTrainerId: ownerB.user.id }),
    });
    assert.equal(crossTrainerAssign.status, 400);

    // Invalid paidAt date on payment returns 400 instead of 500
    const badDatePayment = await fetch(`${baseUrl}/api/payments`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: ownerA.cookie,
        'X-CSRF-Token': ownerA.csrfToken,
      },
      body: JSON.stringify({
        memberId: rohan.id,
        amountPaise: 100000,
        method: 'UPI',
        paidAt: 'not-a-date',
      }),
    });
    assert.equal(badDatePayment.status, 400);
  });

  it('supports Owner overview, Trainer coaching, Member hub, and Gamification with RBAC', async () => {
    const ownerA = await login('ironworks', 'owner@ironworks.in', 'owner123');
    const trainerA = await login('ironworks', 'kabir@ironworks.in', 'trainer123');
    const memberA = await login('ironworks', 'rohan@ironworks.in', 'member123');

    // Owner overview KPIs
    const ovRes = await fetch(`${baseUrl}/api/owner/overview`, { headers: { Cookie: ownerA.cookie } });
    assert.equal(ovRes.status, 200);
    const ov = (await ovRes.json()) as { kpis: { totalMembers: number; outstandingDuesPaise: number } };
    assert.ok(ov.kpis.totalMembers >= 4);
    assert.ok(ov.kpis.outstandingDuesPaise >= 100000);

    // Trainer cannot access /api/owner/overview -> 403
    const trainerOwnerRes = await fetch(`${baseUrl}/api/owner/overview`, { headers: { Cookie: trainerA.cookie } });
    assert.equal(trainerOwnerRes.status, 403);

    // Trainer can view workouts & PT sessions
    const workoutsRes = await fetch(`${baseUrl}/api/coaching/workouts`, { headers: { Cookie: trainerA.cookie } });
    assert.equal(workoutsRes.status, 200);

    // Member can load fitness hub & gamification overview
    const hubRes = await fetch(`${baseUrl}/api/member/hub`, { headers: { Cookie: memberA.cookie } });
    assert.equal(hubRes.status, 200);
    const gamRes = await fetch(`${baseUrl}/api/gamification/overview`, { headers: { Cookie: memberA.cookie } });
    assert.equal(gamRes.status, 200);
  });

  it('enforces RBAC for Trainer and Member roles', async () => {
    const trainerA = await login('ironworks', 'kabir@ironworks.in', 'trainer123');
    const memberA = await login('ironworks', 'rohan@ironworks.in', 'member123');

    // Trainer has zero access to payments, plans, or settings
    const trainerPayments = await fetch(`${baseUrl}/api/payments`, { headers: { Cookie: trainerA.cookie } });
    assert.equal(trainerPayments.status, 403);

    const trainerPlans = await fetch(`${baseUrl}/api/plans`, { headers: { Cookie: trainerA.cookie } });
    assert.equal(trainerPlans.status, 403);

    // Trainer only sees assigned members (Siddharth Verma is unassigned)
    const trainerMembersRes = await fetch(`${baseUrl}/api/members`, { headers: { Cookie: trainerA.cookie } });
    const trainerMembers = (await trainerMembersRes.json()) as { members: { name: string }[] };
    assert.ok(!trainerMembers.members.some((m) => m.name === 'Siddharth Verma'));

    // Member cannot access staff routes
    const memberStaff = await fetch(`${baseUrl}/api/winback/today`, { headers: { Cookie: memberA.cookie } });
    assert.equal(memberStaff.status, 403);

    // Member can access own check-in summary
    const memberMe = await fetch(`${baseUrl}/api/checkin/me`, { headers: { Cookie: memberA.cookie } });
    assert.equal(memberMe.status, 200);
  });

  it('blocks state-changing requests without valid CSRF token and supports rotating QR check-in', async () => {
    const ownerA = await login('ironworks', 'owner@ironworks.in', 'owner123');
    const memberA = await login('ironworks', 'rohan@ironworks.in', 'member123');

    // Missing CSRF -> 403
    const noCsrf = await fetch(`${baseUrl}/api/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: ownerA.cookie },
      body: JSON.stringify({ name: 'No CSRF', phone: '9822222222' }),
    });
    assert.equal(noCsrf.status, 403);

    // Get rotating QR from Gym A desk
    const qrRes = await fetch(`${baseUrl}/api/checkin/qr-desk`, { headers: { Cookie: ownerA.cookie } });
    assert.equal(qrRes.status, 200);
    const { token } = (await qrRes.json()) as { token: string };

    // Member scans valid QR
    const scanRes = await fetch(`${baseUrl}/api/checkin/scan`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: memberA.cookie,
        'X-CSRF-Token': memberA.csrfToken,
      },
      body: JSON.stringify({ token }),
    });
    assert.equal(scanRes.status, 200);
  });
});
