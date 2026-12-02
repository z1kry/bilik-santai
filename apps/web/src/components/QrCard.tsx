import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Smartphone } from 'lucide-react';
import { sfx } from '../lib/sfx';

interface QrCardProps {
  code: string;
}

export function QrCard({ code }: QrCardProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [joinUrl, setJoinUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;

    async function computeUrl() {
      let origin = window.location.origin;
      if (
        window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1'
      ) {
        try {
          const res = await fetch('/api/network');
          if (res.ok) {
            const data = (await res.json()) as { lanIp?: string | null };
            if (data.lanIp) {
              const portPart = window.location.port
                ? `:${window.location.port}`
                : '';
              origin = `${window.location.protocol}//${data.lanIp}${portPart}`;
            }
          }
        } catch {
          // fallback to current origin
        }
      }

      const url = `${origin}/?room=${code}`;
      if (!active) return;
      setJoinUrl(url);

      try {
        const dataUrl = await QRCode.toDataURL(url, {
          width: 240,
          margin: 1,
          color: { dark: '#0C0F22', light: '#FFFFFF' },
        });
        if (active) setQrDataUrl(dataUrl);
      } catch {
        // ignore QR failure
      }
    }

    computeUrl();
    return () => {
      active = false;
    };
  }, [code]);

  const handleCopy = async () => {
    if (!joinUrl) return;
    try {
      await navigator.clipboard.writeText(joinUrl);
      sfx.pop();
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const formattedCode = `${code.slice(0, 3)} ${code.slice(3)}`;

  return (
    <div className="lounge-card p-5 relative overflow-hidden">
      <div className="absolute -top-12 -right-12 w-36 h-36 rounded-full bg-[#38BDF8]/20 blur-3xl pointer-events-none" />

      <div className="relative flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#38BDF8] mb-3.5">
        <Smartphone className="w-4 h-4" />
        <span>Scan on your phone to join</span>
      </div>

      <div className="relative flex flex-col sm:flex-row items-center gap-4">
        <div className="p-2.5 bg-white rounded-2xl shadow-[0_10px_28px_-6px_rgba(56,189,248,0.45)] shrink-0">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR code for room ${code}`}
              className="w-32 h-32 sm:w-36 sm:h-36 block rounded-lg"
            />
          ) : (
            <div className="w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center text-xs font-bold text-slate-400">
              Generating QR...
            </div>
          )}
        </div>

        <div className="flex-1 text-center sm:text-left min-w-0">
          <div className="text-[11px] font-extrabold uppercase tracking-widest text-slate-400">
            Room Code
          </div>
          <div className="font-display text-4xl sm:text-5xl font-bold tracking-wider text-white leading-none my-1.5 drop-shadow-[0_0_16px_rgba(52,211,153,0.35)]">
            {formattedCode}
          </div>
          <p className="text-xs text-slate-400 font-semibold truncate mb-3.5">
            {joinUrl.replace(/^https?:\/\//, '')}
          </p>
          <button
            type="button"
            onClick={handleCopy}
            className="lounge-btn lounge-btn-sunset px-4 py-2 text-sm w-full sm:w-auto"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4" />
                Copied!
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Copy Invite Link
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
