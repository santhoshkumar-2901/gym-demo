import { FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Bell,
  CreditCard,
  Dumbbell,
  LogOut,
  MessageSquare,
  QrCode,
  Settings,
  UserCheck,
  Users,
} from 'lucide-react';
import { apiFetch, AuthUser, formatPaise } from '../lib/api';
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
  daysUntilExpiry: number | null;
  daysSinceLapse: number | null;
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
  lastVisitIst: string | null;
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
  paidAt: string;
  member: { id: string; name: string; phone: string };
  membership: { plan: { name: string } } | null;
}

interface TrainerRow {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  specialty: string | null;
  workSchedule: string | null;
  _count: { assignedMembers: number; workoutsAuthored: number; dietsAuthored: number };
}

interface ReportsResponse {
  attendance: { daily: number; weekly: number; monthly: number; yearly: number };
  revenuePaise: { daily: number; weekly: number; monthly: number; yearly: number };
  planBreakdown: { planName: string; count: number }[];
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

  // Forms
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

  const navItems: { id: OwnerTab; label: string; icon: typeof BarChart3 }[] = [
    { id: 'overview', label: 'Overview', icon: AlertTriangle },
    { id: 'members', label: 'Members', icon: Users },
    { id: 'attendance', label: 'Attendance & QR', icon: QrCode },
    { id: 'payments', label: 'Plans & Dues', icon: CreditCard },
    { id: 'trainers', label: 'Trainers & Plans', icon: Dumbbell },
    { id: 'reports', label: 'Reports & Challenges', icon: BarChart3 },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#F4F2F0] text-[#000000]">
      <header className="border-b border-black/10 bg-[#FFFFFF]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-3">
            <span className="inline-block h-5 w-1.5 bg-[#C8102E]" aria-hidden="true" />
            <div>
              <span className="font-display text-2xl tracking-wider uppercase">{gymForm.name}</span>
              <span className="ml-2.5 rounded-[2px] bg-[#000000] px-2 py-0.5 text-[11px] font-bold tracking-wider text-white uppercase">
                OWNER
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-medium text-[#6E6A68]">{user.name}</span>
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[2px] border border-black/15 px-3 py-1.5 text-xs font-semibold uppercase hover:border-black"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>

        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-5 sm:px-8" aria-label="Owner sections">
          {navItems.map((n) => {
            const Icon = n.icon;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => setTab(n.id)}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 text-xs font-bold tracking-wider uppercase ${
                  tab === n.id
                    ? 'border-[#C8102E] text-[#000000]'
                    : 'border-transparent text-[#6E6A68] hover:text-[#000000]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {n.label}
              </button>
            );
          })}
        </nav>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-5 py-6 sm:px-8">
        {error && (
          <div role="alert" className="rounded-[2px] border border-[#C8102E] bg-[#C8102E]/10 px-4 py-3 text-sm text-[#8E0B1F]">
            {error}
          </div>
        )}
        {notice && (
          <div className="rounded-[2px] border border-emerald-700 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
            {notice}
          </div>
        )}

        {loading ? (
          <div className="rounded-[2px] border border-black/10 bg-white p-8 text-center text-sm text-[#6E6A68]">
            Loading gym operations...
          </div>
        ) : (
          <>
            {/* OVERVIEW */}
            {tab === 'overview' && overview && (
              <div className="space-y-6">
                <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-[2px] border border-black/10 bg-white p-5">
                    <p className="text-xs font-semibold tracking-wider text-[#6E6A68] uppercase">Total / Active Members</p>
                    <p className="font-display mt-2 text-4xl tabular-nums">
                      {overview.kpis.totalMembers} <span className="text-xl text-[#6E6A68]">/ {overview.kpis.activeMembers}</span>
                    </p>
                  </div>
                  <div className="rounded-[2px] border border-black/10 bg-white p-5">
                    <p className="text-xs font-semibold tracking-wider text-[#6E6A68] uppercase">Today&apos;s Attendance</p>
                    <p className="font-display mt-2 text-4xl tabular-nums">{overview.kpis.todaysAttendance}</p>
                    <p className="mt-1 text-xs text-[#6E6A68]">New (30d): {overview.kpis.newRegistrations}</p>
                  </div>
                  <div className="rounded-[2px] border border-black/10 bg-white p-5">
                    <p className="text-xs font-semibold tracking-wider text-[#6E6A68] uppercase">Monthly Collections</p>
                    <p className="font-display mt-2 text-4xl tabular-nums">
                      {formatPaise(overview.kpis.monthlyCollectionsPaise)}
                    </p>
                    <p className="mt-1 text-xs text-[#6E6A68]">
                      Paid after follow-up: {formatPaise(winback?.summary.totalPaidAfterFollowUpPaise ?? 0)}
                    </p>
                  </div>
                  <div className="rounded-[2px] border border-[#C8102E]/30 bg-white p-5">
                    <p className="text-xs font-semibold tracking-wider text-[#C8102E] uppercase">Outstanding Dues</p>
                    <p className="font-display mt-2 text-4xl text-[#C8102E] tabular-nums">
                      {formatPaise(overview.kpis.outstandingDuesPaise)}
                    </p>
                    <p className="mt-1 text-xs text-[#6E6A68]">
                      Upcoming renewals (7d): {overview.kpis.upcomingRenewals} · Expired: {overview.kpis.expiredMemberships}
                    </p>
                  </div>
                </section>

                {/* Win-back Today List */}
                <section className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-2xl uppercase">Today&apos;s Win-Back List ({winback?.items.length ?? 0})</h2>
                    <span className="text-xs text-[#6E6A68]">
                      Came back: {winback?.summary.totalCameBackCount ?? 0} / {winback?.summary.totalFollowUpsCount ?? 0} messaged
                    </span>
                  </div>
                  {(winback?.items.length ?? 0) === 0 ? (
                    <div className="rounded-[2px] border border-black/10 bg-white p-6 text-sm text-[#6E6A68]">
                      All members are on track today.
                    </div>
                  ) : (
                    winback?.items.map((item) => (
                      <article key={item.memberId} className="rounded-[2px] border border-black/10 bg-white p-5">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="font-display text-2xl uppercase">{item.name}</h3>
                              {item.flags.map((flag) => (
                                <span
                                  key={flag}
                                  className={`rounded-[2px] px-2 py-0.5 text-[11px] font-bold uppercase ${
                                    flag === 'SLIPPING' ? 'bg-[#C8102E] text-white' : flag === 'EXPIRING' ? 'bg-amber-100 text-amber-900' : 'bg-black text-white'
                                  }`}
                                >
                                  {flag}
                                </span>
                              ))}
                            </div>
                            <p className="mt-1 text-xs text-[#6E6A68] tabular-nums">
                              {item.phone} · {item.planName || 'No plan'}
                              {item.daysSinceLastVisit !== null ? ` · Last visit ${item.daysSinceLastVisit}d ago` : ''}
                            </p>
                          </div>
                          {item.latestFollowUp && (
                            <span className="text-xs font-semibold text-emerald-800">
                              Messaged ({item.latestFollowUp.reason})
                              {item.latestFollowUp.cameBack ? ' · Came back' : ''}
                            </span>
                          )}
                        </div>
                        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                          <input
                            type="text"
                            aria-label={`Message for ${item.name}`}
                            value={messageDrafts[item.memberId] ?? item.suggestedMessage}
                            onChange={(e) => setMessageDrafts((p) => ({ ...p, [item.memberId]: e.target.value }))}
                            disabled={!item.whatsappOptIn || item.optOutAt !== null}
                            className="min-h-[44px] flex-1 rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm"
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
                              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[2px] bg-[#C8102E] px-5 text-xs font-bold text-white uppercase hover:bg-[#8E0B1F]"
                            >
                              <MessageSquare className="h-4 w-4" aria-hidden="true" />
                              Send WhatsApp
                            </button>
                          ) : (
                            <span className="px-3 py-2 text-xs text-[#6E6A68]">Opted out</span>
                          )}
                        </div>
                      </article>
                    ))
                  )}
                </section>
              </div>
            )}

            {/* MEMBERS */}
            {tab === 'members' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="rounded-[2px] border border-black/10 bg-white p-5 lg:col-span-8">
                  <h2 className="font-display text-2xl uppercase">Members ({members.length})</h2>
                  <div className="mt-4 divide-y divide-black/10">
                    {members.length === 0 ? (
                      <p className="py-4 text-sm text-[#6E6A68]">No members yet.</p>
                    ) : (
                      members.map((m) => (
                        <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                          <div>
                            <p className="font-semibold">{m.name}</p>
                            <p className="text-xs text-[#6E6A68] tabular-nums">
                              {m.phone} · {m.latestMembership ? `${m.latestMembership.planName} (ends ${m.latestMembership.endDateIst})` : 'No plan'}
                              {m.assignedTrainer ? ` · Coach: ${m.assignedTrainer.name}` : ' · Unassigned'}
                            </p>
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
                            className={`min-h-[36px] rounded-[2px] border px-3 text-xs font-semibold ${
                              m.whatsappOptIn ? 'border-emerald-600/30 bg-emerald-50 text-emerald-800' : 'border-[#C8102E]/30 bg-[#C8102E]/10 text-[#8E0B1F]'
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
                          body: JSON.stringify({
                            ...newMember,
                            assignedTrainerId: newMember.assignedTrainerId || null,
                          }),
                        });
                        setNewMember({ name: '', phone: '', email: '', assignedTrainerId: '' });
                      }, 'Member created.');
                    }}
                    className="rounded-[2px] border border-black/10 bg-white p-5 space-y-3"
                  >
                    <h3 className="font-display text-xl uppercase">Add Member</h3>
                    <input
                      type="text"
                      required
                      aria-label="Member name"
                      placeholder="Full name"
                      value={newMember.name}
                      onChange={(e) => setNewMember({ ...newMember, name: e.target.value })}
                      className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm"
                    />
                    <input
                      type="tel"
                      required
                      aria-label="Member phone"
                      placeholder="WhatsApp phone"
                      value={newMember.phone}
                      onChange={(e) => setNewMember({ ...newMember, phone: e.target.value })}
                      className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm"
                    />
                    <input
                      type="email"
                      aria-label="Member email"
                      placeholder="Email (optional)"
                      value={newMember.email}
                      onChange={(e) => setNewMember({ ...newMember, email: e.target.value })}
                      className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm"
                    />
                    <select
                      aria-label="Assign trainer"
                      value={newMember.assignedTrainerId}
                      onChange={(e) => setNewMember({ ...newMember, assignedTrainerId: e.target.value })}
                      className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm"
                    >
                      <option value="">Assign trainer (optional)</option>
                      {trainers.map((t) => (
                        <option key={t.id} value={t.id}>{t.name}</option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="min-h-[44px] w-full rounded-[2px] bg-[#C8102E] text-xs font-bold text-white uppercase hover:bg-[#8E0B1F]"
                    >
                      Create Member
                    </button>
                  </form>

                  <form
                    onSubmit={(e: FormEvent) => {
                      e.preventDefault();
                      void runAction(async () => {
                        await apiFetch('/api/members/import-csv', {
                          method: 'POST',
                          body: JSON.stringify({ csv: csvText }),
                        });
                        setCsvText('');
                      }, 'CSV imported.');
                    }}
                    className="rounded-[2px] border border-black/10 bg-white p-5 space-y-3"
                  >
                    <h3 className="font-display text-xl uppercase">Import CSV</h3>
                    <textarea
                      rows={4}
                      required
                      aria-label="CSV rows"
                      placeholder={'name,phone,email\nPriya Nair,9811111109,priya@gym.in'}
                      value={csvText}
                      onChange={(e) => setCsvText(e.target.value)}
                      className="w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] p-3 text-xs font-mono"
                    />
                    <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-[2px] bg-black text-xs font-bold text-white uppercase">
                      Import Members
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* ATTENDANCE & QR */}
            {tab === 'attendance' && overview && (
              <div className="space-y-6">
                <DeskQrPanel />
                <div className="grid gap-6 lg:grid-cols-12">
                  <div className="rounded-[2px] border border-black/10 bg-white p-5 lg:col-span-7">
                    <h3 className="font-display text-2xl uppercase">Today&apos;s Check-Ins ({overview.todaysAttendance.length})</h3>
                    <div className="mt-4 divide-y divide-black/10">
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
                                className="min-h-[36px] rounded-[2px] border border-black/20 px-3 text-xs font-semibold hover:border-black"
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
                        await apiFetch('/api/owner/attendance/manual', {
                          method: 'POST',
                          body: JSON.stringify({ memberId: manualMemberId }),
                        });
                        setManualMemberId('');
                      }, 'Manual attendance recorded.');
                    }}
                    className="rounded-[2px] border border-black/10 bg-white p-5 space-y-3 lg:col-span-5"
                  >
                    <h3 className="font-display text-xl uppercase">Manual Check-In / Correction</h3>
                    <select
                      required
                      aria-label="Member for manual attendance"
                      value={manualMemberId}
                      onChange={(e) => setManualMemberId(e.target.value)}
                      className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm"
                    >
                      <option value="">Select member...</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>{m.name} ({m.phone})</option>
                      ))}
                    </select>
                    <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-[2px] bg-[#C8102E] text-xs font-bold text-white uppercase">
                      Mark Present Today
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* PLANS, DUES & PAYMENTS */}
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
                    className="rounded-[2px] border border-black/10 bg-white p-5 space-y-3"
                  >
                    <h3 className="font-display text-xl uppercase">Create Plan</h3>
                    <input
                      type="text"
                      required
                      aria-label="Plan name"
                      placeholder="Plan name"
                      value={newPlan.name}
                      onChange={(e) => setNewPlan({ ...newPlan, name: e.target.value })}
                      className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm"
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="number"
                        required
                        aria-label="Duration days"
                        placeholder="Days"
                        value={newPlan.durationDays}
                        onChange={(e) => setNewPlan({ ...newPlan, durationDays: e.target.value })}
                        className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm"
                      />
                      <input
                        type="number"
                        required
                        aria-label="Price in rupees"
                        placeholder="Price (₹)"
                        value={newPlan.priceRupees}
                        onChange={(e) => setNewPlan({ ...newPlan, priceRupees: e.target.value })}
                        className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm"
                      />
                    </div>
                    <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-[2px] bg-black text-xs font-bold text-white uppercase">
                      Save Plan
                    </button>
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
                    className="rounded-[2px] border border-black/10 bg-white p-5 space-y-3"
                  >
                    <h3 className="font-display text-xl uppercase">Assign Plan (Full or Partial Payment)</h3>
                    <select
                      required
                      aria-label="Select member"
                      value={assignForm.memberId}
                      onChange={(e) => setAssignForm({ ...assignForm, memberId: e.target.value })}
                      className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm"
                    >
                      <option value="">Select member...</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                    <select
                      required
                      aria-label="Select plan"
                      value={assignForm.planId}
                      onChange={(e) => setAssignForm({ ...assignForm, planId: e.target.value })}
                      className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm"
                    >
                      <option value="">Select plan...</option>
                      {plans.map((p) => (
                        <option key={p.id} value={p.id}>{p.name} — {formatPaise(p.pricePaise)}</option>
                      ))}
                    </select>
                    <div className="grid grid-cols-2 gap-3">
                      <input
                        type="number"
                        aria-label="Initial payment rupees"
                        placeholder="Paid now ₹ (blank = full)"
                        value={assignForm.paidRupees}
                        onChange={(e) => setAssignForm({ ...assignForm, paidRupees: e.target.value })}
                        className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm"
                      />
                      <select
                        aria-label="Payment method"
                        value={assignForm.method}
                        onChange={(e) => setAssignForm({ ...assignForm, method: e.target.value })}
                        className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm"
                      >
                        <option value="UPI">UPI</option>
                        <option value="CASH">Cash</option>
                        <option value="CARD">Card</option>
                        <option value="BANK">Bank</option>
                      </select>
                    </div>
                    <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-[2px] bg-[#C8102E] text-xs font-bold text-white uppercase">
                      Assign &amp; Collect
                    </button>
                  </form>
                </div>

                <div className="space-y-6 lg:col-span-7">
                  <div className="rounded-[2px] border border-[#C8102E]/30 bg-white p-5">
                    <h3 className="font-display text-2xl text-[#C8102E] uppercase">
                      Pending Dues ({overview.pendingDuesList.length})
                    </h3>
                    <div className="mt-4 divide-y divide-black/10">
                      {overview.pendingDuesList.length === 0 ? (
                        <p className="text-sm text-[#6E6A68]">Zero pending dues.</p>
                      ) : (
                        overview.pendingDuesList.map((d) => (
                          <div key={d.membershipId} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                            <div>
                              <p className="font-semibold">{d.memberName}</p>
                              <p className="text-xs text-[#6E6A68] tabular-nums">
                                {d.planName} · Paid {formatPaise(d.paidPaise)} of {formatPaise(d.totalPricePaise)}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() =>
                                void runAction(async () => {
                                  await apiFetch('/api/payments', {
                                    method: 'POST',
                                    body: JSON.stringify({
                                      memberId: d.memberId,
                                      membershipId: d.membershipId,
                                      amountPaise: d.duePaise,
                                      method: 'UPI',
                                    }),
                                  });
                                }, `Collected ${formatPaise(d.duePaise)} from ${d.memberName}.`)
                              }
                              className="min-h-[38px] rounded-[2px] bg-[#C8102E] px-3.5 text-xs font-bold text-white uppercase tabular-nums"
                            >
                              Collect {formatPaise(d.duePaise)}
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="rounded-[2px] border border-black/10 bg-white p-5">
                    <h3 className="font-display text-2xl uppercase">Payment Receipts</h3>
                    <div className="mt-4 divide-y divide-black/10">
                      {payments.map((pay) => (
                        <div key={pay.id} className="flex items-center justify-between py-3 text-sm">
                          <div>
                            <p className="font-semibold">{pay.member.name}</p>
                            <p className="text-xs text-[#6E6A68] tabular-nums">
                              {pay.receiptNumber || 'REC'} · {pay.membership?.plan.name || 'Manual'} · {pay.method}
                            </p>
                          </div>
                          <span className="font-display text-xl tabular-nums">{formatPaise(pay.amountPaise)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TRAINERS & OVERSIGHT */}
            {tab === 'trainers' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="space-y-6 lg:col-span-7">
                  <div className="rounded-[2px] border border-black/10 bg-white p-5">
                    <h2 className="font-display text-2xl uppercase">Trainers ({trainers.length})</h2>
                    <div className="mt-4 divide-y divide-black/10">
                      {trainers.map((t) => (
                        <div key={t.id} className="py-3">
                          <div className="flex items-center justify-between">
                            <p className="font-semibold flex items-center gap-2">
                              <UserCheck className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
                              {t.name}
                            </p>
                            <span className="text-xs font-semibold tabular-nums text-[#6E6A68]">
                              {t._count.assignedMembers} members · {t._count.workoutsAuthored} workouts
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-[#6E6A68]">
                            {t.specialty || 'General Coaching'} · {t.workSchedule || 'Flexible'} · {t.phone}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  {oversight && (
                    <div className="rounded-[2px] border border-black/10 bg-white p-5">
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
                  className="rounded-[2px] border border-black/10 bg-white p-5 space-y-3 lg:col-span-5 h-fit"
                >
                  <h3 className="font-display text-xl uppercase">Add Trainer</h3>
                  <input type="text" required aria-label="Trainer name" placeholder="Name" value={newTrainer.name} onChange={(e) => setNewTrainer({ ...newTrainer, name: e.target.value })} className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                  <input type="tel" required aria-label="Trainer phone" placeholder="Phone" value={newTrainer.phone} onChange={(e) => setNewTrainer({ ...newTrainer, phone: e.target.value })} className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                  <input type="email" aria-label="Trainer email" placeholder="Email" value={newTrainer.email} onChange={(e) => setNewTrainer({ ...newTrainer, email: e.target.value })} className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                  <input type="text" aria-label="Specialty" placeholder="Specialty (e.g. Strength)" value={newTrainer.specialty} onChange={(e) => setNewTrainer({ ...newTrainer, specialty: e.target.value })} className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                  <input type="text" aria-label="Work schedule" placeholder="Schedule (e.g. Mon-Sat 6AM-2PM)" value={newTrainer.workSchedule} onChange={(e) => setNewTrainer({ ...newTrainer, workSchedule: e.target.value })} className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                  <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-[2px] bg-[#C8102E] text-xs font-bold text-white uppercase">
                    Add Trainer
                  </button>
                </form>
              </div>
            )}

            {/* REPORTS, CHALLENGES & ANNOUNCEMENTS */}
            {tab === 'reports' && reports && (
              <div className="space-y-6">
                <div className="grid gap-4 sm:grid-cols-4">
                  {(['daily', 'weekly', 'monthly', 'yearly'] as const).map((period) => (
                    <div key={period} className="rounded-[2px] border border-black/10 bg-white p-5">
                      <p className="text-xs font-semibold tracking-wider text-[#6E6A68] uppercase">{period} Report</p>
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
                      }, 'Challenge launched for members.');
                    }}
                    className="rounded-[2px] border border-black/10 bg-white p-5 space-y-3"
                  >
                    <h3 className="font-display text-xl uppercase flex items-center gap-2">
                      <Award className="h-5 w-5 text-[#C8102E]" aria-hidden="true" />
                      Launch Gym Challenge
                    </h3>
                    <input type="text" required aria-label="Challenge title" placeholder="Challenge title (e.g. 30-Day Consistency)" value={newChallenge.title} onChange={(e) => setNewChallenge({ ...newChallenge, title: e.target.value })} className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                    <input type="text" required aria-label="Challenge description" placeholder="Short description" value={newChallenge.description} onChange={(e) => setNewChallenge({ ...newChallenge, description: e.target.value })} className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                    <div className="grid grid-cols-3 gap-2">
                      <input type="number" required aria-label="Duration days" placeholder="Days" value={newChallenge.durationDays} onChange={(e) => setNewChallenge({ ...newChallenge, durationDays: e.target.value })} className="min-h-[42px] rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                      <input type="number" required aria-label="Target visits" placeholder="Target" value={newChallenge.targetCount} onChange={(e) => setNewChallenge({ ...newChallenge, targetCount: e.target.value })} className="min-h-[42px] rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                      <input type="number" required aria-label="Points reward" placeholder="Points" value={newChallenge.pointsReward} onChange={(e) => setNewChallenge({ ...newChallenge, pointsReward: e.target.value })} className="min-h-[42px] rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                    </div>
                    <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-[2px] bg-[#C8102E] text-xs font-bold text-white uppercase">
                      Create Challenge
                    </button>
                  </form>

                  <form
                    onSubmit={(e: FormEvent) => {
                      e.preventDefault();
                      void runAction(async () => {
                        await apiFetch('/api/gamification/notifications', { method: 'POST', body: JSON.stringify(announcement) });
                        setAnnouncement({ title: '', body: '' });
                      }, 'Announcement sent to all members.');
                    }}
                    className="rounded-[2px] border border-black/10 bg-white p-5 space-y-3"
                  >
                    <h3 className="font-display text-xl uppercase flex items-center gap-2">
                      <Bell className="h-5 w-5 text-[#000000]" aria-hidden="true" />
                      Post Gym Announcement
                    </h3>
                    <input type="text" required aria-label="Announcement title" placeholder="Title" value={announcement.title} onChange={(e) => setAnnouncement({ ...announcement, title: e.target.value })} className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                    <textarea rows={3} required aria-label="Announcement body" placeholder="Message for members..." value={announcement.body} onChange={(e) => setAnnouncement({ ...announcement, body: e.target.value })} className="w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] p-3 text-sm" />
                    <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-[2px] bg-black text-xs font-bold text-white uppercase">
                      Broadcast Announcement
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* SETTINGS */}
            {tab === 'settings' && (
              <form
                onSubmit={(e: FormEvent) => {
                  e.preventDefault();
                  void runAction(async () => {
                    await apiFetch('/api/owner/settings', { method: 'PATCH', body: JSON.stringify(gymForm) });
                  }, 'Gym settings saved.');
                }}
                className="max-w-xl rounded-[2px] border border-black/10 bg-white p-6 space-y-4"
              >
                <h2 className="font-display text-2xl uppercase">Gym Settings</h2>
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#6E6A68]">Gym Name</label>
                  <input type="text" required value={gymForm.name} onChange={(e) => setGymForm({ ...gymForm, name: e.target.value })} className="mt-1 min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#6E6A68]">City</label>
                  <input type="text" value={gymForm.city} onChange={(e) => setGymForm({ ...gymForm, city: e.target.value })} className="mt-1 min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#6E6A68]">Phone</label>
                  <input type="text" value={gymForm.phone} onChange={(e) => setGymForm({ ...gymForm, phone: e.target.value })} className="mt-1 min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#6E6A68]">Address</label>
                  <input type="text" value={gymForm.address} onChange={(e) => setGymForm({ ...gymForm, address: e.target.value })} className="mt-1 min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                </div>
                <button type="submit" disabled={submitting} className="min-h-[44px] rounded-[2px] bg-[#C8102E] px-6 text-xs font-bold text-white uppercase">
                  Save Settings
                </button>
              </form>
            )}
          </>
        )}
      </main>
    </div>
  );
}
