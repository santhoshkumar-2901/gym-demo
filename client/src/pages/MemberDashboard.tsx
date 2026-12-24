import { FormEvent, useEffect, useState } from 'react';
import { Calendar, CheckCircle2, Flame, LogOut, QrCode } from 'lucide-react';
import { apiFetch, AuthUser } from '../lib/api';

interface MemberCheckinData {
  member: { id: string; name: string; phone: string; whatsappOptIn: boolean } | null;
  todayIst: string;
  checkedInToday: boolean;
  streakDays: number;
  latestMembership: { planName: string; endDateIst: string; active: boolean } | null;
  recentAttendance: { id: string; istDate: string; checkedInAt: string }[];
}

export function MemberDashboard({ user, onLogout }: { user: AuthUser; onLogout: () => void }) {
  const [data, setData] = useState<MemberCheckinData | null>(null);
  const [token, setToken] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  async function loadMe() {
    setLoading(true);
    setLoadError(null);
    try {
      const res = await apiFetch<MemberCheckinData>('/api/checkin/me');
      setData(res);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadMe();
  }, []);

  async function handleCheckIn(e: FormEvent) {
    e.preventDefault();
    if (!token.trim()) return;
    setScanning(true);
    setFeedback(null);
    try {
      await apiFetch('/api/checkin/scan', {
        method: 'POST',
        body: JSON.stringify({ token: token.trim() }),
      });
      setToken('');
      setFeedback({ type: 'ok', text: 'Checked in for today!' });
      await loadMe();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Invalid or expired QR' });
    } finally {
      setScanning(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F2F0] text-[#000000]">
      <header className="border-b border-black/10 bg-[#FFFFFF]">
        <div className="mx-auto flex max-w-md items-center justify-between gap-3 px-4 py-3.5">
          <div className="min-w-0">
            <span className="block truncate font-display text-xl tracking-wider uppercase">{user.gymName}</span>
            <p className="truncate text-xs text-[#6E6A68]">{user.name}</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Sign out"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[2px] border border-black/15 px-3 text-xs font-semibold uppercase hover:border-black"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-md space-y-5 px-4 py-6">
        {loading ? (
          <div className="rounded-[2px] border border-black/10 bg-white p-6 text-sm text-[#6E6A68]">
            Loading your training pass...
          </div>
        ) : loadError ? (
          <div role="alert" className="rounded-[2px] border border-[#C8102E] bg-[#C8102E]/10 p-6 space-y-3">
            <p className="text-sm font-medium text-[#8E0B1F]">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadMe()}
              className="min-h-[44px] rounded-[2px] bg-[#C8102E] px-4 text-xs font-bold text-white uppercase"
            >
              Retry
            </button>
          </div>
        ) : (
          <>
            {/* Streak & Plan Expiry */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-[2px] border border-black/10 bg-[#FFFFFF] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[#6E6A68] uppercase">
                  <Flame className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
                  Streak
                </div>
                <p className="font-display mt-2 text-4xl text-[#C8102E] tabular-nums">
                  {data?.streakDays ?? 0} <span className="text-lg text-[#000000]">DAYS</span>
                </p>
              </div>

              <div className="rounded-[2px] border border-black/10 bg-[#FFFFFF] p-4">
                <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[#6E6A68] uppercase">
                  <Calendar className="h-4 w-4 text-[#000000]" aria-hidden="true" />
                  Plan Expiry
                </div>
                {data?.latestMembership ? (
                  <>
                    <p className="mt-2 text-sm font-bold tabular-nums">
                      {data.latestMembership.endDateIst}
                    </p>
                    <p className="mt-0.5 text-xs text-[#6E6A68]">
                      {data.latestMembership.planName} ·{' '}
                      <span className={data.latestMembership.active ? 'text-emerald-700 font-semibold' : 'text-[#C8102E] font-semibold'}>
                        {data.latestMembership.active ? 'Active' : 'Expired'}
                      </span>
                    </p>
                  </>
                ) : (
                  <p className="mt-2 text-sm text-[#6E6A68]">No active plan</p>
                )}
              </div>
            </div>

            {/* QR Check-in */}
            <section className="rounded-[2px] border border-black/10 bg-[#FFFFFF] p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <QrCode className="h-5 w-5 text-[#C8102E]" aria-hidden="true" />
                  <h2 className="font-display text-2xl uppercase">Desk QR Check-In</h2>
                </div>
                {data?.checkedInToday && (
                  <span className="inline-flex items-center gap-1 rounded-[2px] bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Today done
                  </span>
                )}
              </div>

              {feedback && (
                <div
                  role="alert"
                  className={`mt-4 rounded-[2px] border px-3.5 py-2.5 text-xs font-medium ${
                    feedback.type === 'ok'
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-900'
                      : 'border-[#C8102E] bg-[#C8102E]/10 text-[#8E0B1F]'
                  }`}
                >
                  {feedback.text}
                </div>
              )}

              <form onSubmit={handleCheckIn} className="mt-4 space-y-3">
                <label htmlFor="qrToken" className="block text-xs font-semibold tracking-wider text-[#6E6A68] uppercase">
                  Desk QR Token
                </label>
                <input
                  id="qrToken"
                  type="text"
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder="Paste scanned desk QR token"
                  className="min-h-[46px] w-full rounded-[2px] border border-black/20 bg-[#F4F2F0] px-3.5 py-2 text-sm text-[#000000] focus:border-[#C8102E] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={scanning || !token.trim()}
                  className="min-h-[48px] w-full rounded-[2px] bg-[#C8102E] px-5 py-3 text-sm font-bold tracking-wider text-white uppercase hover:bg-[#8E0B1F] disabled:opacity-50"
                >
                  {scanning ? 'Verifying...' : 'Check In Now'}
                </button>
              </form>
            </section>

            {/* Recent Visits */}
            <section className="rounded-[2px] border border-black/10 bg-[#FFFFFF] p-5">
              <h2 className="font-display text-xl uppercase">Recent Visits</h2>
              {data?.recentAttendance.length ? (
                <ul className="mt-3 divide-y divide-black/10">
                  {data.recentAttendance.map((a) => (
                    <li key={a.id} className="flex items-center justify-between py-2.5 text-sm tabular-nums">
                      <span>{a.istDate}</span>
                      <span className="text-xs text-[#6E6A68]">QR Check-In</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-sm text-[#6E6A68]">No visits recorded yet.</p>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
