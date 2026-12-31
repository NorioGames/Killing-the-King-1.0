import { useState } from 'react';
import { ASSET_CARD_BACK, CARD_DEFINITIONS } from '../game/cards';
import { CardType } from '../game/types';
import { CardArtSvg, hasEngravedSvgArt } from './CardArtSvg';

interface CardViewProps {
  type: CardType;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  selected?: boolean;
  dimmed?: boolean;
  danger?: boolean;
  stackCount?: number;
  subLabel?: string;
  onClick?: () => void;
  onDoubleClick?: () => void;
  title?: string;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<CardViewProps['size']>, string> = {
  xs: 'w-11 h-11 rounded-[7px]',
  sm: 'w-16 h-16 rounded-[9px]',
  md: 'w-22 h-22 sm:w-24 sm:h-24 rounded-[11px]',
  lg: 'w-28 h-28 sm:w-32 sm:h-32 rounded-[13px]',
  xl: 'w-36 h-36 sm:w-40 sm:h-40 rounded-[15px]',
};

const CATEGORY_BORDER: Record<string, string> = {
  royal: 'border-[#d6b25e]/75',
  attack: 'border-[#b84c4d]/55',
  defense: 'border-[#8fa0b0]/50',
  utility: 'border-[#c9b078]/50',
  economy: 'border-[#c9a24b]/55',
};

const CATEGORY_PIP_COLOR: Record<string, string> = {
  royal: 'text-[#f0d182]',
  attack: 'text-[#f0b4b4]',
  defense: 'text-[#cfd9e2]',
  utility: 'text-[#e8d5a3]',
  economy: 'text-[#ebd088]',
};

export function CardView({
  type,
  size = 'md',
  selected = false,
  dimmed = false,
  danger = false,
  stackCount,
  subLabel,
  onClick,
  onDoubleClick,
  title,
  className = '',
}: CardViewProps) {
  const [imgError, setImgError] = useState(false);
  const def = CARD_DEFINITIONS[type];
  const isKing = type === 'king';
  const useSvgArt = hasEngravedSvgArt(type);
  const showPip = size !== 'xs';

  const frameClass = danger
    ? 'card-frame-danger'
    : selected
      ? 'card-frame-selected'
      : isKing
        ? 'card-frame-king'
        : 'card-frame';

  const interactive = Boolean(onClick || onDoubleClick);
  const Element = interactive ? 'button' : 'div';

  return (
    <Element
      type={interactive ? 'button' : undefined}
      onClick={onClick}
      onDoubleClick={onDoubleClick}
      title={title ?? `${def.name}: ${def.description}`}
      aria-label={title ?? def.name}
      className={[
        'group relative shrink-0 bg-[#0b0a09] overflow-hidden transition-transform duration-150 ease-out select-none',
        SIZE_CLASSES[size],
        frameClass,
        interactive ? 'focus-visible:outline-brass' : '',
        selected ? '-translate-y-2.5 scale-[1.03] z-20' : '',
        !selected && interactive && !dimmed ? 'hover:-translate-y-1.5 hover:scale-[1.03]' : '',
        dimmed ? 'opacity-45 hover:opacity-80' : 'opacity-100',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {/* Artwork layer */}
      {useSvgArt ? (
        <div className="w-full h-full">
          <CardArtSvg type={type} />
        </div>
      ) : !imgError ? (
        <img
          src={def.image}
          alt={def.name}
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          draggable={false}
          className={[
            'w-full h-full object-cover',
            // Seamlessly crop away the subtle outer frame baked into the arrow art
            type === 'arrow' ? 'scale-[1.32]' : type === 'catapult' ? 'scale-[1.04]' : 'scale-[1.02]',
          ].join(' ')}
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center bg-[#0c0b0a] p-1 text-center">
          <span className="font-display text-lg font-bold text-[#f4f2ec] leading-none">
            {def.shortLabel}
          </span>
          <span className="text-[10px] text-[#a6a095] mt-1 leading-tight truncate max-w-full">
            {def.name}
          </span>
        </div>
      )}

      {/* Subtle collector-edition inner engraved hairline border */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-[3px] rounded-[inherit] border ${
          danger ? 'border-[#e05b5c]/80' : CATEGORY_BORDER[def.category]
        }`}
      />

      {/* Corner tick filigree on medium+ cards */}
      {(size === 'md' || size === 'lg' || size === 'xl') && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <span className="absolute top-[5px] right-[5px] w-1.5 h-1.5 border-t border-r border-[#f4f2ec]/40" />
          <span className="absolute bottom-[5px] left-[5px] w-1.5 h-1.5 border-b border-l border-[#f4f2ec]/40" />
          <span className="absolute bottom-[5px] right-[5px] w-1.5 h-1.5 border-b border-r border-[#f4f2ec]/40" />
        </div>
      )}

      {/* Hover foil sheen */}
      {interactive && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
          style={{
            background:
              'linear-gradient(125deg, rgba(255,248,225,0) 20%, rgba(255,248,225,0.14) 48%, rgba(255,248,225,0) 68%)',
          }}
        />
      )}

      {/* Subtle top-left etched rank/value pip */}
      {showPip && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-[5px] left-[5px] px-1 py-0.5 rounded-[3px] bg-[#0b0a09]/82 border border-[#f4f2ec]/16 font-display font-bold leading-none tabular-nums ${
            size === 'sm' ? 'text-[8px]' : 'text-[9px]'
          } ${CATEGORY_PIP_COLOR[def.category]}`}
        >
          {def.shortLabel}
        </span>
      )}

      {typeof stackCount === 'number' && stackCount > 1 && (
        <span className="absolute top-1 right-1 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums leading-none bg-[#0b0a09]/92 text-[#f4f2ec] border border-[#f4f2ec]/35 rounded">
          ×{stackCount}
        </span>
      )}

      {subLabel && (
        <span
          className={`absolute bottom-0 inset-x-0 px-1 py-0.5 text-[10px] font-semibold tracking-tight text-center leading-tight ${
            danger
              ? 'bg-[#b33233]/94 text-[#f4f2ec]'
              : isKing
                ? 'bg-gradient-to-r from-[#b8923e] via-[#d8b461] to-[#b8923e] text-[#0b0a09]'
                : 'bg-[#0b0a09]/88 text-[#f4f2ec]'
          }`}
        >
          {subLabel}
        </span>
      )}
    </Element>
  );
}

interface CardBackProps {
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  count?: number;
  selected?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
  className?: string;
}

export function CardBack({
  size = 'md',
  count,
  selected = false,
  onClick,
  ariaLabel = 'Face-down card',
  className = '',
}: CardBackProps) {
  const [imgError, setImgError] = useState(false);
  const interactive = Boolean(onClick);
  const Element = interactive ? 'button' : 'div';

  return (
    <Element
      type={interactive ? 'button' : undefined}
      onClick={onClick}
      aria-label={ariaLabel}
      className={[
        'group relative shrink-0 bg-[#0b0a09] overflow-hidden transition-transform duration-150 ease-out select-none',
        SIZE_CLASSES[size],
        selected ? 'card-frame-selected -translate-y-2' : 'card-frame',
        interactive ? 'hover:-translate-y-1.5 hover:scale-[1.03]' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {!imgError ? (
        <img
          src={ASSET_CARD_BACK}
          alt="Killing the King card back"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          draggable={false}
          className="w-full h-full object-cover scale-[1.03]"
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-[#0b0a09]">
          <span className="font-display text-sm font-bold text-[#e6c982]">KTK</span>
        </div>
      )}

      {/* Subtle brass sheen rim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-[#c9a24b]/40"
      />

      {typeof count === 'number' && (
        <span className="absolute bottom-1 right-1 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums leading-none bg-[#0b0a09]/92 text-[#f4f2ec] border border-[#c9a24b]/45 rounded">
          {count}
        </span>
      )}
    </Element>
  );
}
