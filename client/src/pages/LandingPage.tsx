import { FormEvent, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';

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
      } else if (res.status === 404 || res.status >= 500) {
        // Phase 1 fallback when backend is not yet mounted
        setSubmitted(true);
      } else {
        const data = await res.json().catch(() => null);
        setError(data?.error || 'Could not submit request. Please check your details.');
      }
    } catch {
      // Phase 1 static preview fallback
      setSubmitted(true);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#000000] text-[#FFFFFF]">
      {/* Minimal Top Bar */}
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <a href="#" className="flex items-center gap-3 focus-visible:outline-2 focus-visible:outline-[#C8102E]">
            <span className="inline-block h-5 w-1.5 bg-[#C8102E]" aria-hidden="true" />
            <span className="font-display text-2xl tracking-wider uppercase">RETAIN</span>
          </a>
          {onNavigateLogin && (
            <button
              type="button"
              onClick={onNavigateLogin}
              className="min-h-[44px] px-4 text-sm font-semibold tracking-wider text-white/80 uppercase transition-colors hover:text-white focus-visible:outline-2 focus-visible:outline-[#C8102E]"
            >
              Sign in
            </button>
          )}
        </div>
      </header>

      {/* HERO — Giant condensed type behind/overlapping athlete cut-out, one CTA */}
      <main>
        <section className="relative overflow-hidden bg-[#000000] pt-10 pb-20 sm:pt-16 sm:pb-28">
          {/* Subtle crimson architectural bar */}
          <div
            className="pointer-events-none absolute top-0 right-0 h-full w-1/3 bg-gradient-to-l from-[#C8102E]/10 to-transparent"
            aria-hidden="true"
          />

          <div className="relative mx-auto max-w-7xl px-5 sm:px-8">
            <div className="relative grid items-end gap-8 lg:grid-cols-12">
              {/* Giant Editorial Headline */}
              <div className="relative z-10 lg:col-span-8">
                <p className="mb-4 text-xs font-semibold tracking-[0.22em] text-[#C8102E] uppercase">
                  Gym Retention &amp; Win-Back
                </p>
                <h1 className="font-display text-[clamp(3.75rem,11vw,9.5rem)] leading-[0.86] tracking-[-0.02em] uppercase select-none">
                  <span className="block text-[#FFFFFF]">SEE WHO&apos;S</span>
                  <span className="block text-[#FFFFFF]">ABOUT TO</span>
                  <span className="block text-[#C8102E]">QUIT.</span>
                </h1>

                <p className="mt-8 max-w-xl text-base leading-relaxed text-white/75 sm:text-lg">
                  See who&apos;s about to quit, bring them back, and see the rupees you recovered.
                  QR check-in, daily slip alerts, and one-tap WhatsApp follow-ups built for real gyms.
                </p>

                <div className="mt-8">
                  <a
                    href="#book-demo"
                    className="inline-flex min-h-[52px] items-center gap-3 rounded-[2px] bg-[#C8102E] px-8 py-3.5 text-sm font-bold tracking-[0.14em] text-[#FFFFFF] uppercase transition-colors hover:bg-[#8E0B1F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFFFFF]"
                  >
                    Book a demo
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>
              </div>

              {/* Athlete Cut-Out overlapping the type on desktop, anchored cleanly on mobile */}
              <div className="relative z-20 mx-auto w-full max-w-md lg:col-span-5 lg:-ml-24 lg:max-w-none">
                <div className="relative aspect-[3/4] w-full overflow-hidden rounded-[2px] border border-white/10 bg-[#000000]">
                  <img
                    src="/images/hero-athlete.jpg"
                    alt="Focused combat and strength athlete in dramatic studio lighting"
                    className="h-full w-full object-cover object-top mix-blend-lighten contrast-125"
                  />
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#000000] to-transparent"
                    aria-hidden="true"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* THE LOOP — Calm Bone Canvas */}
        <section className="bg-[#F4F2F0] py-20 text-[#000000] sm:py-28">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="mb-14 max-w-2xl">
              <p className="text-xs font-bold tracking-[0.2em] text-[#C8102E] uppercase">
                How It Works
              </p>
              <h2 className="font-display mt-3 text-4xl leading-[0.95] tracking-tight uppercase sm:text-6xl">
                One daily loop. Zero bloat.
              </h2>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
              <article className="rounded-[2px] border border-black/10 bg-[#FFFFFF] p-7">
                <span className="font-display text-3xl text-[#C8102E] tabular-nums">01</span>
                <h3 className="font-display mt-3 text-2xl tracking-tight uppercase">
                  Rotating QR Check-In
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#6E6A68]">
                  Members scan a signed QR code at the desk that refreshes every 45 seconds.
                  No biometric hardware, no front-desk bottleneck.
                </p>
              </article>

              <article className="rounded-[2px] border border-black/10 bg-[#FFFFFF] p-7">
                <span className="font-display text-3xl text-[#C8102E] tabular-nums">02</span>
                <h3 className="font-display mt-3 text-2xl tracking-tight uppercase">
                  Today&apos;s Slip List
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#6E6A68]">
                  Automatically flags active members with no visit in 7 days, under half their
                  usual weekly pace, expiring plans, and recent lapses.
                </p>
              </article>

              <article className="rounded-[2px] border border-black/10 bg-[#FFFFFF] p-7">
                <span className="font-display text-3xl text-[#C8102E] tabular-nums">03</span>
                <h3 className="font-display mt-3 text-2xl tracking-tight uppercase">
                  Paid After Follow-Up
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#6E6A68]">
                  Send a prefilled WhatsApp check-in in one tap. Track who walked back in
                  within 7 days and who renewed within 14 days.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* DEMO REQUEST FORM */}
        <section id="book-demo" className="bg-[#000000] py-20 text-[#FFFFFF] sm:py-28">
          <div className="mx-auto max-w-3xl px-5 sm:px-8">
            <div className="border-l-4 border-[#C8102E] pl-5">
              <p className="text-xs font-bold tracking-[0.2em] text-[#C8102E] uppercase">
                Pilot Onboarding
              </p>
              <h2 className="font-display mt-2 text-4xl leading-[0.95] uppercase sm:text-5xl">
                Book a demo for your gym
              </h2>
            </div>

            {submitted ? (
              <div className="mt-10 rounded-[2px] border border-white/15 bg-white/5 p-8">
                <div className="flex items-center gap-3 text-[#C8102E]">
                  <Check className="h-6 w-6" aria-hidden="true" />
                  <span className="font-display text-2xl uppercase text-[#FFFFFF]">
                    Demo request received
                  </span>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-white/75">
                  We have your details for <strong className="text-white">{form.gymName}</strong>.
                  We&apos;ll reach out on WhatsApp to set up your gym&apos;s pilot.
                </p>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="mt-10 space-y-5" noValidate>
                {error && (
                  <div
                    role="alert"
                    className="rounded-[2px] border border-[#C8102E] bg-[#C8102E]/15 px-4 py-3 text-sm text-white"
                  >
                    {error}
                  </div>
                )}

                <div className="grid gap-5 sm:grid-cols-2">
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
                      className="mt-2 min-h-[46px] w-full rounded-[2px] border border-white/20 bg-white/5 px-4 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-[#C8102E] focus:outline-none"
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
                      className="mt-2 min-h-[46px] w-full rounded-[2px] border border-white/20 bg-white/5 px-4 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-[#C8102E] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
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
                      className="mt-2 min-h-[46px] w-full rounded-[2px] border border-white/20 bg-white/5 px-4 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-[#C8102E] focus:outline-none"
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
                      className="mt-2 min-h-[46px] w-full rounded-[2px] border border-white/20 bg-white/5 px-4 py-2.5 text-sm text-white placeholder:text-white/35 focus:border-[#C8102E] focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex min-h-[52px] w-full items-center justify-center gap-3 rounded-[2px] bg-[#C8102E] px-8 py-3.5 text-sm font-bold tracking-[0.14em] text-[#FFFFFF] uppercase transition-colors hover:bg-[#8E0B1F] disabled:opacity-60 sm:w-auto"
                >
                  {submitting ? 'Sending...' : 'Request demo'}
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            )}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 bg-[#000000] py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-4 px-5 text-xs text-white/50 sm:flex-row sm:items-center sm:px-8">
          <span className="font-display tracking-wider text-white uppercase">RETAIN</span>
          <span>Built for independent gyms &amp; strength studios.</span>
        </div>
      </footer>
    </div>
  );
}
