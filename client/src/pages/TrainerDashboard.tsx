import { FormEvent, useEffect, useState } from 'react';
import { Calendar, Dumbbell, FileText, LogOut, QrCode, Users, Utensils } from 'lucide-react';
import { apiFetch, AuthUser } from '../lib/api';
import { DeskQrPanel } from '../components/DeskQrPanel';

type TrainerTab = 'dashboard' | 'members' | 'workouts' | 'diets' | 'sessions' | 'qr';

interface AssignedMember {
  id: string;
  name: string;
  phone: string;
  latestMembership: { planName: string; endDateIst: string } | null;
  lastVisitIst: string | null;
}

interface WorkoutPlanRow {
  id: string;
  title: string;
  goal: string | null;
  exercises: { name: string; sets: number; reps: string; restSec: number }[];
  assignments: { member: { id: string; name: string } }[];
}

interface DietPlanRow {
  id: string;
  title: string;
  calories: number | null;
  meals: { time: string; label: string; items: string }[];
  assignments: { member: { id: string; name: string } }[];
}

interface PtSessionRow {
  id: string;
  scheduledAt: string;
  status: 'SCHEDULED' | 'COMPLETED' | 'MISSED' | 'CANCELLED';
  notes: string | null;
  member: { id: string; name: string; ptBalance: number };
}

interface MemberProgress {
  id: string;
  name: string;
  heightCm: number | null;
  currentWeightKg: number | null;
  targetWeightKg: number | null;
  fitnessGoal: string | null;
  ptBalance: number;
  measurements: { id: string; istDate: string; weightKg: number; waistCm: number | null }[];
  personalRecords: { id: string; exercise: string; valueLabel: string; istDate: string }[];
  workoutLogs: { id: string; istDate: string; assignment: { workoutPlan: { title: string } } }[];
  notesForMember: { id: string; body: string; createdAt: string }[];
}

export function TrainerDashboard({ user, onLogout }: { user: AuthUser; onLogout: () => void }) {
  const [tab, setTab] = useState<TrainerTab>('dashboard');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [members, setMembers] = useState<AssignedMember[]>([]);
  const [workouts, setWorkouts] = useState<WorkoutPlanRow[]>([]);
  const [diets, setDiets] = useState<DietPlanRow[]>([]);
  const [sessions, setSessions] = useState<PtSessionRow[]>([]);
  const [selectedProgress, setSelectedProgress] = useState<MemberProgress | null>(null);

  // Forms
  const [noteBody, setNoteBody] = useState('');
  const [newWorkout, setNewWorkout] = useState({ title: '', goal: 'Strength', exerciseName: '', sets: '4', reps: '10' });
  const [assignWorkout, setAssignWorkout] = useState<{ planId: string; memberIds: string[] }>({ planId: '', memberIds: [] });
  const [newDiet, setNewDiet] = useState({ title: '', calories: '2200', mealTime: '08:00 AM', mealLabel: 'Breakfast', mealItems: '' });
  const [assignDiet, setAssignDiet] = useState<{ planId: string; memberIds: string[] }>({ planId: '', memberIds: [] });
  const [newSession, setNewSession] = useState({ memberId: '', scheduledAt: '', notes: '' });

  async function loadAll() {
    const [mRes, wRes, dRes, sRes] = await Promise.all([
      apiFetch<{ members: AssignedMember[] }>('/api/members'),
      apiFetch<{ plans: WorkoutPlanRow[] }>('/api/coaching/workouts'),
      apiFetch<{ plans: DietPlanRow[] }>('/api/coaching/diets'),
      apiFetch<{ sessions: PtSessionRow[] }>('/api/coaching/sessions'),
    ]);
    setMembers(mRes.members);
    setWorkouts(wRes.plans);
    setDiets(dRes.plans);
    setSessions(sRes.sessions);
  }

  useEffect(() => {
    setLoading(true);
    void loadAll()
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load trainer workspace'))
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

  async function openProgress(memberId: string) {
    try {
      const res = await apiFetch<{ member: MemberProgress }>(`/api/coaching/member-progress/${memberId}`);
      setSelectedProgress(res.member);
      setTab('members');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load member progress');
    }
  }

  const navItems: { id: TrainerTab; label: string; icon: typeof Users }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: FileText },
    { id: 'members', label: 'My Members', icon: Users },
    { id: 'workouts', label: 'Workout Plans', icon: Dumbbell },
    { id: 'diets', label: 'Diet Plans', icon: Utensils },
    { id: 'sessions', label: 'PT Sessions', icon: Calendar },
    { id: 'qr', label: 'Desk QR', icon: QrCode },
  ];

  return (
    <div className="min-h-screen bg-[#F4F2F0] text-[#000000]">
      <header className="border-b border-black/10 bg-[#FFFFFF]">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <div className="flex items-center gap-3">
            <span className="inline-block h-5 w-1.5 bg-[#C8102E]" aria-hidden="true" />
            <div>
              <span className="font-display text-2xl tracking-wider uppercase">{user.gymName}</span>
              <span className="ml-2.5 rounded-[2px] bg-[#F4F2F0] px-2 py-0.5 text-[11px] font-bold tracking-wider text-[#6E6A68] uppercase">
                TRAINER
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
        <nav className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-5 sm:px-8" aria-label="Trainer sections">
          {navItems.map((n) => {
            const Icon = n.icon;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => setTab(n.id)}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 text-xs font-bold tracking-wider uppercase ${
                  tab === n.id ? 'border-[#C8102E] text-[#000000]' : 'border-transparent text-[#6E6A68] hover:text-[#000000]'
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
        {error && <div role="alert" className="rounded-[2px] border border-[#C8102E] bg-[#C8102E]/10 px-4 py-3 text-sm text-[#8E0B1F]">{error}</div>}
        {notice && <div className="rounded-[2px] border border-emerald-700 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{notice}</div>}

        {loading ? (
          <div className="rounded-[2px] border border-black/10 bg-white p-8 text-center text-sm text-[#6E6A68]">Loading coaching workspace...</div>
        ) : (
          <>
            {tab === 'dashboard' && (
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="rounded-[2px] border border-black/10 bg-white p-5">
                  <p className="text-xs font-semibold tracking-wider text-[#6E6A68] uppercase">Assigned Members</p>
                  <p className="font-display mt-2 text-4xl tabular-nums">{members.length}</p>
                </div>
                <div className="rounded-[2px] border border-black/10 bg-white p-5">
                  <p className="text-xs font-semibold tracking-wider text-[#6E6A68] uppercase">Workout / Diet Plans</p>
                  <p className="font-display mt-2 text-4xl tabular-nums">{workouts.length} / {diets.length}</p>
                </div>
                <div className="rounded-[2px] border border-black/10 bg-white p-5">
                  <p className="text-xs font-semibold tracking-wider text-[#6E6A68] uppercase">Scheduled PT Sessions</p>
                  <p className="font-display mt-2 text-4xl text-[#C8102E] tabular-nums">
                    {sessions.filter((s) => s.status === 'SCHEDULED').length}
                  </p>
                </div>
              </div>
            )}

            {tab === 'members' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="rounded-[2px] border border-black/10 bg-white p-5 lg:col-span-5">
                  <h2 className="font-display text-2xl uppercase">Assigned Members ({members.length})</h2>
                  <div className="mt-4 divide-y divide-black/10">
                    {members.map((m) => (
                      <div key={m.id} className="flex items-center justify-between py-3">
                        <div>
                          <p className="font-semibold">{m.name}</p>
                          <p className="text-xs text-[#6E6A68] tabular-nums">{m.phone} · Last visit: {m.lastVisitIst || 'Never'}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void openProgress(m.id)}
                          className="min-h-[38px] rounded-[2px] border border-black/20 px-3 text-xs font-semibold hover:border-black"
                        >
                          View Profile
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-[2px] border border-black/10 bg-white p-5 lg:col-span-7">
                  {!selectedProgress ? (
                    <p className="text-sm text-[#6E6A68]">Select an assigned member to view their fitness profile, progress, and coaching notes.</p>
                  ) : (
                    <div className="space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-black/10 pb-3">
                        <div>
                          <h3 className="font-display text-2xl uppercase">{selectedProgress.name}</h3>
                          <p className="text-xs text-[#6E6A68]">
                            Goal: {selectedProgress.fitnessGoal || 'Not set'} · Weight: {selectedProgress.currentWeightKg ?? '—'} kg → Target: {selectedProgress.targetWeightKg ?? '—'} kg
                          </p>
                        </div>
                        <span className="rounded-[2px] bg-[#C8102E]/10 px-2.5 py-1 text-xs font-bold text-[#C8102E] tabular-nums">
                          PT Balance: {selectedProgress.ptBalance}
                        </span>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <h4 className="text-xs font-bold uppercase text-[#6E6A68]">Recent Workouts ({selectedProgress.workoutLogs.length})</h4>
                          <ul className="mt-2 space-y-1 text-xs">
                            {selectedProgress.workoutLogs.slice(0, 5).map((l) => (
                              <li key={l.id} className="tabular-nums">{l.istDate} — {l.assignment.workoutPlan.title}</li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <h4 className="text-xs font-bold uppercase text-[#6E6A68]">Personal Records</h4>
                          <ul className="mt-2 space-y-1 text-xs">
                            {selectedProgress.personalRecords.slice(0, 5).map((p) => (
                              <li key={p.id}>{p.exercise}: <strong>{p.valueLabel}</strong></li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <form
                        onSubmit={(e: FormEvent) => {
                          e.preventDefault();
                          void runAction(async () => {
                            await apiFetch(`/api/members/${selectedProgress.id}/notes`, {
                              method: 'POST',
                              body: JSON.stringify({ body: noteBody }),
                            });
                            setNoteBody('');
                            await openProgress(selectedProgress.id);
                          }, 'Coaching note saved.');
                        }}
                        className="space-y-2 border-t border-black/10 pt-4"
                      >
                        <textarea rows={2} required aria-label="Coaching note" placeholder="Add coaching note..." value={noteBody} onChange={(e) => setNoteBody(e.target.value)} className="w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] p-2.5 text-sm" />
                        <button type="submit" disabled={submitting} className="min-h-[40px] rounded-[2px] bg-black px-4 text-xs font-bold text-white uppercase">
                          Save Coaching Note
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === 'workouts' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-7">
                  {workouts.map((w) => (
                    <div key={w.id} className="rounded-[2px] border border-black/10 bg-white p-5">
                      <h3 className="font-display text-2xl uppercase">{w.title}</h3>
                      <p className="text-xs text-[#6E6A68]">Goal: {w.goal} · Active on {w.assignments.length} member(s)</p>
                      <ul className="mt-3 space-y-1 text-xs">
                        {w.exercises.map((ex, i) => (
                          <li key={i}>{ex.name} — {ex.sets} × {ex.reps}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>

                <div className="space-y-6 lg:col-span-5">
                  <form
                    onSubmit={(e: FormEvent) => {
                      e.preventDefault();
                      void runAction(async () => {
                        await apiFetch('/api/coaching/workouts', {
                          method: 'POST',
                          body: JSON.stringify({
                            title: newWorkout.title,
                            goal: newWorkout.goal,
                            exercises: [{ name: newWorkout.exerciseName, sets: Number(newWorkout.sets), reps: newWorkout.reps, restSec: 60 }],
                          }),
                        });
                        setNewWorkout({ title: '', goal: 'Strength', exerciseName: '', sets: '4', reps: '10' });
                      }, 'Workout plan created.');
                    }}
                    className="rounded-[2px] border border-black/10 bg-white p-5 space-y-3"
                  >
                    <h3 className="font-display text-xl uppercase">Create Workout Plan</h3>
                    <input type="text" required aria-label="Workout title" placeholder="Plan title (e.g. Push Day A)" value={newWorkout.title} onChange={(e) => setNewWorkout({ ...newWorkout, title: e.target.value })} className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                    <input type="text" required aria-label="Primary exercise" placeholder="Exercise (e.g. Incline Dumbbell Press)" value={newWorkout.exerciseName} onChange={(e) => setNewWorkout({ ...newWorkout, exerciseName: e.target.value })} className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                    <div className="grid grid-cols-2 gap-3">
                      <input type="number" required aria-label="Sets" placeholder="Sets" value={newWorkout.sets} onChange={(e) => setNewWorkout({ ...newWorkout, sets: e.target.value })} className="min-h-[42px] rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                      <input type="text" required aria-label="Reps" placeholder="Reps (e.g. 8-12)" value={newWorkout.reps} onChange={(e) => setNewWorkout({ ...newWorkout, reps: e.target.value })} className="min-h-[42px] rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                    </div>
                    <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-[2px] bg-black text-xs font-bold text-white uppercase">Create Plan</button>
                  </form>

                  <form
                    onSubmit={(e: FormEvent) => {
                      e.preventDefault();
                      void runAction(async () => {
                        await apiFetch('/api/coaching/workouts/assign', { method: 'POST', body: JSON.stringify(assignWorkout) });
                        setAssignWorkout({ planId: '', memberIds: [] });
                      }, 'Workout plan assigned (history preserved).');
                    }}
                    className="rounded-[2px] border border-black/10 bg-white p-5 space-y-3"
                  >
                    <h3 className="font-display text-xl uppercase">Assign to Members</h3>
                    <select required aria-label="Workout plan" value={assignWorkout.planId} onChange={(e) => setAssignWorkout({ ...assignWorkout, planId: e.target.value })} className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm">
                      <option value="">Select workout plan...</option>
                      {workouts.map((w) => <option key={w.id} value={w.id}>{w.title}</option>)}
                    </select>
                    <div className="space-y-1.5 max-h-40 overflow-y-auto border border-black/10 p-2 rounded-[2px]">
                      {members.map((m) => (
                        <label key={m.id} className="flex items-center gap-2 text-xs">
                          <input
                            type="checkbox"
                            checked={assignWorkout.memberIds.includes(m.id)}
                            onChange={(e) =>
                              setAssignWorkout((p) => ({
                                ...p,
                                memberIds: e.target.checked ? [...p.memberIds, m.id] : p.memberIds.filter((id) => id !== m.id),
                              }))
                            }
                          />
                          {m.name}
                        </label>
                      ))}
                    </div>
                    <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-[2px] bg-[#C8102E] text-xs font-bold text-white uppercase">Assign Plan</button>
                  </form>
                </div>
              </div>
            )}

            {tab === 'diets' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-7">
                  {diets.map((d) => (
                    <div key={d.id} className="rounded-[2px] border border-black/10 bg-white p-5">
                      <h3 className="font-display text-2xl uppercase">{d.title}</h3>
                      <p className="text-xs text-[#6E6A68]">{d.calories ? `${d.calories} kcal · ` : ''}Active on {d.assignments.length} member(s)</p>
                      <ul className="mt-3 space-y-1 text-xs">
                        {d.meals.map((m, i) => <li key={i}><strong>{m.time} ({m.label}):</strong> {m.items}</li>)}
                      </ul>
                    </div>
                  ))}
                </div>
                <div className="space-y-6 lg:col-span-5">
                  <form
                    onSubmit={(e: FormEvent) => {
                      e.preventDefault();
                      void runAction(async () => {
                        await apiFetch('/api/coaching/diets', {
                          method: 'POST',
                          body: JSON.stringify({
                            title: newDiet.title,
                            calories: Number(newDiet.calories),
                            meals: [{ time: newDiet.mealTime, label: newDiet.mealLabel, items: newDiet.mealItems }],
                          }),
                        });
                        setNewDiet({ title: '', calories: '2200', mealTime: '08:00 AM', mealLabel: 'Breakfast', mealItems: '' });
                      }, 'Diet plan created.');
                    }}
                    className="rounded-[2px] border border-black/10 bg-white p-5 space-y-3"
                  >
                    <h3 className="font-display text-xl uppercase">Create Diet Plan</h3>
                    <input type="text" required aria-label="Diet title" placeholder="Diet title" value={newDiet.title} onChange={(e) => setNewDiet({ ...newDiet, title: e.target.value })} className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                    <input type="number" aria-label="Daily calories" placeholder="Calories" value={newDiet.calories} onChange={(e) => setNewDiet({ ...newDiet, calories: e.target.value })} className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                    <input type="text" required aria-label="Meal items" placeholder="Sample meal (e.g. 4 Egg Whites + Oats)" value={newDiet.mealItems} onChange={(e) => setNewDiet({ ...newDiet, mealItems: e.target.value })} className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                    <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-[2px] bg-black text-xs font-bold text-white uppercase">Create Diet</button>
                  </form>

                  <form
                    onSubmit={(e: FormEvent) => {
                      e.preventDefault();
                      void runAction(async () => {
                        await apiFetch('/api/coaching/diets/assign', { method: 'POST', body: JSON.stringify(assignDiet) });
                        setAssignDiet({ planId: '', memberIds: [] });
                      }, 'Diet plan assigned.');
                    }}
                    className="rounded-[2px] border border-black/10 bg-white p-5 space-y-3"
                  >
                    <h3 className="font-display text-xl uppercase">Assign Diet</h3>
                    <select required aria-label="Diet plan" value={assignDiet.planId} onChange={(e) => setAssignDiet({ ...assignDiet, planId: e.target.value })} className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm">
                      <option value="">Select diet plan...</option>
                      {diets.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
                    </select>
                    <div className="space-y-1.5 max-h-36 overflow-y-auto border border-black/10 p-2 rounded-[2px]">
                      {members.map((m) => (
                        <label key={m.id} className="flex items-center gap-2 text-xs">
                          <input
                            type="checkbox"
                            checked={assignDiet.memberIds.includes(m.id)}
                            onChange={(e) =>
                              setAssignDiet((p) => ({
                                ...p,
                                memberIds: e.target.checked ? [...p.memberIds, m.id] : p.memberIds.filter((id) => id !== m.id),
                              }))
                            }
                          />
                          {m.name}
                        </label>
                      ))}
                    </div>
                    <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-[2px] bg-[#C8102E] text-xs font-bold text-white uppercase">Assign Diet</button>
                  </form>
                </div>
              </div>
            )}

            {tab === 'sessions' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="rounded-[2px] border border-black/10 bg-white p-5 lg:col-span-7">
                  <h2 className="font-display text-2xl uppercase">PT Sessions ({sessions.length})</h2>
                  <div className="mt-4 divide-y divide-black/10">
                    {sessions.map((s) => (
                      <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                        <div>
                          <p className="font-semibold">{s.member.name} <span className="text-xs text-[#6E6A68]">(PT bal: {s.member.ptBalance})</span></p>
                          <p className="text-xs text-[#6E6A68] tabular-nums">{new Date(s.scheduledAt).toLocaleString()} · {s.status}</p>
                        </div>
                        {s.status === 'SCHEDULED' && (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                void runAction(async () => {
                                  await apiFetch(`/api/coaching/sessions/${s.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'COMPLETED' }) });
                                }, 'Session completed (PT balance updated).')
                              }
                              className="min-h-[36px] rounded-[2px] bg-emerald-700 px-3 text-xs font-bold text-white uppercase"
                            >
                              Complete
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void runAction(async () => {
                                  await apiFetch(`/api/coaching/sessions/${s.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'MISSED' }) });
                                }, 'Session marked missed.')
                              }
                              className="min-h-[36px] rounded-[2px] border border-black/20 px-3 text-xs font-semibold uppercase"
                            >
                              Missed
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <form
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    void runAction(async () => {
                      await apiFetch('/api/coaching/sessions', { method: 'POST', body: JSON.stringify(newSession) });
                      setNewSession({ memberId: '', scheduledAt: '', notes: '' });
                    }, 'PT session scheduled.');
                  }}
                  className="rounded-[2px] border border-black/10 bg-white p-5 space-y-3 lg:col-span-5 h-fit"
                >
                  <h3 className="font-display text-xl uppercase">Schedule PT Session</h3>
                  <select required aria-label="Member" value={newSession.memberId} onChange={(e) => setNewSession({ ...newSession, memberId: e.target.value })} className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm">
                    <option value="">Select member...</option>
                    {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                  <input type="datetime-local" required aria-label="Date and time" value={newSession.scheduledAt} onChange={(e) => setNewSession({ ...newSession, scheduledAt: e.target.value })} className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                  <input type="text" aria-label="Session focus" placeholder="Focus notes" value={newSession.notes} onChange={(e) => setNewSession({ ...newSession, notes: e.target.value })} className="min-h-[42px] w-full rounded-[2px] border border-black/15 bg-[#F4F2F0] px-3 text-sm" />
                  <button type="submit" disabled={submitting} className="min-h-[44px] w-full rounded-[2px] bg-[#C8102E] text-xs font-bold text-white uppercase">Schedule</button>
                </form>
              </div>
            )}

            {tab === 'qr' && <DeskQrPanel />}
          </>
        )}
      </main>
    </div>
  );
}
