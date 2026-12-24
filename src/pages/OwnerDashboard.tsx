import { FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Bell,
  CreditCard,
  Dumbbell,
  MessageSquare,
  QrCode,
  Settings,
  UserCheck,
  Users,
} from 'lucide-react';
import { apiFetch, AuthUser, formatPaise } from '../lib/api';
import { DashboardShell, NavItem } from '../components/DashboardShell';
import { DeskQrPanel } from '../components/DeskQrPanel';

type OwnerTab =
  | 'overview'
  | 'members'
  | 'attendance'
  | 'payments'
  | 'trainers'
  | 'reports'
  | 'settings';

interface OverviewResponse {
  todayIst: string;
  kpis: {
    totalMembers: number;
    activeMembers: number;
    newRegistrations: number;
    expiredMemberships: number;
    todaysAttendance: number;
    monthlyCollectionsPaise: number;
    outstandingDuesPaise: number;
    upcomingRenewals: number;
    totalTrainers: number;
  };
  todaysAttendance: { id: string; checkedInAt: string; checkedOutAt: string | null; source: string; member: { id: string; name: string; phone: string } }[];
  pendingDuesList: {
    membershipId: string;
    memberId: string;
    memberName: string;
    phone: string;
    planName: string;
    totalPricePaise: number;
    paidPaise: number;
    duePaise: number;
    endDateIst: string;
  }[];
}

interface TodayItem {
  memberId: string;
  name: string;
  phone: string;
  planName: string | null;
  whatsappOptIn: boolean;
  optOutAt: string | null;
  flags: ('SLIPPING' | 'EXPIRING' | 'LAPSED')[];
  daysSinceLastVisit: number | null;
  suggestedMessage: string;
  latestFollowUp: { reason: string; cameBack: boolean; paidAfterFollowUpPaise?: number } | null;
}

interface TodayWinbackResponse {
  summary: { totalPaidAfterFollowUpPaise?: number; totalCameBackCount: number; totalFollowUpsCount: number };
  items: TodayItem[];
}

interface MemberRow {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  whatsappOptIn: boolean;
  assignedTrainer: { id: string; name: string } | null;
  latestMembership: { id: string; planName: string; endDateIst: string } | null;
}

interface PlanRow {
  id: string;
  name: string;
  durationDays: number;
  pricePaise: number;
}

interface PaymentRow {
  id: string;
  amountPaise: number;
  method: string;
  receiptNumber: string | null;
  member: { id: string; name: string; phone: string };
  membership: { plan: { name: string } } | null;
}

interface TrainerRow {
  id: string;
  name: string;
  phone: string;
  specialty: string | null;
  workSchedule: string | null;
  _count: { assignedMembers: number; workoutsAuthored: number; dietsAuthored: number };
}

interface ReportsResponse {
  attendance: { daily: number; weekly: number; monthly: number; yearly: number };
  revenuePaise: { daily: number; weekly: number; monthly: number; yearly: number };
}

function initials(name: string) {
  return name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function OwnerDashboard({ user, onLogout }: { user: AuthUser; onLogout: () => void }) {
  const [tab, setTab] = useState<OwnerTab>('overview');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [winback, setWinback] = useState<TodayWinbackResponse | null>(null);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [trainers, setTrainers] = useState<TrainerRow[]>([]);
  const [reports, setReports] = useState<ReportsResponse | null>(null);
  const [oversight, setOversight] = useState<{ workoutPlans: { id: string; title: string; trainer: { name: string }; _count: { assignments: number } }[]; dietPlans: { id: string; title: string; trainer: { name: string }; _count: { assignments: number } }[] } | null>(null);
  const [messageDrafts, setMessageDrafts] = useState<Record<string, string>>({});

  const [newMember, setNewMember] = useState({ name: '', phone: '', email: '', assignedTrainerId: '' });
  const [csvText, setCsvText] = useState('');
  const [newPlan, setNewPlan] = useState({ name: '', durationDays: '30', priceRupees: '2500' });
  const [assignForm, setAssignForm] = useState({ memberId: '', planId: '', paidRupees: '', method: 'UPI' });
  const [newTrainer, setNewTrainer] = useState({ name: '', phone: '', email: '', specialty: '', workSchedule: '' });
  const [manualMemberId, setManualMemberId] = useState('');
  const [newChallenge, setNewChallenge] = useState({ title: '', description: '', durationDays: '7', targetCount: '4', pointsReward: '150' });
  const [announcement, setAnnouncement] = useState({ title: '', body: '' });
  const [gymForm, setGymForm] = useState({ name: user.gymName, city: '', phone: '', address: '' });

  async function loadAll() {
    const [ov, wb, mem, pl, pay, tr, rep, ovs, setRes] = await Promise.all([
      apiFetch<OverviewResponse>('/api/owner/overview'),
      apiFetch<TodayWinbackResponse>('/api/winback/today'),
      apiFetch<{ members: MemberRow[] }>('/api/members'),
      apiFetch<{ plans: PlanRow[] }>('/api/plans'),
      apiFetch<{ payments: PaymentRow[] }>('/api/payments'),
      apiFetch<{ trainers: TrainerRow[] }>('/api/owner/trainers'),
      apiFetch<ReportsResponse>('/api/owner/reports'),
      apiFetch<{ workoutPlans: { id: string; title: string; trainer: { name: string }; _count: { assignments: number } }[]; dietPlans: { id: string; title: string; trainer: { name: string }; _count: { assignments: number } }[] }>('/api/owner/oversight'),
      apiFetch<{ gym: { name: string; city: string | null; phone: string | null; address: string | null } }>('/api/owner/settings'),
    ]);
    setOverview(ov);
    setWinback(wb);
    setMembers(mem.members);
    setPlans(pl.plans);
    setPayments(pay.payments);
    setTrainers(tr.trainers);
    setReports(rep);
    setOversight(ovs);
    if (setRes.gym) {
      setGymForm({
        name: setRes.gym.name || user.gymName,
        city: setRes.gym.city || '',
        phone: setRes.gym.phone || '',
        address: setRes.gym.address || '',
      });
    }
    setMessageDrafts((prev) => {
      const next = { ...prev };
      for (const item of wb.items) {
        if (!next[item.memberId]) next[item.memberId] = item.suggestedMessage;
      }
      return next;
    });
  }

  useEffect(() => {
    setLoading(true);
    void loadAll()
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load dashboard'))
      .finally(() => setLoading(false));
  }, []);

  async function runAction(fn: () => Promise<void>, successMsg: string) {
    setError(null);
    setNotice(null);
    setSubmitting(true);
    try {
      await fn();
      setNotice(successMsg);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Action failed');
    } finally {
      setSubmitting(false);
    }
  }

  const navItems: NavItem<OwnerTab>[] = [
    { id: 'overview', label: 'Overview', icon: AlertTriangle },
    { id: 'members', label: 'Members', icon: Users },
    { id: 'attendance', label: 'Attendance & QR', icon: QrCode },
    { id: 'payments', label: 'Plans & Dues', icon: CreditCard },
    { id: 'trainers', label: 'Trainers & Plans', icon: Dumbbell },
    { id: 'reports', label: 'Reports & Challenges', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <DashboardShell
      user={user}
      gymDisplayName={gymForm.name}
      roleLabel="Owner Console"
      navItems={navItems}
      activeTab={tab}
      onSelectTab={setTab}
      onLogout={onLogout}
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold tracking-[0.18em] text-[#C8102E] uppercase">
            {overview?.todayIst || 'Today'} · Asia/Kolkata
          </p>
          <h1 className="font-display text-3xl tracking-tight uppercase sm:text-4xl">
            {navItems.find((n) => n.id === tab)?.label}
          </h1>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-[#C8102E]/40 bg-[#C8102E]/10 px-4 py-3 text-sm font-medium text-[#8E0B1F]">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-lg border border-emerald-600/30 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="surface-card p-10 text-center text-sm text-[#6E6A68]">
          Loading gym operations...
        </div>
      ) : (
        <>
          {tab === 'overview' && overview && (
            <div className="space-y-6">
              <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="surface-card p-5">
                  <p className="text-xs font-semibold text-[#6E6A68] uppercase">Active / Total Members</p>
                  <p className="font-display mt-2 text-4xl tabular-nums">
                    {overview.kpis.activeMembers}{' '}
                    <span className="text-xl text-[#6E6A68]">/ {overview.kpis.totalMembers}</span>
                  </p>
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-black/5">
                    <div
                      className="h-full rounded-full bg-[#070709]"
                      style={{
                        width: `${overview.kpis.totalMembers ? (overview.kpis.activeMembers / overview.kpis.totalMembers) * 100 : 0}%`,
                      }}
                    />
                  </div>
                </div>

                <div className="surface-card p-5">
                  <p className="text-xs font-semibold text-[#6E6A68] uppercase">Today&apos;s Attendance</p>
                  <p className="font-display mt-2 text-4xl tabular-nums">{overview.kpis.todaysAttendance}</p>
                  <p className="mt-2 text-xs text-[#6E6A68]">
                    New registrations (30d): <strong className="text-[#070709]">{overview.kpis.newRegistrations}</strong>
                  </p>
                </div>

                <div className="surface-card p-5">
                  <p className="text-xs font-semibold text-[#6E6A68] uppercase">Monthly Collections</p>
                  <p className="font-display mt-2 text-4xl tabular-nums">
                    {formatPaise(overview.kpis.monthlyCollectionsPaise)}
                  </p>
                  <p className="mt-2 text-xs text-emerald-700 font-medium">
                    Paid after follow-up: {formatPaise(winback?.summary.totalPaidAfterFollowUpPaise ?? 0)}
                  </p>
                </div>

                <div className="surface-card border-l-4 border-l-[#C8102E] p-5">
                  <p className="text-xs font-semibold text-[#C8102E] uppercase">Outstanding Dues</p>
                  <p className="font-display mt-2 text-4xl text-[#C8102E] tabular-nums">
                    {formatPaise(overview.kpis.outstandingDuesPaise)}
                  </p>
                  <p className="mt-2 text-xs text-[#6E6A68]">
                    Renewals (7d): {overview.kpis.upcomingRenewals} · Expired: {overview.kpis.expiredMemberships}
                  </p>
                </div>
              </section>

              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-2xl uppercase">
                    Today&apos;s Win-Back Queue ({winback?.items.length ?? 0})
                  </h2>
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#6E6A68] border border-black/8">
                    {winback?.summary.totalCameBackCount ?? 0} / {winback?.summary.totalFollowUpsCount ?? 0} returned
                  </span>
                </div>

                {(winback?.items.length ?? 0) === 0 ? (
                  <div className="surface-card p-6 text-sm text-[#6E6A68]">All members are on track today.</div>
                ) : (
                  winback?.items.map((item) => (
                    <article key={item.memberId} className="surface-card p-5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="flex items-center gap-3.5">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#070709] font-display text-base text-white">
                            {initials(item.name)}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display text-xl uppercase">{item.name}</h3>
                              {item.flags.map((flag) => (
                                <span
                                  key={flag}
                                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold tracking-wider uppercase ${
                                    flag === 'SLIPPING'
                                      ? 'bg-[#C8102E] text-white'
                                      : flag === 'EXPIRING'
                                      ? 'bg-amber-100 text-amber-900'
                                      : 'bg-black/10 text-[#070709]'
                                  }`}
                                >
                                  {flag}
                                </span>
                              ))}
                            </div>
                            <p className="mt-0.5 text-xs text-[#6E6A68] tabular-nums">
                              {item.phone} · {item.planName || 'No plan'}
                              {item.daysSinceLastVisit !== null ? ` · Last visit ${item.daysSinceLastVisit}d ago` : ''}
                            </p>
                          </div>
                        </div>
                        {item.latestFollowUp && (
                          <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                            Messaged ({item.latestFollowUp.reason})
                            {item.latestFollowUp.cameBack ? ' · Returned' : ''}
                          </span>
                        )}
                      </div>

                      <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                        <input
                          type="text"
                          aria-label={`Message for ${item.name}`}
                          value={messageDrafts[item.memberId] ?? item.suggestedMessage}
                          onChange={(e) => setMessageDrafts((p) => ({ ...p, [item.memberId]: e.target.value }))}
                          disabled={!item.whatsappOptIn || item.optOutAt !== null}
                          className="input-modern flex-1"
                        />
                        {item.whatsappOptIn && !item.optOutAt ? (
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() =>
                              void runAction(async () => {
                                const res = await apiFetch<{ whatsappUrl: string | null }>('/api/winback/follow-ups', {
                                  method: 'POST',
                                  body: JSON.stringify({
                                    memberId: item.memberId,
                                    reason: item.flags[0] || 'MANUAL',
                                    message: messageDrafts[item.memberId] || item.suggestedMessage,
                                  }),
                                });
                                if (res.whatsappUrl) window.open(res.whatsappUrl, '_blank', 'noopener,noreferrer');
                              }, `Follow-up logged for ${item.name}.`)
                            }
                            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-md bg-[#C8102E] px-5 text-xs font-bold text-white uppercase transition-colors hover:bg-[#8E0B1F]"
                          >
                            <MessageSquare className="h-4 w-4" aria-hidden="true" />
                            Send WhatsApp
                          </button>
                        ) : (
                          <span className="inline-flex items-center px-3 text-xs font-medium text-[#6E6A68]">Opted out</span>
                        )}
                      </div>
                    </article>
                  ))
                )}
              </section>
            </div>
          )}

          {tab === 'members' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="surface-card p-6 lg:col-span-8">
                <h2 className="font-display text-2xl uppercase">Directory ({members.length})</h2>
                <div className="mt-4 divide-y divide-black/6">
                  {members.length === 0 ? (
                    <p className="py-4 text-sm text-[#6E6A68]">No members yet.</p>
                  ) : (
                    members.map((m) => (
                      <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-black/5 font-display text-sm text-[#070709]">
                            {initials(m.name)}
                          </div>
                          <div>
                            <p className="text-sm font-semibold">{m.name}</p>
                            <p className="text-xs text-[#6E6A68] tabular-nums">
                              {m.phone} · {m.latestMembership ? `${m.latestMembership.planName} (ends ${m.latestMembership.endDateIst})` : 'No plan'}
                              {m.assignedTrainer ? ` · ${m.assignedTrainer.name}` : ''}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void runAction(async () => {
                              await apiFetch(`/api/members/${m.id}`, {
                                method: 'PATCH',
                                body: JSON.stringify({ whatsappOptIn: !m.whatsappOptIn }),
                              });
                            }, 'Consent updated.')
                          }
                          className={`min-h-[34px] rounded-full px-3 text-xs font-semibold ${
                            m.whatsappOptIn ? 'bg-emerald-50 text-emerald-800' : 'bg-[#C8102E]/10 text-[#8E0B1F]'
                          }`}
                        >
                          {m.whatsappOptIn ? 'WA Opt-In' : 'WA Opted Out'}
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="space-y-6 lg:col-span-4">
                <form
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    void runAction(async () => {
                      await apiFetch('/api/members', {
                        method: 'POST',
                        body: JSON.stringify({ ...newMember, assignedTrainerId: newMember.assignedTrainerId || null }),
                      });
                      setNewMember({ name: '', phone: '', email: '', assignedTrainerId: '' });
                    }, 'Member created.');
                  }}
                  className="surface-card p-5 space-y-3"
                >
                  <h3 className="font-display text-xl uppercase">Add Member</h3>
                  <input type="text" required aria-label="Member name" placeholder="Full name" value={newMember.name} onChange={(e) => setNewMember({ ...newMember, name: e.target.value })} className="input-modern" />
                  <input type="tel" required aria-label="Member phone" placeholder="WhatsApp phone" value={newMember.phone} onChange={(e) => setNewMember({ ...newMember, phone: e.target.value })} className="input-modern" />
                  <input type="email" aria-label="Member email" placeholder="Email (optional)" value={newMember.email} onChange={(e) => setNewMember({ ...newMember, email: e.target.value })} className="input-modern" />
                  <select aria-label="Assign trainer" value={newMember.assignedTrainerId} onChange={(e) => setNewMember({ ...newMember, assignedTrainerId: e.target.value })} className="input-modern">
                    <option value="">Assign trainer (optional)</option>
                    {trainers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                  </select>
                  <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-md bg-[#C8102E] text-xs font-bold text-white uppercase hover:bg-[#8E0B1F]">
                    Create Member
                  </button>
                </form>

                <form
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    void runAction(async () => {
                      await apiFetch('/api/members/import-csv', { method: 'POST', body: JSON.stringify({ csv: csvText }) });
                      setCsvText('');
                    }, 'CSV imported.');
                  }}
                  className="surface-card p-5 space-y-3"
                >
                  <h3 className="font-display text-xl uppercase">Import CSV</h3>
                  <textarea rows={4} required aria-label="CSV rows" placeholder={'name,phone,email\nPriya Nair,9811111109,priya@gym.in'} value={csvText} onChange={(e) => setCsvText(e.target.value)} className="input-modern font-mono text-xs py-2.5" />
                  <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-md bg-[#070709] text-xs font-bold text-white uppercase">
                    Import Members
                  </button>
                </form>
              </div>
            </div>
          )}

          {tab === 'attendance' && overview && (
            <div className="space-y-6">
              <DeskQrPanel />
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="surface-card p-6 lg:col-span-7">
                  <h3 className="font-display text-2xl uppercase">Today&apos;s Check-Ins ({overview.todaysAttendance.length})</h3>
                  <div className="mt-4 divide-y divide-black/6">
                    {overview.todaysAttendance.length === 0 ? (
                      <p className="text-sm text-[#6E6A68]">No check-ins yet today.</p>
                    ) : (
                      overview.todaysAttendance.map((a) => (
                        <div key={a.id} className="flex items-center justify-between py-3 text-sm">
                          <div>
                            <p className="font-semibold">{a.member.name}</p>
                            <p className="text-xs text-[#6E6A68]">{a.source} · {a.checkedOutAt ? 'Checked out' : 'On floor'}</p>
                          </div>
                          {!a.checkedOutAt && (
                            <button
                              type="button"
                              onClick={() =>
                                void runAction(async () => {
                                  await apiFetch(`/api/owner/attendance/${a.id}/checkout`, { method: 'POST' });
                                }, `Checked out ${a.member.name}.`)
                              }
                              className="min-h-[36px] rounded-md border border-black/15 px-3 text-xs font-semibold hover:border-black"
                            >
                              Check Out
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <form
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    if (!manualMemberId) return;
                    void runAction(async () => {
                      await apiFetch('/api/owner/attendance/manual', { method: 'POST', body: JSON.stringify({ memberId: manualMemberId }) });
                      setManualMemberId('');
                    }, 'Manual attendance recorded.');
                  }}
                  className="surface-card p-6 space-y-3 lg:col-span-5 h-fit"
                >
                  <h3 className="font-display text-xl uppercase">Manual Check-In</h3>
                  <select required aria-label="Member for manual attendance" value={manualMemberId} onChange={(e) => setManualMemberId(e.target.value)} className="input-modern">
                    <option value="">Select member...</option>
                    {members.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.phone})</option>)}
                  </select>
                  <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-md bg-[#C8102E] text-xs font-bold text-white uppercase">
                    Mark Present Today
                  </button>
                </form>
              </div>
            </div>
          )}

          {tab === 'payments' && overview && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-5">
                <form
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    void runAction(async () => {
                      await apiFetch('/api/plans', {
                        method: 'POST',
                        body: JSON.stringify({
                          name: newPlan.name,
                          durationDays: Number(newPlan.durationDays),
                          pricePaise: Math.round(Number(newPlan.priceRupees) * 100),
                        }),
                      });
                      setNewPlan({ name: '', durationDays: '30', priceRupees: '2500' });
                    }, 'Plan created.');
                  }}
                  className="surface-card p-5 space-y-3"
                >
                  <h3 className="font-display text-xl uppercase">Create Plan</h3>
                  <input type="text" required aria-label="Plan name" placeholder="Plan name" value={newPlan.name} onChange={(e) => setNewPlan({ ...newPlan, name: e.target.value })} className="input-modern" />
                  <div className="grid grid-cols-2 gap-3">
                    <input type="number" required aria-label="Duration days" placeholder="Days" value={newPlan.durationDays} onChange={(e) => setNewPlan({ ...newPlan, durationDays: e.target.value })} className="input-modern" />
                    <input type="number" required aria-label="Price in rupees" placeholder="Price (₹)" value={newPlan.priceRupees} onChange={(e) => setNewPlan({ ...newPlan, priceRupees: e.target.value })} className="input-modern" />
                  </div>
                  <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-md bg-[#070709] text-xs font-bold text-white uppercase">Save Plan</button>
                </form>

                <form
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    void runAction(async () => {
                      await apiFetch('/api/plans/memberships', {
                        method: 'POST',
                        body: JSON.stringify({
                          memberId: assignForm.memberId,
                          planId: assignForm.planId,
                          recordPayment: true,
                          ...(assignForm.paidRupees ? { paidPaise: Math.round(Number(assignForm.paidRupees) * 100) } : {}),
                          method: assignForm.method,
                        }),
                      });
                      setAssignForm({ memberId: '', planId: '', paidRupees: '', method: 'UPI' });
                    }, 'Membership assigned & payment recorded.');
                  }}
                  className="surface-card p-5 space-y-3"
                >
                  <h3 className="font-display text-xl uppercase">Assign Plan &amp; Collect</h3>
                  <select required aria-label="Select member" value={assignForm.memberId} onChange={(e) => setAssignForm({ ...assignForm, memberId: e.target.value })} className="input-modern">
                    <option value="">Select member...</option>
                    {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                  <select required aria-label="Select plan" value={assignForm.planId} onChange={(e) => setAssignForm({ ...assignForm, planId: e.target.value })} className="input-modern">
                    <option value="">Select plan...</option>
                    {plans.map((p) => <option key={p.id} value={p.id}>{p.name} — {formatPaise(p.pricePaise)}</option>)}
                  </select>
                  <div className="grid grid-cols-2 gap-3">
                    <input type="number" aria-label="Initial payment rupees" placeholder="Paid now ₹ (blank=full)" value={assignForm.paidRupees} onChange={(e) => setAssignForm({ ...assignForm, paidRupees: e.target.value })} className="input-modern" />
                    <select aria-label="Payment method" value={assignForm.method} onChange={(e) => setAssignForm({ ...assignForm, method: e.target.value })} className="input-modern">
                      <option value="UPI">UPI</option>
                      <option value="CASH">Cash</option>
                      <option value="CARD">Card</option>
                      <option value="BANK">Bank</option>
                    </select>
                  </div>
                  <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-md bg-[#C8102E] text-xs font-bold text-white uppercase">Assign &amp; Collect</button>
                </form>
              </div>

              <div className="space-y-6 lg:col-span-7">
                <div className="surface-card border-l-4 border-l-[#C8102E] p-6">
                  <h3 className="font-display text-2xl text-[#C8102E] uppercase">Pending Dues ({overview.pendingDuesList.length})</h3>
                  <div className="mt-4 divide-y divide-black/6">
                    {overview.pendingDuesList.length === 0 ? (
                      <p className="text-sm text-[#6E6A68]">Zero pending dues.</p>
                    ) : (
                      overview.pendingDuesList.map((d) => (
                        <div key={d.membershipId} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                          <div>
                            <p className="font-semibold">{d.memberName}</p>
                            <p className="text-xs text-[#6E6A68] tabular-nums">{d.planName} · Paid {formatPaise(d.paidPaise)} of {formatPaise(d.totalPricePaise)}</p>
                          </div>
                          <button
                            type="button"
                            disabled={submitting}
                            onClick={() =>
                              void runAction(async () => {
                                await apiFetch('/api/payments', {
                                  method: 'POST',
                                  body: JSON.stringify({ memberId: d.memberId, membershipId: d.membershipId, amountPaise: d.duePaise, method: 'UPI' }),
                                });
                              }, `Collected ${formatPaise(d.duePaise)} from ${d.memberName}.`)
                            }
                            className="min-h-[38px] rounded-md bg-[#C8102E] px-3.5 text-xs font-bold text-white uppercase tabular-nums"
                          >
                            Collect {formatPaise(d.duePaise)}
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="surface-card p-6">
                  <h3 className="font-display text-2xl uppercase">Payment Receipts</h3>
                  <div className="mt-4 divide-y divide-black/6">
                    {payments.map((pay) => (
                      <div key={pay.id} className="flex items-center justify-between py-3 text-sm">
                        <div>
                          <p className="font-semibold">{pay.member.name}</p>
                          <p className="text-xs text-[#6E6A68] tabular-nums">{pay.receiptNumber || 'REC'} · {pay.membership?.plan.name || 'Manual'} · {pay.method}</p>
                        </div>
                        <span className="font-display text-xl tabular-nums">{formatPaise(pay.amountPaise)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'trainers' && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-6 lg:col-span-7">
                <div className="surface-card p-6">
                  <h2 className="font-display text-2xl uppercase">Coaches ({trainers.length})</h2>
                  <div className="mt-4 divide-y divide-black/6">
                    {trainers.map((t) => (
                      <div key={t.id} className="py-3.5">
                        <div className="flex items-center justify-between">
                          <p className="font-semibold flex items-center gap-2">
                            <UserCheck className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
                            {t.name}
                          </p>
                          <span className="rounded-full bg-black/5 px-2.5 py-0.5 text-xs font-semibold tabular-nums">
                            {t._count.assignedMembers} members · {t._count.workoutsAuthored} plans
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#6E6A68]">{t.specialty || 'General'} · {t.workSchedule || 'Flexible'} · {t.phone}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {oversight && (
                  <div className="surface-card p-6">
                    <h3 className="font-display text-xl uppercase">Workout &amp; Diet Oversight</h3>
                    <div className="mt-3 space-y-2 text-sm">
                      {oversight.workoutPlans.map((w) => (
                        <div key={w.id} className="flex justify-between border-b border-black/5 pb-2">
                          <span><strong>Workout:</strong> {w.title} <span className="text-xs text-[#6E6A68]">by {w.trainer.name}</span></span>
                          <span className="text-xs tabular-nums">{w._count.assignments} active</span>
                        </div>
                      ))}
                      {oversight.dietPlans.map((d) => (
                        <div key={d.id} className="flex justify-between border-b border-black/5 pb-2">
                          <span><strong>Diet:</strong> {d.title} <span className="text-xs text-[#6E6A68]">by {d.trainer.name}</span></span>
                          <span className="text-xs tabular-nums">{d._count.assignments} active</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <form
                onSubmit={(e: FormEvent) => {
                  e.preventDefault();
                  void runAction(async () => {
                    await apiFetch('/api/owner/trainers', { method: 'POST', body: JSON.stringify(newTrainer) });
                    setNewTrainer({ name: '', phone: '', email: '', specialty: '', workSchedule: '' });
                  }, 'Trainer added.');
                }}
                className="surface-card p-6 space-y-3 lg:col-span-5 h-fit"
              >
                <h3 className="font-display text-xl uppercase">Add Trainer</h3>
                <input type="text" required aria-label="Trainer name" placeholder="Name" value={newTrainer.name} onChange={(e) => setNewTrainer({ ...newTrainer, name: e.target.value })} className="input-modern" />
                <input type="tel" required aria-label="Trainer phone" placeholder="Phone" value={newTrainer.phone} onChange={(e) => setNewTrainer({ ...newTrainer, phone: e.target.value })} className="input-modern" />
                <input type="email" aria-label="Trainer email" placeholder="Email" value={newTrainer.email} onChange={(e) => setNewTrainer({ ...newTrainer, email: e.target.value })} className="input-modern" />
                <input type="text" aria-label="Specialty" placeholder="Specialty" value={newTrainer.specialty} onChange={(e) => setNewTrainer({ ...newTrainer, specialty: e.target.value })} className="input-modern" />
                <input type="text" aria-label="Work schedule" placeholder="Schedule (e.g. Mon-Sat 6AM-2PM)" value={newTrainer.workSchedule} onChange={(e) => setNewTrainer({ ...newTrainer, workSchedule: e.target.value })} className="input-modern" />
                <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-md bg-[#C8102E] text-xs font-bold text-white uppercase">Add Trainer</button>
              </form>
            </div>
          )}

          {tab === 'reports' && reports && (
            <div className="space-y-6">
              <div className="grid gap-4 sm:grid-cols-4">
                {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((period) => (
                  <div key={period} className="surface-card p-5">
                    <p className="text-xs font-semibold text-[#6E6A68] uppercase">{period} Revenue</p>
                    <p className="font-display mt-2 text-3xl tabular-nums">{formatPaise(reports.revenuePaise[period])}</p>
                    <p className="mt-1 text-xs text-[#6E6A68] tabular-nums">{reports.attendance[period]} check-ins</p>
                  </div>
                ))}
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <form
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    void runAction(async () => {
                      await apiFetch('/api/gamification/challenges', {
                        method: 'POST',
                        body: JSON.stringify({
                          title: newChallenge.title,
                          description: newChallenge.description,
                          durationDays: Number(newChallenge.durationDays),
                          targetCount: Number(newChallenge.targetCount),
                          pointsReward: Number(newChallenge.pointsReward),
                        }),
                      });
                      setNewChallenge({ title: '', description: '', durationDays: '7', targetCount: '4', pointsReward: '150' });
                    }, 'Challenge launched.');
                  }}
                  className="surface-card p-6 space-y-3"
                >
                  <h3 className="font-display text-xl uppercase flex items-center gap-2">
                    <Award className="h-5 w-5 text-[#C8102E]" aria-hidden="true" />
                    Launch Challenge
                  </h3>
                  <input type="text" required aria-label="Challenge title" placeholder="Challenge title" value={newChallenge.title} onChange={(e) => setNewChallenge({ ...newChallenge, title: e.target.value })} className="input-modern" />
                  <input type="text" required aria-label="Challenge description" placeholder="Description" value={newChallenge.description} onChange={(e) => setNewChallenge({ ...newChallenge, description: e.target.value })} className="input-modern" />
                  <div className="grid grid-cols-3 gap-2">
                    <input type="number" required aria-label="Duration days" placeholder="Days" value={newChallenge.durationDays} onChange={(e) => setNewChallenge({ ...newChallenge, durationDays: e.target.value })} className="input-modern" />
                    <input type="number" required aria-label="Target visits" placeholder="Target" value={newChallenge.targetCount} onChange={(e) => setNewChallenge({ ...newChallenge, targetCount: e.target.value })} className="input-modern" />
                    <input type="number" required aria-label="Points reward" placeholder="Points" value={newChallenge.pointsReward} onChange={(e) => setNewChallenge({ ...newChallenge, pointsReward: e.target.value })} className="input-modern" />
                  </div>
                  <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-md bg-[#C8102E] text-xs font-bold text-white uppercase">Create Challenge</button>
                </form>

                <form
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    void runAction(async () => {
                      await apiFetch('/api/gamification/notifications', { method: 'POST', body: JSON.stringify(announcement) });
                      setAnnouncement({ title: '', body: '' });
                    }, 'Announcement broadcast.');
                  }}
                  className="surface-card p-6 space-y-3"
                >
                  <h3 className="font-display text-xl uppercase flex items-center gap-2">
                    <Bell className="h-5 w-5 text-[#070709]" aria-hidden="true" />
                    Broadcast Announcement
                  </h3>
                  <input type="text" required aria-label="Announcement title" placeholder="Title" value={announcement.title} onChange={(e) => setAnnouncement({ ...announcement, title: e.target.value })} className="input-modern" />
                  <textarea rows={3} required aria-label="Announcement body" placeholder="Message for members..." value={announcement.body} onChange={(e) => setAnnouncement({ ...announcement, body: e.target.value })} className="input-modern py-2.5" />
                  <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-md bg-[#070709] text-xs font-bold text-white uppercase">Send Announcement</button>
                </form>
              </div>
            </div>
          )}

          {tab === 'settings' && (
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                void runAction(async () => {
                  await apiFetch('/api/owner/settings', { method: 'PATCH', body: JSON.stringify(gymForm) });
                }, 'Gym settings saved.');
              }}
              className="surface-card max-w-xl p-6 space-y-4"
            >
              <h2 className="font-display text-2xl uppercase">Gym Settings</h2>
              <div>
                <label className="block text-xs font-semibold uppercase text-[#6E6A68]">Gym Name</label>
                <input type="text" required value={gymForm.name} onChange={(e) => setGymForm({ ...gymForm, name: e.target.value })} className="input-modern mt-1" />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-[#6E6A68]">City</label>
                <input type="text" value={gymForm.city} onChange={(e) => setGymForm({ ...gymForm, city: e.target.value })} className="input-modern mt-1" />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-[#6E6A68]">Phone</label>
                <input type="text" value={gymForm.phone} onChange={(e) => setGymForm({ ...gymForm, phone: e.target.value })} className="input-modern mt-1" />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase text-[#6E6A68]">Address</label>
                <input type="text" value={gymForm.address} onChange={(e) => setGymForm({ ...gymForm, address: e.target.value })} className="input-modern mt-1" />
              </div>
              <button type="submit" disabled={submitting} className="min-h-[44px] rounded-md bg-[#C8102E] px-6 text-xs font-bold text-white uppercase">Save Settings</button>
            </form>
          )}
        </>
      )}
    </DashboardShell>
  );
}
