import { FormEvent, useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Dumbbell,
  Flame,
  Home,
  QrCode,
  TrendingUp,
  Trophy,
  User as UserIcon,
  Utensils,
} from 'lucide-react';
import { apiFetch, AuthUser } from '../lib/api';
import { DashboardShell, NavItem } from '../components/DashboardShell';

type MemberTab = 'home' | 'workout' | 'diet' | 'progress' | 'challenges' | 'profile';

interface CheckinResponse {
  todayIst: string;
  checkedInToday: boolean;
  streakDays: number;
  latestMembership: { planName: string; endDateIst: string; active: boolean } | null;
}

interface MemberHubResponse {
  profile: {
    id: string;
    name: string;
    heightCm: number | null;
    currentWeightKg: number | null;
    targetWeightKg: number | null;
    fitnessGoal: string | null;
    ptBalance: number;
    whatsappOptIn: boolean;
    leaderboardOptIn: boolean;
    assignedTrainer: { name: string; specialty: string | null } | null;
  };
  activeWorkouts: {
    id: string;
    workoutPlan: {
      id: string;
      title: string;
      goal: string | null;
      exercises: { name: string; sets: number; reps: string; restSec: number; notes?: string }[];
    };
  }[];
  activeDiets: {
    id: string;
    dietPlan: {
      id: string;
      title: string;
      calories: number | null;
      meals: { time: string; label: string; items: string }[];
    };
  }[];
  completedTodayIds: string[];
  measurements: { id: string; istDate: string; weightKg: number; waistCm: number | null }[];
  prs: { id: string; exercise: string; valueLabel: string; istDate: string }[];
}

interface GamificationResponse {
  myPoints: number;
  level: string;
  nextThreshold: number;
  badges: { id: string; code: string; title: string }[];
  challenges: {
    id: string;
    title: string;
    description: string;
    pointsReward: number;
    joined: boolean;
    completed: boolean;
  }[];
  weeklyLeaderboard: { memberId: string; name: string; points: number }[];
}

interface NotificationRow {
  id: string;
  title: string;
  body: string;
}

const GOALS = [
  { value: 'WEIGHT_GAIN', label: 'Weight Gain' },
  { value: 'WEIGHT_LOSS', label: 'Weight Loss' },
  { value: 'MUSCLE_BUILDING', label: 'Muscle Building' },
  { value: 'STRENGTH_DEVELOPMENT', label: 'Strength Development' },
  { value: 'GENERAL_FITNESS', label: 'General Fitness' },
  { value: 'ENDURANCE_IMPROVEMENT', label: 'Endurance Improvement' },
];

function WeightSparkline({ data }: { data: { istDate: string; weightKg: number }[] }) {
  if (data.length < 2) return null;
  const weights = data.map((d) => d.weightKg);
  const min = Math.min(...weights) - 1;
  const max = Math.max(...weights) + 1;
  const w = 320;
  const h = 80;
  const points = data
    .map((d, i) => {
      const x = (i / (data.length - 1)) * w;
      const y = h - ((d.weightKg - min) / (max - min || 1)) * h;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-20 w-full overflow-visible" aria-label="Weight progress chart">
      <polyline fill="none" stroke="#C8102E" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" points={points} />
      {data.map((d, i) => {
        const x = (i / (data.length - 1)) * w;
        const y = h - ((d.weightKg - min) / (max - min || 1)) * h;
        return <circle key={d.istDate} cx={x} cy={y} r="3.5" fill="#070709" />;
      })}
    </svg>
  );
}

export function MemberDashboard({ user, onLogout }: { user: AuthUser; onLogout: () => void }) {
  const [tab, setTab] = useState<MemberTab>('home');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [checkin, setCheckin] = useState<CheckinResponse | null>(null);
  const [hub, setHub] = useState<MemberHubResponse | null>(null);
  const [gamification, setGamification] = useState<GamificationResponse | null>(null);
  const [notifications, setNotifications] = useState<NotificationRow[]>([]);

  const [qrToken, setQrToken] = useState('');
  const [measureForm, setMeasureForm] = useState({ weightKg: '', waistCm: '' });
  const [prForm, setPrForm] = useState({ exercise: '', valueLabel: '' });
  const [profileForm, setProfileForm] = useState({
    heightCm: '',
    currentWeightKg: '',
    targetWeightKg: '',
    fitnessGoal: 'GENERAL_FITNESS',
    leaderboardOptIn: true,
    whatsappOptIn: true,
  });

  async function loadAll() {
    setLoadError(null);
    const [cRes, hRes, gRes, nRes] = await Promise.all([
      apiFetch<CheckinResponse>('/api/checkin/me'),
      apiFetch<MemberHubResponse>('/api/member/hub'),
      apiFetch<GamificationResponse>('/api/gamification/overview'),
      apiFetch<{ notifications: NotificationRow[] }>('/api/gamification/notifications'),
    ]);
    setCheckin(cRes);
    setHub(hRes);
    setGamification(gRes);
    setNotifications(nRes.notifications);
    if (hRes.profile) {
      setProfileForm({
        heightCm: hRes.profile.heightCm ? String(hRes.profile.heightCm) : '',
        currentWeightKg: hRes.profile.currentWeightKg ? String(hRes.profile.currentWeightKg) : '',
        targetWeightKg: hRes.profile.targetWeightKg ? String(hRes.profile.targetWeightKg) : '',
        fitnessGoal: hRes.profile.fitnessGoal || 'GENERAL_FITNESS',
        leaderboardOptIn: hRes.profile.leaderboardOptIn,
        whatsappOptIn: hRes.profile.whatsappOptIn,
      });
    }
  }

  useEffect(() => {
    setLoading(true);
    void loadAll()
      .catch((err) => setLoadError(err instanceof Error ? err.message : 'Failed to load profile'))
      .finally(() => setLoading(false));
  }, []);

  async function runAction(fn: () => Promise<string>) {
    setFeedback(null);
    setSubmitting(true);
    try {
      const msg = await fn();
      setFeedback({ type: 'ok', text: msg });
      await loadAll();
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Action failed' });
    } finally {
      setSubmitting(false);
    }
  }

  const navItems: NavItem<MemberTab>[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'workout', label: 'My Workout', icon: Dumbbell },
    { id: 'diet', label: 'My Diet', icon: Utensils },
    { id: 'progress', label: 'Progress & PRs', icon: TrendingUp },
    { id: 'challenges', label: 'Ranks & Badges', icon: Trophy },
    { id: 'profile', label: 'Profile', icon: UserIcon },
  ];

  const points = gamification?.myPoints ?? 0;
  const threshold = gamification?.nextThreshold ?? 100;
  const ringPct = Math.min(100, Math.round((points / threshold) * 100));

  return (
    <DashboardShell
      user={user}
      roleLabel="Member Pass"
      navItems={navItems}
      activeTab={tab}
      onSelectTab={setTab}
      onLogout={onLogout}
    >
      <div>
        <p className="text-[11px] font-bold tracking-[0.18em] text-[#C8102E] uppercase">
          {hub?.profile.assignedTrainer ? `Coach: ${hub.profile.assignedTrainer.name}` : 'Personal Training'}
        </p>
        <h1 className="font-display text-3xl tracking-tight uppercase sm:text-4xl">
          {navItems.find((n) => n.id === tab)?.label}
        </h1>
      </div>

      {feedback && (
        <div
          role="alert"
          className={`rounded-lg border px-4 py-3 text-xs font-semibold ${
            feedback.type === 'ok' ? 'border-emerald-600/30 bg-emerald-50 text-emerald-900' : 'border-[#C8102E]/40 bg-[#C8102E]/10 text-[#8E0B1F]'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {loading ? (
        <div className="surface-card p-8 text-center text-sm text-[#6E6A68]">Loading your training hub...</div>
      ) : loadError ? (
        <div role="alert" className="surface-card border-l-4 border-l-[#C8102E] p-6 space-y-3">
          <p className="text-sm font-medium text-[#8E0B1F]">{loadError}</p>
          <button type="button" onClick={() => void loadAll()} className="min-h-[44px] rounded-md bg-[#C8102E] px-4 text-xs font-bold text-white uppercase">
            Retry
          </button>
        </div>
      ) : (
        <>
          {tab === 'home' && (
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="surface-card p-5">
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-[#6E6A68]">
                    <Flame className="h-4 w-4 text-[#C8102E]" aria-hidden="true" />
                    Attendance Streak
                  </div>
                  <p className="font-display mt-2 text-4xl text-[#C8102E] tabular-nums">{checkin?.streakDays ?? 0} DAYS</p>
                  <p className="mt-1 text-xs text-[#6E6A68]">{checkin?.checkedInToday ? 'Checked in today' : 'Scan QR at desk'}</p>
                </div>

                <div className="surface-card flex items-center justify-between p-5">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-[#6E6A68]">
                      <Award className="h-4 w-4 text-[#070709]" aria-hidden="true" />
                      {gamification?.level}
                    </div>
                    <p className="font-display mt-2 text-4xl tabular-nums">{points} <span className="text-base text-[#6E6A68]">PTS</span></p>
                  </div>
                  <svg className="h-14 w-14 -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
                    <circle cx="18" cy="18" r="15" fill="none" stroke="#E5E3E0" strokeWidth="3.5" />
                    <circle
                      cx="18"
                      cy="18"
                      r="15"
                      fill="none"
                      stroke="#C8102E"
                      strokeWidth="3.5"
                      strokeDasharray={`${ringPct}, 100`}
                      strokeLinecap="round"
                    />
                  </svg>
                </div>

                <div className="surface-card p-5">
                  <p className="text-xs font-bold uppercase text-[#6E6A68]">Membership</p>
                  <p className="font-display mt-2 text-2xl uppercase">{checkin?.latestMembership?.planName || 'No Plan'}</p>
                  <p className="mt-1 text-xs text-[#6E6A68] tabular-nums">
                    {checkin?.latestMembership ? `Ends ${checkin.latestMembership.endDateIst}` : 'Speak with front desk'}
                  </p>
                </div>
              </div>

              <section className="surface-card p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <QrCode className="h-5 w-5 text-[#C8102E]" aria-hidden="true" />
                    <h2 className="font-display text-2xl uppercase">Desk QR Check-In</h2>
                  </div>
                  {checkin?.checkedInToday && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Checked in (+15 pts)
                    </span>
                  )}
                </div>
                <form
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    if (!qrToken.trim()) return;
                    void runAction(async () => {
                      await apiFetch('/api/checkin/scan', { method: 'POST', body: JSON.stringify({ token: qrToken.trim() }) });
                      setQrToken('');
                      return 'Checked in for today! +15 points earned.';
                    });
                  }}
                  className="mt-4 flex flex-col gap-2.5 sm:flex-row"
                >
                  <input type="text" aria-label="Desk QR token" value={qrToken} onChange={(e) => setQrToken(e.target.value)} placeholder="Paste rotating desk QR token" className="input-modern flex-1" />
                  <button type="submit" disabled={submitting || !qrToken.trim()} className="min-h-[44px] rounded-md bg-[#C8102E] px-6 text-xs font-bold text-white uppercase disabled:opacity-50">
                    Check In
                  </button>
                </form>
              </section>

              {notifications.length > 0 && (
                <section className="surface-card p-6">
                  <h3 className="font-display text-xl uppercase">Gym Updates</h3>
                  <div className="mt-3 space-y-3">
                    {notifications.slice(0, 4).map((n) => (
                      <div key={n.id} className="rounded-md bg-[#F4F2F0] p-3.5 border-l-2 border-[#C8102E]">
                        <p className="text-xs font-bold uppercase">{n.title}</p>
                        <p className="mt-0.5 text-xs text-[#6E6A68]">{n.body}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}

          {tab === 'workout' && hub && (
            <div className="space-y-4">
              {hub.activeWorkouts.length === 0 ? (
                <div className="surface-card p-6 text-sm text-[#6E6A68]">No workout plan assigned yet.</div>
              ) : (
                hub.activeWorkouts.map((a) => {
                  const done = hub.completedTodayIds.includes(a.id);
                  return (
                    <div key={a.id} className="surface-card p-6 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="font-display text-2xl uppercase">{a.workoutPlan.title}</h3>
                          <p className="text-xs text-[#6E6A68]">{a.workoutPlan.goal}</p>
                        </div>
                        <button
                          type="button"
                          disabled={done || submitting}
                          onClick={() =>
                            void runAction(async () => {
                              const res = await apiFetch<{ pointsAwarded: number }>(`/api/member/workouts/${a.id}/complete`, { method: 'POST', body: JSON.stringify({}) });
                              return res.pointsAwarded > 0 ? `Workout completed! +${res.pointsAwarded} points.` : 'Workout logged.';
                            })
                          }
                          className={`min-h-[42px] rounded-md px-4 text-xs font-bold uppercase ${
                            done ? 'bg-emerald-100 text-emerald-900' : 'bg-[#C8102E] text-white hover:bg-[#8E0B1F]'
                          }`}
                        >
                          {done ? 'Completed Today' : 'Mark Complete (+25 pts)'}
                        </button>
                      </div>
                      <div className="space-y-2">
                        {a.workoutPlan.exercises.map((ex, idx) => (
                          <div key={idx} className="flex items-center justify-between rounded-md bg-[#F4F2F0] px-4 py-3 text-sm">
                            <div className="flex items-center gap-3">
                              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#070709] text-[11px] font-bold text-white tabular-nums">
                                {idx + 1}
                              </span>
                              <div>
                                <p className="font-semibold">{ex.name}</p>
                                {ex.notes && <p className="text-xs text-[#6E6A68]">{ex.notes}</p>}
                              </div>
                            </div>
                            <span className="rounded bg-white px-2.5 py-1 text-xs font-bold tabular-nums">{ex.sets} × {ex.reps}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {tab === 'diet' && hub && (
            <div className="space-y-4">
              {hub.activeDiets.length === 0 ? (
                <div className="surface-card p-6 text-sm text-[#6E6A68]">No diet plan assigned yet.</div>
              ) : (
                hub.activeDiets.map((d) => (
                  <div key={d.id} className="surface-card p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="font-display text-2xl uppercase">{d.dietPlan.title}</h3>
                      {d.dietPlan.calories && (
                        <span className="rounded-full bg-[#C8102E]/10 px-3 py-1 text-xs font-bold text-[#C8102E] tabular-nums">
                          {d.dietPlan.calories} kcal
                        </span>
                      )}
                    </div>
                    <div className="space-y-2.5">
                      {d.dietPlan.meals.map((meal, idx) => (
                        <div key={idx} className="rounded-md bg-[#F4F2F0] p-3.5">
                          <p className="text-[11px] font-bold uppercase text-[#C8102E]">{meal.time} · {meal.label}</p>
                          <p className="mt-1 text-sm font-medium">{meal.items}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'progress' && hub && (
            <div className="grid gap-6 lg:grid-cols-2">
              <form
                onSubmit={(e: FormEvent) => {
                  e.preventDefault();
                  void runAction(async () => {
                    await apiFetch('/api/member/measurements', {
                      method: 'POST',
                      body: JSON.stringify({
                        weightKg: Number(measureForm.weightKg),
                        ...(measureForm.waistCm ? { waistCm: Number(measureForm.waistCm) } : {}),
                      }),
                    });
                    setMeasureForm({ weightKg: '', waistCm: '' });
                    return 'Measurement logged.';
                  });
                }}
                className="surface-card p-6 space-y-4"
              >
                <h2 className="font-display text-2xl uppercase">Weight &amp; Trend</h2>
                {hub.measurements.length >= 2 && (
                  <div className="rounded-md bg-[#F4F2F0] p-4">
                    <WeightSparkline data={hub.measurements} />
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <input type="number" step="0.1" required aria-label="Weight in kg" placeholder="Weight (kg)" value={measureForm.weightKg} onChange={(e) => setMeasureForm({ ...measureForm, weightKg: e.target.value })} className="input-modern" />
                  <input type="number" step="0.1" aria-label="Waist in cm" placeholder="Waist (cm)" value={measureForm.waistCm} onChange={(e) => setMeasureForm({ ...measureForm, waistCm: e.target.value })} className="input-modern" />
                </div>
                <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-md bg-[#070709] text-xs font-bold text-white uppercase">Save Measurement</button>
              </form>

              <form
                onSubmit={(e: FormEvent) => {
                  e.preventDefault();
                  void runAction(async () => {
                    await apiFetch('/api/member/prs', { method: 'POST', body: JSON.stringify(prForm) });
                    setPrForm({ exercise: '', valueLabel: '' });
                    return 'Personal Record saved! +30 points.';
                  });
                }}
                className="surface-card p-6 space-y-4"
              >
                <h2 className="font-display text-2xl uppercase">Personal Records (+30 pts)</h2>
                <div className="grid grid-cols-2 gap-3">
                  <input type="text" required aria-label="Exercise" placeholder="Exercise (e.g. Squat)" value={prForm.exercise} onChange={(e) => setPrForm({ ...prForm, exercise: e.target.value })} className="input-modern" />
                  <input type="text" required aria-label="Record" placeholder="100 kg x 5" value={prForm.valueLabel} onChange={(e) => setPrForm({ ...prForm, valueLabel: e.target.value })} className="input-modern" />
                </div>
                <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-md bg-[#C8102E] text-xs font-bold text-white uppercase">Record PR</button>
                <div className="space-y-2 pt-2">
                  {hub.prs.map((p) => (
                    <div key={p.id} className="flex justify-between rounded bg-[#F4F2F0] px-3 py-2 text-xs">
                      <span className="font-semibold">{p.exercise}</span>
                      <span className="font-bold tabular-nums">{p.valueLabel}</span>
                    </div>
                  ))}
                </div>
              </form>
            </div>
          )}

          {tab === 'challenges' && gamification && (
            <div className="space-y-6">
              <div className="surface-card p-6">
                <h2 className="font-display text-2xl uppercase">Badges ({gamification.badges.length})</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {gamification.badges.length === 0 ? (
                    <p className="text-xs text-[#6E6A68]">Complete workouts, streaks, or PRs to unlock badges.</p>
                  ) : (
                    gamification.badges.map((b) => (
                      <span key={b.id} className="rounded-full border border-[#C8102E]/30 bg-[#C8102E]/10 px-3.5 py-1.5 text-xs font-bold text-[#8E0B1F]">
                        {b.title}
                      </span>
                    ))
                  )}
                </div>
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <section className="surface-card p-6 space-y-3">
                  <h2 className="font-display text-2xl uppercase">Active Challenges</h2>
                  {gamification.challenges.map((c) => (
                    <div key={c.id} className="flex items-center justify-between gap-3 rounded-md bg-[#F4F2F0] p-4">
                      <div>
                        <p className="text-sm font-bold">{c.title}</p>
                        <p className="text-xs text-[#6E6A68]">{c.description} · +{c.pointsReward} pts</p>
                      </div>
                      <button
                        type="button"
                        disabled={c.joined || submitting}
                        onClick={() =>
                          void runAction(async () => {
                            await apiFetch(`/api/gamification/challenges/${c.id}/join`, { method: 'POST' });
                            return `Joined "${c.title}"!`;
                          })
                        }
                        className={`min-h-[38px] shrink-0 rounded-md px-3.5 text-xs font-bold uppercase ${
                          c.joined ? 'bg-emerald-100 text-emerald-900' : 'bg-[#C8102E] text-white'
                        }`}
                      >
                        {c.completed ? 'Done' : c.joined ? 'Joined' : 'Join'}
                      </button>
                    </div>
                  ))}
                </section>

                <section className="surface-card p-6">
                  <h2 className="font-display text-2xl uppercase">Weekly Leaderboard</h2>
                  <div className="mt-3 space-y-2">
                    {gamification.weeklyLeaderboard.map((row, idx) => (
                      <div key={row.memberId} className="flex items-center justify-between rounded-md bg-[#F4F2F0] px-4 py-2.5 text-sm">
                        <span className="flex items-center gap-3">
                          <span className={`font-display text-lg tabular-nums ${idx === 0 ? 'text-[#C8102E]' : 'text-[#6E6A68]'}`}>
                            #{idx + 1}
                          </span>
                          <span className="font-semibold">{row.name}</span>
                        </span>
                        <span className="font-bold tabular-nums">{row.points} pts</span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          )}

          {tab === 'profile' && (
            <form
              onSubmit={(e: FormEvent) => {
                e.preventDefault();
                void runAction(async () => {
                  await apiFetch('/api/member/profile', {
                    method: 'PATCH',
                    body: JSON.stringify({
                      ...(profileForm.heightCm ? { heightCm: Number(profileForm.heightCm) } : {}),
                      ...(profileForm.currentWeightKg ? { currentWeightKg: Number(profileForm.currentWeightKg) } : {}),
                      ...(profileForm.targetWeightKg ? { targetWeightKg: Number(profileForm.targetWeightKg) } : {}),
                      fitnessGoal: profileForm.fitnessGoal,
                      leaderboardOptIn: profileForm.leaderboardOptIn,
                      whatsappOptIn: profileForm.whatsappOptIn,
                    }),
                  });
                  return 'Fitness profile updated.';
                });
              }}
              className="surface-card max-w-xl p-6 space-y-4"
            >
              <h2 className="font-display text-2xl uppercase">Fitness Profile &amp; Privacy</h2>
              <div>
                <label className="block text-xs font-semibold uppercase text-[#6E6A68]">Fitness Goal</label>
                <select value={profileForm.fitnessGoal} onChange={(e) => setProfileForm({ ...profileForm, fitnessGoal: e.target.value })} className="input-modern mt-1">
                  {GOALS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#6E6A68]">Height (cm)</label>
                  <input type="number" value={profileForm.heightCm} onChange={(e) => setProfileForm({ ...profileForm, heightCm: e.target.value })} className="input-modern mt-1" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#6E6A68]">Current (kg)</label>
                  <input type="number" step="0.1" value={profileForm.currentWeightKg} onChange={(e) => setProfileForm({ ...profileForm, currentWeightKg: e.target.value })} className="input-modern mt-1" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#6E6A68]">Target (kg)</label>
                  <input type="number" step="0.1" value={profileForm.targetWeightKg} onChange={(e) => setProfileForm({ ...profileForm, targetWeightKg: e.target.value })} className="input-modern mt-1" />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-semibold">
                <input type="checkbox" checked={profileForm.leaderboardOptIn} onChange={(e) => setProfileForm({ ...profileForm, leaderboardOptIn: e.target.checked })} />
                Show my name on the gym leaderboard
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold">
                <input type="checkbox" checked={profileForm.whatsappOptIn} onChange={(e) => setProfileForm({ ...profileForm, whatsappOptIn: e.target.checked })} />
                Allow WhatsApp reminders from my gym
              </label>
              <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-md bg-[#C8102E] text-xs font-bold text-white uppercase">Save Profile</button>
            </form>
          )}
        </>
      )}
    </DashboardShell>
  );
}
