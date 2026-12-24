import { FormEvent, useState } from 'react';
import { ArrowRight, Check, QrCode, TrendingUp, Zap } from 'lucide-react';

interface DemoFormState {
  gymName: string;
  ownerName: string;
  phone: string;
  city: string;
}

export function LandingPage({ onNavigateLogin }: { onNavigateLogin?: () => void }) {
  const [form, setForm] = useState<DemoFormState>({
    gymName: '',
    ownerName: '',
    phone: '',
    city: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    if (!form.gymName.trim() || !form.ownerName.trim() || !form.phone.trim()) {
      setError('Please enter your gym name, your name, and a WhatsApp number.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/demo-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setSubmitted(true);
      } else {
        const data = await res.json().catch(() => null);
        setError(data?.error || 'Could not submit request. Please check your details.');
      }
    } catch {
      setError('Unable to reach server. Please try again shortly.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#070709] text-[#FFFFFF]">
      {/* Sticky Glass Header */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#070709]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-3.5 sm:px-8">
          <a href="#" className="flex items-center gap-3 focus-visible:outline-2 focus-visible:outline-[#C8102E]">
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-[#C8102E] font-display text-lg text-white">
              R
            </span>
            <span className="font-display text-2xl tracking-wider uppercase">RETAIN</span>
          </a>
          <div className="flex items-center gap-3">
            {onNavigateLogin && (
              <button
                type="button"
                onClick={onNavigateLogin}
                className="min-h-[42px] rounded-md border border-white/15 bg-white/5 px-4 text-xs font-semibold tracking-wider text-white uppercase transition-all hover:border-white/30 hover:bg-white/10"
              >
                Sign in
              </button>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* HERO — Modern Editorial with Ambient Crimson Depth */}
        <section className="relative overflow-hidden pt-12 pb-20 sm:pt-20 sm:pb-28">
          <div
            className="pointer-events-none absolute -top-24 right-0 h-[560px] w-[560px] rounded-full bg-[#C8102E]/20 blur-[140px]"
            aria-hidden="true"
          />

          <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
            <div className="relative grid items-center gap-10 lg:grid-cols-12">
              <div className="relative z-10 lg:col-span-7">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#C8102E]/40 bg-[#C8102E]/10 px-3.5 py-1.5 text-[11px] font-bold tracking-[0.18em] text-[#FF4D6A] uppercase">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#C8102E]" aria-hidden="true" />
                  Gym Operating System
                </div>

                <h1 className="font-display mt-6 text-[clamp(3.75rem,10vw,8.75rem)] leading-[0.86] tracking-[-0.02em] uppercase">
                  <span className="block text-white">SEE WHO&apos;S</span>
                  <span className="block text-white">ABOUT TO</span>
                  <span className="block text-[#C8102E]">QUIT.</span>
                </h1>

                <p className="mt-7 max-w-xl text-base leading-relaxed text-white/70 sm:text-lg">
                  One connected platform for Owners, Trainers, and Members. Catch slipping attendance early,
                  run workouts and PT sessions, and see the rupees you recovered.
                </p>

                <div className="mt-9 flex flex-wrap items-center gap-4">
                  <a
                    href="#book-demo"
                    className="inline-flex min-h-[52px] items-center gap-3 rounded-md bg-[#C8102E] px-8 py-3.5 text-sm font-bold tracking-[0.12em] text-white uppercase shadow-lg shadow-[#C8102E]/25 transition-all hover:-translate-y-0.5 hover:bg-[#8E0B1F]"
                  >
                    Book a demo
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                  {onNavigateLogin && (
                    <button
                      type="button"
                      onClick={onNavigateLogin}
                      className="inline-flex min-h-[52px] items-center gap-2 rounded-md border border-white/15 bg-white/5 px-6 py-3.5 text-sm font-semibold text-white/90 transition-colors hover:bg-white/10"
                    >
                      Explore Live Demo
                    </button>
                  )}
                </div>
              </div>

              {/* Hero Athlete Frame */}
              <div className="relative z-20 mx-auto w-full max-w-md lg:col-span-5 lg:max-w-none">
                <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl border border-white/15 bg-[#000000] shadow-2xl">
                  <img
                    src="/images/hero-athlete.jpg"
                    alt="Focused athlete in dramatic studio rim lighting"
                    className="h-full w-full object-cover object-top contrast-125"
                  />
                  <div
                    className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070709] via-transparent to-transparent"
                    aria-hidden="true"
                  />
                  <div className="absolute bottom-5 left-5 right-5 flex items-center justify-between rounded-lg border border-white/15 bg-black/70 px-4 py-3 backdrop-blur-md">
                    <div>
                      <p className="text-[10px] font-bold tracking-widest text-[#FF4D6A] uppercase">
                        Owner · Trainer · Member
                      </p>
                      <p className="text-xs font-medium text-white/90">
                        QR Check-In · Coaching · Retention
                      </p>
                    </div>
                    <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" aria-hidden="true" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* BENTO PLATFORM SECTION */}
        <section className="bg-[#F4F2F0] py-20 text-[#070709] sm:py-28">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="mb-12 max-w-2xl">
              <p className="text-xs font-bold tracking-[0.2em] text-[#C8102E] uppercase">
                Three Connected Experiences
              </p>
              <h2 className="font-display mt-3 text-4xl leading-[0.95] tracking-tight uppercase sm:text-6xl">
                Built for how real gyms run.
              </h2>
            </div>

            <div className="grid gap-5 md:grid-cols-3">
              <article className="surface-card p-7 transition-transform hover:-translate-y-0.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#C8102E]/10 text-[#C8102E]">
                  <QrCode className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="font-display mt-5 text-2xl tracking-tight uppercase">
                  01 · Rotating QR &amp; Dues
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#6E6A68]">
                  45-second signed QR check-in at the desk, partial payments, pending dues tracking,
                  and instant GST-ready receipt numbers.
                </p>
              </article>

              <article className="surface-card p-7 transition-transform hover:-translate-y-0.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-black/5 text-[#070709]">
                  <Zap className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="font-display mt-5 text-2xl tracking-tight uppercase">
                  02 · Coaching &amp; PT Ops
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#6E6A68]">
                  Trainers build workout and diet plans, update versions without losing history,
                  and track PT sessions and body measurements.
                </p>
              </article>

              <article className="surface-card p-7 transition-transform hover:-translate-y-0.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-[#C8102E]/10 text-[#C8102E]">
                  <TrendingUp className="h-5 w-5" aria-hidden="true" />
                </div>
                <h3 className="font-display mt-5 text-2xl tracking-tight uppercase">
                  03 · Win-Back &amp; Streaks
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-[#6E6A68]">
                  Flags slipping and expiring members automatically, sends one-tap WhatsApp follow-ups,
                  and keeps members hooked with streaks, PRs, and challenges.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* DEMO REQUEST */}
        <section id="book-demo" className="bg-[#070709] py-20 text-white sm:py-28">
          <div className="mx-auto max-w-3xl px-5 sm:px-8">
            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-6 sm:p-10">
              <p className="text-xs font-bold tracking-[0.2em] text-[#C8102E] uppercase">
                Pilot Onboarding
              </p>
              <h2 className="font-display mt-2 text-4xl leading-[0.95] uppercase sm:text-5xl">
                Book a demo for your gym
              </h2>

              {submitted ? (
                <div className="mt-8 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-6">
                  <div className="flex items-center gap-3 text-emerald-400">
                    <Check className="h-5 w-5" aria-hidden="true" />
                    <span className="font-display text-2xl uppercase text-white">
                      Demo request received
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-white/75">
                    We have your details for <strong className="text-white">{form.gymName}</strong>.
                    We&apos;ll reach out on WhatsApp to set up your pilot.
                  </p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate>
                  {error && (
                    <div role="alert" className="rounded-md border border-[#C8102E] bg-[#C8102E]/15 px-4 py-3 text-sm text-white">
                      {error}
                    </div>
                  )}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="gymName" className="block text-xs font-semibold tracking-wider text-white/70 uppercase">
                        Gym name *
                      </label>
                      <input
                        id="gymName"
                        type="text"
                        required
                        value={form.gymName}
                        onChange={(e) => setForm({ ...form, gymName: e.target.value })}
                        placeholder="Ironworks Fitness"
                        className="mt-2 min-h-[46px] w-full rounded-md border border-white/15 bg-white/5 px-4 text-sm text-white placeholder:text-white/50 focus:border-[#C8102E] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="ownerName" className="block text-xs font-semibold tracking-wider text-white/70 uppercase">
                        Your name *
                      </label>
                      <input
                        id="ownerName"
                        type="text"
                        required
                        value={form.ownerName}
                        onChange={(e) => setForm({ ...form, ownerName: e.target.value })}
                        placeholder="Aarav Mehta"
                        className="mt-2 min-h-[46px] w-full rounded-md border border-white/15 bg-white/5 px-4 text-sm text-white placeholder:text-white/50 focus:border-[#C8102E] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="phone" className="block text-xs font-semibold tracking-wider text-white/70 uppercase">
                        WhatsApp number *
                      </label>
                      <input
                        id="phone"
                        type="tel"
                        required
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        placeholder="+91 98765 43210"
                        className="mt-2 min-h-[46px] w-full rounded-md border border-white/15 bg-white/5 px-4 text-sm text-white placeholder:text-white/50 focus:border-[#C8102E] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="city" className="block text-xs font-semibold tracking-wider text-white/70 uppercase">
                        City
                      </label>
                      <input
                        id="city"
                        type="text"
                        value={form.city}
                        onChange={(e) => setForm({ ...form, city: e.target.value })}
                        placeholder="Bengaluru"
                        className="mt-2 min-h-[46px] w-full rounded-md border border-white/15 bg-white/5 px-4 text-sm text-white placeholder:text-white/50 focus:border-[#C8102E] focus:outline-none"
                      />
                    </div>
                  </div>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-md bg-[#C8102E] px-8 text-sm font-bold tracking-[0.12em] text-white uppercase transition-colors hover:bg-[#8E0B1F] disabled:opacity-60 sm:w-auto"
                  >
                    {submitting ? 'Sending...' : 'Request demo'}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </form>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
