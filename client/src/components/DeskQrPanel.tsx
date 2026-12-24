import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { apiFetch } from '../lib/api';

interface DeskQrResponse {
  token: string;
  qrDataUrl: string;
  ttlSeconds: number;
  expiresAt: number;
}

export function DeskQrPanel() {
  const [qr, setQr] = useState<DeskQrResponse | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [error, setError] = useState<string | null>(null);

  async function fetchQr() {
    try {
      setError(null);
      const data = await apiFetch<DeskQrResponse>('/api/checkin/qr-desk');
      setQr(data);
      setSecondsLeft(data.ttlSeconds);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load QR');
    }
  }

  useEffect(() => {
    void fetchQr();
  }, []);

  useEffect(() => {
    if (!qr) return;
    const timer = setInterval(() => {
      const rem = Math.max(0, Math.ceil((qr.expiresAt - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem === 0) {
        void fetchQr();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [qr]);

  return (
    <div className="rounded-[2px] border border-black/10 bg-[#FFFFFF] p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl uppercase">Front Desk Rotating QR</h2>
          <p className="mt-1 text-xs text-[#6E6A68]">
            Refreshes automatically every {qr?.ttlSeconds ?? 45} seconds. Members must be signed in to check in.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchQr()}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-[2px] border border-black/20 px-3.5 py-2 text-xs font-semibold uppercase hover:border-black"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Rotate now
        </button>
      </div>

      {error && (
        <div role="alert" className="mt-4 rounded-[2px] border border-[#C8102E] bg-[#C8102E]/10 px-4 py-2.5 text-xs text-[#8E0B1F]">
          {error}
        </div>
      )}

      {qr && (
        <div className="mt-6 flex flex-col items-center gap-4 sm:flex-row sm:items-start">
          <img
            src={qr.qrDataUrl}
            alt="Rotating gym check-in QR code"
            className="h-56 w-56 rounded-[2px] border border-black/10 bg-white p-2"
          />
          <div className="flex-1 space-y-3">
            <div className="text-sm font-semibold tabular-nums">
              Expires in <span className="text-[#C8102E]">{secondsLeft}s</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-[2px] bg-[#F4F2F0]">
              <div
                className="h-full bg-[#C8102E] transition-all duration-1000"
                style={{ width: `${Math.min(100, (secondsLeft / qr.ttlSeconds) * 100)}%` }}
              />
            </div>
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-[#6E6A68] uppercase">
                Signed Token (for manual test)
              </p>
              <code className="mt-1 block break-all rounded-[2px] bg-[#F4F2F0] p-2.5 text-[11px] text-[#000000]">
                {qr.token}
              </code>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
