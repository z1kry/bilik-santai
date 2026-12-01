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
      // When running locally on localhost, try swapping hostname with LAN IP so phones on Wi-Fi can scan it!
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
          color: { dark: '#141413', light: '#FFFFFF' },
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
    <div className="neo-card p-4 sm:p-5 bg-[#FFFDF5]">
      <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-neutral-600 mb-3">
        <Smartphone className="w-4 h-4 text-[#141413]" />
        <span>Scan on your phone to join</span>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-4">
        <div className="p-2 bg-white border-[3px] border-[#141413] rounded-2xl shadow-[3px_3px_0_#141413] shrink-0">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR code for room ${code}`}
              className="w-32 h-32 sm:w-36 sm:h-36 block"
            />
          ) : (
            <div className="w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center text-xs font-bold text-neutral-400">
              Generating QR...
            </div>
          )}
        </div>

        <div className="flex-1 text-center sm:text-left min-w-0">
          <div className="text-xs font-bold uppercase tracking-wider text-neutral-500">
            Room Code
          </div>
          <div className="font-display text-4xl sm:text-5xl font-bold tracking-wider text-[#141413] leading-none my-1">
            {formattedCode}
          </div>
          <p className="text-xs text-neutral-600 font-semibold truncate mb-3">
            {joinUrl.replace(/^https?:\/\//, '')}
          </p>
          <button
            type="button"
            onClick={handleCopy}
            className="neo-btn px-4 py-2 text-sm bg-[#FFD84D] hover:bg-[#ffcf29] text-[#141413] w-full sm:w-auto"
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
