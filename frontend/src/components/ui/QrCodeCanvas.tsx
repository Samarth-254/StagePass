import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeCanvasProps {
  value: string;
  size?: number;
  label?: string;
}

export function QrCodeCanvas({ value, size = 132, label = 'E-Ticket QR code' }: QrCodeCanvasProps) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [isZoomed, setIsZoomed] = useState(false);

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, {
      width: Math.max(size * 2, 320),
      margin: 2,
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {
        if (active) setDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [value, size]);

  useEffect(() => {
    if (!isZoomed) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsZoomed(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isZoomed]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-[10px] text-slate-400"
      >
        QR Pass
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsZoomed(true);
        }}
        title="Click to enlarge QR code for scanning"
        aria-label="Enlarge QR code for scanning"
        className="group relative inline-flex cursor-zoom-in rounded-xl border border-slate-200 bg-white p-1.5 shadow-sm transition-all duration-200 hover:scale-110 hover:border-rose-300 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-rose-500/40"
      >
        <img src={dataUrl} alt={label} width={size} height={size} className="block rounded-lg" />
      </button>

      {isZoomed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Enlarged QR Pass"
          onClick={(e) => {
            e.stopPropagation();
            setIsZoomed(false);
          }}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex flex-col items-center rounded-2xl bg-white p-6 shadow-2xl"
          >
            <img
              src={dataUrl}
              alt={label}
              width={280}
              height={280}
              className="rounded-xl border border-slate-200 bg-white p-2"
            />
            <p className="mt-3 font-mono text-xs font-semibold text-slate-600">{value}</p>
            <button
              type="button"
              onClick={() => setIsZoomed(false)}
              className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
