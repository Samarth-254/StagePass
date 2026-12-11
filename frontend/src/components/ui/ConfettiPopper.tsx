import confetti from 'canvas-confetti';
import { useEffect } from 'react';

const CONFETTI_COLORS = ['#E11D48', '#F59E0B', '#10B981', '#0EA5E9', '#F43F5E', '#FB923C'];

interface ConfettiPopperProps {
  active: boolean;
}

/**
 * Fires sustained dual side-cannon confetti bursts from left and right edges using canvas-confetti.
 */
export function ConfettiPopper({ active }: ConfettiPopperProps) {
  useEffect(() => {
    if (!active) return;

    const durationMs = 3000;
    const endTime = Date.now() + durationMs;
    let rafId = 0;

    // Initial big burst from both sides
    void confetti({
      particleCount: 80,
      angle: 60,
      spread: 70,
      startVelocity: 60,
      origin: { x: 0, y: 0.7 },
      colors: CONFETTI_COLORS,
      zIndex: 9999,
    });
    void confetti({
      particleCount: 80,
      angle: 120,
      spread: 70,
      startVelocity: 60,
      origin: { x: 1, y: 0.7 },
      colors: CONFETTI_COLORS,
      zIndex: 9999,
    });

    const frame = () => {
      void confetti({
        particleCount: 5,
        angle: 60,
        spread: 60,
        startVelocity: 50,
        origin: { x: 0, y: 0.65 },
        colors: CONFETTI_COLORS,
        zIndex: 9999,
      });
      void confetti({
        particleCount: 5,
        angle: 120,
        spread: 60,
        startVelocity: 50,
        origin: { x: 1, y: 0.65 },
        colors: CONFETTI_COLORS,
        zIndex: 9999,
      });

      if (Date.now() < endTime) {
        rafId = window.requestAnimationFrame(frame);
      }
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [active]);

  return null;
}
