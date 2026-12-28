import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Smartphone } from 'lucide-react';
import { sfx } from '../lib/sfx';

interface QrCardProps {
  code: string;
}

export function QrCard({ code }: QrCardProps) {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrFailed, setQrFailed] = useState(false);
  const [joinUrl, setJoinUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    setQrFailed(false);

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
              const portPart = window.location.port ? `:${window.location.port}` : '';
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
          color: { dark: '#0F172A', light: '#FFFFFF' },
        });
        if (active) setQrDataUrl(dataUrl);
      } catch {
        if (active) setQrFailed(true);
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
    <div className="neo-stage p-5 bg-[#F8FBFF]">
      <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-[#334155] mb-3.5">
        <Smartphone className="w-4 h-4 text-[#0F172A]" aria-hidden="true" />
        <span>Scan on your phone to join</span>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-4">
        <div className="p-2 bg-white border-2 border-[#0F172A] rounded-xl shrink-0">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR code for room ${code}`}
              width={144}
              height={144}
              className="w-32 h-32 sm:w-36 sm:h-36 block"
            />
          ) : qrFailed ? (
            <div className="w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center text-center p-2 text-xs font-semibold text-[#334155]">
              QR unavailable. Enter the 6-digit code instead.
            </div>
          ) : (
            <div className="w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center text-xs font-semibold text-[#334155]">
              Generating QR...
            </div>
          )}
        </div>

        <div className="flex-1 text-center sm:text-left min-w-0">
          <div className="text-xs font-extrabold uppercase tracking-wider text-[#334155]">
            Room Code
          </div>
          <div className="font-display text-4xl sm:text-5xl font-bold tracking-wider text-[#0F172A] leading-none my-1">
            {formattedCode}
          </div>
          <p className="text-xs text-[#334155] font-semibold truncate mb-3.5">
            {joinUrl.replace(/^https?:\/\//, '')}
          </p>
          <button
            type="button"
            onClick={handleCopy}
            className="neo-btn bg-[#FFC83D] hover:bg-[#f5b822] text-[#0F172A] px-4 py-2 text-sm w-full sm:w-auto"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4" aria-hidden="true" />
                Copied Link
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" aria-hidden="true" />
                Copy Invite Link
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
