export type CardType =
  | 'king'
  | 'sword'
  | 'arrow'
  | 'catapult'
  | 'shield'
  | 'rock'
  | 'draw2'
  | 'food'
  | 'silver'
  | 'gold';

export type GameMode = 'solo' | 'multiplayer';

export type BotDifficulty = 'easy' | 'normal' | 'ruthless';

export type BotPace = 'slow' | 'normal' | 'fast';

export type TurnPhase =
  | 'draw'
  | 'action'
  | 'target'
  | 'resolving';

export type ScreenMode = 'TITLE_MENU' | 'LOBBY' | 'PLAYING' | 'GAME_OVER';

export interface CardInstance {
  id: string;
  type: CardType;
}

export interface TableShield {
  id: string;
  cardId: string;
  remainingBlocks: 1 | 2;
}

export interface Player {
  id: string;
  name: string;
  isBot: boolean;
  hand: CardInstance[];
  tableShields: TableShield[];
  eliminated: boolean;
  eliminatedTurn: number | null;
  eliminatedBy: string | null;
  // Session stats for end screen
  attacksLanded: number;
  hitsBlocked: number;
  cardsStolen: number;
  cardsSold: number;
  tradesCompleted: number;
  wasEverKing: boolean;
  // AI suspicion tracking (how likely this player holds The King)
  suspicion: number;
}

export interface CardDefinition {
  type: CardType;
  name: string;
  shortLabel: string;
  count: number;
  image: string;
  category: 'royal' | 'attack' | 'defense' | 'utility' | 'economy';
  description: string;
  hits?: number;
  buyCount?: number;
  canPlayAsAction: boolean;
  sortOrder: number;
}

export interface HitAssignment {
  targetId: string;
  hitsRemaining: number;
}

export interface AttackResolutionState {
  attackerId: string;
  cardType: 'sword' | 'arrow' | 'catapult';
  queue: HitAssignment[];
}

export interface PendingFoodSteal {
  kind: 'food_steal';
  actorId: string;
  targetId: string;
  shuffledCardIds: string[];
}

export interface PendingSell {
  kind: 'sell';
  buyerId: string;
  sellerId: string;
  currencyType: 'silver' | 'gold';
  requiredCount: number;
}

export interface PendingDefense {
  kind: 'defense';
  attackerId: string;
  defenderId: string;
  cardType: 'sword' | 'arrow' | 'catapult';
  hitsRemaining: number;
  totalHitsForTarget: number;
  remainingQueue: HitAssignment[];
}

export interface PendingTradeResponse {
  kind: 'trade_response';
  proposerId: string;
  targetId: string;
  offeredCardId: string;
}

export type PendingInteraction =
  | PendingDefense
  | PendingFoodSteal
  | PendingSell
  | PendingTradeResponse;

export interface PrivateReveal {
  title: string;
  subtitle: string;
  cards: CardInstance[];
  viewerId: string;
  tone?: 'gold' | 'crimson' | 'neutral';
}

export interface FloatingFeedback {
  id: string;
  playerId: string;
  text: string;
  tone: 'crimson' | 'gold' | 'steel' | 'ivory';
}

export interface LogEntry {
  id: string;
  turn: number;
  text: string;
  tone: 'ivory' | 'crimson' | 'gold' | 'steel';
  timestamp: number;
}

export interface GameConfig {
  mode: GameMode;
  playerCount: number;
  difficulty: BotDifficulty;
  playerName: string;
}

export interface GameOutcome {
  reason: 'last_standing' | 'king_killed';
  winnerId: string;
  winnerName: string;
  kingHolderId: string;
  kingHolderName: string;
  killerId: string | null;
  killerName: string | null;
  turnsPlayed: number;
}

export interface GameState {
  config: GameConfig;
  players: Player[];
  drawDeck: CardInstance[];
  discardPile: CardInstance[];
  currentPlayerIndex: number;
  turnNumber: number;
  phase: TurnPhase;
  hasUsedTradeThisTurn: boolean;
  lastPlayedCard: { type: CardType; playerName: string; summary: string } | null;
  pending: PendingInteraction | null;
  logs: LogEntry[];
  outcome: GameOutcome | null;
}

export interface PersistentStats {
  gamesPlayed: number;
  wins: number;
  winsAsKing: number;
  regicides: number;
  losses: number;
  history: Array<{
    id: string;
    date: string;
    result: 'win' | 'loss';
    reason: 'last_standing' | 'king_killed';
    playerCount: number;
    mode: GameMode;
    turns: number;
    heldKingAtEnd: boolean;
  }>;
}
