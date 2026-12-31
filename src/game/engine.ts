import {
  CARD_DEFINITIONS,
  buildInitialDeck,
  hasKing,
  shuffleArray,
} from './cards.ts';
import type {
  CardInstance,
  CardType,
  GameConfig,
  GameOutcome,
  GameState,
  HitAssignment,
  LogEntry,
  PendingDefense,
  Player,
} from './types.ts';

const BOT_NAMES = ['Aldric', 'Elena', 'Marcus', 'Vesper', 'Rowan', 'Sera'];

let logCounter = 0;
function makeLog(turn: number, text: string, tone: LogEntry['tone'] = 'ivory'): LogEntry {
  return {
    id: `log_${Date.now()}_${++logCounter}`,
    turn,
    text,
    tone,
    timestamp: Date.now(),
  };
}

export function appendLog(state: GameState, text: string, tone: LogEntry['tone'] = 'ivory'): GameState {
  return {
    ...state,
    logs: [...state.logs, makeLog(state.turnNumber, text, tone)].slice(-200),
  };
}

export interface SeatSetup {
  id: string;
  name: string;
  isBot: boolean;
}

export function createInitialGame(config: GameConfig, customSeats?: SeatSetup[]): GameState {
  const playerCount = Math.max(3, Math.min(6, customSeats ? customSeats.length : config.playerCount));
  const players: Player[] = [];

  if (customSeats && customSeats.length > 0) {
    const usedNames = new Set(customSeats.map((s) => s.name.trim().toLowerCase()));
    const availableBotNames = BOT_NAMES.filter((n) => !usedNames.has(n.toLowerCase()));
    let botCursor = 0;

    for (let i = 0; i < customSeats.length; i++) {
      const seat = customSeats[i];
      const name = seat.isBot
        ? seat.name || availableBotNames[botCursor++ % availableBotNames.length] || `Bot ${i + 1}`
        : seat.name.trim() || `Player ${i + 1}`;
      players.push({
        id: seat.id,
        name,
        isBot: seat.isBot,
        hand: [],
        tableShields: [],
        eliminated: false,
        eliminatedTurn: null,
        eliminatedBy: null,
        attacksLanded: 0,
        hitsBlocked: 0,
        cardsStolen: 0,
        cardsSold: 0,
        tradesCompleted: 0,
        wasEverKing: false,
        suspicion: 0,
      });
    }
  } else {
    for (let i = 0; i < playerCount; i++) {
      const isHuman = i === 0;
      const defaultName = i === 0
        ? config.playerName.trim() || 'You'
        : BOT_NAMES[(i - 1) % BOT_NAMES.length];
      players.push({
        id: `p_${i}`,
        name: defaultName,
        isBot: !isHuman,
        hand: [],
        tableShields: [],
        eliminated: false,
        eliminatedTurn: null,
        eliminatedBy: null,
        attacksLanded: 0,
        hitsBlocked: 0,
        cardsStolen: 0,
        cardsSold: 0,
        tradesCompleted: 0,
        wasEverKing: false,
        suspicion: 0,
      });
    }
  }

  const deck = buildInitialDeck(playerCount);
  let cursor = 0;
  for (let r = 0; r < 8; r++) {
    for (let p = 0; p < playerCount; p++) {
      const card = deck[cursor++];
      players[p].hand.push(card);
      if (card.type === 'king') {
        players[p].wasEverKing = true;
      }
    }
  }

  const remainingDeck = deck.slice(cursor);
  const startIndex = Math.floor(Math.random() * playerCount);

  return {
    config: { ...config, playerCount },
    players,
    drawDeck: remainingDeck,
    discardPile: [],
    currentPlayerIndex: startIndex,
    turnNumber: 1,
    phase: 'draw',
    hasUsedTradeThisTurn: false,
    lastPlayedCard: null,
    pending: null,
    logs: [
      makeLog(
        1,
        `Dealt 8 cards to ${playerCount} players. The King is hidden among them. ${players[startIndex].name} goes first.`,
        'gold'
      ),
    ],
    outcome: null,
  };
}

export function getAlivePlayers(state: GameState): Player[] {
  return state.players.filter((p) => !p.eliminated);
}

export function getPlayerById(state: GameState, id: string): Player | undefined {
  return state.players.find((p) => p.id === id);
}

export function getNextAlivePlayerIndex(players: Player[], fromIndex: number): number {
  const n = players.length;
  for (let step = 1; step <= n; step++) {
    const idx = (fromIndex + step) % n;
    if (!players[idx].eliminated) return idx;
  }
  return fromIndex;
}

/**
 * Draws N cards for a player, automatically reshuffling the discard pile if the deck empties.
 */
export function drawCards(
  state: GameState,
  playerId: string,
  count: number
): { state: GameState; drawn: CardInstance[]; reshuffled: boolean } {
  let drawDeck = [...state.drawDeck];
  let discardPile = [...state.discardPile];
  let reshuffled = false;
  const drawn: CardInstance[] = [];

  for (let i = 0; i < count; i++) {
    if (drawDeck.length === 0) {
      const recyclable = discardPile.filter((c) => c.type !== 'king');
      if (recyclable.length === 0) break;
      drawDeck = shuffleArray(recyclable);
      discardPile = [];
      reshuffled = true;
    }
    const top = drawDeck.shift();
    if (top) drawn.push(top);
  }

  const players = state.players.map((p) =>
    p.id === playerId ? { ...p, hand: [...p.hand, ...drawn] } : p
  );

  let next: GameState = {
    ...state,
    players,
    drawDeck,
    discardPile,
  };

  if (reshuffled) {
    next = appendLog(next, 'Draw deck emptied — discard pile reshuffled back into the deck.', 'steel');
  }

  return { state: next, drawn, reshuffled };
}

export function removeCardFromHand(
  hand: CardInstance[],
  cardId: string
): { card: CardInstance | undefined; nextHand: CardInstance[] } {
  const idx = hand.findIndex((c) => c.id === cardId);
  if (idx === -1) return { card: undefined, nextHand: hand };
  const card = hand[idx];
  const nextHand = [...hand.slice(0, idx), ...hand.slice(idx + 1)];
  return { card, nextHand };
}

export function advanceTurn(state: GameState): GameState {
  if (state.outcome) return state;

  const alive = getAlivePlayers(state);
  if (alive.length === 1) {
    const winner = alive[0];
    const outcome: GameOutcome = {
      reason: 'last_standing',
      winnerId: winner.id,
      winnerName: winner.name,
      kingHolderId: winner.id,
      kingHolderName: winner.name,
      killerId: null,
      killerName: null,
      turnsPlayed: state.turnNumber,
    };
    return appendLog(
      { ...state, pending: null, outcome, phase: 'resolving' },
      `${winner.name} is the last player standing, holding The King!`,
      'gold'
    );
  }

  const nextIndex = getNextAlivePlayerIndex(state.players, state.currentPlayerIndex);
  const nextTurn = nextIndex <= state.currentPlayerIndex ? state.turnNumber + 1 : state.turnNumber;

  return {
    ...state,
    currentPlayerIndex: nextIndex,
    turnNumber: nextTurn,
    phase: 'draw',
    hasUsedTradeThisTurn: false,
    pending: null,
  };
}

export function performTurnDraw(state: GameState): { state: GameState; drawn: CardInstance[] } {
  const player = state.players[state.currentPlayerIndex];
  const { state: afterDraw, drawn } = drawCards(state, player.id, 1);
  const next = appendLog(
    { ...afterDraw, phase: 'action' },
    `${player.name} drew a card.`,
    'ivory'
  );
  return { state: next, drawn };
}

export function playDraw2Card(
  state: GameState,
  playerId: string,
  cardId: string
): { state: GameState; drawn: CardInstance[] } {
  const player = getPlayerById(state, playerId);
  if (!player) return { state, drawn: [] };
  const { card, nextHand } = removeCardFromHand(player.hand, cardId);
  if (!card) return { state, drawn: [] };

  let next: GameState = {
    ...state,
    players: state.players.map((p) => (p.id === playerId ? { ...p, hand: nextHand } : p)),
    discardPile: [...state.discardPile, card],
    lastPlayedCard: {
      type: 'draw2',
      playerName: player.name,
      summary: 'Drew 2 extra cards',
    },
  };

  const drawRes = drawCards(next, playerId, 2);
  next = appendLog(drawRes.state, `${player.name} played Draw 2 and drew 2 extra cards.`, 'steel');
  return { state: advanceTurn(next), drawn: drawRes.drawn };
}

export function playShieldToTable(state: GameState, playerId: string, cardId: string): GameState {
  const player = getPlayerById(state, playerId);
  if (!player) return state;
  const { card, nextHand } = removeCardFromHand(player.hand, cardId);
  if (!card) return state;

  const newTableShield = {
    id: `ts_${card.id}`,
    cardId: card.id,
    remainingBlocks: 2 as const,
  };

  let next: GameState = {
    ...state,
    players: state.players.map((p) =>
      p.id === playerId
        ? {
            ...p,
            hand: nextHand,
            tableShields: [...p.tableShields, newTableShield],
            suspicion: p.suspicion + 1.5,
          }
        : p
    ),
    lastPlayedCard: {
      type: 'shield',
      playerName: player.name,
      summary: 'Placed a Shield on the table (2 blocks)',
    },
  };

  next = appendLog(next, `${player.name} placed a Shield face-up on the table (2 blocks).`, 'steel');
  return advanceTurn(next);
}

export function skipTurnAction(state: GameState, playerId: string): GameState {
  const player = getPlayerById(state, playerId);
  if (!player) return state;
  const next = appendLog(state, `${player.name} skipped their action.`, 'ivory');
  return advanceTurn(next);
}

/**
 * Initiates an attack using Sword (1 hit), Arrow (2 hits), or Catapult (3 hits).
 */
export function initiateAttack(
  state: GameState,
  attackerId: string,
  cardId: string,
  cardType: 'sword' | 'arrow' | 'catapult',
  assignments: Record<string, number>
): GameState {
  const attacker = getPlayerById(state, attackerId);
  if (!attacker) return state;

  const { card, nextHand } = removeCardFromHand(attacker.hand, cardId);
  if (!card) return state;

  const queue: HitAssignment[] = Object.entries(assignments)
    .filter(([, hits]) => hits > 0)
    .map(([targetId, hits]) => ({ targetId, hitsRemaining: hits }));

  if (queue.length === 0) return state;

  const descParts = queue.map((q) => {
    const t = getPlayerById(state, q.targetId);
    return `${t?.name ?? 'target'} (${q.hitsRemaining})`;
  });
  const cardName = CARD_DEFINITIONS[cardType].name;

  let next: GameState = {
    ...state,
    players: state.players.map((p) => (p.id === attackerId ? { ...p, hand: nextHand } : p)),
    discardPile: [...state.discardPile, card],
    phase: 'resolving',
    lastPlayedCard: {
      type: cardType,
      playerName: attacker.name,
      summary: `Attacked ${descParts.join(', ')}`,
    },
  };

  next = appendLog(
    next,
    `${attacker.name} played ${cardName} on ${descParts.join(', ')}.`,
    'crimson'
  );

  return startNextPendingDefense(next, attackerId, cardType, queue);
}

function startNextPendingDefense(
  state: GameState,
  attackerId: string,
  cardType: 'sword' | 'arrow' | 'catapult',
  queue: HitAssignment[]
): GameState {
  // Check victory before next hit
  const alive = getAlivePlayers(state);
  if (alive.length === 1) {
    return advanceTurn(state);
  }

  // Skip eliminated targets
  let remaining = [...queue];
  while (remaining.length > 0) {
    const head = remaining[0];
    const target = getPlayerById(state, head.targetId);
    if (!target || target.eliminated || head.hitsRemaining <= 0) {
      remaining = remaining.slice(1);
      continue;
    }

    const pending: PendingDefense = {
      kind: 'defense',
      attackerId,
      defenderId: head.targetId,
      cardType,
      hitsRemaining: head.hitsRemaining,
      totalHitsForTarget: head.hitsRemaining,
      remainingQueue: remaining.slice(1),
    };

    return {
      ...state,
      pending,
      phase: 'resolving',
    };
  }

  // All hits resolved
  return advanceTurn({ ...state, pending: null });
}

/**
 * Defender chooses to block hits using a Table Shield.
 */
export function resolveBlockWithTableShield(
  state: GameState,
  shieldId: string
): { state: GameState; blockedCount: number } {
  const pending = state.pending;
  if (!pending || pending.kind !== 'defense') return { state, blockedCount: 0 };

  const defender = getPlayerById(state, pending.defenderId);
  if (!defender) return { state, blockedCount: 0 };

  const shieldIdx = defender.tableShields.findIndex((s) => s.id === shieldId);
  if (shieldIdx === -1) return { state, blockedCount: 0 };

  const shield = defender.tableShields[shieldIdx];
  const blockedCount = Math.min(shield.remainingBlocks, pending.hitsRemaining);
  const newRemaining = shield.remainingBlocks - blockedCount;

  const nextShields =
    newRemaining > 0
      ? defender.tableShields.map((s) =>
          s.id === shieldId ? { ...s, remainingBlocks: newRemaining as 1 | 2 } : s
        )
      : defender.tableShields.filter((s) => s.id !== shieldId);

  const nextDiscard =
    newRemaining === 0
      ? [...state.discardPile, { id: shield.cardId, type: 'shield' as const }]
      : state.discardPile;

  let next: GameState = {
    ...state,
    players: state.players.map((p) =>
      p.id === defender.id
        ? { ...p, tableShields: nextShields, hitsBlocked: p.hitsBlocked + blockedCount }
        : p
    ),
    discardPile: nextDiscard,
  };

  next = appendLog(
    next,
    `${defender.name} blocked ${blockedCount} hit${blockedCount > 1 ? 's' : ''} with a table Shield.`,
    'steel'
  );

  const hitsLeft = pending.hitsRemaining - blockedCount;
  if (hitsLeft > 0) {
    return {
      state: { ...next, pending: { ...pending, hitsRemaining: hitsLeft } },
      blockedCount,
    };
  }

  return {
    state: startNextPendingDefense(next, pending.attackerId, pending.cardType, pending.remainingQueue),
    blockedCount,
  };
}

/**
 * Defender chooses to block hits using a Shield from their hand.
 * Blocks up to 2 hits; if only 1 hit blocked, places the Shield on the table with 1 block remaining!
 */
export function resolveBlockWithHandShield(
  state: GameState,
  cardId: string
): { state: GameState; blockedCount: number; savedOnTable: boolean } {
  const pending = state.pending;
  if (!pending || pending.kind !== 'defense') {
    return { state, blockedCount: 0, savedOnTable: false };
  }

  const defender = getPlayerById(state, pending.defenderId);
  if (!defender) return { state, blockedCount: 0, savedOnTable: false };

  const { card, nextHand } = removeCardFromHand(defender.hand, cardId);
  if (!card || card.type !== 'shield') {
    return { state, blockedCount: 0, savedOnTable: false };
  }

  const blockedCount = Math.min(2, pending.hitsRemaining);
  const leftover = 2 - blockedCount;
  const savedOnTable = leftover > 0;

  const nextShields = savedOnTable
    ? [...defender.tableShields, { id: `ts_${card.id}`, cardId: card.id, remainingBlocks: 1 as const }]
    : defender.tableShields;

  const nextDiscard = savedOnTable ? state.discardPile : [...state.discardPile, card];

  let next: GameState = {
    ...state,
    players: state.players.map((p) =>
      p.id === defender.id
        ? {
            ...p,
            hand: nextHand,
            tableShields: nextShields,
            hitsBlocked: p.hitsBlocked + blockedCount,
            suspicion: p.suspicion + 1.2,
          }
        : p
    ),
    discardPile: nextDiscard,
  };

  next = appendLog(
    next,
    savedOnTable
      ? `${defender.name} blocked 1 hit with a Shield and placed it on the table (1 block left).`
      : `${defender.name} blocked 2 hits with a Shield.`,
    'steel'
  );

  const hitsLeft = pending.hitsRemaining - blockedCount;
  if (hitsLeft > 0) {
    return {
      state: { ...next, pending: { ...pending, hitsRemaining: hitsLeft } },
      blockedCount,
      savedOnTable,
    };
  }

  return {
    state: startNextPendingDefense(next, pending.attackerId, pending.cardType, pending.remainingQueue),
    blockedCount,
    savedOnTable,
  };
}

/**
 * Defender takes 1 hit and drops a chosen card from their hand.
 * The King can ONLY be dropped if it is the last card remaining in hand.
 */
export function resolveTakeHitDropCard(
  state: GameState,
  cardId: string
): { state: GameState; droppedCard: CardInstance | null; kingKilled: boolean; eliminated: boolean } {
  const pending = state.pending;
  if (!pending || pending.kind !== 'defense') {
    return { state, droppedCard: null, kingKilled: false, eliminated: false };
  }

  const defender = getPlayerById(state, pending.defenderId);
  const attacker = getPlayerById(state, pending.attackerId);
  if (!defender || !attacker) {
    return { state, droppedCard: null, kingKilled: false, eliminated: false };
  }

  const targetCard = defender.hand.find((c) => c.id === cardId);
  if (!targetCard) {
    return { state, droppedCard: null, kingKilled: false, eliminated: false };
  }

  // Enforce: The King has to be the last card dropped
  if (targetCard.type === 'king' && defender.hand.length > 1) {
    return { state, droppedCard: null, kingKilled: false, eliminated: false };
  }

  const { card, nextHand } = removeCardFromHand(defender.hand, cardId);
  if (!card) {
    return { state, droppedCard: null, kingKilled: false, eliminated: false };
  }

  const kingKilled = card.type === 'king';
  const eliminated = nextHand.length === 0;

  let next: GameState = {
    ...state,
    players: state.players.map((p) => {
      if (p.id === defender.id) {
        return {
          ...p,
          hand: nextHand,
          eliminated,
          eliminatedTurn: eliminated ? state.turnNumber : null,
          eliminatedBy: eliminated ? attacker.id : null,
          tableShields: eliminated ? [] : p.tableShields,
        };
      }
      if (p.id === attacker.id) {
        return { ...p, attacksLanded: p.attacksLanded + 1 };
      }
      return p;
    }),
    discardPile: [...state.discardPile, card],
  };

  const droppedLabel = CARD_DEFINITIONS[card.type].name;
  next = appendLog(
    next,
    `${defender.name} took a hit from ${attacker.name} and dropped ${droppedLabel}.`,
    kingKilled ? 'crimson' : 'ivory'
  );

  // If The King was killed, end game immediately!
  if (kingKilled) {
    const outcome: GameOutcome = {
      reason: 'king_killed',
      winnerId: attacker.id,
      winnerName: attacker.name,
      kingHolderId: defender.id,
      kingHolderName: defender.name,
      killerId: attacker.id,
      killerName: attacker.name,
      turnsPlayed: state.turnNumber,
    };
    next = appendLog(
      { ...next, pending: null, outcome, phase: 'resolving' },
      `THE KING IS DEAD! ${attacker.name} killed The King (${defender.name}) and wins!`,
      'crimson'
    );
    return { state: next, droppedCard: card, kingKilled: true, eliminated: true };
  }

  if (eliminated) {
    next = appendLog(next, `${defender.name} has been eliminated!`, 'crimson');
  }

  const alive = getAlivePlayers(next);
  if (alive.length === 1) {
    return { state: advanceTurn(next), droppedCard: card, kingKilled: false, eliminated };
  }

  const hitsLeft = pending.hitsRemaining - 1;
  if (hitsLeft > 0 && !eliminated) {
    return {
      state: { ...next, pending: { ...pending, hitsRemaining: hitsLeft } },
      droppedCard: card,
      kingKilled: false,
      eliminated,
    };
  }

  return {
    state: startNextPendingDefense(next, pending.attackerId, pending.cardType, pending.remainingQueue),
    droppedCard: card,
    kingKilled: false,
    eliminated,
  };
}

/**
 * Food Card: initiate face-down random steal from target.
 */
export function initiateFoodSteal(
  state: GameState,
  actorId: string,
  cardId: string,
  targetId: string
): GameState {
  const actor = getPlayerById(state, actorId);
  const target = getPlayerById(state, targetId);
  if (!actor || !target || target.eliminated || target.hand.length === 0) return state;

  const { card, nextHand } = removeCardFromHand(actor.hand, cardId);
  if (!card) return state;

  const shuffledCardIds = shuffleArray(target.hand.map((c) => c.id));

  let next: GameState = {
    ...state,
    players: state.players.map((p) => (p.id === actorId ? { ...p, hand: nextHand } : p)),
    discardPile: [...state.discardPile, card],
    lastPlayedCard: {
      type: 'food',
      playerName: actor.name,
      summary: `Stealing 1 random card from ${target.name}`,
    },
    pending: {
      kind: 'food_steal',
      actorId,
      targetId,
      shuffledCardIds,
    },
    phase: 'resolving',
  };

  next = appendLog(next, `${actor.name} played Food on ${target.name} to steal a random card.`, 'gold');
  return next;
}

export function resolveFoodSteal(
  state: GameState,
  pickedCardId: string
): { state: GameState; stolenCard: CardInstance | null; targetEliminated: boolean } {
  const pending = state.pending;
  if (!pending || pending.kind !== 'food_steal') {
    return { state, stolenCard: null, targetEliminated: false };
  }

  const actor = getPlayerById(state, pending.actorId);
  const target = getPlayerById(state, pending.targetId);
  if (!actor || !target) return { state, stolenCard: null, targetEliminated: false };

  const { card, nextHand } = removeCardFromHand(target.hand, pickedCardId);
  if (!card) return { state, stolenCard: null, targetEliminated: false };

  const targetEliminated = nextHand.length === 0;

  let next: GameState = {
    ...state,
    players: state.players.map((p) => {
      if (p.id === target.id) {
        return {
          ...p,
          hand: nextHand,
          eliminated: targetEliminated,
          eliminatedTurn: targetEliminated ? state.turnNumber : null,
          eliminatedBy: targetEliminated ? actor.id : null,
          tableShields: targetEliminated ? [] : p.tableShields,
        };
      }
      if (p.id === actor.id) {
        return {
          ...p,
          hand: [...p.hand, card],
          cardsStolen: p.cardsStolen + 1,
          wasEverKing: p.wasEverKing || card.type === 'king',
        };
      }
      return p;
    }),
    pending: null,
  };

  next = appendLog(next, `${actor.name} stole 1 card secretly from ${target.name}.`, 'ivory');

  if (targetEliminated) {
    next = appendLog(
      next,
      `${target.name} ran out of cards and has been eliminated!`,
      'crimson'
    );
  }

  return { state: advanceTurn(next), stolenCard: card, targetEliminated };
}

/**
 * Silver / Gold Card: initiate buy where target secretly chooses 2 or 3 cards to hand over.
 */
export function initiateBuy(
  state: GameState,
  buyerId: string,
  cardId: string,
  currencyType: 'silver' | 'gold',
  targetId: string
): GameState {
  const buyer = getPlayerById(state, buyerId);
  const target = getPlayerById(state, targetId);
  if (!buyer || !target || target.eliminated || target.hand.length === 0) return state;

  const { card, nextHand } = removeCardFromHand(buyer.hand, cardId);
  if (!card) return state;

  const maxBuy = currencyType === 'silver' ? 2 : 3;
  const requiredCount = Math.min(maxBuy, target.hand.length);
  const currencyName = CARD_DEFINITIONS[currencyType].name;

  let next: GameState = {
    ...state,
    players: state.players.map((p) => (p.id === buyerId ? { ...p, hand: nextHand } : p)),
    discardPile: [...state.discardPile, card],
    lastPlayedCard: {
      type: currencyType,
      playerName: buyer.name,
      summary: `Buying ${requiredCount} card${requiredCount > 1 ? 's' : ''} from ${target.name}`,
    },
    pending: {
      kind: 'sell',
      buyerId,
      sellerId: targetId,
      currencyType,
      requiredCount,
    },
    phase: 'resolving',
  };

  next = appendLog(
    next,
    `${buyer.name} played ${currencyName} to buy ${requiredCount} card${requiredCount > 1 ? 's' : ''} from ${target.name}.`,
    'gold'
  );
  return next;
}

export function resolveSell(
  state: GameState,
  chosenCardIds: string[]
): { state: GameState; transferred: CardInstance[]; sellerEliminated: boolean } {
  const pending = state.pending;
  if (!pending || pending.kind !== 'sell') {
    return { state, transferred: [], sellerEliminated: false };
  }

  const buyer = getPlayerById(state, pending.buyerId);
  const seller = getPlayerById(state, pending.sellerId);
  if (!buyer || !seller) return { state, transferred: [], sellerEliminated: false };

  const uniqueIds = Array.from(new Set(chosenCardIds)).slice(0, pending.requiredCount);
  let remainingHand = [...seller.hand];
  const transferred: CardInstance[] = [];

  for (const id of uniqueIds) {
    const res = removeCardFromHand(remainingHand, id);
    if (res.card) {
      transferred.push(res.card);
      remainingHand = res.nextHand;
    }
  }

  const sellerEliminated = remainingHand.length === 0;
  const kingPassed = transferred.some((c) => c.type === 'king');

  let next: GameState = {
    ...state,
    players: state.players.map((p) => {
      if (p.id === seller.id) {
        return {
          ...p,
          hand: remainingHand,
          cardsSold: p.cardsSold + transferred.length,
          eliminated: sellerEliminated,
          eliminatedTurn: sellerEliminated ? state.turnNumber : null,
          eliminatedBy: sellerEliminated ? buyer.id : null,
          tableShields: sellerEliminated ? [] : p.tableShields,
        };
      }
      if (p.id === buyer.id) {
        return {
          ...p,
          hand: [...p.hand, ...transferred],
          wasEverKing: p.wasEverKing || kingPassed,
        };
      }
      return p;
    }),
    pending: null,
  };

  next = appendLog(
    next,
    `${seller.name} secretly sold ${transferred.length} card${transferred.length > 1 ? 's' : ''} to ${buyer.name}.`,
    'ivory'
  );

  if (sellerEliminated) {
    next = appendLog(
      next,
      `${seller.name} sold their last card and has been eliminated!`,
      'crimson'
    );
  }

  return { state: advanceTurn(next), transferred, sellerEliminated };
}

/**
 * Optional 1-for-1 Secret Trade proposal (so The King can also be traded, per rules).
 */
export function initiateTrade(
  state: GameState,
  proposerId: string,
  targetId: string,
  offeredCardId: string
): GameState {
  const proposer = getPlayerById(state, proposerId);
  const target = getPlayerById(state, targetId);
  if (!proposer || !target || target.eliminated || target.hand.length === 0) return state;
  if (!proposer.hand.some((c) => c.id === offeredCardId)) return state;

  let next: GameState = {
    ...state,
    hasUsedTradeThisTurn: true,
    pending: {
      kind: 'trade_response',
      proposerId,
      targetId,
      offeredCardId,
    },
    phase: 'resolving',
  };

  next = appendLog(next, `${proposer.name} proposed a secret 1-for-1 trade with ${target.name}.`, 'gold');
  return next;
}

export function resolveTrade(
  state: GameState,
  accept: boolean,
  returnCardId?: string
): {
  state: GameState;
  accepted: boolean;
  givenToTarget?: CardInstance;
  givenToProposer?: CardInstance;
} {
  const pending = state.pending;
  if (!pending || pending.kind !== 'trade_response') {
    return { state, accepted: false };
  }

  const proposer = getPlayerById(state, pending.proposerId);
  const target = getPlayerById(state, pending.targetId);
  if (!proposer || !target) return { state, accepted: false };

  if (!accept || !returnCardId) {
    const next = appendLog(
      { ...state, pending: null, phase: 'action' },
      `${target.name} declined ${proposer.name}'s trade offer.`,
      'ivory'
    );
    return { state: next, accepted: false };
  }

  const offerRes = removeCardFromHand(proposer.hand, pending.offeredCardId);
  const returnRes = removeCardFromHand(target.hand, returnCardId);

  if (!offerRes.card || !returnRes.card) {
    return { state: { ...state, pending: null, phase: 'action' }, accepted: false };
  }

  const givenToTarget = offerRes.card;
  const givenToProposer = returnRes.card;

  let next: GameState = {
    ...state,
    players: state.players.map((p) => {
      if (p.id === proposer.id) {
        return {
          ...p,
          hand: [...offerRes.nextHand, givenToProposer],
          tradesCompleted: p.tradesCompleted + 1,
          wasEverKing: p.wasEverKing || givenToProposer.type === 'king',
        };
      }
      if (p.id === target.id) {
        return {
          ...p,
          hand: [...returnRes.nextHand, givenToTarget],
          tradesCompleted: p.tradesCompleted + 1,
          wasEverKing: p.wasEverKing || givenToTarget.type === 'king',
        };
      }
      return p;
    }),
    pending: null,
    phase: 'action',
    lastPlayedCard: {
      type: 'silver',
      playerName: proposer.name,
      summary: `Traded 1 card with ${target.name}`,
    },
  };

  next = appendLog(
    next,
    `${proposer.name} and ${target.name} completed a secret 1-for-1 trade.`,
    'gold'
  );
  return { state: next, accepted: true, givenToTarget, givenToProposer };
}

export function canDropCardOnHit(hand: CardInstance[], cardId: string): boolean {
  const card = hand.find((c) => c.id === cardId);
  if (!card) return false;
  if (card.type === 'king') return hand.length === 1;
  return true;
}

export function countCardsByType(hand: CardInstance[]): Partial<Record<CardType, number>> {
  const map: Partial<Record<CardType, number>> = {};
  for (const c of hand) {
    map[c.type] = (map[c.type] ?? 0) + 1;
  }
  return map;
}

export function getKingHolder(state: GameState): Player | undefined {
  return state.players.find((p) => !p.eliminated && hasKing(p.hand));
}
