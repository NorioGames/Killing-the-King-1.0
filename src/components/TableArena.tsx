import { useEffect, useMemo, useRef } from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  Bot,
  Crown,
  Minus,
  Music,
  Plus,
  RotateCcw,
  ScrollText,
  Share2,
  Shield,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ASSET_LOGO,
  ASSET_POSTER,
  CARD_DEFINITIONS,
  hasKing,
  isAttackCard,
  sortHand,
} from '../game/cards';
import {
  BotPace,
  CardInstance,
  FloatingFeedback,
  GameState,
  Player,
} from '../game/types';
import { BattlefieldArrows } from './BattlefieldArrows';
import { CardBack, CardView } from './CardView';

export type TargetingState =
  | {
      kind: 'attack';
      cardId: string;
      cardType: 'sword' | 'arrow' | 'catapult';
      maxHits: number;
      assignments: Record<string, number>;
    }
  | {
      kind: 'single_target';
      cardId: string;
      cardType: 'food' | 'silver' | 'gold';
    }
  | {
      kind: 'trade_pick_target';
      cardId: string;
    };

interface TableArenaProps {
  state: GameState;
  viewerPlayer: Player;
  isViewerTurn: boolean;
  selectedCardId: string | null;
  targeting: TargetingState | null;
  groupHand: boolean;
  muted: boolean;
  musicEnabled: boolean;
  botPace: BotPace;
  feedbacks: FloatingFeedback[];
  onSelectCard: (cardId: string | null) => void;
  onDrawCard: () => void;
  onPlaySelectedCard: () => void;
  onDoubleClickCard: (card: CardInstance) => void;
  onSkipTurn: () => void;
  onOpenTradeMode: () => void;
  onTargetPlayerClick: (targetId: string) => void;
  onAdjustAttackHit: (targetId: string, delta: 1 | -1) => void;
  onConfirmAttack: () => void;
  onCancelTargeting: () => void;
  onToggleGroupHand: () => void;
  onToggleMute: () => void;
  onToggleMusic: () => void;
  onChangeBotPace: (pace: BotPace) => void;
  onOpenRules: () => void;
  onOpenLog: () => void;
  onRequestNewGame: () => void;
  roomCode?: string | null;
  connectedIds?: string[];
  onCopyInvite?: () => void;
}

export function TableArena({
  state,
  viewerPlayer,
  isViewerTurn,
  selectedCardId,
  targeting,
  groupHand,
  muted,
  musicEnabled,
  botPace,
  feedbacks,
  onSelectCard,
  onDrawCard,
  onPlaySelectedCard,
  onDoubleClickCard,
  onSkipTurn,
  onOpenTradeMode,
  onTargetPlayerClick,
  onAdjustAttackHit,
  onConfirmAttack,
  onCancelTargeting,
  onToggleGroupHand,
  onToggleMute,
  onToggleMusic,
  onChangeBotPace,
  onOpenRules,
  onOpenLog,
  onRequestNewGame,
  roomCode,
  connectedIds,
  onCopyInvite,
}: TableArenaProps) {
  const activePlayer = state.players[state.currentPlayerIndex];
  const logEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [state.logs.length]);
  const viewerIsKing = hasKing(viewerPlayer.hand);
  const viewerIndex = state.players.findIndex((p) => p.id === viewerPlayer.id);

  // Arrange opponents clockwise starting after the viewer
  const opponents = useMemo(() => {
    const ordered: Player[] = [];
    for (let i = 1; i < state.players.length; i++) {
      ordered.push(state.players[(viewerIndex + i) % state.players.length]);
    }
    return ordered;
  }, [state.players, viewerIndex]);

  const orderedHand = useMemo(
    () => (groupHand ? sortHand(viewerPlayer.hand) : viewerPlayer.hand),
    [viewerPlayer.hand, groupHand]
  );

  // Group count summary for compact display when hand gets big
  const selectedCard = viewerPlayer.hand.find((c) => c.id === selectedCardId) ?? null;
  const selectedDef = selectedCard ? CARD_DEFINITIONS[selectedCard.type] : null;

  const assignedHits = targeting?.kind === 'attack'
    ? Object.values(targeting.assignments).reduce((a, b) => a + b, 0)
    : 0;
  const hitsLeftToAssign =
    targeting?.kind === 'attack' ? targeting.maxHits - assignedHits : 0;

  const topDiscard = state.discardPile[state.discardPile.length - 1] ?? null;

  // Determine contextual banner prompt
  const promptText = (() => {
    const pending = state.pending;
    if (pending) {
      if (pending.kind === 'defense') {
        const defenderId = pending.defenderId;
        const d = state.players.find((p) => p.id === defenderId);
        return `${d?.name ?? 'Player'} is defending (${pending.hitsRemaining} hit${pending.hitsRemaining > 1 ? 's' : ''} incoming)`;
      }
      if (pending.kind === 'food_steal') {
        const actorId = pending.actorId;
        const targetId = pending.targetId;
        const a = state.players.find((p) => p.id === actorId);
        const t = state.players.find((p) => p.id === targetId);
        return `${a?.name ?? 'Player'} is choosing a random card from ${t?.name ?? 'target'}`;
      }
      if (pending.kind === 'sell') {
        const sellerId = pending.sellerId;
        const s = state.players.find((p) => p.id === sellerId);
        return `${s?.name ?? 'Player'} is choosing ${pending.requiredCount} card${pending.requiredCount > 1 ? 's' : ''} to sell`;
      }
      if (pending.kind === 'trade_response') {
        const targetId = pending.targetId;
        const t = state.players.find((p) => p.id === targetId);
        return `Waiting for ${t?.name ?? 'player'} to respond to trade offer`;
      }
    }
    if (targeting?.kind === 'attack') {
      const cardName = CARD_DEFINITIONS[targeting.cardType].name;
      if (hitsLeftToAssign > 0) {
        return `${cardName}: tap opponent seats (${hitsLeftToAssign} more hit${hitsLeftToAssign > 1 ? 's' : ''})`;
      }
      return `${cardName}: all ${targeting.maxHits} hit${targeting.maxHits > 1 ? 's' : ''} assigned — confirm attack`;
    }
    if (targeting?.kind === 'single_target') {
      const cardName = CARD_DEFINITIONS[targeting.cardType].name;
      return `${cardName}: tap an opponent seat to target`;
    }
    if (targeting?.kind === 'trade_pick_target') {
      return 'Trade: tap an opponent seat to propose a secret 1-for-1 swap';
    }
    if (!isViewerTurn) {
      return `${activePlayer.name}'s turn`;
    }
    if (state.phase === 'draw') {
      return 'Your turn — draw 1 card from the deck';
    }
    return 'Select a card to play, propose a trade, or skip your action';
  })();

  const isOpponentTargetable = (opp: Player) =>
    Boolean(targeting && !opp.eliminated && opp.hand.length > 0);

  const volleyKey =
    state.lastPlayedCard &&
    (state.lastPlayedCard.type === 'arrow' || state.lastPlayedCard.type === 'catapult')
      ? `${state.turnNumber}_${state.discardPile.length}_${state.lastPlayedCard.type}`
      : undefined;

  return (
    <div className="relative h-dvh w-full overflow-hidden flex flex-col table-surface text-[#f4f2ec]">
      {/* Atmospheric battlefield poster + animated falling arrows behind the table */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden z-0">
        <img
          src={ASSET_POSTER}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center opacity-22"
        />
        <BattlefieldArrows intensity="table" volleyKey={volleyKey} className="absolute inset-0" />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 85% 70% at 50% 45%, rgba(11,10,9,0.28) 0%, rgba(11,10,9,0.72) 70%, rgba(11,10,9,0.92) 100%)',
          }}
        />
      </div>

      {/* Slim Top Bar */}
      <header className="relative z-10 shrink-0 flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 pt-safe pb-2 sm:py-2.5 border-b border-[#f4f2ec]/10 bg-[#0b0a09]/84 backdrop-blur-sm">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src={ASSET_LOGO}
            alt="KTK"
            referrerPolicy="no-referrer"
            className="w-7 h-7 rounded-[4px] object-cover border border-[#f4f2ec]/18 shrink-0"
          />
          <span className="font-display text-xs sm:text-base font-semibold tracking-wider text-[#f4f2ec] whitespace-nowrap shrink-0">
            <span className="sm:hidden">KTK</span>
            <span className="hidden sm:inline">Killing the King</span>
          </span>
          <span className="md:hidden text-[10px] text-[#a6a095] tabular-nums whitespace-nowrap">
            T{state.turnNumber} · {state.players.filter((p) => !p.eliminated).length}/{state.players.length}
          </span>
          {roomCode && onCopyInvite && (
            <button
              type="button"
              onClick={onCopyInvite}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[#211c13] border border-[#c9a24b]/40 text-[10px] font-semibold text-[#e8cb83] hover:bg-[#2c2519] whitespace-nowrap shrink-0"
              title="Copy room invite link"
            >
              <Share2 className="w-3 h-3" />
              <span className="tracking-wider">{roomCode}</span>
            </button>
          )}
        </div>

        <div className="hidden md:flex items-center gap-2 text-xs text-[#a6a095] tabular-nums whitespace-nowrap">
          <span>Turn {state.turnNumber}</span>
          <span aria-hidden="true">·</span>
          <span>Deck: {state.drawDeck.length}</span>
          <span aria-hidden="true">·</span>
          <span>Discard: {state.discardPile.length}</span>
          <span aria-hidden="true">·</span>
          <span>Alive: {state.players.filter((p) => !p.eliminated).length}/{state.players.length}</span>
        </div>

        <div className="flex items-center gap-0.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenRules}
            className="flex items-center gap-1.5 p-2 sm:px-2.5 sm:py-1.5 rounded-md text-xs font-medium text-[#c9c3b7] hover:text-[#f4f2ec] hover:bg-[#f4f2ec]/8 transition-colors whitespace-nowrap"
            aria-label="Open rules"
          >
            <BookOpen className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span className="hidden sm:inline">Rules</span>
          </button>
          <button
            type="button"
            onClick={onOpenLog}
            className="flex lg:hidden items-center gap-1.5 p-2 sm:px-2.5 sm:py-1.5 rounded-md text-xs font-medium text-[#c9c3b7] hover:text-[#f4f2ec] hover:bg-[#f4f2ec]/8 transition-colors whitespace-nowrap"
            aria-label="Open game log"
          >
            <ScrollText className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span className="hidden sm:inline">Log</span>
          </button>
          <button
            type="button"
            onClick={onToggleMusic}
            className={`p-2 sm:p-1.5 rounded-md transition-colors ${
              musicEnabled && !muted
                ? 'text-[#d9b664] hover:text-[#f4f2ec] hover:bg-[#f4f2ec]/8'
                : 'text-[#7e776c] hover:text-[#f4f2ec] hover:bg-[#f4f2ec]/8'
            }`}
            aria-label={musicEnabled && !muted ? 'Pause marching music' : 'Play marching music'}
            title={musicEnabled && !muted ? 'Pause marching music' : 'Play marching music'}
          >
            <Music className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="p-2 sm:p-1.5 rounded-md text-[#c9c3b7] hover:text-[#f4f2ec] hover:bg-[#f4f2ec]/8 transition-colors"
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            title={muted ? 'Unmute sound' : 'Mute sound'}
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onRequestNewGame}
            className="flex items-center gap-1.5 p-2 sm:px-2.5 sm:py-1.5 rounded-md text-xs font-medium text-[#c9c3b7] hover:text-[#f4f2ec] hover:bg-[#f4f2ec]/8 transition-colors whitespace-nowrap"
            aria-label="Menu"
          >
            <RotateCcw className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
            <span className="hidden sm:inline">Menu</span>
          </button>
        </div>
      </header>

      {/* Split Body: Main Arena + Persistent Chronological Side Log */}
      <div className="relative z-10 flex-1 min-h-0 flex overflow-hidden">
        <div className="flex-1 min-w-0 min-h-0 flex flex-col">
        {/* Center Table Arena */}
      <main className="relative z-10 flex-1 min-h-0 flex flex-col justify-between px-2.5 sm:px-6 py-2 sm:py-4 gap-2 sm:gap-3">
        {/* Opponents Arc / Grid */}
        <section
          aria-label="Opponents"
          className={`grid gap-2 sm:gap-3.5 w-full max-w-6xl mx-auto ${
            opponents.length <= 2
              ? 'grid-cols-2 max-w-2xl'
              : opponents.length === 3
                ? 'grid-cols-3 max-w-4xl'
                : opponents.length === 4
                  ? 'grid-cols-2 sm:grid-cols-4'
                  : 'grid-cols-3 sm:grid-cols-5'
          }`}
        >
          {opponents.map((opp) => {
            const isActive = activePlayer.id === opp.id && !opp.eliminated;
            const targetable = isOpponentTargetable(opp);
            const assigned =
              targeting?.kind === 'attack' ? targeting.assignments[opp.id] ?? 0 : 0;
            const shieldBlocks = opp.tableShields.reduce((s, sh) => s + sh.remainingBlocks, 0);
            const oppFeedbacks = feedbacks.filter((f) => f.playerId === opp.id);
            const isHumanOnline = Boolean(roomCode && !opp.isBot);
            const isDisconnected = isHumanOnline && connectedIds ? !connectedIds.includes(opp.id) : false;

            return (
              <div
                key={opp.id}
                onClick={targetable ? () => onTargetPlayerClick(opp.id) : undefined}
                role={targetable ? 'button' : undefined}
                tabIndex={targetable ? 0 : undefined}
                onKeyDown={
                  targetable
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onTargetPlayerClick(opp.id);
                        }
                      }
                    : undefined
                }
                className={[
                  'relative rounded-xl border px-2.5 py-2 sm:px-3.5 sm:py-3 transition-all duration-150 select-none flex flex-col justify-between min-h-[86px] sm:min-h-[120px]',
                  opp.eliminated
                    ? 'bg-[#100e0d]/55 border-[#f4f2ec]/6 opacity-45'
                    : assigned > 0
                      ? 'bg-[#2a1514]/90 border-[#b33233] shadow-[0_0_24px_-8px_rgba(179,50,51,0.55)] cursor-pointer'
                      : targetable
                        ? 'bg-[#1a1714]/95 border-[#c9a24b]/65 hover:border-[#c9a24b] hover:bg-[#221e1a] cursor-pointer active:scale-[0.98]'
                        : isActive
                          ? 'bg-[#1e1b17]/95 border-[#f4f2ec]/45 shadow-[0_0_20px_-8px_rgba(244,242,236,0.22)]'
                          : 'bg-[#141210]/85 border-[#f4f2ec]/12',
                ].join(' ')}
              >
                {/* Floating feedback badges */}
                {oppFeedbacks.length > 0 && (
                  <div className="pointer-events-none absolute -top-3 inset-x-0 flex flex-col items-center gap-1 z-30">
                    {oppFeedbacks.slice(-2).map((fb) => (
                      <span
                        key={fb.id}
                        className={`animate-float-badge px-2 py-0.5 rounded text-[11px] font-semibold whitespace-nowrap shadow-lg ${
                          fb.tone === 'crimson'
                            ? 'bg-[#b33233] text-[#f4f2ec]'
                            : fb.tone === 'gold'
                              ? 'bg-[#c9a24b] text-[#0b0a09]'
                              : fb.tone === 'steel'
                                ? 'bg-[#9aa5b1] text-[#0b0a09]'
                                : 'bg-[#f4f2ec] text-[#0b0a09]'
                        }`}
                      >
                        {fb.text}
                      </span>
                    ))}
                  </div>
                )}

                <div className="flex items-start justify-between gap-1.5 sm:gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      {isHumanOnline && (
                        <span
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            isDisconnected ? 'bg-[#d4a359]' : 'bg-[#86c278]'
                          }`}
                          title={isDisconnected ? 'Reconnecting' : 'Online'}
                        />
                      )}
                      {roomCode && opp.isBot && (
                        <Bot className="w-3 h-3 text-[#8f887b] shrink-0" aria-label="Bot" />
                      )}
                      <span className="font-semibold text-xs sm:text-sm text-[#f4f2ec] truncate">
                        {opp.name}
                      </span>
                    </div>
                    <p className="text-[10px] sm:text-[11px] text-[#a6a095] tabular-nums mt-0.5 truncate">
                      {opp.eliminated
                        ? 'Out'
                        : `${opp.hand.length} card${opp.hand.length === 1 ? '' : 's'}${isActive ? ' · Turn' : ''}`}
                    </p>
                  </div>

                  {/* Opponent miniature card back */}
                  {!opp.eliminated && (
                    <CardBack size="xs" count={opp.hand.length} className="pointer-events-none" />
                  )}
                </div>

                {/* Bottom row: table shields + targeting controls */}
                <div className="mt-1.5 sm:mt-2 flex items-center justify-between gap-1.5 min-h-[26px]">
                  {shieldBlocks > 0 ? (
                    <div className="flex items-center gap-1 text-[10px] sm:text-[11px] text-[#c7d0d9] tabular-nums">
                      <Shield className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#9aa5b1] shrink-0" />
                      <span>
                        {shieldBlocks} blk{shieldBlocks > 1 ? 's' : ''}
                      </span>
                    </div>
                  ) : (
                    <span className="text-[10px] sm:text-[11px] text-[#6d675e] truncate">
                      {opp.eliminated
                        ? 'Out'
                        : isDisconnected
                          ? 'Away'
                          : targetable && targeting?.kind === 'single_target'
                            ? 'Tap to target'
                            : targetable && targeting?.kind === 'trade_pick_target'
                              ? 'Tap to trade'
                              : 'No shield'}
                    </span>
                  )}

                  {targeting?.kind === 'attack' && !opp.eliminated && (
                    <div
                      className="flex items-center gap-1 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {assigned > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => onAdjustAttackHit(opp.id, -1)}
                            aria-label={`Remove hit from ${opp.name}`}
                            className="w-7 h-7 sm:w-6 sm:h-6 rounded bg-[#0b0a09]/85 border border-[#f4f2ec]/25 flex items-center justify-center text-[#f4f2ec] hover:bg-[#b33233] active:scale-95"
                          >
                            <Minus className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                          </button>
                          <span className="w-4 sm:w-5 text-center text-xs font-bold tabular-nums text-[#f4f2ec]">
                            {assigned}
                          </span>
                        </>
                      )}
                      <button
                        type="button"
                        disabled={hitsLeftToAssign <= 0}
                        onClick={() => onAdjustAttackHit(opp.id, 1)}
                        aria-label={`Add hit to ${opp.name}`}
                        className="w-7 h-7 sm:w-6 sm:h-6 rounded bg-[#b33233]/90 disabled:bg-[#2a2622] disabled:text-[#6f695f] border border-[#f4f2ec]/20 flex items-center justify-center text-[#f4f2ec] hover:bg-[#c93c3d] active:scale-95"
                      >
                        <Plus className="w-3.5 h-3.5 sm:w-3 sm:h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </section>

        {/* Center Deck / Action Prompt / Last Play */}
        <section className="flex-1 min-h-0 flex flex-col items-center justify-center gap-3 w-full max-w-5xl mx-auto">
          <div className="flex items-center justify-center gap-5 sm:gap-8">
            {/* Draw Deck */}
            <div className="flex flex-col items-center gap-1.5">
              <div className="relative">
                <CardBack
                  size="lg"
                  count={state.drawDeck.length}
                  onClick={isViewerTurn && state.phase === 'draw' ? onDrawCard : undefined}
                  ariaLabel="Draw 1 card from deck"
                  className={
                    isViewerTurn && state.phase === 'draw'
                      ? 'ring-2 ring-[#c9a24b] shadow-[0_0_28px_-6px_rgba(201,162,75,0.55)]'
                      : 'opacity-90'
                  }
                />
              </div>
              <span className="text-[11px] font-medium text-[#b5aea2] tabular-nums">
                {isViewerTurn && state.phase === 'draw' ? 'Tap to draw' : `Draw deck · ${state.drawDeck.length}`}
              </span>
            </div>

            {/* Center Prompt Panel (desktop inline, clean hairline border) */}
            <div className="hidden sm:flex flex-col items-center justify-center text-center min-w-[260px] max-w-[360px] px-5 py-3.5 rounded-xl bg-[#12100e]/78 border border-[#f4f2ec]/12">
              <p
                className={`text-sm font-medium leading-snug ${
                  targeting?.kind === 'attack'
                    ? 'text-[#f2c4c4]'
                    : isViewerTurn && state.phase === 'draw'
                      ? 'text-[#e8cb83]'
                      : 'text-[#f4f2ec]'
                }`}
              >
                {promptText}
              </p>

              {state.lastPlayedCard && !targeting && (
                <p className="mt-1.5 text-xs text-[#a6a095] leading-snug">
                  Last: {state.lastPlayedCard.playerName} · {CARD_DEFINITIONS[state.lastPlayedCard.type].name} ({state.lastPlayedCard.summary})
                </p>
              )}

              {targeting && (
                <div className="mt-3 flex items-center gap-2">
                  {targeting.kind === 'attack' && (
                    <button
                      type="button"
                      disabled={assignedHits !== targeting.maxHits}
                      onClick={onConfirmAttack}
                      className="px-4 py-1.5 rounded-md bg-[#b33233] hover:bg-[#c83a3b] disabled:bg-[#2c2724] disabled:text-[#787166] text-xs font-semibold text-[#f4f2ec] transition-colors whitespace-nowrap"
                    >
                      Confirm Attack ({assignedHits}/{targeting.maxHits})
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onCancelTargeting}
                    className="px-3.5 py-1.5 rounded-md border border-[#f4f2ec]/20 text-xs font-medium text-[#d6d0c5] hover:bg-[#f4f2ec]/10 transition-colors whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>

            {/* Discard Pile */}
            <div className="flex flex-col items-center gap-1.5">
              {topDiscard ? (
                <CardView
                  type={topDiscard.type}
                  size="lg"
                  title={`Top discard: ${CARD_DEFINITIONS[topDiscard.type].name}`}
                />
              ) : (
                <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-[12px] border border-dashed border-[#f4f2ec]/18 bg-[#0b0a09]/50 flex items-center justify-center">
                  <span className="text-[11px] text-[#6d675e]">Empty</span>
                </div>
              )}
              <span className="text-[11px] font-medium text-[#b5aea2] tabular-nums">
                Discard · {state.discardPile.length}
              </span>
            </div>
          </div>

          {/* Mobile prompt strip */}
          <div className="sm:hidden w-full text-center px-2">
            <p className="text-xs font-medium text-[#e8e3d9] leading-snug">{promptText}</p>
            {state.lastPlayedCard && !targeting && (
              <p className="mt-1 text-[10px] text-[#a6a095] leading-snug">
                Last: {state.lastPlayedCard.playerName} · {CARD_DEFINITIONS[state.lastPlayedCard.type].name} ({state.lastPlayedCard.summary})
              </p>
            )}
            {targeting && (
              <div className="mt-2 flex items-center justify-center gap-2">
                {targeting.kind === 'attack' && (
                  <button
                    type="button"
                    disabled={assignedHits !== targeting.maxHits}
                    onClick={onConfirmAttack}
                    className="px-3.5 py-1.5 rounded-md bg-[#b33233] disabled:bg-[#2c2724] disabled:text-[#787166] text-xs font-semibold text-[#f4f2ec]"
                  >
                    Confirm ({assignedHits}/{targeting.maxHits})
                  </button>
                )}
                <button
                  type="button"
                  onClick={onCancelTargeting}
                  className="px-3 py-1.5 rounded-md border border-[#f4f2ec]/20 text-xs font-medium text-[#d6d0c5]"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Bottom Player Area */}
      <footer className="relative z-10 shrink-0 border-t border-[#f4f2ec]/12 bg-[#0d0c0a]/94 backdrop-blur-md pb-safe">
        {/* Viewer floating feedbacks */}
        {feedbacks.some((f) => f.playerId === viewerPlayer.id) && (
          <div className="pointer-events-none absolute -top-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1 z-30">
            {feedbacks
              .filter((f) => f.playerId === viewerPlayer.id)
              .slice(-2)
              .map((fb) => (
                <span
                  key={fb.id}
                  className={`animate-float-badge px-2.5 py-0.5 rounded text-xs font-semibold whitespace-nowrap shadow-lg ${
                    fb.tone === 'crimson'
                      ? 'bg-[#b33233] text-[#f4f2ec]'
                      : fb.tone === 'gold'
                        ? 'bg-[#c9a24b] text-[#0b0a09]'
                        : fb.tone === 'steel'
                          ? 'bg-[#9aa5b1] text-[#0b0a09]'
                          : 'bg-[#f4f2ec] text-[#0b0a09]'
                  }`}
                >
                  {fb.text}
                </span>
              ))}
          </div>
        )}

        {/* Control Bar above hand */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 sm:px-6 py-2 border-b border-[#f4f2ec]/8">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-semibold text-xs sm:text-sm text-[#f4f2ec] truncate">
              {viewerPlayer.name}
            </span>
            <span className="text-[11px] sm:text-xs text-[#a6a095] tabular-nums whitespace-nowrap">
              {viewerPlayer.hand.length}c
            </span>
            {viewerIsKing && (
              <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs font-semibold text-[#d9b664] whitespace-nowrap">
                <Crown className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">You hold The King</span>
                <span className="sm:hidden">King</span>
              </span>
            )}
            {viewerPlayer.tableShields.length > 0 && (
              <span className="inline-flex items-center gap-1 text-[11px] sm:text-xs text-[#c7d0d9] tabular-nums whitespace-nowrap">
                <Shield className="w-3.5 h-3.5 text-[#9aa5b1] shrink-0" />
                <span>
                  {viewerPlayer.tableShields.reduce((s, sh) => s + sh.remainingBlocks, 0)}
                  <span className="hidden sm:inline">
                    {' '}block{viewerPlayer.tableShields.reduce((s, sh) => s + sh.remainingBlocks, 0) > 1 ? 's' : ''} on table
                  </span>
                </span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleGroupHand}
              className="px-2.5 py-1.5 sm:py-1 rounded text-[11px] font-medium text-[#b5aea2] hover:text-[#f4f2ec] border border-[#f4f2ec]/14 hover:bg-[#f4f2ec]/8 transition-colors whitespace-nowrap"
            >
              {groupHand ? 'Sorted' : 'Draw'}
            </button>

            {isViewerTurn && state.phase === 'draw' && !state.pending && (
              <button
                type="button"
                onClick={onDrawCard}
                className="px-4 py-1.5 rounded-md bg-[#c9a24b] hover:bg-[#d8b461] active:scale-95 text-[#0b0a09] text-xs font-bold transition-colors whitespace-nowrap"
              >
                Draw Card
              </button>
            )}

            {isViewerTurn && state.phase === 'action' && !state.pending && !targeting && (
              <>
                {!state.hasUsedTradeThisTurn && viewerPlayer.hand.length > 0 && (
                  <button
                    type="button"
                    onClick={onOpenTradeMode}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-[#f4f2ec]/20 text-xs font-medium text-[#e6e0d5] hover:bg-[#f4f2ec]/10 active:scale-95 transition-colors whitespace-nowrap"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    <span>Trade</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onSkipTurn}
                  className="px-3 py-1.5 rounded-md border border-[#f4f2ec]/20 text-xs font-medium text-[#d6d0c5] hover:bg-[#f4f2ec]/10 active:scale-95 transition-colors whitespace-nowrap"
                >
                  Skip
                </button>
              </>
            )}
          </div>
        </div>

        {/* Selected Card Action Bar */}
        {selectedCard && selectedDef && isViewerTurn && state.phase === 'action' && !targeting && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 px-3 sm:px-6 py-2.5 bg-[#1a1713] border-b border-[#c9a24b]/25">
            <div className="flex flex-col sm:flex-row sm:items-center gap-0.5 sm:gap-3 min-w-0">
              <span className="font-display text-sm font-semibold text-[#f4f2ec] whitespace-nowrap">
                {selectedDef.name}
              </span>
              <span className="text-[11px] sm:text-xs text-[#c5beb2] leading-snug">
                {selectedDef.description}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {selectedDef.canPlayAsAction ? (
                <button
                  type="button"
                  onClick={onPlaySelectedCard}
                  className={`flex-1 sm:flex-none px-4 py-2 sm:py-1.5 rounded-md text-xs font-bold transition-colors whitespace-nowrap ${
                    isAttackCard(selectedCard.type)
                      ? 'bg-[#b33233] hover:bg-[#c83a3b] text-[#f4f2ec]'
                      : 'bg-[#c9a24b] hover:bg-[#d8b461] text-[#0b0a09]'
                  }`}
                >
                  {selectedCard.type === 'shield'
                    ? 'Place on Table'
                    : selectedCard.type === 'draw2'
                      ? 'Draw 2 Cards'
                      : isAttackCard(selectedCard.type)
                        ? `Choose Target (${selectedDef.hits} hit${(selectedDef.hits ?? 1) > 1 ? 's' : ''})`
                        : selectedCard.type === 'food'
                          ? 'Steal Random Card'
                          : `Buy ${selectedDef.buyCount} Cards`}
                </button>
              ) : (
                <span className="text-[11px] sm:text-xs text-[#a6a095] flex-1 sm:flex-none">
                  {selectedCard.type === 'king'
                    ? 'Cannot play · Drop last or sell/trade'
                    : 'Passive card · Use when hit or buying'}
                </span>
              )}
              <button
                type="button"
                onClick={() => onSelectCard(null)}
                className="px-3 py-2 sm:px-2.5 sm:py-1.5 rounded-md text-xs text-[#a6a095] hover:text-[#f4f2ec] border border-[#f4f2ec]/10 sm:border-transparent"
              >
                Close
              </button>
            </div>
          </div>
        )}

        {/* Interactive Player Hand */}
        <div className="px-3 sm:px-6 pt-3 pb-2 flex items-end justify-start sm:justify-center gap-2 sm:gap-2.5 overflow-x-auto hand-scroll min-h-[122px] sm:min-h-[132px]">
          {orderedHand.map((card) => {
            const def = CARD_DEFINITIONS[card.type];
            const canSelect = isViewerTurn && state.phase === 'action' && !state.pending && !targeting;
            const dimmed =
              Boolean(isViewerTurn && state.phase === 'action' && !def.canPlayAsAction) &&
              selectedCardId !== card.id;
            const isSelected = selectedCardId === card.id;

            return (
              <div key={card.id} className="flex flex-col items-center gap-1 shrink-0 animate-card-pop">
                <CardView
                  type={card.type}
                  size="md"
                  selected={isSelected}
                  dimmed={dimmed}
                  subLabel={
                    card.type === 'king'
                      ? 'The King'
                      : card.type === 'shield'
                        ? '2 Blocks'
                        : undefined
                  }
                  onClick={() => {
                    if (!canSelect && !isSelected) return;
                    onSelectCard(isSelected ? null : card.id);
                  }}
                  onDoubleClick={() => {
                    if (canSelect && def.canPlayAsAction) {
                      onDoubleClickCard(card);
                    }
                  }}
                />
                <span className="text-[10px] text-[#a6a095] whitespace-nowrap leading-none">
                  {def.name}
                </span>
              </div>
            );
          })}
          {orderedHand.length === 0 && (
            <p className="text-xs text-[#7d766b] py-6">No cards remaining.</p>
          )}
        </div>
      </footer>
        </div>

        {/* Persistent Chronological Side Log Panel (Desktop) */}
        <aside
          aria-label="Battle Log"
          className="hidden lg:flex w-72 xl:w-80 shrink-0 flex-col border-l border-[#f4f2ec]/12 bg-[#0b0a09]/84 backdrop-blur-md"
        >
          <div className="shrink-0 px-4 py-3 border-b border-[#f4f2ec]/10">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold tracking-wider text-[#f4f2ec]">
                Battle Log
              </h2>
              <span className="text-[10px] text-[#8f887b] tabular-nums">
                {state.logs.length} event{state.logs.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="mt-2.5 flex items-center justify-between gap-2">
              <span className="text-[11px] text-[#a6a095]">Pace</span>
              <div className="inline-flex gap-0.5 p-0.5 rounded-md bg-[#141210] border border-[#f4f2ec]/10">
                {(['slow', 'normal', 'fast'] as BotPace[]).map((pace) => (
                  <button
                    key={pace}
                    type="button"
                    onClick={() => onChangeBotPace(pace)}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium capitalize transition-colors ${
                      botPace === pace
                        ? 'bg-[#f4f2ec] text-[#0b0a09]'
                        : 'text-[#a6a095] hover:text-[#f4f2ec]'
                    }`}
                  >
                    {pace}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3 space-y-1.5 hand-scroll">
            {state.logs.map((entry, idx) => {
              const isLatest = idx === state.logs.length - 1;
              const prevTurn = idx > 0 ? state.logs[idx - 1].turn : null;
              const showTurnHeader = prevTurn !== entry.turn;
              return (
                <div key={entry.id}>
                  {showTurnHeader && (
                    <p
                      className={`text-[10px] font-semibold tracking-wider uppercase text-[#8f887b] tabular-nums ${
                        idx === 0 ? 'mb-1.5 px-1' : 'mt-3 mb-1.5 pt-2 border-t border-[#f4f2ec]/8 px-1'
                      }`}
                    >
                      Turn {entry.turn}
                    </p>
                  )}
                  <div
                    className={`px-2.5 py-1.5 rounded-md text-xs leading-relaxed transition-colors ${
                      isLatest
                        ? 'bg-[#211d17] border border-[#c9a24b]/40'
                        : 'border border-transparent'
                    }`}
                  >
                    <span
                      className={
                        entry.tone === 'crimson'
                          ? 'text-[#f0a0a0]'
                          : entry.tone === 'gold'
                            ? 'text-[#e7cc83]'
                            : entry.tone === 'steel'
                              ? 'text-[#c6d0da]'
                              : 'text-[#ddd7cc]'
                      }
                    >
                      {entry.text}
                    </span>
                  </div>
                </div>
              );
            })}
            <div ref={logEndRef} />
          </div>
        </aside>
      </div>
    </div>
  );
}
