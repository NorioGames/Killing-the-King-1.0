import { useEffect, useRef } from 'react';

interface BattlefieldArrowsProps {
  intensity?: 'title' | 'table';
  /** Increment to launch a dramatic extra arrow volley (e.g., when an Arrow or Catapult card is played) */
  volleyKey?: string | number;
  className?: string;
}

interface ArrowEntity {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  angle: number;
  depth: number; // 0.35 (distant mist) to 1.0 (foreground crisp)
  targetY: number;
  state: 'falling' | 'stuck' | 'fading';
  life: number;
  maxStuckTime: number;
  wobbleAmp: number;
  wobbleTime: number;
  alpha: number;
  spreadFork: number; // subtle V-notch fletching angle matching the poster art
}

interface DustPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
}

interface AshMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  phase: number;
}

interface MistBand {
  x: number;
  yRatio: number;
  widthRatio: number;
  heightRatio: number;
  speed: number;
  alpha: number;
}

function createArrow(width: number, height: number, intensity: 'title' | 'table', preStuck = false): ArrowEntity {
  const depth = 0.4 + Math.random() * 0.6;
  // Sweeping diagonal archer-volley angle (~32° to 46° from vertical, upper-left -> lower-right)
  const slantFromVertical = 0.56 + Math.random() * 0.24; // radians (~32°–46°)
  const angle = Math.PI * 0.5 - slantFromVertical; // positive cos (rightward), positive sin (downward)
  const speed = (intensity === 'title' ? 640 : 560) * (0.68 + depth * 0.58);
  const length = (intensity === 'title' ? 54 : 42) * (0.62 + depth * 0.62);

  // Landing zone aligns with the hillside grass horizon in Killing_the_king_poster_7c4be3dd.jpg
  const minLandY = height * (intensity === 'title' ? 0.5 : 0.48);
  const maxLandY = height * (intensity === 'title' ? 0.88 : 0.82);
  const targetY = minLandY + Math.random() * (maxLandY - minLandY);
  const targetX = Math.random() * width;

  if (preStuck) {
    return {
      x: targetX,
      y: targetY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      length,
      angle,
      depth,
      targetY,
      state: 'stuck',
      life: Math.random() * 3,
      maxStuckTime: 5 + Math.random() * 5,
      wobbleAmp: 0,
      wobbleTime: 10,
      alpha: 0.72 + depth * 0.28,
      spreadFork: 4.5 + depth * 3.5,
    };
  }

  // Spawn above the viewport along the flight line so it lands at targetX
  const travelDist = targetY + length + Math.random() * height * 0.22;
  const startX = targetX - Math.cos(angle) * travelDist;
  const startY = targetY - Math.sin(angle) * travelDist;

  return {
    x: startX,
    y: startY,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    length,
    angle,
    depth,
    targetY,
    state: 'falling',
    life: 0,
    maxStuckTime: intensity === 'title' ? 4.5 + Math.random() * 4.5 : 2.8 + Math.random() * 3,
    wobbleAmp: 0.085 + depth * 0.055,
    wobbleTime: 0,
    alpha: 0.75 + depth * 0.25,
    spreadFork: 4.5 + depth * 3.5,
  };
}

export function BattlefieldArrows({
  intensity = 'title',
  volleyKey,
  className = '',
}: BattlefieldArrowsProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const volleyPendingRef = useRef<number>(0);
  const lastVolleyKeyRef = useRef<string | number | undefined>(volleyKey);

  // Queue an extra burst of arrows when volleyKey changes
  useEffect(() => {
    if (volleyKey !== undefined && volleyKey !== lastVolleyKeyRef.current) {
      lastVolleyKeyRef.current = volleyKey;
      volleyPendingRef.current = intensity === 'title' ? 14 : 10;
    }
  }, [volleyKey, intensity]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let lastTime = performance.now();
    let spawnAccumulator = 0;

    const arrows: ArrowEntity[] = [];
    const puffs: DustPuff[] = [];
    const motes: AshMote[] = [];
    const mistBands: MistBand[] = [
      { x: 0, yRatio: 0.36, widthRatio: 0.9, heightRatio: 0.28, speed: 12, alpha: 0.085 },
      { x: 0.45, yRatio: 0.44, widthRatio: 1.05, heightRatio: 0.24, speed: -8, alpha: 0.07 },
      { x: -0.2, yRatio: 0.52, widthRatio: 0.85, heightRatio: 0.22, speed: 16, alpha: 0.055 },
    ];

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth || window.innerWidth;
      height = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const seedScene = () => {
      arrows.length = 0;
      motes.length = 0;
      const initialStuck = intensity === 'title' ? 12 : 6;
      for (let i = 0; i < initialStuck; i++) {
        arrows.push(createArrow(width, height, intensity, true));
      }
      const moteCount = intensity === 'title' ? 30 : 18;
      for (let i = 0; i < moteCount; i++) {
        motes.push({
          x: Math.random() * width,
          y: Math.random() * height,
          vx: 8 + Math.random() * 14,
          vy: -4 + Math.random() * 12,
          size: 0.8 + Math.random() * 1.8,
          alpha: 0.14 + Math.random() * 0.28,
          phase: Math.random() * Math.PI * 2,
        });
      }
    };

    const drawArrow = (a: ArrowEntity) => {
      let renderAngle = a.angle;
      if (a.state === 'stuck' || a.state === 'fading') {
        // Damped spring tremor right after impacting the battlefield earth
        renderAngle += Math.sin(a.wobbleTime * 34) * a.wobbleAmp * Math.exp(-a.wobbleTime * 6.5);
      }

      const cos = Math.cos(renderAngle);
      const sin = Math.sin(renderAngle);
      const tailX = a.x - cos * a.length;
      const tailY = a.y - sin * a.length;

      // Blend from misty ash-gray in distance to near-obsidian silhouette in foreground
      const baseAlpha = a.alpha * (intensity === 'title' ? 1 : 0.62);
      const shade = Math.round(62 - a.depth * 52); // 10 (dark silhouette) to 42 (misty charcoal)
      const strokeCol = `rgba(${shade + 8}, ${shade + 4}, ${shade}, ${baseAlpha})`;
      const highlightCol = `rgba(182, 174, 158, ${baseAlpha * (0.28 + a.depth * 0.18)})`;

      ctx.save();

      // Diagonal motion streak emphasizing the volley angle
      if (a.state === 'falling') {
        const streakLen = a.length * (1.25 + a.depth * 0.7);
        const streakGrad = ctx.createLinearGradient(
          tailX - cos * streakLen,
          tailY - sin * streakLen,
          tailX,
          tailY
        );
        streakGrad.addColorStop(0, 'rgba(196, 188, 170, 0)');
        streakGrad.addColorStop(1, `rgba(212, 204, 186, ${baseAlpha * 0.34})`);
        ctx.strokeStyle = streakGrad;
        ctx.lineWidth = 1.2 + a.depth * 1.0;
        ctx.beginPath();
        ctx.moveTo(tailX - cos * streakLen, tailY - sin * streakLen);
        ctx.lineTo(tailX, tailY);
        ctx.stroke();
      }

      // Main shaft
      ctx.lineCap = 'round';
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 1.8 + a.depth * 2.2;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(a.x, a.y);
      ctx.stroke();

      // Crisp pale rim highlight along shaft edge so dark arrows pop clearly over dark grass
      const perpX = -sin;
      const perpY = cos;
      ctx.strokeStyle = highlightCol;
      ctx.lineWidth = 0.8 + a.depth * 0.55;
      ctx.beginPath();
      ctx.moveTo(tailX + perpX * 1.1, tailY + perpY * 1.1);
      ctx.lineTo(a.x + perpX * 0.9, a.y + perpY * 0.9);
      ctx.stroke();

      // Distinct V-fletching feathers matching the iconic stuck arrows in the poster
      const forkLen = 8 + a.depth * 7;
      const forkHalf = a.spreadFork;
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 1.5 + a.depth * 1.6;
      ctx.beginPath();
      ctx.moveTo(tailX + cos * forkLen * 0.35, tailY + sin * forkLen * 0.35);
      ctx.lineTo(tailX - cos * forkLen + perpX * forkHalf, tailY - sin * forkLen + perpY * forkHalf);
      ctx.moveTo(tailX + cos * forkLen * 0.35, tailY + sin * forkLen * 0.35);
      ctx.lineTo(tailX - cos * forkLen - perpX * forkHalf, tailY - sin * forkLen - perpY * forkHalf);
      ctx.stroke();

      // Pale edge highlight on fletching
      ctx.strokeStyle = highlightCol;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(tailX + cos * forkLen * 0.2, tailY + sin * forkLen * 0.2);
      ctx.lineTo(tailX - cos * forkLen + perpX * forkHalf, tailY - sin * forkLen + perpY * forkHalf);
      ctx.stroke();

      // Steel tip visible while falling
      if (a.state === 'falling') {
        ctx.fillStyle = `rgba(218, 212, 198, ${baseAlpha * 0.78})`;
        ctx.beginPath();
        ctx.moveTo(a.x + cos * 6, a.y + sin * 6);
        ctx.lineTo(a.x - cos * 3 + perpX * 2.8, a.y - sin * 3 + perpY * 2.8);
        ctx.lineTo(a.x - cos * 3 - perpX * 2.8, a.y - sin * 3 - perpY * 2.8);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    };

    const drawFrame = (dt: number, nowSec: number) => {
      ctx.clearRect(0, 0, width, height);

      // 1. Slowly drifting horizon mist
      for (const band of mistBands) {
        if (!prefersReducedMotion) {
          band.x += (band.speed * dt) / Math.max(width, 600);
          if (band.x > 1.3) band.x = -0.6;
          if (band.x < -0.7) band.x = 1.25;
        }
        const cx = band.x * width;
        const cy = band.yRatio * height;
        const rx = band.widthRatio * width * 0.55;
        const ry = band.heightRatio * height * 0.55;
        const grad = ctx.createRadialGradient(cx, cy, ry * 0.1, cx, cy, rx);
        const alphaBoost = intensity === 'title' ? 1 : 0.45;
        grad.addColorStop(0, `rgba(138, 126, 108, ${band.alpha * alphaBoost})`);
        grad.addColorStop(1, 'rgba(138, 126, 108, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Spawn steady atmospheric arrow rain (plus any live card volley bursts)
      if (!prefersReducedMotion) {
        const ratePerSec = intensity === 'title' ? 2.4 : 1.05;
        spawnAccumulator += dt * ratePerSec;
        const maxArrows = intensity === 'title' ? 32 : 18;
        while (spawnAccumulator >= 1 && arrows.length < maxArrows) {
          spawnAccumulator -= 1;
          arrows.push(createArrow(width, height, intensity, false));
        }
        if (volleyPendingRef.current > 0) {
          const burst = Math.min(volleyPendingRef.current, 3);
          for (let i = 0; i < burst; i++) {
            arrows.push(createArrow(width, height, intensity, false));
          }
          volleyPendingRef.current -= burst;
        }
      }

      // 3. Update & render arrows (depth-sorted so foreground overlays distant)
      for (let i = arrows.length - 1; i >= 0; i--) {
        const a = arrows[i];
        if (!prefersReducedMotion) {
          if (a.state === 'falling') {
            a.x += a.vx * dt;
            a.y += a.vy * dt;
            if (a.y >= a.targetY) {
              a.y = a.targetY;
              a.state = 'stuck';
              a.wobbleTime = 0;
              a.life = 0;
              // Spawn subtle turf/ash dust puff on impact
              const puffCount = 3 + Math.floor(a.depth * 3);
              for (let p = 0; p < puffCount; p++) {
                puffs.push({
                  x: a.x,
                  y: a.y,
                  vx: (Math.random() - 0.5) * 44,
                  vy: -12 - Math.random() * 28,
                  radius: 2 + Math.random() * 3.5,
                  life: 0,
                  maxLife: 0.45 + Math.random() * 0.35,
                });
              }
            }
          } else if (a.state === 'stuck') {
            a.wobbleTime += dt;
            a.life += dt;
            if (a.life >= a.maxStuckTime) {
              a.state = 'fading';
            }
          } else {
            a.wobbleTime += dt;
            a.alpha -= dt * 0.55;
            if (a.alpha <= 0.01) {
              arrows.splice(i, 1);
              continue;
            }
          }
        }
      }

      arrows.sort((a, b) => a.depth - b.depth);
      for (const a of arrows) drawArrow(a);

      // 4. Impact dust puffs
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          puffs.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 40 * dt;
        const progress = p.life / p.maxLife;
        ctx.fillStyle = `rgba(148, 138, 120, ${(1 - progress) * 0.24})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius * (1 + progress * 1.4), 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Drifting ash motes
      for (const m of motes) {
        if (!prefersReducedMotion) {
          m.x += m.vx * dt;
          m.y += (m.vy + Math.sin(nowSec * 1.2 + m.phase) * 6) * dt;
          if (m.x > width + 10) m.x = -10;
          if (m.y < -10) m.y = height + 10;
          if (m.y > height + 10) m.y = -10;
        }
        const twinkle = 0.72 + Math.sin(nowSec * 1.6 + m.phase) * 0.28;
        ctx.fillStyle = `rgba(218, 208, 190, ${m.alpha * twinkle * (intensity === 'title' ? 1 : 0.6)})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    resize();
    seedScene();

    const handleResize = () => {
      resize();
      if (prefersReducedMotion) drawFrame(0.016, performance.now() * 0.001);
    };
    window.addEventListener('resize', handleResize);

    if (prefersReducedMotion) {
      drawFrame(0.016, 0);
      return () => {
        window.removeEventListener('resize', handleResize);
      };
    }

    const loop = (now: number) => {
      if (document.hidden) {
        lastTime = now;
        rafId = window.requestAnimationFrame(loop);
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      drawFrame(dt, now / 1000);
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
    };
  }, [intensity]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`w-full h-full pointer-events-none select-none ${className}`}
    />
  );
}
