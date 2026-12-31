import type { CardDefinition, CardInstance, CardType } from './types.ts';

export const ASSET_LOGO = './assets/aistudio/Logo_eba6a9dd.jpg';
export const ASSET_CARD_BACK = './src/assets/images/card_back_ktk_1798749929672.jpg';
export const ASSET_POSTER = './assets/aistudio/Killing_the_king_poster_7c4be3dd.jpg';
export const ASSET_RULES_SHEET = './assets/aistudio/Rules_e1b96177.PNG';

export const CARD_DEFINITIONS: Record<CardType, CardDefinition> = {
  king: {
    type: 'king',
    name: 'The King',
    shortLabel: 'K',
    count: 1,
    image: './src/assets/images/card_king_1798749714759.jpg',
    category: 'royal',
    description:
      'You are The King. Win by being the last player standing holding this card. Must be your last card dropped — but can be stolen, sold, or traded.',
    canPlayAsAction: false,
    sortOrder: 0,
  },
  sword: {
    type: 'sword',
    name: 'Sword',
    shortLabel: '1',
    count: 30,
    image: './src/assets/images/card_sword_1798749715972.jpg',
    category: 'attack',
    description: 'Attack any alive player 1 time.',
    hits: 1,
    canPlayAsAction: true,
    sortOrder: 1,
  },
  arrow: {
    type: 'arrow',
    name: 'Arrow',
    shortLabel: '2',
    count: 23,
    image: './src/assets/images/card_arrow_1798749716376.jpg',
    category: 'attack',
    description: 'Have two players drop 1 card each, or attack one player twice.',
    hits: 2,
    canPlayAsAction: true,
    sortOrder: 2,
  },
  catapult: {
    type: 'catapult',
    name: 'Catapult',
    shortLabel: '3',
    count: 18,
    image: './src/assets/images/card_catapult_1798749716944.jpg',
    category: 'attack',
    description: 'Attack 3 times, split among one or more players however you choose.',
    hits: 3,
    canPlayAsAction: true,
    sortOrder: 3,
  },
  shield: {
    type: 'shield',
    name: 'Shield',
    shortLabel: '1+1',
    count: 15,
    image: './src/assets/images/card_shield_1798749717606.jpg',
    category: 'defense',
    description:
      'Blocks 2 attacks. After blocking 1 attack, stays on the table with 1 block remaining. You may also deploy it face-up on your turn.',
    canPlayAsAction: true,
    sortOrder: 4,
  },
  rock: {
    type: 'rock',
    name: 'Rock',
    shortLabel: 'R',
    count: 20,
    image: './assets/aistudio/Rock_99255017.jpg',
    category: 'defense',
    description: 'Discard fodder. Hand it over when someone buys your cards or drop it when you take a hit.',
    canPlayAsAction: false,
    sortOrder: 5,
  },
  draw2: {
    type: 'draw2',
    name: 'Draw 2',
    shortLabel: '+2',
    count: 12,
    image: './assets/aistudio/DrawTwo_db4c9b24.jpg',
    category: 'utility',
    description: 'Draw 2 extra cards on your turn. Counts as your action.',
    canPlayAsAction: true,
    sortOrder: 6,
  },
  food: {
    type: 'food',
    name: 'Food',
    shortLabel: 'F',
    count: 15,
    image: './assets/aistudio/Food_5785d29d.jpg',
    category: 'economy',
    description: 'Force a player to give you 1 card you pick at random from their hand.',
    canPlayAsAction: true,
    sortOrder: 7,
  },
  silver: {
    type: 'silver',
    name: 'Silver',
    shortLabel: 'S',
    count: 14,
    image: './assets/aistudio/Silver_d988e9b2.jpg',
    category: 'economy',
    description: 'Buy 2 cards from a player. They secretly choose which 2 cards to give you.',
    buyCount: 2,
    canPlayAsAction: true,
    sortOrder: 8,
  },
  gold: {
    type: 'gold',
    name: 'Gold',
    shortLabel: 'G',
    count: 12,
    image: './src/assets/images/card_gold_1798749717202.jpg',
    category: 'economy',
    description: 'Buy 3 cards from a player. They secretly choose which 3 cards to give you.',
    buyCount: 3,
    canPlayAsAction: true,
    sortOrder: 9,
  },
};

export const ALL_CARD_TYPES: CardType[] = [
  'king',
  'sword',
  'arrow',
  'catapult',
  'shield',
  'rock',
  'draw2',
  'food',
  'silver',
  'gold',
];

export const ACTION_CARD_TOTAL = ALL_CARD_TYPES.filter((t) => t !== 'king').reduce(
  (sum, t) => sum + CARD_DEFINITIONS[t].count,
  0
);

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Builds the 160-card deck (159 action cards + 1 King card)
 * ensuring The King card is randomly shuffled into the initial dealing zone
 * so exactly one player starts with The King after dealing 8 cards each.
 */
export function buildInitialDeck(playerCount: number): CardInstance[] {
  let seq = 0;
  const makeCard = (type: CardType): CardInstance => ({
    id: `${type}_${++seq}`,
    type,
  });

  const actionCards: CardInstance[] = [];
  for (const type of ALL_CARD_TYPES) {
    if (type === 'king') continue;
    const count = CARD_DEFINITIONS[type].count;
    for (let i = 0; i < count; i++) {
      actionCards.push(makeCard(type));
    }
  }

  const shuffledActions = shuffleArray(actionCards);
  const dealSize = playerCount * 8;
  const topSlice = [...shuffledActions.slice(0, dealSize - 1), makeCard('king')];
  const restSlice = shuffledActions.slice(dealSize - 1);

  return [...shuffleArray(topSlice), ...shuffleArray(restSlice)];
}

export function sortHand(hand: CardInstance[]): CardInstance[] {
  return [...hand].sort(
    (a, b) => CARD_DEFINITIONS[a.type].sortOrder - CARD_DEFINITIONS[b.type].sortOrder
  );
}

export function isAttackCard(type: CardType): type is 'sword' | 'arrow' | 'catapult' {
  return type === 'sword' || type === 'arrow' || type === 'catapult';
}

export function hasKing(hand: CardInstance[]): boolean {
  return hand.some((c) => c.type === 'king');
}
