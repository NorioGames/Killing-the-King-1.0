import { CardType } from '../game/types';

/**
 * Custom copperplate-engraved SVG illustrations for Silver, Food, Rock, and Draw 2,
 * matched to the dark obsidian, cold steel, muted brass, and chiaroscuro woodcut style
 * of the 6 generated collector-edition card illustrations.
 */
export function hasEngravedSvgArt(type: CardType): type is 'silver' | 'food' | 'rock' | 'draw2' {
  return type === 'silver' || type === 'food' || type === 'rock' || type === 'draw2';
}

export function CardArtSvg({ type }: { type: 'silver' | 'food' | 'rock' | 'draw2' }) {
  if (type === 'silver') {
    return (
      <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
        <defs>
          <radialGradient id="sv-bg" cx="50%" cy="46%" r="58%">
            <stop offset="0%" stopColor="#262c33" />
            <stop offset="55%" stopColor="#121417" />
            <stop offset="100%" stopColor="#08090a" />
          </radialGradient>
          <linearGradient id="sv-face" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#e8eef3" />
            <stop offset="40%" stopColor="#a7b2bd" />
            <stop offset="78%" stopColor="#5e6873" />
            <stop offset="100%" stopColor="#32383e" />
          </linearGradient>
          <linearGradient id="sv-rim" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#f3f6f8" />
            <stop offset="50%" stopColor="#6c7680" />
            <stop offset="100%" stopColor="#22262b" />
          </linearGradient>
          <linearGradient id="sv-face-2" x1="15%" y1="5%" x2="85%" y2="95%">
            <stop offset="0%" stopColor="#d7dfe6" />
            <stop offset="45%" stopColor="#8994a0" />
            <stop offset="100%" stopColor="#2c3137" />
          </linearGradient>
        </defs>

        <rect width="200" height="200" fill="url(#sv-bg)" />
        {/* Soft vignette ground shadow */}
        <ellipse cx="100" cy="146" rx="64" ry="14" fill="#000000" opacity="0.72" />

        {/* Back hammered silver coin */}
        <g transform="translate(120 96) rotate(8)">
          <ellipse cx="0" cy="5" rx="41" ry="38" fill="#1e2329" />
          <ellipse cx="0" cy="0" rx="41" ry="38" fill="url(#sv-rim)" />
          <ellipse cx="0" cy="0" rx="35.5" ry="32.5" fill="url(#sv-face-2)" stroke="#23282e" strokeWidth="1.2" />
          <ellipse cx="0" cy="0" rx="29" ry="26.5" fill="none" stroke="#1d2228" strokeWidth="1.1" strokeDasharray="3 2.5" />
          {/* Engraved cross heraldry */}
          <path d="M0 -21 L0 21 M-21 0 L21 0" stroke="#282f36" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M0 -21 L0 21 M-21 0 L21 0" stroke="#e4ebf0" strokeWidth="0.7" opacity="0.65" />
          <circle cx="-11" cy="-10" r="3" fill="#2c333b" />
          <circle cx="11" cy="-10" r="3" fill="#2c333b" />
          <circle cx="-11" cy="10" r="3" fill="#2c333b" />
          <circle cx="11" cy="10" r="3" fill="#2c333b" />
          <circle cx="0" cy="0" r="6" fill="url(#sv-face)" stroke="#23282e" strokeWidth="1.2" />
        </g>

        {/* Front stacked hammered silver coin */}
        <g transform="translate(76 112) rotate(-10)">
          <ellipse cx="0" cy="7" rx="43" ry="39" fill="#171a1f" />
          <ellipse cx="0" cy="3" rx="43" ry="39" fill="#3a4149" />
          <ellipse cx="0" cy="0" rx="43" ry="39" fill="url(#sv-rim)" />
          <ellipse cx="0" cy="0" rx="37" ry="33.5" fill="url(#sv-face)" stroke="#1d2126" strokeWidth="1.2" />
          <ellipse cx="0" cy="0" rx="30.5" ry="27.5" fill="none" stroke="#262d34" strokeWidth="1" strokeDasharray="2.2 2.4" />
          <ellipse cx="0" cy="0" rx="25" ry="22.5" fill="none" stroke="#303841" strokeWidth="0.9" />
          {/* Crowned fleur-de-lis crest engraving */}
          <path
            d="M0 -18 C5 -12, 6 -4, 2 3 L12 -1 C17 -4, 19 -11, 14 -12 C11 -13, 9 -8, 10 -4 C6 1, 3 5, 3 8 L9 8 L9 12 L2 12 L1 18 L-1 18 L-2 12 L-9 12 L-9 8 L-3 8 C-3 5, -6 1, -10 -4 C-9 -8, -11 -13, -14 -12 C-19 -11, -17 -4, -12 -1 L-2 3 C-6 -4, -5 -12, 0 -18 Z"
            fill="#272e35"
            stroke="#eff4f8"
            strokeWidth="0.55"
            opacity="0.9"
          />
          {/* Engraved sheen */}
          <path d="M-24 -22 Q-2 -34 26 -16" fill="none" stroke="#ffffff" strokeWidth="1.5" opacity="0.48" strokeLinecap="round" />
        </g>

        {/* Subtle sparkle specks */}
        <g fill="#e9eff5" opacity="0.8">
          <path d="M52 72 L54 78 L60 80 L54 82 L52 88 L50 82 L44 80 L50 78 Z" transform="scale(0.65) translate(28 38)" />
          <path d="M148 64 L150 69 L155 71 L150 73 L148 78 L146 73 L141 71 L146 69 Z" transform="scale(0.55) translate(120 48)" />
        </g>
      </svg>
    );
  }

  if (type === 'food') {
    return (
      <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
        <defs>
          <radialGradient id="fd-bg" cx="50%" cy="48%" r="58%">
            <stop offset="0%" stopColor="#2a221a" />
            <stop offset="56%" stopColor="#14110e" />
            <stop offset="100%" stopColor="#080706" />
          </radialGradient>
          <linearGradient id="fd-bread" x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stopColor="#e6c48a" />
            <stop offset="42%" stopColor="#a87942" />
            <stop offset="85%" stopColor="#5c3d1e" />
            <stop offset="100%" stopColor="#2f1e0e" />
          </linearGradient>
          <linearGradient id="fd-cup" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#4c4338" />
            <stop offset="32%" stopColor="#d8c39b" />
            <stop offset="62%" stopColor="#8d7856" />
            <stop offset="100%" stopColor="#2c261f" />
          </linearGradient>
          <linearGradient id="fd-wine" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#9e2a2b" />
            <stop offset="100%" stopColor="#420e0f" />
          </linearGradient>
        </defs>

        <rect width="200" height="200" fill="url(#fd-bg)" />
        {/* Table plane shadow */}
        <ellipse cx="100" cy="148" rx="70" ry="13" fill="#000000" opacity="0.78" />
        <line x1="26" y1="145" x2="174" y2="145" stroke="#524637" strokeWidth="1" opacity="0.45" />

        {/* Wooden platter / trencher */}
        <ellipse cx="98" cy="140" rx="64" ry="12" fill="#2c2116" stroke="#66503a" strokeWidth="1" />
        <ellipse cx="98" cy="138" rx="56" ry="8.5" fill="#1d150e" />

        {/* Goblet / chalice */}
        <g transform="translate(126 98)">
          <path d="M-19 -28 L19 -28 L15 2 Q0 14 -15 2 Z" fill="url(#fd-cup)" stroke="#1a140e" strokeWidth="1.2" />
          <ellipse cx="0" cy="-28" rx="19" ry="5.2" fill="#2a1612" stroke="#d8c39b" strokeWidth="1" />
          <ellipse cx="0" cy="-27.2" rx="15" ry="3.3" fill="url(#fd-wine)" />
          {/* Stem & base */}
          <rect x="-3.2" y="10" width="6.4" height="22" rx="1.5" fill="url(#fd-cup)" stroke="#1a140e" strokeWidth="0.9" />
          <ellipse cx="0" cy="19" rx="7" ry="3.2" fill="url(#fd-cup)" stroke="#1a140e" strokeWidth="0.9" />
          <path d="M-16 38 Q0 28 16 38 Z" fill="url(#fd-cup)" stroke="#1a140e" strokeWidth="1.1" />
          <ellipse cx="0" cy="38" rx="16" ry="3.8" fill="#6d5d44" />
          {/* Rim highlight */}
          <path d="M-12 -21 Q-10 -5 -4 3" fill="none" stroke="#f5ecd9" strokeWidth="1.3" opacity="0.45" strokeLinecap="round" />
        </g>

        {/* Artisan scored medieval bread loaf */}
        <g transform="translate(76 118)">
          <path
            d="M-42 16 C-44 -14, -22 -28, 4 -26 C28 -25, 42 -8, 40 16 Q0 24 -42 16 Z"
            fill="url(#fd-bread)"
            stroke="#1e1309"
            strokeWidth="1.4"
          />
          {/* Crosshatched loaf scoring */}
          <path d="M-24 -12 Q-12 -3 -4 8" fill="none" stroke="#f0d9ae" strokeWidth="2.4" strokeLinecap="round" opacity="0.72" />
          <path d="M-23 -11 Q-12 -3 -5 7" fill="none" stroke="#3c2612" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M-6 -19 Q6 -9 14 4" fill="none" stroke="#f0d9ae" strokeWidth="2.4" strokeLinecap="round" opacity="0.72" />
          <path d="M-5 -18 Q6 -9 13 3" fill="none" stroke="#3c2612" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M13 -16 Q23 -8 28 2" fill="none" stroke="#f0d9ae" strokeWidth="2" strokeLinecap="round" opacity="0.65" />
          <path d="M14 -15 Q23 -8 27 1" fill="none" stroke="#3c2612" strokeWidth="1.2" strokeLinecap="round" />
          {/* Woodcut crust rim */}
          <path d="M-36 12 Q0 20 35 12" fill="none" stroke="#2f1c0c" strokeWidth="1.2" opacity="0.6" />
        </g>

        {/* Wheat stalk accent rising on left */}
        <g stroke="#d5bc89" strokeWidth="1.3" fill="#c9a86b" opacity="0.88" transform="translate(46 92) rotate(-22)">
          <line x1="0" y1="42" x2="0" y2="-36" strokeWidth="1.4" />
          {[-28, -19, -10, -1, 8].map((y) => (
            <g key={y}>
              <ellipse cx="-4.5" cy={y} rx="2.4" ry="5" transform={`rotate(-28 -4.5 ${y})`} strokeWidth="0.6" stroke="#2a1d0d" />
              <ellipse cx="4.5" cy={y - 2} rx="2.4" ry="5" transform={`rotate(28 4.5 ${y - 2})`} strokeWidth="0.6" stroke="#2a1d0d" />
            </g>
          ))}
        </g>
      </svg>
    );
  }

  if (type === 'rock') {
    return (
      <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
        <defs>
          <radialGradient id="rk-bg" cx="50%" cy="48%" r="58%">
            <stop offset="0%" stopColor="#262421" />
            <stop offset="56%" stopColor="#121110" />
            <stop offset="100%" stopColor="#080807" />
          </radialGradient>
          <linearGradient id="rk-top" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#c7c2b9" />
            <stop offset="55%" stopColor="#7f7b73" />
            <stop offset="100%" stopColor="#4c4944" />
          </linearGradient>
          <linearGradient id="rk-mid" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#858077" />
            <stop offset="100%" stopColor="#353330" />
          </linearGradient>
          <linearGradient id="rk-dark" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#4a4742" />
            <stop offset="100%" stopColor="#1a1917" />
          </linearGradient>
        </defs>

        <rect width="200" height="200" fill="url(#rk-bg)" />
        <ellipse cx="100" cy="146" rx="68" ry="13" fill="#000000" opacity="0.8" />

        {/* Secondary rubble stone left */}
        <g transform="translate(52 130)">
          <polygon points="-20,12 -14,-8 6,-12 20,0 16,14" fill="url(#rk-dark)" stroke="#11100f" strokeWidth="1.2" />
          <polygon points="-14,-8 6,-12 8,-1 -10,4" fill="url(#rk-mid)" opacity="0.85" />
          <path d="M-12,-6 L5,-10" stroke="#dad5cc" strokeWidth="1" opacity="0.55" />
        </g>

        {/* Secondary rubble stone right */}
        <g transform="translate(148 134)">
          <polygon points="-18,10 -10,-6 8,-9 18,4 10,12" fill="url(#rk-dark)" stroke="#11100f" strokeWidth="1.2" />
          <polygon points="-10,-6 8,-9 4,1 -11,3" fill="url(#rk-mid)" opacity="0.8" />
        </g>

        {/* Main jagged granite boulder with chiselled woodcut facets */}
        <g transform="translate(100 104)">
          <polygon
            points="-52,32 -44,-14 -16,-44 26,-38 52,-4 46,34 8,44 -28,42"
            fill="#23211f"
            stroke="#0e0d0c"
            strokeWidth="1.6"
          />
          {/* Lit upper plane */}
          <polygon points="-44,-14 -16,-44 26,-38 14,-10 -22,-2" fill="url(#rk-top)" stroke="#1c1b19" strokeWidth="1" />
          {/* Right shadow plane */}
          <polygon points="26,-38 52,-4 46,34 14,-10" fill="url(#rk-dark)" stroke="#171614" strokeWidth="1" />
          {/* Center chiselled face */}
          <polygon points="-22,-2 14,-10 46,34 8,44 -16,22" fill="url(#rk-mid)" stroke="#1c1b19" strokeWidth="1" />
          {/* Left facet */}
          <polygon points="-44,-14 -22,-2 -16,22 -52,32" fill="#524f49" stroke="#181715" strokeWidth="1" />
          {/* Lower base shadow */}
          <polygon points="-52,32 -16,22 8,44 -28,42" fill="#2b2926" stroke="#141312" strokeWidth="0.9" />

          {/* Fine woodcut cross-hatching lines */}
          <g stroke="#1c1a18" strokeWidth="0.8" opacity="0.5">
            <line x1="22" y1="-22" x2="36" y2="-10" />
            <line x1="20" y1="-15" x2="40" y2="2" />
            <line x1="18" y1="-7" x2="42" y2="14" />
            <line x1="24" y1="7" x2="40" y2="22" />
            <line x1="-38" y1="12" x2="-24" y2="22" />
            <line x1="-42" y1="20" x2="-28" y2="30" />
          </g>

          {/* Fractures & cracks */}
          <path d="M-16,-44 L-12,-20 L-22,-2 L-8,12 L8,44" fill="none" stroke="#191816" strokeWidth="1.2" opacity="0.7" />
          <path d="M26,-38 L14,-10 L20,10" fill="none" stroke="#141311" strokeWidth="1" opacity="0.7" />
          {/* Crisp top-edge ivory rim light */}
          <polyline points="-43,-14 -16,-43 25,-37" fill="none" stroke="#eae5dc" strokeWidth="1.8" opacity="0.7" strokeLinejoin="round" />
        </g>

        {/* Floating dust grit */}
        <g fill="#bab4aa" opacity="0.45">
          <circle cx="42" cy="84" r="1.4" />
          <circle cx="154" cy="78" r="1.2" />
          <circle cx="138" cy="148" r="1.6" />
          <circle cx="70" cy="150" r="1.1" />
        </g>
      </svg>
    );
  }

  // 'draw2'
  return (
    <svg viewBox="0 0 200 200" className="w-full h-full" aria-hidden="true">
      <defs>
        <radialGradient id="d2-bg" cx="50%" cy="48%" r="58%">
          <stop offset="0%" stopColor="#28231b" />
          <stop offset="56%" stopColor="#12100e" />
          <stop offset="100%" stopColor="#080706" />
        </radialGradient>
        <linearGradient id="d2-gold" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#eed595" />
          <stop offset="50%" stopColor="#c9a24b" />
          <stop offset="100%" stopColor="#6f5522" />
        </linearGradient>
        <linearGradient id="d2-paper" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#23201c" />
          <stop offset="100%" stopColor="#0f0e0c" />
        </linearGradient>
      </defs>

      <rect width="200" height="200" fill="url(#d2-bg)" />
      <ellipse cx="100" cy="156" rx="64" ry="11" fill="#000000" opacity="0.78" />

      {/* Back fanned card */}
      <g transform="translate(80 100) rotate(-14)">
        <rect x="-36" y="-52" width="72" height="104" rx="8" fill="url(#d2-paper)" stroke="url(#d2-gold)" strokeWidth="2.2" />
        <rect x="-29" y="-45" width="58" height="90" rx="5" fill="none" stroke="#c9a24b" strokeWidth="0.9" opacity="0.55" />
        {/* Ornamental diamond pattern */}
        <path d="M0 -30 L18 0 L0 30 L-18 0 Z" fill="none" stroke="url(#d2-gold)" strokeWidth="1.4" opacity="0.75" />
        <path d="M0 -18 L10 0 L0 18 L-10 0 Z" fill="#c9a24b" opacity="0.22" />
        <circle cx="0" cy="0" r="4" fill="#eed595" opacity="0.85" />
      </g>

      {/* Front fanned card */}
      <g transform="translate(116 102) rotate(11)">
        <rect x="-36" y="-52" width="72" height="104" rx="8" fill="#0d0c0a" />
        <rect x="-36" y="-52" width="72" height="104" rx="8" fill="url(#d2-paper)" stroke="url(#d2-gold)" strokeWidth="2.4" />
        <rect x="-29" y="-45" width="58" height="90" rx="5" fill="none" stroke="#e8cf90" strokeWidth="1" opacity="0.7" />
        {/* Engraved sunburst & star */}
        <path d="M0 -32 L19 0 L0 32 L-19 0 Z" fill="none" stroke="url(#d2-gold)" strokeWidth="1.5" />
        <path d="M-24 -38 L-18 -38 M-24 -38 L-24 -32" stroke="#eed595" strokeWidth="1.2" opacity="0.8" />
        <path d="M24 -38 L18 -38 M24 -38 L24 -32" stroke="#eed595" strokeWidth="1.2" opacity="0.8" />
        <path d="M-24 38 L-18 38 M-24 38 L-24 32" stroke="#eed595" strokeWidth="1.2" opacity="0.8" />
        <path d="M24 38 L18 38 M24 38 L24 32" stroke="#eed595" strokeWidth="1.2" opacity="0.8" />
        {/* Central stylized +2 numeral inside medallion */}
        <circle cx="0" cy="0" r="15" fill="#181511" stroke="url(#d2-gold)" strokeWidth="1.4" />
        <text
          x="0"
          y="6"
          textAnchor="middle"
          fontFamily="Cinzel, Georgia, serif"
          fontWeight="700"
          fontSize="16"
          fill="#eed595"
        >
          +2
        </text>
      </g>

      {/* Motion swirl arcs evoking swift card draw */}
      <path d="M36 62 Q78 30 132 42" fill="none" stroke="#e6cd8a" strokeWidth="1.3" opacity="0.35" strokeLinecap="round" strokeDasharray="3 4" />
      <path d="M164 138 Q138 164 78 164" fill="none" stroke="#e6cd8a" strokeWidth="1.1" opacity="0.28" strokeLinecap="round" />
    </svg>
  );
}
