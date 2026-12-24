import { FormEvent, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CreditCard,
  LogOut,
  MessageSquare,
  QrCode,
  Settings,
  Users,
} from 'lucide-react';
import { apiFetch, AuthUser, formatPaise } from '../lib/api';
import { DeskQrPanel } from '../components/DeskQrPanel';

type Tab = 'today' | 'members' | 'money' | 'qr';

interface TodayItem {
  memberId: string;
  name: string;
  phone: string;
  planName: string | null;
  whatsappOptIn: boolean;
  optOutAt: string | null;
  flags: ('SLIPPING' | 'EXPIRING' | 'LAPSED')[];
  daysSinceLastVisit: number | null;
  last7DaysVisits: number;
  usualWeeklyVisits: number;
  daysUntilExpiry: number | null;
  daysSinceLapse: number | null;
  suggestedMessage: string;
  whatsappUrl: string | null;
  latestFollowUp: {
    id: string;
    reason: string;
    sentAt: string;
    cameBack: boolean;
    paidAfterFollowUpPaise?: number;
  } | null;
}

interface TodayResponse {
  todayIst: string;
  summary: {
    flaggedCount: number;
    slippingCount: number;
    expiringCount: number;
    lapsedCount: number;
    totalFollowUpsCount: number;
    totalCameBackCount: number;
    totalPaidAfterFollowUpPaise?: number;
  };
  items: TodayItem[];
}

interface MemberRow {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  whatsappOptIn: boolean;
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
  paidAt: string;
  member: { id: string; name: string; phone: string };
  membership: { plan: { name: string } } | null;
}

export function StaffDashboard({ user, onLogout }: { user: AuthUser; onLogout: () => void }) {
  const isOwner = user.role === 'OWNER';
  const [tab, setTab] = useState<Tab>('today');
  const [filterFlag, setFilterFlag] = useState<'ALL' | 'SLIPPING' | 'EXPIRING' | 'LAPSED'>('ALL');
  const [todayData, setTodayData] = useState<TodayResponse | null>(null);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [messageDrafts, setMessageDrafts] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Member add / CSV / Note states
  const [newMember, setNewMember] = useState({ name: '', phone: '', email: '' });
  const [csvText, setCsvText] = useState('');
  const [noteTargetId, setNoteTargetId] = useState<string | null>(null);
  const [noteBody, setNoteBody] = useState('');

  // Plan & Payment forms (Owner only)
  const [newPlan, setNewPlan] = useState({ name: '', durationDays: '30', priceRupees: '2500' });
  const [assignForm, setAssignForm] = useState({ memberId: '', planId: '', method: 'UPI' });

  async function loadToday() {
    const res = await apiFetch<TodayResponse>('/api/winback/today');
    setTodayData(res);
    setMessageDrafts((prev) => {
      const next = { ...prev };
      for (const item of res.items) {
        if (!next[item.memberId]) next[item.memberId] = item.suggestedMessage;
      }
      return next;
    });
  }

  async function loadMembers() {
    const res = await apiFetch<{ members: MemberRow[] }>('/api/members');
    setMembers(res.members);
  }

  async function loadMoney() {
    if (!isOwner) return;
    const [pRes, payRes] = await Promise.all([
      apiFetch<{ plans: PlanRow[] }>('/api/plans'),
      apiFetch<{ payments: PaymentRow[] }>('/api/payments'),
    ]);
    setPlans(pRes.plans);
    setPayments(payRes.payments);
  }

  useEffect(() => {
    setError(null);
    setLoading(true);
    void (async () => {
      try {
        await loadToday();
        await loadMembers();
        if (isOwner) await loadMoney();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load dashboard');
      } finally {
        setLoading(false);
      }
    })();
  }, [isOwner]);

  async function handleSendFollowUp(item: TodayItem) {
    setError(null);
    setNotice(null);
    const msg = messageDrafts[item.memberId] || item.suggestedMessage;
    const primaryReason = item.flags[0] || 'MANUAL';
    try {
      const res = await apiFetch<{ whatsappUrl: string | null }>('/api/winback/follow-ups', {
        method: 'POST',
        body: JSON.stringify({
          memberId: item.memberId,
          reason: primaryReason,
          message: msg,
        }),
      });
      setNotice(`Follow-up logged for ${item.name}.`);
      if (res.whatsappUrl) {
        window.open(res.whatsappUrl, '_blank', 'noopener,noreferrer');
      }
      await loadToday();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not log follow-up');
    }
  }

  async function handleCreateMember(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await apiFetch('/api/members', {
        method: 'POST',
        body: JSON.stringify(newMember),
      });
      setNewMember({ name: '', phone: '', email: '' });
      setNotice('Member added.');
      await loadMembers();
      await loadToday();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add member');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleImportCsv(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      const res = await apiFetch<{ created: number; skipped: number }>('/api/members/import-csv', {
        method: 'POST',
        body: JSON.stringify({ csv: csvText }),
      });
      setCsvText('');
      setNotice(`CSV imported: ${res.created} created, ${res.skipped} skipped.`);
      await loadMembers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'CSV import failed');
    }
  }

  async function handleToggleOptIn(member: MemberRow) {
    setError(null);
    try {
      await apiFetch(`/api/members/${member.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ whatsappOptIn: !member.whatsappOptIn }),
      });
      await loadMembers();
      await loadToday();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update consent');
    }
  }

  async function handleAddNote(e: FormEvent) {
    e.preventDefault();
    if (!noteTargetId || !noteBody.trim()) return;
    setError(null);
    try {
      await apiFetch(`/api/members/${noteTargetId}/notes`, {
        method: 'POST',
        body: JSON.stringify({ body: noteBody }),
      });
      setNoteBody('');
      setNoteTargetId(null);
      setNotice('Trainer note saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save note');
    }
  }

  async function handleCreatePlan(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/api/plans', {
        method: 'POST',
        body: JSON.stringify({
          name: newPlan.name,
          durationDays: Number(newPlan.durationDays),
          pricePaise: Math.round(Number(newPlan.priceRupees) * 100),
        }),
      });
      setNewPlan({ name: '', durationDays: '30', priceRupees: '2500' });
      setNotice('Plan created.');
      await loadMoney();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create plan');
    }
  }

  async function handleAssignMembership(e: FormEvent) {
    e.preventDefault();
    setError(null);
    try {
      await apiFetch('/api/plans/memberships', {
        method: 'POST',
        body: JSON.stringify({
          memberId: assignForm.memberId,
          planId: assignForm.planId,
          recordPayment: true,
          method: assignForm.method,
        }),
      });
      setNotice('Membership assigned and payment recorded.');
      await Promise.all([loadMoney(), loadMembers(), loadToday()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to assign membership');
    }
  }

  const filteredItems = (todayData?.items || []).filter((item) =>
    filterFlag === 'ALL' ? true : item.flags.includes(filterFlag)
  );

  return (
    <div className="min-h-screen bg-[#F4F2F0] text-[#000000]">
      {/* Calm Header */}
      <header className="border-b border-black/10 bg-[#FFFFFF]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-3">
            <span className="inline-block h-5 w-1.5 bg-[#C8102E]" aria-hidden="true" />
            <div>
              <span className="font-display text-2xl tracking-wider uppercase">{user.gymName}</span>
              <span className="ml-2.5 rounded-[2px] bg-[#F4F2F0] px-2 py-0.5 text-[11px] font-bold tracking-wider text-[#6E6A68] uppercase">
                {user.role}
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

        {/* Navigation Tabs */}
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-5 sm:px-8" aria-label="Dashboard sections">
          <button
            type="button"
            onClick={() => setTab('today')}
            className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 text-xs font-bold tracking-wider uppercase ${
              tab === 'today' ? 'border-[#C8102E] text-[#000000]' : 'border-transparent text-[#6E6A68] hover:text-[#000000]'
            }`}
          >
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            Today&apos;s List
          </button>
          <button
            type="button"
            onClick={() => setTab('members')}
            className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 text-xs font-bold tracking-wider uppercase ${
              tab === 'members' ? 'border-[#C8102E] text-[#000000]' : 'border-transparent text-[#6E6A68] hover:text-[#000000]'
            }`}
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            Members
          </button>
          {isOwner && (
            <button
              type="button"
              onClick={() => setTab('money')}
              className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 text-xs font-bold tracking-wider uppercase ${
                tab === 'money' ? 'border-[#C8102E] text-[#000000]' : 'border-transparent text-[#6E6A68] hover:text-[#000000]'
              }`}
            >
              <CreditCard className="h-4 w-4" aria-hidden="true" />
              Plans &amp; Payments
            </button>
          )}
          <button
            type="button"
            onClick={() => setTab('qr')}
            className={`inline-flex min-h-[44px] items-center gap-2 border-b-2 px-4 text-xs font-bold tracking-wider uppercase ${
              tab === 'qr' ? 'border-[#C8102E] text-[#000000]' : 'border-transparent text-[#6E6A68] hover:text-[#000000]'
            }`}
          >
            <QrCode className="h-4 w-4" aria-hidden="true" />
            Desk QR
          </button>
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

        {/* TAB 1: TODAY'S LIST */}
        {tab === 'today' && loading && (
          <div className="rounded-[2px] border border-black/10 bg-[#FFFFFF] p-8 text-center text-sm text-[#6E6A68]">
            Loading today&apos;s list...
          </div>
        )}
        {tab === 'today' && !loading && (
          <>
            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-[2px] border border-black/10 bg-[#FFFFFF] p-5">
                <p className="text-xs font-semibold tracking-wider text-[#6E6A68] uppercase">Flagged Today</p>
                <p className="font-display mt-2 text-4xl tabular-nums">{todayData?.summary.flaggedCount ?? 0}</p>
              </div>
              <div className="rounded-[2px] border border-black/10 bg-[#FFFFFF] p-5">
                <p className="text-xs font-semibold tracking-wider text-[#6E6A68] uppercase">Slipping / Expiring / Lapsed</p>
                <p className="font-display mt-2 text-2xl tabular-nums">
                  {todayData?.summary.slippingCount ?? 0} / {todayData?.summary.expiringCount ?? 0} / {todayData?.summary.lapsedCount ?? 0}
                </p>
              </div>
              <div className="rounded-[2px] border border-black/10 bg-[#FFFFFF] p-5">
                <p className="text-xs font-semibold tracking-wider text-[#6E6A68] uppercase">Came Back (7d)</p>
                <p className="font-display mt-2 text-4xl tabular-nums">
                  {todayData?.summary.totalCameBackCount ?? 0}
                  <span className="ml-1.5 text-base font-normal text-[#6E6A68]">
                    / {todayData?.summary.totalFollowUpsCount ?? 0} messaged
                  </span>
                </p>
              </div>
              {isOwner && (
                <div className="rounded-[2px] border border-[#C8102E]/30 bg-[#FFFFFF] p-5">
                  <p className="text-xs font-semibold tracking-wider text-[#C8102E] uppercase">
                    Paid After Follow-Up (14d)
                  </p>
                  <p className="font-display mt-2 text-4xl text-[#C8102E] tabular-nums">
                    {formatPaise(todayData?.summary.totalPaidAfterFollowUpPaise ?? 0)}
                  </p>
                </div>
              )}
            </section>

            <div className="flex flex-wrap items-center gap-2">
              {(['ALL', 'SLIPPING', 'EXPIRING', 'LAPSED'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilterFlag(f)}
                  className={`min-h-[44px] rounded-[2px] border px-3.5 text-xs font-bold tracking-wider uppercase ${
                    filterFlag === f
                      ? 'border-[#000000] bg-[#000000] text-[#FFFFFF]'
                      : 'border-black/15 bg-[#FFFFFF] text-[#6E6A68] hover:text-[#000000]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>

            {filteredItems.length === 0 ? (
              <div className="rounded-[2px] border border-black/10 bg-[#FFFFFF] p-8 text-center text-sm text-[#6E6A68]">
                No members match this filter today.
              </div>
            ) : (
              <div className="space-y-3">
                {filteredItems.map((item) => (
                  <article
                    key={item.memberId}
                    className="rounded-[2px] border border-black/10 bg-[#FFFFFF] p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-display text-2xl uppercase">{item.name}</h3>
                          {item.flags.map((flag) => (
                            <span
                              key={flag}
                              className={`rounded-[2px] px-2 py-0.5 text-[11px] font-bold tracking-wider uppercase ${
                                flag === 'SLIPPING'
                                  ? 'bg-[#C8102E] text-white'
                                  : flag === 'EXPIRING'
                                  ? 'bg-amber-100 text-amber-900'
                                  : 'bg-black text-white'
                              }`}
                            >
                              {flag}
                            </span>
                          ))}
                        </div>
                        <p className="mt-1 text-xs text-[#6E6A68] tabular-nums">
                          {item.phone} · {item.planName || 'No active plan'} ·{' '}
                          {item.daysSinceLastVisit !== null
                            ? `Last visit ${item.daysSinceLastVisit}d ago`
                            : 'No visits yet'}
                          {item.daysUntilExpiry !== null && ` · Ends in ${item.daysUntilExpiry}d`}
                          {item.daysSinceLapse !== null && ` · Ended ${item.daysSinceLapse}d ago`}
                        </p>
                      </div>

                      {item.latestFollowUp && (
                        <div className="text-right text-xs">
                          <span className="font-semibold text-[#000000]">
                            Messaged ({item.latestFollowUp.reason})
                          </span>
                          {item.latestFollowUp.cameBack && (
                            <span className="ml-2 rounded-[2px] bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-800">
                              Came back
                            </span>
                          )}
                          {isOwner && (item.latestFollowUp.paidAfterFollowUpPaise ?? 0) > 0 && (
                            <span className="ml-2 rounded-[2px] bg-[#C8102E]/10 px-2 py-0.5 font-semibold text-[#C8102E] tabular-nums">
                              Paid after follow-up: {formatPaise(item.latestFollowUp.paidAfterFollowUpPaise!)}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
                      <input
                        type="text"
                        aria-label={`WhatsApp message for ${item.name}`}
                        value={messageDrafts[item.memberId] ?? item.suggestedMessage}
                        onChange={(e) =>
                          setMessageDrafts((prev) => ({ ...prev, [item.memberId]: e.target.value }))
                        }
                        disabled={!item.whatsappOptIn || item.optOutAt !== null}
                        className="min-h-[44px] flex-1 rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3.5 py-2 text-sm disabled:opacity-50"
                      />
                      {item.whatsappOptIn && !item.optOutAt ? (
                        <button
                          type="button"
                          onClick={() => void handleSendFollowUp(item)}
                          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-[2px] bg-[#C8102E] px-5 py-2.5 text-xs font-bold tracking-wider text-white uppercase hover:bg-[#8E0B1F]"
                        >
                          <MessageSquare className="h-4 w-4" aria-hidden="true" />
                          Send WhatsApp
                        </button>
                      ) : (
                        <span className="rounded-[2px] border border-black/15 px-3 py-2 text-xs font-semibold text-[#6E6A68]">
                          Opted out of WhatsApp
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        )}

        {/* TAB 2: MEMBERS */}
        {tab === 'members' && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-8">
              <div className="rounded-[2px] border border-black/10 bg-[#FFFFFF] p-5">
                <h2 className="font-display text-2xl uppercase">
                  {isOwner ? 'All Members' : 'Assigned Members'} ({members.length})
                </h2>
                <div className="mt-4 divide-y divide-black/10">
                  {members.length === 0 ? (
                    <p className="py-4 text-sm text-[#6E6A68]">No members found.</p>
                  ) : (
                    members.map((m) => (
                    <div key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                      <div>
                        <p className="font-semibold">{m.name}</p>
                        <p className="text-xs text-[#6E6A68] tabular-nums">
                          {m.phone} · {m.latestMembership ? `${m.latestMembership.planName} (ends ${m.latestMembership.endDateIst})` : 'No plan'}
                          {m.lastVisitIst ? ` · Last visit ${m.lastVisitIst}` : ''}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setNoteTargetId(m.id)}
                          className="min-h-[36px] rounded-[2px] border border-black/15 px-3 text-xs font-semibold hover:border-black"
                        >
                          Add Note
                        </button>
                        {isOwner && (
                          <button
                            type="button"
                            onClick={() => void handleToggleOptIn(m)}
                            className={`min-h-[36px] rounded-[2px] border px-3 text-xs font-semibold ${
                              m.whatsappOptIn
                                ? 'border-emerald-600/30 bg-emerald-50 text-emerald-800'
                                : 'border-[#C8102E]/30 bg-[#C8102E]/10 text-[#8E0B1F]'
                            }`}
                          >
                            {m.whatsappOptIn ? 'WA Opt-In' : 'WA Opted Out'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                  )}
                </div>
              </div>

              {noteTargetId && (
                <form onSubmit={handleAddNote} className="rounded-[2px] border border-black/10 bg-[#FFFFFF] p-5">
                  <h3 className="font-display text-xl uppercase">Add Trainer Note</h3>
                  <textarea
                    rows={3}
                    required
                    aria-label="Trainer note"
                    value={noteBody}
                    onChange={(e) => setNoteBody(e.target.value)}
                    placeholder="Knee soreness, prefers morning sessions..."
                    className="mt-3 w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] p-3 text-sm"
                  />
                  <div className="mt-3 flex gap-2">
                    <button
                      type="submit"
                      className="min-h-[40px] rounded-[2px] bg-[#000000] px-4 text-xs font-bold text-white uppercase"
                    >
                      Save Note
                    </button>
                    <button
                      type="button"
                      onClick={() => setNoteTargetId(null)}
                      className="min-h-[40px] rounded-[2px] border border-black/15 px-4 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>

            {isOwner && (
              <div className="space-y-6 lg:col-span-4">
                <form onSubmit={handleCreateMember} className="rounded-[2px] border border-black/10 bg-[#FFFFFF] p-5 space-y-3">
                  <h3 className="font-display text-xl uppercase">Add Member</h3>
                  <input
                    type="text"
                    required
                    aria-label="Member full name"
                    placeholder="Full name"
                    value={newMember.name}
                    onChange={(e) => setNewMember({ ...newMember, name: e.target.value })}
                    className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm"
                  />
                  <input
                    type="tel"
                    required
                    aria-label="Member WhatsApp phone"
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
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[44px] w-full rounded-[2px] bg-[#C8102E] text-xs font-bold tracking-wider text-white uppercase hover:bg-[#8E0B1F] disabled:opacity-50"
                  >
                    {submitting ? 'Saving...' : 'Create Member'}
                  </button>
                </form>

                <form onSubmit={handleImportCsv} className="rounded-[2px] border border-black/10 bg-[#FFFFFF] p-5 space-y-3">
                  <h3 className="font-display text-xl uppercase">Import CSV</h3>
                  <p className="text-xs text-[#6E6A68]">Format: name,phone,email</p>
                  <textarea
                    rows={4}
                    required
                    aria-label="CSV member rows"
                    placeholder={'name,phone,email\nPriya Nair,9811111109,priya@gym.in'}
                    value={csvText}
                    onChange={(e) => setCsvText(e.target.value)}
                    className="w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] p-3 text-xs font-mono"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] w-full rounded-[2px] bg-[#000000] text-xs font-bold tracking-wider text-white uppercase"
                  >
                    Import Members
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: PLANS & PAYMENTS (OWNER ONLY) */}
        {tab === 'money' && isOwner && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-5">
              <form onSubmit={handleCreatePlan} className="rounded-[2px] border border-black/10 bg-[#FFFFFF] p-5 space-y-3">
                <h3 className="font-display text-xl uppercase">Create Plan</h3>
                <input
                  type="text"
                  required
                  aria-label="Plan name"
                  placeholder="Plan name (e.g. Monthly)"
                  value={newPlan.name}
                  onChange={(e) => setNewPlan({ ...newPlan, name: e.target.value })}
                  className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    required
                    min={1}
                    aria-label="Plan duration in days"
                    placeholder="Days"
                    value={newPlan.durationDays}
                    onChange={(e) => setNewPlan({ ...newPlan, durationDays: e.target.value })}
                    className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm"
                  />
                  <input
                    type="number"
                    required
                    min={1}
                    aria-label="Plan price in rupees"
                    placeholder="Price (₹)"
                    value={newPlan.priceRupees}
                    onChange={(e) => setNewPlan({ ...newPlan, priceRupees: e.target.value })}
                    className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[44px] w-full rounded-[2px] bg-[#000000] text-xs font-bold tracking-wider text-white uppercase"
                >
                  Save Plan
                </button>
              </form>

              <form onSubmit={handleAssignMembership} className="rounded-[2px] border border-black/10 bg-[#FFFFFF] p-5 space-y-3">
                <h3 className="font-display text-xl uppercase">Assign Plan &amp; Record Payment</h3>
                <select
                  required
                  aria-label="Select member"
                  value={assignForm.memberId}
                  onChange={(e) => setAssignForm({ ...assignForm, memberId: e.target.value })}
                  className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm"
                >
                  <option value="">Select member...</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.phone})
                    </option>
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
                    <option key={p.id} value={p.id}>
                      {p.name} — {formatPaise(p.pricePaise)} ({p.durationDays}d)
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Payment method"
                  value={assignForm.method}
                  onChange={(e) => setAssignForm({ ...assignForm, method: e.target.value })}
                  className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm"
                >
                  <option value="UPI">UPI</option>
                  <option value="CASH">Cash</option>
                  <option value="CARD">Card</option>
                  <option value="BANK">Bank Transfer</option>
                </select>
                <button
                  type="submit"
                  className="min-h-[44px] w-full rounded-[2px] bg-[#C8102E] text-xs font-bold tracking-wider text-white uppercase hover:bg-[#8E0B1F]"
                >
                  Assign &amp; Record Payment
                </button>
              </form>
            </div>

            <div className="rounded-[2px] border border-black/10 bg-[#FFFFFF] p-5 lg:col-span-7">
              <h3 className="font-display text-2xl uppercase">Recent Payments</h3>
              <div className="mt-4 divide-y divide-black/10">
                {payments.length === 0 ? (
                  <p className="text-sm text-[#6E6A68]">No payments recorded yet.</p>
                ) : (
                  payments.map((pay) => (
                    <div key={pay.id} className="flex items-center justify-between py-3 text-sm">
                      <div>
                        <p className="font-semibold">{pay.member.name}</p>
                        <p className="text-xs text-[#6E6A68]">
                          {pay.membership?.plan.name || 'Manual payment'} · {pay.method}
                        </p>
                      </div>
                      <span className="font-display text-xl text-[#000000] tabular-nums">
                        {formatPaise(pay.amountPaise)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: DESK QR */}
        {tab === 'qr' && (
          <div className="space-y-6">
            <DeskQrPanel />
            {isOwner && (
              <div className="rounded-[2px] border border-black/10 bg-[#FFFFFF] p-5 text-xs text-[#6E6A68] flex items-center gap-2">
                <Settings className="h-4 w-4 text-[#000000]" aria-hidden="true" />
                Win-back rule thresholds are configurable per gym via <code>/api/winback/settings</code> (defaults: 7d slip, 0.5x pace, 7d expiring, 30d lapsed, 7d return, 14d recovery).
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
