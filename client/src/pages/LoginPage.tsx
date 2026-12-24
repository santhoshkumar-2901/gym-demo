import { FormEvent, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { apiFetch, AuthUser, setCsrfToken } from '../lib/api';

interface LoginPageProps {
  onBack: () => void;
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
    <div className="min-h-screen bg-[#000000] text-[#FFFFFF]">
      <header className="border-b border-white/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[44px] items-center gap-2 text-xs font-semibold tracking-wider text-white/75 uppercase hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back
          </button>
          <span className="font-display text-2xl tracking-wider uppercase">RETAIN</span>
        </div>
      </header>

      <main className="mx-auto grid max-w-6xl gap-12 px-5 py-14 sm:px-8 lg:grid-cols-12 lg:py-24">
        <div className="lg:col-span-6">
          <p className="text-xs font-bold tracking-[0.22em] text-[#C8102E] uppercase">
            Member &amp; Staff Access
          </p>
          <h1 className="font-display mt-3 text-6xl leading-[0.88] uppercase sm:text-8xl">
            STEP BACK <span className="text-[#C8102E]">IN.</span>
          </h1>
          <p className="mt-6 max-w-md text-sm leading-relaxed text-white/70">
            Sign in with your gym code to open Today&apos;s Slip List, scan the desk QR code, or check your training streak.
          </p>

          <div className="mt-10 border-t border-white/10 pt-6">
            <p className="text-[11px] font-semibold tracking-[0.18em] text-white/50 uppercase">
              Local Seeded Accounts (ironworks)
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => void submitLogin('ironworks', 'owner@ironworks.in', 'owner123')}
                className="min-h-[40px] rounded-[2px] border border-white/20 px-3 py-1.5 text-xs font-semibold text-white/85 hover:border-[#C8102E] hover:text-white disabled:opacity-50"
              >
                Owner Demo
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => void submitLogin('ironworks', 'kabir@ironworks.in', 'trainer123')}
                className="min-h-[40px] rounded-[2px] border border-white/20 px-3 py-1.5 text-xs font-semibold text-white/85 hover:border-[#C8102E] hover:text-white disabled:opacity-50"
              >
                Trainer Demo
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => void submitLogin('ironworks', 'rohan@ironworks.in', 'member123')}
                className="min-h-[40px] rounded-[2px] border border-white/20 px-3 py-1.5 text-xs font-semibold text-white/85 hover:border-[#C8102E] hover:text-white disabled:opacity-50"
              >
                Member Demo
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <form
            onSubmit={handleSubmit}
            className="rounded-[2px] border border-white/15 bg-white/[0.03] p-6 sm:p-8"
          >
            <h2 className="font-display text-3xl uppercase">Sign In</h2>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-[2px] border border-[#C8102E] bg-[#C8102E]/15 px-4 py-3 text-sm text-white"
              >
                {error}
              </div>
            )}

            <div className="mt-6 space-y-5">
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
                  placeholder="ironworks"
                  className="mt-2 min-h-[46px] w-full rounded-[2px] border border-white/20 bg-black px-4 py-2.5 text-sm text-white focus:border-[#C8102E] focus:outline-none"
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
                  className="mt-2 min-h-[46px] w-full rounded-[2px] border border-white/20 bg-black px-4 py-2.5 text-sm text-white focus:border-[#C8102E] focus:outline-none"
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
                  className="mt-2 min-h-[46px] w-full rounded-[2px] border border-white/20 bg-black px-4 py-2.5 text-sm text-white focus:border-[#C8102E] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-[2px] bg-[#C8102E] px-6 py-3 text-sm font-bold tracking-[0.14em] text-white uppercase transition-colors hover:bg-[#8E0B1F] disabled:opacity-60"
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
