import { FormEvent, useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Dumbbell,
  Flame,
  Home,
  LogOut,
  QrCode,
  TrendingUp,
  Trophy,
  User as UserIcon,
  Utensils,
} from 'lucide-react';
import { apiFetch, AuthUser } from '../lib/api';

type MemberTab = 'home' | 'workout' | 'diet' | 'progress' | 'challenges' | 'profile';

interface CheckinResponse {
  todayIst: string;
  checkedInToday: boolean;
  streakDays: number;
  latestMembership: { planName: string; endDateIst: string; active: boolean } | null;
  recentAttendance: { id: string; istDate: string }[];
}

interface MemberHubResponse {
  todayIst: string;
  profile: {
    id: string;
    name: string;
    phone: string;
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
  badges: { id: string; code: string; title: string; earnedAt: string }[];
  challenges: {
    id: string;
    title: string;
    description: string;
    durationDays: number;
    targetCount: number;
    pointsReward: number;
    joined: boolean;
    completed: boolean;
    participantsCount: number;
  }[];
  weeklyLeaderboard: { memberId: string; name: string; points: number }[];
  monthlyLeaderboard: { memberId: string; name: string; points: number }[];
}

interface NotificationRow {
  id: string;
  title: string;
  body: string;
  category: string;
}

const GOALS = [
  { value: 'WEIGHT_GAIN', label: 'Weight Gain' },
  { value: 'WEIGHT_LOSS', label: 'Weight Loss' },
  { value: 'MUSCLE_BUILDING', label: 'Muscle Building' },
  { value: 'STRENGTH_DEVELOPMENT', label: 'Strength Development' },
  { value: 'GENERAL_FITNESS', label: 'General Fitness' },
  { value: 'ENDURANCE_IMPROVEMENT', label: 'Endurance Improvement' },
];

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

  const navItems: { id: MemberTab; label: string; icon: typeof Home }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'workout', label: 'Workout', icon: Dumbbell },
    { id: 'diet', label: 'Diet', icon: Utensils },
    { id: 'progress', label: 'Progress', icon: TrendingUp },
    { id: 'challenges', label: 'Ranks', icon: Trophy },
    { id: 'profile', label: 'Profile', icon: UserIcon },
  ];

  return (
    <div className="min-h-screen bg-[#F4F2F0] pb-20 text-[#000000]">
      <header className="border-b border-black/10 bg-[#FFFFFF]">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3 px-4 py-3.5">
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

      <main className="mx-auto max-w-2xl space-y-5 px-4 py-5">
        {feedback && (
          <div
            role="alert"
            className={`rounded-[2px] border px-4 py-3 text-xs font-semibold ${
              feedback.type === 'ok' ? 'border-emerald-600 bg-emerald-50 text-emerald-900' : 'border-[#C8102E] bg-[#C8102E]/10 text-[#8E0B1F]'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {loading ? (
          <div className="rounded-[2px] border border-black/10 bg-white p-6 text-sm text-[#6E6A68]">
            Loading your training hub...
          </div>
        ) : loadError ? (
          <div role="alert" className="rounded-[2px] border border-[#C8102E] bg-[#C8102E]/10 p-6 space-y-3">
            <p className="text-sm font-medium text-[#8E0B1F]">{loadError}</p>
            <button type="button" onClick={() => void loadAll()} className="min-h-[44px] rounded-[2px] bg-[#C8102E] px-4 text-xs font-bold text-white uppercase">
              Retry
            </button>
          </div>
        ) : (
          <>
            {/* HOME */}
            {tab === 'home' && (
              <div className="space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-[2px] border border-black/10 bg-white p-4">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#6E6A68]">
                      <Flame className="h-3.5 w-3.5 text-[#C8102E]" aria-hidden="true" />
                      Streak
                    </div>
                    <p className="font-display mt-1.5 text-3xl text-[#C8102E] tabular-nums">{checkin?.streakDays ?? 0}d</p>
                  </div>
                  <div className="rounded-[2px] border border-black/10 bg-white p-4">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-[#6E6A68]">
                      <Award className="h-3.5 w-3.5 text-black" aria-hidden="true" />
                      Points
                    </div>
                    <p className="font-display mt-1.5 text-3xl tabular-nums">{gamification?.myPoints ?? 0}</p>
                    <p className="text-[11px] text-[#6E6A68]">{gamification?.level}</p>
                  </div>
                  <div className="rounded-[2px] border border-black/10 bg-white p-4">
                    <p className="text-[11px] font-bold uppercase text-[#6E6A68]">Plan</p>
                    <p className="mt-1.5 text-xs font-bold tabular-nums">{checkin?.latestMembership?.endDateIst || 'None'}</p>
                    <p className="text-[11px] text-[#6E6A68]">{checkin?.latestMembership?.active ? 'Active' : 'Expired'}</p>
                  </div>
                </div>

                {/* Desk QR Check-In */}
                <section className="rounded-[2px] border border-black/10 bg-white p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <QrCode className="h-5 w-5 text-[#C8102E]" aria-hidden="true" />
                      <h2 className="font-display text-2xl uppercase">QR Check-In</h2>
                    </div>
                    {checkin?.checkedInToday && (
                      <span className="inline-flex items-center gap-1 rounded-[2px] bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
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
                    className="mt-4 flex gap-2"
                  >
                    <input
                      type="text"
                      aria-label="Desk QR token"
                      value={qrToken}
                      onChange={(e) => setQrToken(e.target.value)}
                      placeholder="Paste desk QR token"
                      className="min-h-[44px] flex-1 rounded-[2px] border border-black/20 bg-[#F4F2F0] px-3 text-sm"
                    />
                    <button type="submit" disabled={submitting || !qrToken.trim()} className="min-h-[44px] rounded-[2px] bg-[#C8102E] px-5 text-xs font-bold text-white uppercase disabled:opacity-50">
                      Check In
                    </button>
                  </form>
                </section>

                {/* Announcements & Notifications */}
                {notifications.length > 0 && (
                  <section className="rounded-[2px] border border-black/10 bg-white p-5">
                    <h3 className="font-display text-xl uppercase">Updates &amp; Announcements</h3>
                    <div className="mt-3 space-y-2.5">
                      {notifications.slice(0, 4).map((n) => (
                        <div key={n.id} className="border-l-2 border-[#C8102E] pl-3">
                          <p className="text-xs font-bold uppercase">{n.title}</p>
                          <p className="text-xs text-[#6E6A68]">{n.body}</p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </div>
            )}

            {/* WORKOUT */}
            {tab === 'workout' && hub && (
              <div className="space-y-4">
                <h2 className="font-display text-2xl uppercase">My Assigned Workouts</h2>
                {hub.activeWorkouts.length === 0 ? (
                  <div className="rounded-[2px] border border-black/10 bg-white p-6 text-sm text-[#6E6A68]">
                    No workout plan assigned yet. Ask your coach to assign one.
                  </div>
                ) : (
                  hub.activeWorkouts.map((a) => {
                    const done = hub.completedTodayIds.includes(a.id);
                    return (
                      <div key={a.id} className="rounded-[2px] border border-black/10 bg-white p-5 space-y-4">
                        <div className="flex items-start justify-between gap-3">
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
                            className={`min-h-[42px] rounded-[2px] px-4 text-xs font-bold uppercase ${
                              done ? 'bg-emerald-100 text-emerald-900' : 'bg-[#C8102E] text-white hover:bg-[#8E0B1F]'
                            }`}
                          >
                            {done ? 'Completed Today' : 'Mark Complete (+25 pts)'}
                          </button>
                        </div>
                        <div className="divide-y divide-black/10">
                          {a.workoutPlan.exercises.map((ex, idx) => (
                            <div key={idx} className="flex items-center justify-between py-2.5 text-sm">
                              <div>
                                <p className="font-semibold">{ex.name}</p>
                                {ex.notes && <p className="text-xs text-[#6E6A68]">{ex.notes}</p>}
                              </div>
                              <span className="font-semibold tabular-nums text-xs">
                                {ex.sets} × {ex.reps}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* DIET */}
            {tab === 'diet' && hub && (
              <div className="space-y-4">
                <h2 className="font-display text-2xl uppercase">My Diet Plan</h2>
                {hub.activeDiets.length === 0 ? (
                  <div className="rounded-[2px] border border-black/10 bg-white p-6 text-sm text-[#6E6A68]">
                    No diet plan assigned yet.
                  </div>
                ) : (
                  hub.activeDiets.map((d) => (
                    <div key={d.id} className="rounded-[2px] border border-black/10 bg-white p-5 space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-2xl uppercase">{d.dietPlan.title}</h3>
                        {d.dietPlan.calories && (
                          <span className="rounded-[2px] bg-[#F4F2F0] px-2.5 py-1 text-xs font-bold tabular-nums">
                            {d.dietPlan.calories} kcal
                          </span>
                        )}
                      </div>
                      <div className="divide-y divide-black/10">
                        {d.dietPlan.meals.map((meal, idx) => (
                          <div key={idx} className="py-2.5 text-sm">
                            <p className="text-xs font-bold uppercase text-[#C8102E]">{meal.time} · {meal.label}</p>
                            <p className="mt-0.5 text-[#000000]">{meal.items}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}

            {/* PROGRESS & PRs */}
            {tab === 'progress' && hub && (
              <div className="space-y-5">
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
                  className="rounded-[2px] border border-black/10 bg-white p-5 space-y-3"
                >
                  <h2 className="font-display text-2xl uppercase">Log Weight &amp; Measurements</h2>
                  <div className="grid grid-cols-2 gap-3">
                    <input type="number" step="0.1" required aria-label="Weight in kg" placeholder="Weight (kg)" value={measureForm.weightKg} onChange={(e) => setMeasureForm({ ...measureForm, weightKg: e.target.value })} className="min-h-[42px] rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                    <input type="number" step="0.1" aria-label="Waist in cm" placeholder="Waist (cm, optional)" value={measureForm.waistCm} onChange={(e) => setMeasureForm({ ...measureForm, waistCm: e.target.value })} className="min-h-[42px] rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                  </div>
                  <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-[2px] bg-black text-xs font-bold text-white uppercase">Save Measurement</button>

                  {hub.measurements.length > 0 && (
                    <div className="pt-3 border-t border-black/10 space-y-1.5">
                      <p className="text-xs font-bold uppercase text-[#6E6A68]">Weight History</p>
                      {hub.measurements.map((m) => (
                        <div key={m.id} className="flex justify-between text-xs tabular-nums">
                          <span>{m.istDate}</span>
                          <span className="font-semibold">{m.weightKg} kg {m.waistCm ? `· ${m.waistCm} cm waist` : ''}</span>
                        </div>
                      ))}
                    </div>
                  )}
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
                  className="rounded-[2px] border border-black/10 bg-white p-5 space-y-3"
                >
                  <h2 className="font-display text-2xl uppercase">Personal Records (+30 pts)</h2>
                  <div className="grid grid-cols-2 gap-3">
                    <input type="text" required aria-label="Exercise" placeholder="Exercise (e.g. Squat)" value={prForm.exercise} onChange={(e) => setPrForm({ ...prForm, exercise: e.target.value })} className="min-h-[42px] rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                    <input type="text" required aria-label="Best lift" placeholder="Record (e.g. 100 kg x 5)" value={prForm.valueLabel} onChange={(e) => setPrForm({ ...prForm, valueLabel: e.target.value })} className="min-h-[42px] rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                  </div>
                  <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-[2px] bg-[#C8102E] text-xs font-bold text-white uppercase">Record PR</button>

                  {hub.prs.length > 0 && (
                    <div className="pt-3 border-t border-black/10 space-y-1.5">
                      {hub.prs.map((p) => (
                        <div key={p.id} className="flex justify-between text-xs">
                          <span className="font-semibold">{p.exercise}</span>
                          <span className="tabular-nums">{p.valueLabel} ({p.istDate})</span>
                        </div>
                      ))}
                    </div>
                  )}
                </form>
              </div>
            )}

            {/* CHALLENGES, BADGES & LEADERBOARD */}
            {tab === 'challenges' && gamification && (
              <div className="space-y-5">
                <section className="rounded-[2px] border border-black/10 bg-white p-5">
                  <h2 className="font-display text-2xl uppercase">Badges Earned ({gamification.badges.length})</h2>
                  {gamification.badges.length === 0 ? (
                    <p className="mt-2 text-xs text-[#6E6A68]">Complete workouts, streaks, or PRs to unlock badges.</p>
                  ) : (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {gamification.badges.map((b) => (
                        <span key={b.id} className="rounded-[2px] border border-[#C8102E]/30 bg-[#C8102E]/10 px-3 py-1.5 text-xs font-bold text-[#8E0B1F]">
                          {b.title}
                        </span>
                      ))}
                    </div>
                  )}
                </section>

                <section className="rounded-[2px] border border-black/10 bg-white p-5 space-y-3">
                  <h2 className="font-display text-2xl uppercase">Gym Challenges</h2>
                  {gamification.challenges.map((c) => (
                    <div key={c.id} className="border border-black/10 rounded-[2px] p-4 flex items-center justify-between gap-3">
                      <div>
                        <p className="font-semibold text-sm">{c.title}</p>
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
                        className={`min-h-[38px] shrink-0 rounded-[2px] px-3.5 text-xs font-bold uppercase ${
                          c.joined ? 'bg-emerald-100 text-emerald-900' : 'bg-[#C8102E] text-white'
                        }`}
                      >
                        {c.completed ? 'Completed' : c.joined ? 'Joined' : 'Join'}
                      </button>
                    </div>
                  ))}
                </section>

                <section className="rounded-[2px] border border-black/10 bg-white p-5">
                  <h2 className="font-display text-2xl uppercase">Weekly Leaderboard</h2>
                  <div className="mt-3 divide-y divide-black/10">
                    {gamification.weeklyLeaderboard.map((row, idx) => (
                      <div key={row.memberId} className="flex items-center justify-between py-2.5 text-sm">
                        <span>
                          <strong className="mr-2 font-display text-lg text-[#C8102E] tabular-nums">#{idx + 1}</strong>
                          {row.name}
                        </span>
                        <span className="font-bold tabular-nums">{row.points} pts</span>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            )}

            {/* FITNESS PROFILE & PRIVACY */}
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
                className="rounded-[2px] border border-black/10 bg-white p-5 space-y-4"
              >
                <h2 className="font-display text-2xl uppercase">Fitness Profile &amp; Privacy</h2>
                <div>
                  <label className="block text-xs font-semibold uppercase text-[#6E6A68]">Fitness Goal</label>
                  <select value={profileForm.fitnessGoal} onChange={(e) => setProfileForm({ ...profileForm, fitnessGoal: e.target.value })} className="mt-1 min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm">
                    {GOALS.map((g) => <option key={g.value} value={g.value}>{g.label}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold uppercase text-[#6E6A68]">Height (cm)</label>
                    <input type="number" value={profileForm.heightCm} onChange={(e) => setProfileForm({ ...profileForm, heightCm: e.target.value })} className="mt-1 min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase text-[#6E6A68]">Current (kg)</label>
                    <input type="number" step="0.1" value={profileForm.currentWeightKg} onChange={(e) => setProfileForm({ ...profileForm, currentWeightKg: e.target.value })} className="mt-1 min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uppercase text-[#6E6A68]">Target (kg)</label>
                    <input type="number" step="0.1" value={profileForm.targetWeightKg} onChange={(e) => setProfileForm({ ...profileForm, targetWeightKg: e.target.value })} className="mt-1 min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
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
                <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-[2px] bg-[#C8102E] text-xs font-bold text-white uppercase">
                  Save Profile
                </button>
              </form>
            )}
          </>
        )}
      </main>

      {/* Bottom Mobile Navigation */}
      <nav className="fixed inset-x-0 bottom-0 border-t border-black/10 bg-[#FFFFFF]" aria-label="Member navigation">
        <div className="mx-auto grid max-w-2xl grid-cols-6">
          {navItems.map((n) => {
            const Icon = n.icon;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => setTab(n.id)}
                className={`flex min-h-[56px] flex-col items-center justify-center gap-1 text-[10px] font-bold uppercase ${
                  tab === n.id ? 'text-[#C8102E]' : 'text-[#6E6A68]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {n.label}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
