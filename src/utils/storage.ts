import { BotPace, GameMode, PersistentStats } from '../game/types';

const STATS_KEY = 'ktk_stats_v1';
const PREFS_KEY = 'ktk_prefs_v1';

export interface UserPrefs {
  muted: boolean;
  musicEnabled: boolean;
  playerName: string;
  groupHand: boolean;
  botPace: BotPace;
}

const DEFAULT_STATS: PersistentStats = {
  gamesPlayed: 0,
  wins: 0,
  winsAsKing: 0,
  regicides: 0,
  losses: 0,
  history: [],
};

const DEFAULT_PREFS: UserPrefs = {
  muted: false,
  musicEnabled: true,
  playerName: 'You',
  groupHand: true,
  botPace: 'slow',
};

export function loadStats(): PersistentStats {
  try {
    const raw = localStorage.getItem(STATS_KEY);
    if (!raw) return DEFAULT_STATS;
    const parsed = JSON.parse(raw) as Partial<PersistentStats>;
    return {
      gamesPlayed: parsed.gamesPlayed ?? 0,
      wins: parsed.wins ?? 0,
      winsAsKing: parsed.winsAsKing ?? 0,
      regicides: parsed.regicides ?? 0,
      losses: parsed.losses ?? 0,
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 20) : [],
    };
  } catch {
    return DEFAULT_STATS;
  }
}

export function recordMatchStats(entry: {
  result: 'win' | 'loss';
  reason: 'last_standing' | 'king_killed';
  playerCount: number;
  mode: GameMode;
  turns: number;
  heldKingAtEnd: boolean;
}): PersistentStats {
  const current = loadStats();
  const next: PersistentStats = {
    gamesPlayed: current.gamesPlayed + 1,
    wins: current.wins + (entry.result === 'win' ? 1 : 0),
    winsAsKing:
      current.winsAsKing +
      (entry.result === 'win' && entry.reason === 'last_standing' ? 1 : 0),
    regicides:
      current.regicides +
      (entry.result === 'win' && entry.reason === 'king_killed' ? 1 : 0),
    losses: current.losses + (entry.result === 'loss' ? 1 : 0),
    history: [
      {
        id: `m_${Date.now()}`,
        date: new Date().toLocaleDateString(),
        ...entry,
      },
      ...current.history,
    ].slice(0, 20),
  };
  try {
    localStorage.setItem(STATS_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function clearStats(): PersistentStats {
  try {
    localStorage.removeItem(STATS_KEY);
  } catch {
    // ignore
  }
  return DEFAULT_STATS;
}

export function loadPrefs(): UserPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<UserPrefs>) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePrefs(prefs: UserPrefs): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore
  }
}
