import { FormEvent, useState } from 'react';
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import { apiFetch, AuthUser, setCsrfToken } from '../lib/api';

interface LoginPageProps {
  onBack?: () => void;
  onSuccess: (user: AuthUser) => void;
}

export function LoginPage({ onBack, onSuccess }: LoginPageProps) {
  const [gymSlug, setGymSlug] = useState('ironworks');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submitLogin(slug: string, id: string, pw: string) {
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch<{ user: AuthUser; csrfToken: string }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ gymSlug: slug, identifier: id, password: pw }),
      });
      setCsrfToken(res.csrfToken);
      onSuccess(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    void submitLogin(gymSlug, identifier, password);
  }

  return (
    <div className="min-h-screen bg-[#070709] text-[#FFFFFF] flex flex-col">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-[#C8102E] font-display text-sm text-white">
              R
            </span>
            <span className="font-display text-xl tracking-wider uppercase">RETAIN</span>
          </div>
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-md border border-white/10 bg-white/5 px-3.5 text-xs font-semibold tracking-wider text-white/80 uppercase hover:text-white"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-12 px-5 py-12 sm:px-8 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3 py-1 text-[11px] font-semibold tracking-wider text-white/75 uppercase">
            <ShieldCheck className="h-3.5 w-3.5 text-[#C8102E]" aria-hidden="true" />
            Multi-Tenant Gym Access
          </div>
          <h1 className="font-display mt-5 text-6xl leading-[0.88] uppercase sm:text-8xl">
            STEP BACK <span className="text-[#C8102E]">IN.</span>
          </h1>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-white/65">
            Sign in with your gym code to open Owner Operations, Trainer Coaching, or your Member Fitness Hub.
          </p>

          <div className="mt-8 rounded-xl border border-white/10 bg-white/[0.03] p-5">
            <p className="text-[11px] font-bold tracking-[0.18em] text-white/50 uppercase">
              Instant Demo Access · Ironworks Fitness
            </p>
            <div className="mt-3 grid grid-cols-3 gap-2.5">
              <button
                type="button"
                disabled={loading}
                onClick={() => void submitLogin('ironworks', 'owner@ironworks.in', 'owner123')}
                className="min-h-[44px] rounded-md border border-white/15 bg-white/5 px-3 text-xs font-bold text-white transition-all hover:border-[#C8102E] hover:bg-[#C8102E]/20 disabled:opacity-50"
              >
                Owner
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => void submitLogin('ironworks', 'kabir@ironworks.in', 'trainer123')}
                className="min-h-[44px] rounded-md border border-white/15 bg-white/5 px-3 text-xs font-bold text-white transition-all hover:border-[#C8102E] hover:bg-[#C8102E]/20 disabled:opacity-50"
              >
                Trainer
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => void submitLogin('ironworks', 'rohan@ironworks.in', 'member123')}
                className="min-h-[44px] rounded-md border border-white/15 bg-white/5 px-3 text-xs font-bold text-white transition-all hover:border-[#C8102E] hover:bg-[#C8102E]/20 disabled:opacity-50"
              >
                Member
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-white/15 bg-white/[0.04] p-6 backdrop-blur-md sm:p-8"
          >
            <h2 className="font-display text-3xl uppercase">Sign In</h2>

            {error && (
              <div role="alert" className="mt-4 rounded-md border border-[#C8102E] bg-[#C8102E]/15 px-4 py-3 text-sm text-white">
                {error}
              </div>
            )}

            <div className="mt-6 space-y-4">
              <div>
                <label htmlFor="gymSlug" className="block text-xs font-semibold tracking-wider text-white/70 uppercase">
                  Gym Code
                </label>
                <input
                  id="gymSlug"
                  type="text"
                  required
                  value={gymSlug}
                  onChange={(e) => setGymSlug(e.target.value)}
                  className="mt-1.5 min-h-[46px] w-full rounded-md border border-white/15 bg-black/60 px-4 text-sm text-white focus:border-[#C8102E] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="identifier" className="block text-xs font-semibold tracking-wider text-white/70 uppercase">
                  Email or Phone
                </label>
                <input
                  id="identifier"
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="owner@ironworks.in"
                  className="mt-1.5 min-h-[46px] w-full rounded-md border border-white/15 bg-black/60 px-4 text-sm text-white placeholder:text-white/40 focus:border-[#C8102E] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="password" className="block text-xs font-semibold tracking-wider text-white/70 uppercase">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1.5 min-h-[46px] w-full rounded-md border border-white/15 bg-black/60 px-4 text-sm text-white placeholder:text-white/40 focus:border-[#C8102E] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="mt-2 inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-md bg-[#C8102E] px-6 text-sm font-bold tracking-[0.12em] text-white uppercase transition-colors hover:bg-[#8E0B1F] disabled:opacity-60"
              >
                {loading ? 'Signing in...' : 'Sign in'}
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
