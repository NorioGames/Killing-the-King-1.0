import { useEffect, useRef, useState } from 'react';
import { Crown, Shield, X } from 'lucide-react';
import {
  ALL_CARD_TYPES,
  ASSET_RULES_SHEET,
  CARD_DEFINITIONS,
  sortHand,
} from '../game/cards';
import { canDropCardOnHit } from '../game/engine';
import {
  BotPace,
  GameOutcome,
  GameState,
  LogEntry,
  PendingDefense,
  PendingFoodSteal,
  PendingSell,
  PendingTradeResponse,
  PersistentStats,
  Player,
  PrivateReveal,
} from '../game/types';
import { CardBack, CardView } from './CardView';

function ModalBackdrop({
  children,
  onClose,
}: {
  children: React.ReactNode;
  onClose?: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/78 backdrop-blur-sm"
      onClick={onClose ? (e) => e.target === e.currentTarget && onClose() : undefined}
    >
      <div className="animate-modal-enter w-full sm:max-w-2xl max-h-[92dvh] overflow-y-auto rounded-t-2xl sm:rounded-2xl bg-[#141210] border-t sm:border border-[#f4f2ec]/16 shadow-2xl p-4 sm:p-6 pb-safe text-[#f4f2ec]">
        {children}
      </div>
    </div>
  );
}

/* 1. DEFENSE MODAL */
export function DefenseModal({
  state,
  pending,
  defender,
  onBlockTableShield,
  onBlockHandShield,
  onDropCard,
}: {
  state: GameState;
  pending: PendingDefense;
  defender: Player;
  onBlockTableShield: (shieldId: string) => void;
  onBlockHandShield: (cardId: string) => void;
  onDropCard: (cardId: string) => void;
}) {
  const attacker = state.players.find((p) => p.id === pending.attackerId);
  const handShields = defender.hand.filter((c) => c.type === 'shield');
  const sortedHand = sortHand(defender.hand);
  const onlyKingLeft = defender.hand.length === 1 && defender.hand[0].type === 'king';
  const weaponDef = CARD_DEFINITIONS[pending.cardType];

  return (
    <ModalBackdrop>
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <CardView type={pending.cardType} size="sm" />
          <div>
            <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#f4f2ec]">
              Incoming Attack
            </h2>
            <p className="text-sm text-[#c9c3b7] mt-0.5 tabular-nums">
              {attacker?.name ?? 'Opponent'} played {weaponDef.name} ·{' '}
              <span className="text-[#e67e7e] font-semibold">
                {pending.hitsRemaining} hit{pending.hitsRemaining > 1 ? 's' : ''} remaining
              </span>
            </p>
          </div>
        </div>
      </div>

      {/* Block options */}
      {(defender.tableShields.length > 0 || handShields.length > 0) && (
        <div className="mt-5 pt-4 border-t border-[#f4f2ec]/10">
          <p className="text-xs font-medium text-[#a6a095] mb-2.5">Block with a Shield</p>
          <div className="flex flex-wrap gap-2.5">
            {defender.tableShields.map((ts) => (
              <button
                key={ts.id}
                type="button"
                onClick={() => onBlockTableShield(ts.id)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1e252c] hover:bg-[#27313b] border border-[#9aa5b1]/45 text-sm font-medium text-[#f4f2ec] transition-colors"
              >
                <Shield className="w-4 h-4 text-[#9aa5b1]" />
                <span>
                  Use Table Shield ({ts.remainingBlocks} block{ts.remainingBlocks > 1 ? 's' : ''} left)
                </span>
              </button>
            ))}
            {handShields.length > 0 && (
              <button
                type="button"
                onClick={() => onBlockHandShield(handShields[0].id)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#212529] hover:bg-[#2d3339] border border-[#f4f2ec]/25 text-sm font-medium text-[#f4f2ec] transition-colors"
              >
                <Shield className="w-4 h-4 text-[#f4f2ec]" />
                <span>
                  Play Shield from Hand{' '}
                  {pending.hitsRemaining === 1
                    ? '(blocks 1, keeps 1 on table)'
                    : '(blocks 2 hits)'}
                </span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Take a hit */}
      <div className="mt-5 pt-4 border-t border-[#f4f2ec]/10">
        <p className="text-xs font-medium text-[#a6a095] mb-1">
          {onlyKingLeft
            ? 'The King is your last card — taking this hit kills The King and ends the game.'
            : 'Or take 1 hit and drop a card from your hand:'}
        </p>

        {onlyKingLeft && (
          <p className="text-xs font-semibold text-[#e67e7e] mb-3">
            Warning: dropping The King kills you and awards the victory to {attacker?.name ?? 'the attacker'}.
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-2.5 justify-center sm:justify-start">
          {sortedHand.map((card) => {
            const allowed = canDropCardOnHit(defender.hand, card.id);
            const isRock = card.type === 'rock';
            const isKingDanger = card.type === 'king' && onlyKingLeft;
            return (
              <div key={card.id} className="flex flex-col items-center gap-1">
                <CardView
                  type={card.type}
                  size="md"
                  dimmed={!allowed}
                  danger={isKingDanger}
                  subLabel={
                    isKingDanger
                      ? 'Kill King'
                      : card.type === 'king'
                        ? 'Last only'
                        : isRock
                          ? 'Drop'
                          : undefined
                  }
                  onClick={allowed ? () => onDropCard(card.id) : undefined}
                />
                <span className="text-[10px] text-[#a6a095]">
                  {CARD_DEFINITIONS[card.type].name}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </ModalBackdrop>
  );
}

/* 2. FOOD STEAL MODAL (Pick face-down random card) */
export function FoodStealModal({
  state,
  pending,
  onPickCard,
}: {
  state: GameState;
  pending: PendingFoodSteal;
  onPickCard: (cardId: string) => void;
}) {
  const target = state.players.find((p) => p.id === pending.targetId);

  return (
    <ModalBackdrop>
      <div className="flex items-center gap-3.5">
        <CardView type="food" size="sm" />
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#f4f2ec]">
            Steal a Random Card
          </h2>
          <p className="text-sm text-[#c9c3b7] mt-0.5">
            Choose 1 face-down card from {target?.name ?? 'opponent'}&apos;s hand ({pending.shuffledCardIds.length} cards).
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
        {pending.shuffledCardIds.map((cardId, idx) => (
          <div key={cardId} className="flex flex-col items-center gap-1">
            <CardBack
              size="md"
              onClick={() => onPickCard(cardId)}
              ariaLabel={`Pick face-down card ${idx + 1}`}
            />
            <span className="text-[10px] text-[#a6a095] tabular-nums">#{idx + 1}</span>
          </div>
        ))}
      </div>
    </ModalBackdrop>
  );
}

/* 3. SILVER / GOLD SELL MODAL */
export function SellModal({
  state,
  pending,
  seller,
  onConfirmSell,
}: {
  state: GameState;
  pending: PendingSell;
  seller: Player;
  onConfirmSell: (cardIds: string[]) => void;
}) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const buyer = state.players.find((p) => p.id === pending.buyerId);
  const sortedHand = sortHand(seller.hand);

  const toggle = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= pending.requiredCount) return prev;
      return [...prev, id];
    });
  };

  const currencyName = CARD_DEFINITIONS[pending.currencyType].name;

  return (
    <ModalBackdrop>
      <div className="flex items-center gap-3.5">
        <CardView type={pending.currencyType} size="sm" />
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#f4f2ec]">
            Choose {pending.requiredCount} Card{pending.requiredCount > 1 ? 's' : ''} to Sell
          </h2>
          <p className="text-sm text-[#c9c3b7] mt-0.5">
            {buyer?.name ?? 'Opponent'} played {currencyName}. They cannot see other cards — Rocks and even The King can be sold.
          </p>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap justify-center sm:justify-start gap-2.5">
        {sortedHand.map((card) => {
          const isSelected = selectedIds.includes(card.id);
          return (
            <div key={card.id} className="flex flex-col items-center gap-1">
              <CardView
                type={card.type}
                size="md"
                selected={isSelected}
                subLabel={
                  card.type === 'king'
                    ? 'Pass King'
                    : card.type === 'rock'
                      ? 'Fodder'
                      : undefined
                }
                onClick={() => toggle(card.id)}
              />
              <span className="text-[10px] text-[#a6a095]">
                {CARD_DEFINITIONS[card.type].name}
              </span>
            </div>
          );
        })}
      </div>

      <div className="sticky bottom-0 -mx-4 sm:-mx-6 px-4 sm:px-6 mt-6 pt-3 pb-1 bg-[#141210]/95 backdrop-blur-sm flex items-center justify-between gap-4 border-t border-[#f4f2ec]/10">
        <span className="text-xs text-[#a6a095] tabular-nums">
          Selected {selectedIds.length} / {pending.requiredCount}
        </span>
        <button
          type="button"
          disabled={selectedIds.length !== pending.requiredCount}
          onClick={() => onConfirmSell(selectedIds)}
          className="px-5 py-2.5 rounded-lg bg-[#c9a24b] hover:bg-[#d8b461] disabled:bg-[#2a2622] disabled:text-[#736c61] text-sm font-bold text-[#0b0a09] transition-colors"
        >
          Hand Over Cards
        </button>
      </div>
    </ModalBackdrop>
  );
}

/* 4. TRADE OFFER PICKER (choose card to offer) */
export function TradeOfferModal({
  player,
  onSelectCard,
  onClose,
}: {
  player: Player;
  onSelectCard: (cardId: string) => void;
  onClose: () => void;
}) {
  const sortedHand = sortHand(player.hand);

  return (
    <ModalBackdrop onClose={onClose}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#f4f2ec]">
            Propose Secret Trade
          </h2>
          <p className="text-sm text-[#c9c3b7] mt-0.5">
            Choose 1 card from your hand to offer in exchange for 1 secret card. You may offer The King.
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-md text-[#a6a095] hover:text-[#f4f2ec]"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="mt-5 flex flex-wrap justify-center sm:justify-start gap-2.5">
        {sortedHand.map((card) => (
          <div key={card.id} className="flex flex-col items-center gap-1">
            <CardView
              type={card.type}
              size="md"
              subLabel={card.type === 'king' ? 'Offer King' : undefined}
              onClick={() => onSelectCard(card.id)}
            />
            <span className="text-[10px] text-[#a6a095]">
              {CARD_DEFINITIONS[card.type].name}
            </span>
          </div>
        ))}
      </div>
    </ModalBackdrop>
  );
}

/* 5. TRADE RESPONSE MODAL */
export function TradeResponseModal({
  state,
  pending,
  target,
  onAccept,
  onDecline,
}: {
  state: GameState;
  pending: PendingTradeResponse;
  target: Player;
  onAccept: (returnCardId: string) => void;
  onDecline: () => void;
}) {
  const proposer = state.players.find((p) => p.id === pending.proposerId);
  const sortedHand = sortHand(target.hand);

  return (
    <ModalBackdrop>
      <div>
        <h2 className="font-display text-xl sm:text-2xl font-semibold text-[#f4f2ec]">
          Secret Trade Offer
        </h2>
        <p className="text-sm text-[#c9c3b7] mt-1">
          {proposer?.name ?? 'Opponent'} offers you 1 face-down card in exchange for 1 card of your choice.
        </p>
      </div>

      <div className="mt-5 flex flex-wrap justify-center sm:justify-start gap-2.5">
        {sortedHand.map((card) => (
          <div key={card.id} className="flex flex-col items-center gap-1">
            <CardView
              type={card.type}
              size="md"
              subLabel={card.type === 'king' ? 'Pass King' : undefined}
              onClick={() => onAccept(card.id)}
            />
            <span className="text-[10px] text-[#a6a095]">
              {CARD_DEFINITIONS[card.type].name}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-6 flex justify-end pt-4 border-t border-[#f4f2ec]/10">
        <button
          type="button"
          onClick={onDecline}
          className="px-4 py-2 rounded-lg border border-[#f4f2ec]/25 text-sm font-medium text-[#e6e0d5] hover:bg-[#f4f2ec]/10 transition-colors"
        >
          Decline Trade
        </button>
      </div>
    </ModalBackdrop>
  );
}

/* 6. PRIVATE REVEAL MODAL */
export function PrivateRevealModal({
  reveal,
  onClose,
}: {
  reveal: PrivateReveal;
  onClose: () => void;
}) {
  return (
    <ModalBackdrop onClose={onClose}>
      <div className="text-center">
        <h2
          className={`font-display text-xl sm:text-2xl font-semibold ${
            reveal.tone === 'gold'
              ? 'text-[#d9b664]'
              : reveal.tone === 'crimson'
                ? 'text-[#e67e7e]'
                : 'text-[#f4f2ec]'
          }`}
        >
          {reveal.title}
        </h2>
        <p className="text-sm text-[#c9c3b7] mt-1">{reveal.subtitle}</p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3.5">
          {reveal.cards.map((card) => (
            <div key={card.id} className="flex flex-col items-center gap-1.5">
              <CardView type={card.type} size="lg" />
              <span className="text-xs font-medium text-[#e8e3d9]">
                {CARD_DEFINITIONS[card.type].name}
              </span>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-6 px-6 py-2.5 rounded-lg bg-[#f4f2ec] hover:bg-white text-[#0b0a09] text-sm font-semibold transition-colors"
        >
          Continue
        </button>
      </div>
    </ModalBackdrop>
  );
}

/* 7. RULES & CARD REFERENCE MODAL */
export function RulesModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<'guide' | 'sheet'>('guide');

  return (
    <ModalBackdrop onClose={onClose}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#f4f2ec]">
            How to Play
          </h2>
          <p className="text-xs text-[#a6a095] mt-0.5 tabular-nums">
            159 action cards · 1 King card · Recommended 3–6 players
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-md text-[#a6a095] hover:text-[#f4f2ec]"
          aria-label="Close rules"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Tab selector */}
      <div className="mt-4 inline-flex gap-1 p-1 rounded-lg bg-[#0b0a09] border border-[#f4f2ec]/10">
        <button
          type="button"
          onClick={() => setTab('guide')}
          className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
            tab === 'guide' ? 'bg-[#f4f2ec] text-[#0b0a09]' : 'text-[#b5aea2] hover:text-[#f4f2ec]'
          }`}
        >
          Rules &amp; Card Guide
        </button>
        <button
          type="button"
          onClick={() => setTab('sheet')}
          className={`px-3.5 py-1.5 rounded-md text-xs font-medium transition-colors ${
            tab === 'sheet' ? 'bg-[#f4f2ec] text-[#0b0a09]' : 'text-[#b5aea2] hover:text-[#f4f2ec]'
          }`}
        >
          Original Rules Sheet
        </button>
      </div>

      {tab === 'guide' ? (
        <div className="mt-5 space-y-5">
          <div className="space-y-2 text-sm text-[#d6d0c5] leading-relaxed">
            <p>
              <strong className="text-[#f4f2ec]">Goal:</strong> Be the last player standing while holding The King card. If The King is killed at any point, the game ends immediately and the attacker wins.
            </p>
            <p>
              <strong className="text-[#f4f2ec]">Setup &amp; Turn:</strong> Each player is dealt 8 cards with The King randomly hidden among them. On your turn, draw 1 card and play 1 action (or skip). You may also propose 1 secret trade per turn.
            </p>
            <p>
              <strong className="text-[#f4f2ec]">The King Rule:</strong> The King must be the last card dropped when taking a hit — however, it can be stolen (Food), sold (Silver/Gold), or traded to force another player to become The King.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-[#f4f2ec]/10">
            {ALL_CARD_TYPES.map((type) => {
              const def = CARD_DEFINITIONS[type];
              return (
                <div
                  key={type}
                  className="flex items-start gap-3 p-2.5 rounded-lg bg-[#0d0c0a] border border-[#f4f2ec]/8"
                >
                  <CardView type={type} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-baseline gap-2">
                      <span className="font-display text-sm font-semibold text-[#f4f2ec]">
                        {def.name}
                      </span>
                      <span className="text-[11px] text-[#a6a095] tabular-nums">
                        {def.count} card{def.count > 1 ? 's' : ''}
                      </span>
                    </div>
                    <p className="text-xs text-[#b5aea2] mt-1 leading-snug">
                      {def.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="mt-5 rounded-xl overflow-hidden border border-[#f4f2ec]/15 bg-white">
          <img
            src={ASSET_RULES_SHEET}
            alt="Original Killing the King rules sheet"
            referrerPolicy="no-referrer"
            className="w-full h-auto object-contain"
          />
        </div>
      )}
    </ModalBackdrop>
  );
}

/* 9. STATS MODAL */
export function StatsModal({
  stats,
  onClear,
  onClose,
}: {
  stats: PersistentStats;
  onClear: () => void;
  onClose: () => void;
}) {
  const winRate =
    stats.gamesPlayed > 0 ? Math.round((stats.wins / stats.gamesPlayed) * 100) : 0;

  return (
    <ModalBackdrop onClose={onClose}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-semibold text-[#f4f2ec]">
            Match Record
          </h2>
          <p className="text-xs text-[#a6a095] mt-0.5">
            Saved locally on this device
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-md text-[#a6a095] hover:text-[#f4f2ec]"
          aria-label="Close stats"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Played', value: stats.gamesPlayed },
          { label: 'Wins', value: `${stats.wins} (${winRate}%)` },
          { label: 'Won as King', value: stats.winsAsKing },
          { label: 'Regicides', value: stats.regicides },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-lg bg-[#0d0c0a] border border-[#f4f2ec]/10 p-3"
          >
            <p className="text-[11px] text-[#a6a095]">{item.label}</p>
            <p className="text-xl font-semibold text-[#f4f2ec] tabular-nums mt-0.5">
              {item.value}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-5 pt-4 border-t border-[#f4f2ec]/10">
        <h3 className="text-xs font-medium text-[#a6a095] mb-2.5">Recent Matches</h3>
        {stats.history.length === 0 ? (
          <p className="text-sm text-[#7e776c] py-4 text-center">
            No completed matches yet.
          </p>
        ) : (
          <div className="space-y-1.5 max-h-56 overflow-y-auto">
            {stats.history.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-[#0d0c0a] text-xs tabular-nums"
              >
                <span className={m.result === 'win' ? 'text-[#d9b664] font-semibold' : 'text-[#b5aea2]'}>
                  {m.result === 'win'
                    ? m.reason === 'king_killed'
                      ? 'Win (Regicide)'
                      : 'Win (King)'
                    : 'Defeat'}
                </span>
                <span className="text-[#a6a095]">
                  {m.playerCount}p · {m.turns} turns · {m.date}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {stats.gamesPlayed > 0 && (
        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClear}
            className="text-xs text-[#a6a095] hover:text-[#e67e7e] transition-colors"
          >
            Reset stats
          </button>
        </div>
      )}
    </ModalBackdrop>
  );
}

/* 10. GAME LOG DRAWER (mobile / compact view) */
export function LogDrawer({
  logs,
  botPace,
  onChangeBotPace,
  onClose,
}: {
  logs: LogEntry[];
  botPace: BotPace;
  onChangeBotPace: (pace: BotPace) => void;
  onClose: () => void;
}) {
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs.length]);

  const paces: Array<{ value: BotPace; label: string }> = [
    { value: 'slow', label: 'Slow' },
    { value: 'normal', label: 'Normal' },
    { value: 'fast', label: 'Fast' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-[2px]"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <aside className="w-full max-w-sm h-full bg-[#12100e] border-l border-[#f4f2ec]/14 flex flex-col pt-safe pb-safe">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#f4f2ec]/10">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#f4f2ec]">
              Battle Log
            </h2>
            <p className="text-[11px] text-[#a6a095] mt-0.5">Oldest to newest</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-md text-[#a6a095] hover:text-[#f4f2ec]"
            aria-label="Close log"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 px-5 py-2.5 border-b border-[#f4f2ec]/8">
          <span className="text-[11px] text-[#a6a095]">Bot Pace</span>
          <div className="inline-flex gap-0.5 p-0.5 rounded-md bg-[#0b0a09] border border-[#f4f2ec]/10">
            {paces.map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => onChangeBotPace(p.value)}
                className={`px-2.5 py-1 rounded text-[11px] font-medium transition-colors ${
                  botPace === p.value
                    ? 'bg-[#f4f2ec] text-[#0b0a09]'
                    : 'text-[#a6a095] hover:text-[#f4f2ec]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-2 hand-scroll">
          {logs.map((entry, idx) => {
            const isLatest = idx === logs.length - 1;
            const prevTurn = idx > 0 ? logs[idx - 1].turn : null;
            const showTurnBreak = prevTurn !== entry.turn;
            return (
              <div key={entry.id}>
                {showTurnBreak && (
                  <p className={`text-[10px] font-semibold tracking-wider text-[#8f887b] uppercase tabular-nums ${idx === 0 ? 'mb-1.5' : 'mt-3 mb-1.5 pt-2 border-t border-[#f4f2ec]/8'}`}>
                    Turn {entry.turn}
                  </p>
                )}
                <div
                  className={`text-xs leading-relaxed px-2 py-1.5 rounded-md transition-colors ${
                    isLatest
                      ? 'bg-[#211d17] border border-[#c9a24b]/35'
                      : 'border border-transparent'
                  }`}
                >
                  <span
                    className={
                      entry.tone === 'crimson'
                        ? 'text-[#ed9b9b]'
                        : entry.tone === 'gold'
                          ? 'text-[#e5c980]'
                          : entry.tone === 'steel'
                            ? 'text-[#c4ced8]'
                            : 'text-[#dcd6ca]'
                    }
                  >
                    {entry.text}
                  </span>
                </div>
              </div>
            );
          })}
          <div ref={endRef} />
        </div>
      </aside>
    </div>
  );
}

/* 11. GAME OVER MODAL */
export function GameOverModal({
  state,
  outcome,
  canPlayAgain = true,
  onPlayAgain,
  onMainMenu,
}: {
  state: GameState;
  outcome: GameOutcome;
  canPlayAgain?: boolean;
  onPlayAgain: () => void;
  onMainMenu: () => void;
}) {
  return (
    <ModalBackdrop>
      <div className="text-center">
        <div className="flex justify-center mb-4">
          <CardView
            type="king"
            size="lg"
            danger={outcome.reason === 'king_killed'}
            subLabel={outcome.reason === 'king_killed' ? 'King Killed' : 'Reigned'}
          />
        </div>
        <h2 className="font-display text-2xl sm:text-4xl font-semibold text-[#f4f2ec]">
          {outcome.reason === 'king_killed'
            ? 'The King Has Fallen'
            : `${outcome.winnerName} Wins`}
        </h2>
        <p className="text-sm text-[#c9c3b7] mt-2">
          {outcome.reason === 'king_killed'
            ? `${outcome.killerName} dealt the killing blow to ${outcome.kingHolderName} (The King) on turn ${outcome.turnsPlayed}.`
            : `${outcome.winnerName} survived as the last player standing, holding The King, after ${outcome.turnsPlayed} turns.`}
        </p>

        {/* Standings table */}
        <div className="mt-6 text-left overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-[#f4f2ec]/14 text-[#a6a095]">
                <th className="py-2 pr-3 font-medium">Player</th>
                <th className="py-2 px-2 font-medium text-right">Cards</th>
                <th className="py-2 px-2 font-medium text-right">Hits</th>
                <th className="py-2 px-2 font-medium text-right">Blocked</th>
                <th className="py-2 pl-2 font-medium text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f4f2ec]/8 tabular-nums">
              {state.players.map((p) => {
                const isWinner = p.id === outcome.winnerId;
                const heldKing = p.id === outcome.kingHolderId;
                return (
                  <tr key={p.id} className={isWinner ? 'text-[#e8cb83]' : 'text-[#d6d0c5]'}>
                    <td className="py-2 pr-3 font-medium">
                      <span className="inline-flex items-center gap-1.5">
                        {heldKing && <Crown className="w-3.5 h-3.5 text-[#c9a24b]" />}
                        <span>{p.name}</span>
                      </span>
                    </td>
                    <td className="py-2 px-2 text-right">{p.hand.length}</td>
                    <td className="py-2 px-2 text-right">{p.attacksLanded}</td>
                    <td className="py-2 px-2 text-right">{p.hitsBlocked}</td>
                    <td className="py-2 pl-2 text-right whitespace-nowrap">
                      {isWinner
                        ? 'Winner'
                        : p.id === outcome.kingHolderId && outcome.reason === 'king_killed'
                          ? 'King (Killed)'
                          : p.eliminated
                            ? `Out T${p.eliminatedTurn}`
                            : 'Survived'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          {canPlayAgain ? (
            <button
              type="button"
              onClick={onPlayAgain}
              className="px-6 py-2.5 rounded-lg bg-[#c9a24b] hover:bg-[#d8b461] text-[#0b0a09] font-display text-sm font-bold tracking-wider transition-colors"
            >
              Play Again
            </button>
          ) : (
            <span className="text-xs text-[#a6a095] px-2">
              Waiting for host to start the next match…
            </span>
          )}
          <button
            type="button"
            onClick={onMainMenu}
            className="px-5 py-2.5 rounded-lg border border-[#f4f2ec]/22 text-sm font-medium text-[#e6e0d5] hover:bg-[#f4f2ec]/10 transition-colors"
          >
            Main Menu
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
}
