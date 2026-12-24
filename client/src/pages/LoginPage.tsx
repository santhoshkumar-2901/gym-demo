import { FormEvent, useState } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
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
    <div className="relative flex min-h-screen flex-col justify-center overflow-hidden bg-[#070709] px-4 py-10 text-[#FFFFFF]">
      {/* Ambient crimson glow */}
      <div
        className="pointer-events-none absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-[#C8102E]/25 blur-[120px]"
        aria-hidden="true"
      />

      {onBack && (
        <button
          type="button"
          onClick={onBack}
          className="absolute top-5 left-5 inline-flex min-h-[40px] items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 text-xs font-semibold text-white/80 uppercase"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back
        </button>
      )}

      <main className="relative z-10 mx-auto w-full max-w-md space-y-6">
        {/* App Brand Header */}
        <div className="flex flex-col items-center text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#C8102E] font-display text-3xl text-white shadow-lg shadow-[#C8102E]/30">
            R
          </div>
          <h1 className="font-display mt-4 text-4xl tracking-wider uppercase">RETAIN</h1>
          <p className="mt-1 text-xs font-medium text-white/60">
            Gym Operations · Coaching · Member Pass
          </p>
        </div>

        {/* Instant Role Switcher */}
        <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-md">
          <p className="text-center text-[10px] font-bold tracking-[0.2em] text-white/50 uppercase">
            Quick Demo Sign-In · Ironworks
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button
              type="button"
              disabled={loading}
              onClick={() => void submitLogin('ironworks', 'owner@ironworks.in', 'owner123')}
              className="min-h-[44px] rounded-xl border border-white/15 bg-white/5 text-xs font-bold text-white transition-all active:scale-95 hover:border-[#C8102E] hover:bg-[#C8102E]/20 disabled:opacity-50"
            >
              Owner
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void submitLogin('ironworks', 'kabir@ironworks.in', 'trainer123')}
              className="min-h-[44px] rounded-xl border border-white/15 bg-white/5 text-xs font-bold text-white transition-all active:scale-95 hover:border-[#C8102E] hover:bg-[#C8102E]/20 disabled:opacity-50"
            >
              Trainer
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => void submitLogin('ironworks', 'rohan@ironworks.in', 'member123')}
              className="min-h-[44px] rounded-xl border border-white/15 bg-white/5 text-xs font-bold text-white transition-all active:scale-95 hover:border-[#C8102E] hover:bg-[#C8102E]/20 disabled:opacity-50"
            >
              Member
            </button>
          </div>
        </div>

        {/* Standard Login Card */}
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 backdrop-blur-md"
        >
          {error && (
            <div role="alert" className="mb-4 rounded-xl border border-[#C8102E] bg-[#C8102E]/15 px-4 py-3 text-xs font-medium text-white">
              {error}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label htmlFor="gymSlug" className="block text-[11px] font-semibold tracking-wider text-white/65 uppercase">
                Gym Code
              </label>
              <input
                id="gymSlug"
                type="text"
                required
                value={gymSlug}
                onChange={(e) => setGymSlug(e.target.value)}
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-white/15 bg-black/50 px-4 text-sm text-white focus:border-[#C8102E] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="identifier" className="block text-[11px] font-semibold tracking-wider text-white/65 uppercase">
                Email or Phone
              </label>
              <input
                id="identifier"
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="owner@ironworks.in"
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-white/15 bg-black/50 px-4 text-sm text-white placeholder:text-white/40 focus:border-[#C8102E] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-[11px] font-semibold tracking-wider text-white/65 uppercase">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="mt-1.5 min-h-[48px] w-full rounded-xl border border-white/15 bg-black/50 px-4 text-sm text-white placeholder:text-white/40 focus:border-[#C8102E] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="mt-2 inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-xl bg-[#C8102E] px-6 text-sm font-bold tracking-wider text-white uppercase shadow-lg shadow-[#C8102E]/25 transition-all active:scale-[0.98] hover:bg-[#8E0B1F] disabled:opacity-60"
            >
              {loading ? 'Signing in...' : 'Sign in'}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
