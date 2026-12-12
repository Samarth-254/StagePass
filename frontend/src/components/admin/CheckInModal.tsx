import { useEffect, useRef, useState } from 'react';
import { ApiClientError } from '../../api/httpClient';
import { CheckInBookingResult } from '../../types/admin';
import { formatLocalDateTime } from '../../utils/format';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';

interface CheckInModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCheckIn: (code: string) => Promise<{ booking: CheckInBookingResult }>;
  isCheckingIn: boolean;
}

interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<Array<{ rawValue?: string }>>;
}

export function CheckInModal({ isOpen, onClose, onCheckIn, isCheckingIn }: CheckInModalProps) {
  const [code, setCode] = useState('');
  const [result, setResult] = useState<CheckInBookingResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraNotice, setCameraNotice] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stopCamera = () => {
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setCode('');
      setResult(null);
      setError(null);
      setCameraNotice(null);
    }
  }, [isOpen]);

  const submitCode = async (rawCode: string) => {
    const trimmed = rawCode.trim();
    if (!trimmed) return;
    setError(null);
    setResult(null);
    try {
      const res = await onCheckIn(trimmed);
      setResult(res.booking);
      setCode('');
    } catch (err) {
      setError(err instanceof ApiClientError ? err.message : 'Check-in failed.');
    }
  };

  useEffect(() => {
    if (!cameraActive || !videoRef.current) return;
    if (streamRef.current && videoRef.current.srcObject !== streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      void videoRef.current.play().catch(() => {});
    }
    const DetectorCtor = (
      window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike;
      }
    ).BarcodeDetector;

    if (!DetectorCtor) {
      setCameraNotice('Live QR camera scanning is not supported in this browser. Enter Pass ID manually.');
      stopCamera();
      return;
    }

    const detector = new DetectorCtor({ formats: ['qr_code'] });
    const interval = window.setInterval(async () => {
      if (!videoRef.current || videoRef.current.readyState < 2 || isCheckingIn) return;
      try {
        const codes = await detector.detect(videoRef.current);
        const value = codes[0]?.rawValue;
        if (value) {
          stopCamera();
          setCode(value);
          void submitCode(value);
        }
      } catch {
        // ignore transient frame read errors
      }
    }, 500);

    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraActive, isCheckingIn]);

  const startCamera = async () => {
    setCameraNotice(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraNotice('Camera access is unavailable. Enter the Pass ID or QR payload manually.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
    } catch {
      setCameraNotice('Could not access camera. Please allow camera permissions or enter Pass ID.');
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Ticket Check-in Scanner" maxWidthClass="max-w-lg">
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          Scan a StagePass QR code or enter the 8-character Pass ID (e.g.{' '}
          <span className="font-mono font-semibold text-slate-800">#14284880</span>) to check in an
          attendee.
        </p>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submitCode(code);
          }}
          className="flex flex-col gap-2 sm:flex-row sm:items-end"
        >
          <div className="flex-1">
            <Input
              label="Pass ID or QR Payload"
              placeholder="#14284880 or STAGEPASS:..."
              value={code}
              disabled={isCheckingIn}
              onChange={(e) => setCode(e.target.value)}
            />
          </div>
          <Button type="submit" isLoading={isCheckingIn} disabled={!code.trim() || isCheckingIn}>
            Check In
          </Button>
        </form>

        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
          <span className="text-xs font-medium text-slate-600">Camera QR Scanner</span>
          {cameraActive ? (
            <Button variant="secondary" size="sm" onClick={stopCamera}>
              Stop Camera
            </Button>
          ) : (
            <Button variant="secondary" size="sm" onClick={() => void startCamera()}>
              Start Camera Scan
            </Button>
          )}
        </div>

        {cameraNotice && (
          <p className="text-xs font-medium text-amber-700">{cameraNotice}</p>
        )}

        {cameraActive && (
          <div className="overflow-hidden rounded-xl border border-slate-300 bg-black">
            <video ref={videoRef} className="h-56 w-full object-cover" muted playsInline />
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700"
          >
            {error}
          </div>
        )}

        {result && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-display font-bold text-emerald-900">
                Checked In: {result.passCode}
              </span>
              <Badge variant="emerald">Verified</Badge>
            </div>
            <p className="mt-1 font-semibold text-emerald-800">
              {result.attendeeName} &middot; {result.tickets}{' '}
              {result.tickets === 1 ? 'ticket' : 'tickets'}
            </p>
            <p className="mt-0.5 text-xs text-emerald-700">
              {result.event.name} ({result.event.eventCode}) &middot;{' '}
              {formatLocalDateTime(result.event.dateTime)}
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
}
