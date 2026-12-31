import { BookOpen, Music, Trophy } from 'lucide-react';
import { ALL_CARD_TYPES, ASSET_LOGO, ASSET_POSTER, CARD_DEFINITIONS } from '../game/cards';
import { BotDifficulty, GameConfig, PersistentStats } from '../game/types';
import { BattlefieldArrows } from './BattlefieldArrows';
import { CardView } from './CardView';

interface TitleScreenProps {
  config: GameConfig;
  stats: PersistentStats;
  musicEnabled: boolean;
  muted: boolean;
  onToggleMusic: () => void;
  onChangeConfig: (next: Partial<GameConfig>) => void;
  onStartGame: () => void;
  onOpenRules: () => void;
  onOpenStats: () => void;
}

export function TitleScreen({
  config,
  stats,
  musicEnabled,
  muted,
  onToggleMusic,
  onChangeConfig,
  onStartGame,
  onOpenRules,
  onOpenStats,
}: TitleScreenProps) {
  const difficulties: Array<{ value: BotDifficulty; label: string }> = [
    { value: 'easy', label: 'Easy' },
    { value: 'normal', label: 'Normal' },
    { value: 'ruthless', label: 'Ruthless' },
  ];

  return (
    <div className="relative min-h-dvh w-full overflow-x-hidden bg-[#0b0a09] text-[#f4f2ec] flex flex-col">
      {/* Full-bleed poster backdrop with animated falling arrows & measured scrim */}
      <div className="fixed inset-0 pointer-events-none select-none overflow-hidden">
        <img
          src={ASSET_POSTER}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center opacity-60 scale-[1.01]"
        />
        <BattlefieldArrows intensity="title" className="absolute inset-0" />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(11,10,9,0.72) 0%, rgba(11,10,9,0.38) 38%, rgba(11,10,9,0.82) 78%, rgba(11,10,9,0.96) 100%)',
          }}
        />
      </div>

      {/* Slim top links */}
      <header className="relative z-10 flex items-center justify-between px-4 sm:px-10 pt-safe pb-3 sm:py-5">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <img
            src={ASSET_LOGO}
            alt="KTK emblem"
            referrerPolicy="no-referrer"
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-[6px] object-cover border border-[#f4f2ec]/20 shrink-0"
          />
          <span className="font-display text-sm sm:text-base font-semibold tracking-wider text-[#f4f2ec] whitespace-nowrap truncate">
            Killing the King
          </span>
        </div>

        <nav className="flex items-center gap-3.5 sm:gap-6 text-xs sm:text-sm font-medium text-[#d6d0c5] shrink-0">
          <button
            type="button"
            onClick={onToggleMusic}
            className={`flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 p-1 ${
              musicEnabled && !muted ? 'text-[#d9b664] hover:text-[#f4f2ec]' : 'text-[#8c8579] hover:text-[#f4f2ec]'
            }`}
            aria-label={musicEnabled && !muted ? 'Pause marching music' : 'Play marching music'}
          >
            <Music className="w-4 h-4" />
            <span className="hidden sm:inline">{musicEnabled && !muted ? 'Music On' : 'Music Off'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenRules}
            className="flex items-center gap-1.5 hover:text-[#f4f2ec] transition-colors whitespace-nowrap shrink-0 p-1"
          >
            <BookOpen className="w-4 h-4" />
            <span>Rules</span>
          </button>
          <button
            type="button"
            onClick={onOpenStats}
            className="flex items-center gap-1.5 hover:text-[#f4f2ec] transition-colors whitespace-nowrap shrink-0 p-1"
          >
            <Trophy className="w-4 h-4" />
            <span className="hidden sm:inline">Stats{stats.gamesPlayed > 0 ? ` (${stats.wins}/${stats.gamesPlayed})` : ''}</span>
            <span className="sm:hidden">{stats.gamesPlayed > 0 ? `${stats.wins}/${stats.gamesPlayed}` : 'Stats'}</span>
          </button>
        </nav>
      </header>

      {/* Main centered setup stage */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-4 sm:py-8 pb-safe">
        <div className="w-full max-w-xl text-center">
          <h1 className="font-display text-3xl sm:text-6xl font-semibold tracking-wide text-[#f4f2ec] leading-tight [text-wrap:balance]">
            Killing the King
          </h1>
          <p className="mt-2 sm:mt-3 text-sm sm:text-base text-[#cbc4b8] max-w-md mx-auto leading-relaxed">
            Outlast every rival while holding The King — or hunt the crown down and strike the final blow.
          </p>
          <p className="mt-1.5 text-[11px] sm:text-xs text-[#a6a095] tabular-nums">
            159 action cards · 1 King card · 3–6 players · 8 cards dealt
          </p>

          {/* Compact setup panel */}
          <div className="mt-6 sm:mt-8 mx-auto max-w-md rounded-2xl bg-[#12100e]/90 backdrop-blur-md border border-[#f4f2ec]/14 p-4 sm:p-6 text-left shadow-2xl">
            {/* Mode segmented toggle */}
            <div className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-[#a6a095]">Game Mode</span>
              <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0b0a09] border border-[#f4f2ec]/10">
                <button
                  type="button"
                  onClick={() => onChangeConfig({ mode: 'solo' })}
                  className="py-2.5 px-2 rounded-md text-xs sm:text-sm font-medium transition-colors whitespace-nowrap bg-[#f4f2ec] text-[#0b0a09]"
                >
                  Solo vs Bots
                </button>
                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  title="Online multiplayer is coming soon"
                  className="py-1.5 px-2 rounded-md flex flex-col items-center justify-center leading-tight bg-[#191714] text-[#6d675e] cursor-not-allowed select-none"
                >
                  <span className="text-xs sm:text-sm font-medium whitespace-nowrap">Online Multiplayer</span>
                  <span className="text-[10px] font-medium tracking-wider uppercase text-[#5c574f]">Coming Soon</span>
                </button>
              </div>
            </div>

            {/* Player Name */}
            <div className="mt-4 flex flex-col gap-1.5">
              <label htmlFor="player-name" className="text-xs font-medium text-[#a6a095]">
                Your Name
              </label>
              <input
                id="player-name"
                type="text"
                maxLength={16}
                autoComplete="nickname"
                value={config.playerName}
                onChange={(e) => onChangeConfig({ playerName: e.target.value })}
                placeholder="Enter your name"
                className="w-full rounded-lg bg-[#0b0a09] border border-[#f4f2ec]/14 px-3 py-2.5 text-base sm:text-sm text-[#f4f2ec] placeholder:text-[#6f695f] focus:border-[#c9a24b] focus:outline-none"
              />
            </div>

            {/* Players count + difficulty row */}
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-[#a6a095]">Players</span>
                <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#0b0a09] border border-[#f4f2ec]/10">
                  {[3, 4, 5, 6].map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => onChangeConfig({ playerCount: count })}
                      className={`py-2 rounded-md text-sm font-semibold tabular-nums transition-colors ${
                        config.playerCount === count
                          ? 'bg-[#f4f2ec] text-[#0b0a09]'
                          : 'text-[#b5aea2] hover:text-[#f4f2ec]'
                      }`}
                    >
                      {count}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-medium text-[#a6a095]">Bot Difficulty</span>
                <div className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#0b0a09] border border-[#f4f2ec]/10">
                  {difficulties.map((d) => (
                    <button
                      key={d.value}
                      type="button"
                      onClick={() => onChangeConfig({ difficulty: d.value })}
                      className={`py-2 px-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                        config.difficulty === d.value
                          ? 'bg-[#f4f2ec] text-[#0b0a09]'
                          : 'text-[#b5aea2] hover:text-[#f4f2ec]'
                      }`}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onStartGame}
              className="mt-5 w-full py-3.5 px-6 rounded-xl bg-[#c9a24b] hover:bg-[#d8b461] active:scale-[0.99] text-[#0b0a09] font-display text-sm sm:text-base font-bold tracking-wider transition-all whitespace-nowrap"
            >
              Start Solo Game
            </button>
          </div>
        </div>

        {/* Deck showcase strip */}
        <div className="mt-8 sm:mt-10 w-full max-w-4xl">
          <div className="flex items-center justify-start sm:justify-center gap-2 sm:gap-3 overflow-x-auto pb-2 pt-2 hand-scroll px-1">
            {ALL_CARD_TYPES.map((type) => {
              const def = CARD_DEFINITIONS[type];
              return (
                <div
                  key={type}
                  className="flex flex-col items-center gap-1.5 shrink-0 group"
                >
                  <CardView
                    type={type}
                    size="sm"
                    onClick={onOpenRules}
                    title={`${def.name} (${def.count}) — ${def.description}`}
                  />
                  <span className="text-[10px] text-[#a6a095] tabular-nums whitespace-nowrap">
                    {def.name} · {def.count}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}
