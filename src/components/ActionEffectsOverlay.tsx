import { useEffect, useRef } from 'react';

export type ActionEffectKind =
  | 'sword'
  | 'arrow'
  | 'catapult'
  | 'shield'
  | 'gold'
  | 'silver'
  | 'food'
  | 'draw2'
  | 'king'
  | 'regicide'
  | 'trade'
  | 'hit'
  | 'victory';

export interface ActionEffectEvent {
  id: number;
  kind: ActionEffectKind;
  title: string;
  subtitle?: string;
}

interface BurstParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  gravity: number;
  spin: number;
  angle: number;
  shape: 'spark' | 'coin' | 'diamond' | 'shard' | 'ring';
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  color: string;
  alpha: number;
  lineWidth: number;
}

interface SlashArc {
  life: number;
  maxLife: number;
  angle: number;
  color: string;
}

const EFFECT_PALETTE: Record<
  ActionEffectKind,
  {
    primary: string;
    secondary: string;
    glow: string;
    shimmer: string;
    rays: string;
    vignette: string;
  }
> = {
  sword: {
    primary: '#f4f2ec',
    secondary: '#e05354',
    glow: 'rgba(208, 66, 68, 0.36)',
    shimmer: 'linear-gradient(90deg, #f4f2ec 0%, #f08a8a 40%, #ffffff 55%, #b33233 85%, #f4f2ec 100%)',
    rays: 'rgba(218, 86, 86, 0.25)',
    vignette: 'rgba(158, 42, 43, 0.38)',
  },
  arrow: {
    primary: '#e8e2d5',
    secondary: '#c8725a',
    glow: 'rgba(200, 114, 90, 0.32)',
    shimmer: 'linear-gradient(90deg, #dcd6ca 0%, #e6b89e 42%, #ffffff 55%, #b85b4a 88%, #dcd6ca 100%)',
    rays: 'rgba(214, 150, 120, 0.22)',
    vignette: 'rgba(148, 62, 46, 0.3)',
  },
  catapult: {
    primary: '#ffcf7a',
    secondary: '#d44530',
    glow: 'rgba(220, 96, 36, 0.45)',
    shimmer: 'linear-gradient(90deg, #ffb457 0%, #fff0c2 45%, #ff7b3b 70%, #b33233 100%)',
    rays: 'rgba(255, 140, 50, 0.32)',
    vignette: 'rgba(186, 58, 28, 0.46)',
  },
  shield: {
    primary: '#dbe6f0',
    secondary: '#7d98b3',
    glow: 'rgba(130, 165, 198, 0.36)',
    shimmer: 'linear-gradient(90deg, #a7bdd1 0%, #ffffff 45%, #84a3bf 75%, #dbe6f0 100%)',
    rays: 'rgba(154, 182, 208, 0.26)',
    vignette: 'rgba(84, 118, 150, 0.3)',
  },
  gold: {
    primary: '#ffd978',
    secondary: '#c9a24b',
    glow: 'rgba(226, 178, 72, 0.48)',
    shimmer: 'linear-gradient(90deg, #c99733 0%, #fff3b8 40%, #f0be4d 60%, #a87420 85%, #ffe694 100%)',
    rays: 'rgba(240, 194, 82, 0.34)',
    vignette: 'rgba(196, 146, 40, 0.32)',
  },
  silver: {
    primary: '#eff5fa',
    secondary: '#96a8ba',
    glow: 'rgba(176, 198, 218, 0.38)',
    shimmer: 'linear-gradient(90deg, #9fb0c0 0%, #ffffff 45%, #c5d4e2 70%, #7d8f9f 100%)',
    rays: 'rgba(200, 216, 232, 0.28)',
    vignette: 'rgba(120, 140, 162, 0.28)',
  },
  food: {
    primary: '#f2cf8d',
    secondary: '#b8833e',
    glow: 'rgba(201, 145, 68, 0.32)',
    shimmer: 'linear-gradient(90deg, #d1a356 0%, #fff0cc 48%, #c98f3f 85%, #e8c37e 100%)',
    rays: 'rgba(220, 170, 92, 0.22)',
    vignette: 'rgba(148, 102, 42, 0.24)',
  },
  draw2: {
    primary: '#f7e4a8',
    secondary: '#c9a24b',
    glow: 'rgba(218, 178, 86, 0.36)',
    shimmer: 'linear-gradient(90deg, #d9bc73 0%, #ffffff 48%, #c9a24b 82%, #f4e2ac 100%)',
    rays: 'rgba(228, 192, 102, 0.25)',
    vignette: 'rgba(156, 124, 52, 0.24)',
  },
  king: {
    primary: '#ffe694',
    secondary: '#d4a138',
    glow: 'rgba(232, 184, 62, 0.56)',
    shimmer: 'linear-gradient(90deg, #b88422 0%, #fff8d4 42%, #f4c652 60%, #a87118 84%, #ffeb99 100%)',
    rays: 'rgba(248, 204, 84, 0.42)',
    vignette: 'rgba(196, 142, 32, 0.38)',
  },
  regicide: {
    primary: '#ff9696',
    secondary: '#b32425',
    glow: 'rgba(198, 42, 42, 0.62)',
    shimmer: 'linear-gradient(90deg, #b32425 0%, #ffe0e0 44%, #e04646 65%, #731212 100%)',
    rays: 'rgba(216, 48, 48, 0.38)',
    vignette: 'rgba(164, 24, 24, 0.58)',
  },
  trade: {
    primary: '#f5dc9c',
    secondary: '#b4c6d8',
    glow: 'rgba(208, 182, 122, 0.38)',
    shimmer: 'linear-gradient(90deg, #c9a24b 0%, #ffffff 48%, #b4c6d8 78%, #ebd28f 100%)',
    rays: 'rgba(218, 192, 130, 0.24)',
    vignette: 'rgba(130, 118, 86, 0.26)',
  },
  hit: {
    primary: '#ff8a8a',
    secondary: '#b33233',
    glow: 'rgba(194, 48, 48, 0.42)',
    shimmer: 'linear-gradient(90deg, #c93c3d 0%, #ffd2d2 50%, #9e2a2b 100%)',
    rays: 'rgba(204, 62, 62, 0.25)',
    vignette: 'rgba(168, 36, 36, 0.4)',
  },
  victory: {
    primary: '#fff0b3',
    secondary: '#c9a24b',
    glow: 'rgba(240, 196, 86, 0.58)',
    shimmer: 'linear-gradient(90deg, #c99733 0%, #ffffff 40%, #ffe285 60%, #a87420 85%, #fff0b3 100%)',
    rays: 'rgba(250, 210, 96, 0.42)',
    vignette: 'rgba(196, 150, 44, 0.36)',
  },
};

export function isHeavyShakeEffect(kind: ActionEffectKind | undefined): boolean {
  return kind === 'catapult' || kind === 'regicide' || kind === 'hit';
}

export function ActionEffectsOverlay({ effect }: { effect: ActionEffectEvent | null }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<BurstParticle[]>([]);
  const shockwavesRef = useRef<Shockwave[]>([]);
  const slashesRef = useRef<SlashArc[]>([]);
  const rafRef = useRef<number>(0);

  // Spawn a burst of casino-style particles whenever a new effect event fires
  useEffect(() => {
    if (!effect) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    const cx = width * 0.5;
    const cy = height * 0.46;
    const pal = EFFECT_PALETTE[effect.kind];

    const addBurst = (
      count: number,
      shape: BurstParticle['shape'],
      speedMin: number,
      speedMax: number,
      sizeMin: number,
      sizeMax: number,
      gravity: number,
      lifeMin: number,
      lifeMax: number,
      colors: string[]
    ) => {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = speedMin + Math.random() * (speedMax - speedMin);
        particlesRef.current.push({
          x: cx + (Math.random() - 0.5) * 44,
          y: cy + (Math.random() - 0.5) * 28,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (shape === 'coin' ? 140 : 40),
          size: sizeMin + Math.random() * (sizeMax - sizeMin),
          color: colors[i % colors.length],
          alpha: 1,
          life: 0,
          maxLife: lifeMin + Math.random() * (lifeMax - lifeMin),
          gravity,
          spin: (Math.random() - 0.5) * 14,
          angle: Math.random() * Math.PI * 2,
          shape,
        });
      }
    };

    // Shockwave ring
    shockwavesRef.current.push({
      x: cx,
      y: cy,
      radius: 18,
      maxRadius: effect.kind === 'king' || effect.kind === 'regicide' || effect.kind === 'victory' ? 420 : 280,
      color: pal.primary,
      alpha: 0.72,
      lineWidth: effect.kind === 'shield' ? 6 : 3.5,
    });

    if (effect.kind === 'catapult' || effect.kind === 'shield' || effect.kind === 'king' || effect.kind === 'victory') {
      shockwavesRef.current.push({
        x: cx,
        y: cy,
        radius: 6,
        maxRadius: 210,
        color: pal.secondary,
        alpha: 0.65,
        lineWidth: 2.5,
      });
    }

    switch (effect.kind) {
      case 'gold':
        // Casino jackpot coin shower!
        addBurst(28, 'coin', 120, 340, 7, 13, 460, 0.9, 1.65, ['#ffd978', '#f0b844', '#fff0b3']);
        addBurst(32, 'diamond', 160, 420, 3, 7, 90, 0.55, 1.1, ['#fff6cc', '#ffd978', '#c9a24b']);
        break;
      case 'silver':
        addBurst(22, 'coin', 110, 300, 6, 11, 430, 0.85, 1.5, ['#eff5fa', '#b7c6d4', '#8699ab']);
        addBurst(26, 'spark', 150, 380, 3, 6, 60, 0.5, 0.95, ['#ffffff', '#cfe0ef']);
        break;
      case 'sword':
        slashesRef.current.push({ life: 0, maxLife: 0.42, angle: -0.58, color: '#ffffff' });
        slashesRef.current.push({ life: 0, maxLife: 0.48, angle: -0.52, color: '#e05354' });
        addBurst(36, 'spark', 180, 480, 2.5, 6, 220, 0.45, 0.95, ['#ffffff', '#f2a2a2', '#d44244']);
        break;
      case 'arrow':
        slashesRef.current.push({ life: 0, maxLife: 0.36, angle: 0.65, color: '#e8e2d5' });
        addBurst(26, 'spark', 160, 420, 2.2, 5, 160, 0.45, 0.9, ['#f4f2ec', '#e08e6d', '#b85b4a']);
        break;
      case 'catapult':
        addBurst(46, 'spark', 160, 520, 3, 8, 300, 0.6, 1.35, ['#ffcf7a', '#ff7b3b', '#d44530', '#fff0c2']);
        addBurst(16, 'shard', 130, 360, 5, 11, 520, 0.7, 1.4, ['#6a6258', '#423c35', '#9c8f7d']);
        break;
      case 'shield':
        addBurst(30, 'diamond', 140, 380, 3, 7, 40, 0.55, 1.0, ['#ffffff', '#bcd2e6', '#7d98b3']);
        break;
      case 'draw2':
        addBurst(30, 'diamond', 130, 340, 3, 7, 20, 0.55, 1.15, ['#fff4c8', '#e5c36d', '#f4f2ec']);
        break;
      case 'food':
        addBurst(24, 'diamond', 100, 290, 3, 6.5, 60, 0.55, 1.05, ['#fff0cc', '#e8bb6e', '#c98f3f']);
        break;
      case 'trade':
        addBurst(18, 'coin', 120, 290, 5, 9, 360, 0.75, 1.35, ['#ffd978', '#c8d6e3']);
        addBurst(22, 'diamond', 150, 360, 3, 6, 40, 0.55, 1.05, ['#fff2c4', '#dbe7f2']);
        break;
      case 'king':
      case 'victory':
        addBurst(36, 'coin', 150, 440, 7, 13, 380, 1.0, 1.85, ['#ffe694', '#f0be4d', '#fff8d4']);
        addBurst(50, 'diamond', 180, 520, 3.5, 8.5, 65, 0.7, 1.5, ['#ffffff', '#ffe694', '#c9a24b']);
        break;
      case 'regicide':
        slashesRef.current.push({ life: 0, maxLife: 0.6, angle: -0.62, color: '#ff8a8a' });
        slashesRef.current.push({ life: 0, maxLife: 0.65, angle: 0.62, color: '#b32425' });
        addBurst(60, 'spark', 180, 560, 3, 8.5, 220, 0.75, 1.65, ['#ff9a9a', '#d9383a', '#ffd978', '#731212']);
        break;
      case 'hit':
        addBurst(24, 'shard', 140, 380, 4, 8, 360, 0.45, 0.9, ['#ff8a8a', '#b33233', '#f4f2ec']);
        break;
    }
  }, [effect]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let dpr = 1;
    let width = 0;
    let height = 0;
    let lastTime = performance.now();

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth || window.innerWidth;
      height = canvas.clientHeight || window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      const hasActive =
        particlesRef.current.length > 0 ||
        shockwavesRef.current.length > 0 ||
        slashesRef.current.length > 0;

      if (hasActive) {
        ctx.clearRect(0, 0, width, height);

        // 1. Expanding shockwave rings
        for (let i = shockwavesRef.current.length - 1; i >= 0; i--) {
          const sw = shockwavesRef.current[i];
          sw.radius += (sw.maxRadius - sw.radius) * Math.min(1, dt * 6.5) + 45 * dt;
          sw.alpha -= dt * 1.45;
          if (sw.alpha <= 0.01) {
            shockwavesRef.current.splice(i, 1);
            continue;
          }
          ctx.save();
          ctx.strokeStyle = sw.color;
          ctx.globalAlpha = sw.alpha;
          ctx.lineWidth = sw.lineWidth;
          ctx.beginPath();
          ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // 2. Sweeping weapon slash arcs
        for (let i = slashesRef.current.length - 1; i >= 0; i--) {
          const sl = slashesRef.current[i];
          sl.life += dt;
          if (sl.life >= sl.maxLife) {
            slashesRef.current.splice(i, 1);
            continue;
          }
          const t = sl.life / sl.maxLife;
          ctx.save();
          ctx.translate(width * 0.5, height * 0.46);
          ctx.rotate(sl.angle);
          ctx.globalAlpha = (1 - t) * 0.92;
          const len = 160 + t * 220;
          const thickness = (1 - t) * 14 + 1;
          ctx.fillStyle = sl.color;
          ctx.beginPath();
          ctx.ellipse(0, 0, len, thickness * 0.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 3. Tumbling coins, sparks, shards & diamond sparkles
        for (let i = particlesRef.current.length - 1; i >= 0; i--) {
          const p = particlesRef.current[i];
          p.life += dt;
          if (p.life >= p.maxLife) {
            particlesRef.current.splice(i, 1);
            continue;
          }
          p.vy += p.gravity * dt;
          p.vx *= 1 - Math.min(0.6, dt * 1.1);
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.angle += p.spin * dt;
          const fade = 1 - Math.pow(p.life / p.maxLife, 1.5);

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.globalAlpha = Math.max(0, fade);
          ctx.fillStyle = p.color;

          if (p.shape === 'coin') {
            // Tumbling 3D coin spin illusion
            const squash = Math.max(0.22, Math.abs(Math.cos(p.angle * 1.6)));
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size, p.size * squash, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.65)';
            ctx.lineWidth = 1;
            ctx.stroke();
          } else if (p.shape === 'diamond') {
            const s = p.size;
            ctx.beginPath();
            ctx.moveTo(0, -s * 1.5);
            ctx.lineTo(s * 0.55, 0);
            ctx.lineTo(0, s * 1.5);
            ctx.lineTo(-s * 0.55, 0);
            ctx.closePath();
            ctx.fill();
          } else if (p.shape === 'shard') {
            const s = p.size;
            ctx.beginPath();
            ctx.moveTo(-s, -s * 0.5);
            ctx.lineTo(s, -s * 0.2);
            ctx.lineTo(s * 0.4, s);
            ctx.lineTo(-s * 0.6, s * 0.5);
            ctx.closePath();
            ctx.fill();
          } else {
            // Elongated hot spark
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size * 2.2, p.size * 0.48, 0, 0, Math.PI * 2);
            ctx.fill();
          }

          ctx.restore();
        }
      } else {
        ctx.clearRect(0, 0, width, height);
      }

      rafRef.current = window.requestAnimationFrame(loop);
    };

    rafRef.current = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(rafRef.current);
      window.removeEventListener('resize', resize);
    };
  }, []);

  const palette = effect ? EFFECT_PALETTE[effect.kind] : null;
  const showRays =
    effect &&
    (effect.kind === 'gold' ||
      effect.kind === 'king' ||
      effect.kind === 'regicide' ||
      effect.kind === 'victory' ||
      effect.kind === 'shield' ||
      effect.kind === 'catapult');

  return (
    <div className="pointer-events-none select-none fixed inset-0 z-30 overflow-hidden" aria-hidden="true">
      {/* Screen-edge colored vignette flash */}
      {effect && palette && (
        <div
          key={`vig_${effect.id}`}
          className="animate-slot-vignette absolute inset-0"
          style={{
            background: `radial-gradient(ellipse 70% 62% at 50% 48%, rgba(0,0,0,0) 35%, ${palette.vignette} 100%)`,
          }}
        />
      )}

      {/* Rotating sunburst rays for high-impact casino-style slot moments */}
      {showRays && effect && palette && (
        <div
          key={`ray_${effect.id}`}
          className="animate-slot-rays absolute left-1/2 top-[46%] w-[780px] h-[780px] rounded-full"
          style={{
            background: `repeating-conic-gradient(from 0deg, ${palette.rays} 0deg 9deg, rgba(0,0,0,0) 9deg 24deg)`,
            maskImage: 'radial-gradient(circle, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0) 64%)',
            WebkitMaskImage: 'radial-gradient(circle, rgba(0,0,0,0.95) 0%, rgba(0,0,0,0) 64%)',
          }}
        />
      )}

      {/* Live canvas particle fireworks / coins / slashes / shockwaves */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />

      {/* Center metallic casino-slot flash banner */}
      {effect && palette && (
        <div
          key={`ban_${effect.id}`}
          className="animate-slot-banner absolute left-1/2 top-[46%] flex flex-col items-center text-center px-6 py-3"
          style={{
            filter: `drop-shadow(0 0 26px ${palette.glow}) drop-shadow(0 6px 18px rgba(0,0,0,0.92))`,
          }}
        >
          <span
            className="slot-shimmer-text font-display text-2xl sm:text-4xl font-bold tracking-[0.14em] uppercase whitespace-nowrap"
            style={{ backgroundImage: palette.shimmer }}
          >
            {effect.title}
          </span>
          {effect.subtitle && (
            <span className="mt-1 px-2.5 py-0.5 rounded bg-[#0b0a09]/78 border border-[#f4f2ec]/16 text-xs font-medium text-[#ece6d9] whitespace-nowrap">
              {effect.subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
