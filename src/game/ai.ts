import { hasKing, isAttackCard } from './cards.ts';
import type {
  BotDifficulty,
  CardInstance,
  CardType,
  GameState,
  PendingDefense,
  PendingSell,
  PendingTradeResponse,
  Player,
} from './types.ts';

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * How expendable a card is when forced to drop on a hit or sell via Silver/Gold.
 * Lower = drop first.
 */
function discardPriority(card: CardInstance, hand: CardInstance[], holdingKing: boolean, forSale: boolean): number {
  if (card.type === 'king') {
    // Only sell The King when cornered; never drop on a hit unless it's the last card.
    if (forSale && holdingKing && hand.length <= 4) {
      return 0.5; // Tempting bluff/escape!
    }
    if (forSale) return 99;
    return 1000;
  }
  switch (card.type) {
    case 'rock':
      return 1;
    case 'sword':
      return 3;
    case 'silver':
      return 4;
    case 'food':
      return 4.5;
    case 'draw2':
      return hand.length >= 9 ? 2.5 : 5;
    case 'gold':
      return 5.5;
    case 'arrow':
      return 6;
    case 'catapult':
      return 7;
    case 'shield':
      return holdingKing ? 10 : 8;
    default:
      return 5;
  }
}

export type BotTurnDecision =
  | { kind: 'play_attack'; cardId: string; cardType: 'sword' | 'arrow' | 'catapult'; assignments: Record<string, number> }
  | { kind: 'play_draw2'; cardId: string }
  | { kind: 'play_food'; cardId: string; targetId: string }
  | { kind: 'play_buy'; cardId: string; currencyType: 'silver' | 'gold'; targetId: string }
  | { kind: 'play_shield'; cardId: string }
  | { kind: 'propose_trade'; targetId: string; offeredCardId: string }
  | { kind: 'skip' };

function scoreAttackTarget(target: Player, botIsKing: boolean, difficulty: BotDifficulty): number {
  if (difficulty === 'easy') {
    return Math.random() * 10;
  }
  const shieldPenalty = target.tableShields.reduce((s, sh) => s + sh.remainingBlocks, 0) * 1.4;
  if (botIsKing) {
    // As King, wear down the strongest non-King players so they fight each other
    return target.hand.length * 1.3 - shieldPenalty + Math.random() * 2;
  }
  // Not King: prioritize low-hand vulnerable players (potential King kill!) or high-suspicion players
  const finishBonus = target.hand.length <= 2 ? 7 : target.hand.length <= 4 ? 3.5 : 0;
  const suspicionWeight = difficulty === 'ruthless' ? 1.8 : 1.0;
  return finishBonus + target.suspicion * suspicionWeight - shieldPenalty + Math.random() * 1.8;
}

export function chooseBotAction(state: GameState, bot: Player): BotTurnDecision {
  const difficulty: BotDifficulty = state.config.difficulty;
  const aliveOpponents = state.players.filter((p) => !p.eliminated && p.id !== bot.id);
  if (aliveOpponents.length === 0) return { kind: 'skip' };

  const botIsKing = hasKing(bot.hand);

  // Occasionally propose a clever secret trade to offload The King when cornered
  if (
    !state.hasUsedTradeThisTurn &&
    botIsKing &&
    bot.hand.length <= (difficulty === 'ruthless' ? 4 : 3) &&
    difficulty !== 'easy' &&
    Math.random() < (difficulty === 'ruthless' ? 0.65 : 0.4)
  ) {
    const kingCard = bot.hand.find((c) => c.type === 'king');
    const richTargets = [...aliveOpponents].sort((a, b) => b.hand.length - a.hand.length);
    if (kingCard && richTargets[0]) {
      return {
        kind: 'propose_trade',
        targetId: richTargets[0].id,
        offeredCardId: kingCard.id,
      };
    }
  }

  const byType = (t: CardType) => bot.hand.filter((c) => c.type === t);

  const draw2s = byType('draw2');
  const shields = byType('shield');
  const swords = byType('sword');
  const arrows = byType('arrow');
  const catapults = byType('catapult');
  const foods = byType('food');
  const silvers = byType('silver');
  const golds = byType('gold');

  // Early Draw 2 when hand is light
  if (draw2s.length > 0 && (bot.hand.length <= 5 || (botIsKing && bot.hand.length <= 7))) {
    if (difficulty !== 'easy' || Math.random() < 0.6) {
      return { kind: 'play_draw2', cardId: draw2s[0].id };
    }
  }

  // Easy bot sometimes picks randomly among playable cards
  if (difficulty === 'easy') {
    const playable = bot.hand.filter((c) => c.type !== 'king' && c.type !== 'rock' && c.type !== 'shield');
    if (playable.length === 0) return { kind: 'skip' };
    if (Math.random() < 0.14) return { kind: 'skip' };
    const chosen = pickRandom(playable);
    if (chosen.type === 'draw2') return { kind: 'play_draw2', cardId: chosen.id };
    if (chosen.type === 'food') {
      return { kind: 'play_food', cardId: chosen.id, targetId: pickRandom(aliveOpponents).id };
    }
    if (chosen.type === 'silver' || chosen.type === 'gold') {
      return {
        kind: 'play_buy',
        cardId: chosen.id,
        currencyType: chosen.type,
        targetId: pickRandom(aliveOpponents).id,
      };
    }
    if (isAttackCard(chosen.type)) {
      const hits = chosen.type === 'sword' ? 1 : chosen.type === 'arrow' ? 2 : 3;
      const assignments: Record<string, number> = {};
      for (let i = 0; i < hits; i++) {
        const t = pickRandom(aliveOpponents);
        assignments[t.id] = (assignments[t.id] ?? 0) + 1;
      }
      return { kind: 'play_attack', cardId: chosen.id, cardType: chosen.type, assignments };
    }
  }

  // Steal with Food if an opponent has a decent hand or high suspicion
  if (foods.length > 0 && !botIsKing) {
    const bestTarget = [...aliveOpponents].sort((a, b) => {
      const scoreA = a.suspicion * 1.4 + (a.hand.length <= 3 ? 3 : 0) + Math.random();
      const scoreB = b.suspicion * 1.4 + (b.hand.length <= 3 ? 3 : 0) + Math.random();
      return scoreB - scoreA;
    })[0];
    if (bestTarget && (bot.hand.length <= 6 || Math.random() < 0.45)) {
      return { kind: 'play_food', cardId: foods[0].id, targetId: bestTarget.id };
    }
  }

  // Gold / Silver buying — great when bot has few cards or wants to offload The King!
  if (golds.length > 0 && (bot.hand.length <= 6 || botIsKing)) {
    const target = [...aliveOpponents]
      .filter((p) => p.hand.length >= 2)
      .sort((a, b) => b.hand.length - a.hand.length)[0] ?? aliveOpponents[0];
    if (target) {
      return { kind: 'play_buy', cardId: golds[0].id, currencyType: 'gold', targetId: target.id };
    }
  }
  if (silvers.length > 0 && (bot.hand.length <= 6 || Math.random() < 0.38)) {
    const target = [...aliveOpponents]
      .filter((p) => p.hand.length >= 2)
      .sort((a, b) => b.hand.length - a.hand.length)[0] ?? aliveOpponents[0];
    if (target) {
      return { kind: 'play_buy', cardId: silvers[0].id, currencyType: 'silver', targetId: target.id };
    }
  }

  // Attacks: prioritize Catapult/Arrow to finish weak players or keep pressure on leaders
  const scoredTargets = [...aliveOpponents].sort(
    (a, b) =>
      scoreAttackTarget(b, botIsKing, difficulty) - scoreAttackTarget(a, botIsKing, difficulty)
  );

  if (catapults.length > 0) {
    const assignments: Record<string, number> = {};
    const top = scoredTargets[0];
    if (!botIsKing && top.hand.length <= 3 && difficulty === 'ruthless') {
      // Focus fire to eliminate / kill King
      assignments[top.id] = 3;
    } else if (scoredTargets.length >= 3 && Math.random() < 0.35) {
      assignments[scoredTargets[0].id] = 1;
      assignments[scoredTargets[1].id] = 1;
      assignments[scoredTargets[2].id] = 1;
    } else if (scoredTargets.length >= 2) {
      assignments[scoredTargets[0].id] = 2;
      assignments[scoredTargets[1].id] = 1;
    } else {
      assignments[top.id] = 3;
    }
    return {
      kind: 'play_attack',
      cardId: catapults[0].id,
      cardType: 'catapult',
      assignments,
    };
  }

  if (arrows.length > 0) {
    const assignments: Record<string, number> = {};
    if (scoredTargets.length >= 2 && (botIsKing || Math.random() < 0.45)) {
      assignments[scoredTargets[0].id] = 1;
      assignments[scoredTargets[1].id] = 1;
    } else {
      assignments[scoredTargets[0].id] = 2;
    }
    return {
      kind: 'play_attack',
      cardId: arrows[0].id,
      cardType: 'arrow',
      assignments,
    };
  }

  if (swords.length > 0) {
    return {
      kind: 'play_attack',
      cardId: swords[0].id,
      cardType: 'sword',
      assignments: { [scoredTargets[0].id]: 1 },
    };
  }

  if (draw2s.length > 0) {
    return { kind: 'play_draw2', cardId: draw2s[0].id };
  }

  if (foods.length > 0) {
    return { kind: 'play_food', cardId: foods[0].id, targetId: scoredTargets[0].id };
  }

  if (silvers.length > 0) {
    return {
      kind: 'play_buy',
      cardId: silvers[0].id,
      currencyType: 'silver',
      targetId: scoredTargets[0].id,
    };
  }

  if (golds.length > 0) {
    return {
      kind: 'play_buy',
      cardId: golds[0].id,
      currencyType: 'gold',
      targetId: scoredTargets[0].id,
    };
  }

  // Only deploy Shield face-up rarely if bot has extra shields and no attacks
  if (shields.length >= 2 && bot.tableShields.length === 0 && !botIsKing) {
    return { kind: 'play_shield', cardId: shields[0].id };
  }

  return { kind: 'skip' };
}

export type BotDefenseDecision =
  | { kind: 'table_shield'; shieldId: string }
  | { kind: 'hand_shield'; cardId: string }
  | { kind: 'drop_card'; cardId: string };

export function chooseBotDefense(state: GameState, pending: PendingDefense, bot: Player): BotDefenseDecision {
  const isKing = hasKing(bot.hand);
  const rocks = bot.hand.filter((c) => c.type === 'rock');
  const difficulty = state.config.difficulty;

  // Always prefer blocking with a 1-block table shield if holding King or facing pressure without excess rocks
  if (bot.tableShields.length > 0) {
    const shouldUseTable =
      isKing ||
      bot.hand.length <= 5 ||
      rocks.length === 0 ||
      pending.hitsRemaining >= 2 ||
      difficulty !== 'easy';
    if (shouldUseTable) {
      return { kind: 'table_shield', shieldId: bot.tableShields[0].id };
    }
  }

  // Check if holding a Shield in hand
  const handShield = bot.hand.find((c) => c.type === 'shield');
  if (handShield) {
    const mustSaveKing = isKing && bot.hand.length <= 3;
    const worthBlocking =
      mustSaveKing ||
      pending.hitsRemaining >= 2 ||
      (isKing && rocks.length === 0) ||
      (bot.hand.length <= 4 && rocks.length === 0) ||
      (difficulty === 'ruthless' && rocks.length === 0 && bot.hand.length <= 6);
    if (worthBlocking) {
      return { kind: 'hand_shield', cardId: handShield.id };
    }
  }

  // Otherwise take the hit and drop the lowest-priority non-King card (King only if last card)
  const droppable = bot.hand.filter((c) => c.type !== 'king' || bot.hand.length === 1);
  droppable.sort(
    (a, b) =>
      discardPriority(a, bot.hand, isKing, false) -
      discardPriority(b, bot.hand, isKing, false)
  );
  return { kind: 'drop_card', cardId: droppable[0].id };
}

export function chooseBotSellCards(state: GameState, pending: PendingSell, bot: Player): string[] {
  const isKing = hasKing(bot.hand);
  const difficulty = state.config.difficulty;

  // Strategic twist: if bot is holding The King and running low on cards, pass The King to the buyer!
  const allowKingPass =
    isKing &&
    difficulty !== 'easy' &&
    (bot.hand.length <= pending.requiredCount + 1 || (difficulty === 'ruthless' && bot.hand.length <= 4));

  const sorted = [...bot.hand].sort((a, b) => {
    if (allowKingPass) {
      if (a.type === 'king') return -1;
      if (b.type === 'king') return 1;
    }
    return (
      discardPriority(a, bot.hand, isKing, true) -
      discardPriority(b, bot.hand, isKing, true)
    );
  });

  return sorted.slice(0, pending.requiredCount).map((c) => c.id);
}

export function chooseBotTradeResponse(
  state: GameState,
  pending: PendingTradeResponse,
  bot: Player
): { accept: boolean; returnCardId?: string } {
  const isKing = hasKing(bot.hand);
  const difficulty = state.config.difficulty;
  if (difficulty === 'easy' && Math.random() < 0.4) {
    return { accept: false };
  }

  const proposer = state.players.find((p) => p.id === pending.proposerId);

  // If bot holds The King and is low on cards, accept and sneakily pass The King!
  if (isKing && bot.hand.length <= 4) {
    const kingCard = bot.hand.find((c) => c.type === 'king');
    if (kingCard) return { accept: true, returnCardId: kingCard.id };
  }

  // If proposer seems desperate (very small hand), wary ruthless bot declines (might be offering The King!)
  if (difficulty === 'ruthless' && proposer && proposer.hand.length <= 3) {
    return { accept: false };
  }

  // Otherwise if bot has spare Rocks, trade a Rock happily for an unknown card
  const rock = bot.hand.find((c) => c.type === 'rock');
  if (rock) {
    return { accept: true, returnCardId: rock.id };
  }

  return { accept: Math.random() < 0.35, returnCardId: bot.hand.find((c) => c.type !== 'king')?.id };
}
