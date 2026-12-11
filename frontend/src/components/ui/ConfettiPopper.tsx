import { useEffect, useRef } from 'react';

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  rotation: number;
  rotationSpeed: number;
  alpha: number;
}

const CONFETTI_COLORS = ['#E11D48', '#F59E0B', '#10B981', '#0EA5E9', '#F43F5E', '#FB923C'];

interface ConfettiPopperProps {
  active: boolean;
}

/**
 * Fires dual confetti popper cannons from the bottom-left and bottom-right corners.
 */
export function ConfettiPopper({ active }: ConfettiPopperProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!active) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    const particles: ConfettiParticle[] = [];
    const countPerSide = 65;

    for (let i = 0; i < countPerSide; i++) {
      // Left popper cannon
      const leftAngle = (-Math.PI / 4) + (Math.random() - 0.5) * 0.65;
      const leftSpeed = 10 + Math.random() * 12;
      particles.push({
        x: 24,
        y: canvas.height - 24,
        vx: Math.cos(leftAngle) * leftSpeed,
        vy: Math.sin(leftAngle) * leftSpeed,
        size: 6 + Math.random() * 6,
        color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.25,
        alpha: 1,
      });

      // Right popper cannon
      const rightAngle = (-3 * Math.PI) / 4 + (Math.random() - 0.5) * 0.65;
      const rightSpeed = 10 + Math.random() * 12;
      particles.push({
        x: canvas.width - 24,
        y: canvas.height - 24,
        vx: Math.cos(rightAngle) * rightSpeed,
        vy: Math.sin(rightAngle) * rightSpeed,
        size: 6 + Math.random() * 6,
        color: CONFETTI_COLORS[(i + 2) % CONFETTI_COLORS.length],
        rotation: Math.random() * Math.PI * 2,
        rotationSpeed: (Math.random() - 0.5) * 0.25,
        alpha: 1,
      });
    }

    let animationId = 0;
    const gravity = 0.28;

    const tick = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;

      for (const p of particles) {
        p.vy += gravity;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.rotationSpeed;
        if (p.vy > 0) {
          p.alpha = Math.max(0, p.alpha - 0.012);
        }

        if (p.alpha > 0 && p.y < canvas.height + 40) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rotation);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size * 0.55);
          ctx.restore();
        }
      }

      if (alive) {
        animationId = window.requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };

    animationId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(animationId);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [active]);

  if (!active) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[60]"
    />
  );
}
