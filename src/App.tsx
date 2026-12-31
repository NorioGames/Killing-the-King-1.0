import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActionEffectEvent,
  ActionEffectKind,
  ActionEffectsOverlay,
  isHeavyShakeEffect,
} from './components/ActionEffectsOverlay';
import {
  DefenseModal,
  FoodStealModal,
  GameOverModal,
  LogDrawer,
  PrivateRevealModal,
  RulesModal,
  SellModal,
  StatsModal,
  TradeOfferModal,
  TradeResponseModal,
} from './components/ActionModals';
import { TableArena, TargetingState } from './components/TableArena';
import { TitleScreen } from './components/TitleScreen';
import {
  chooseBotAction,
  chooseBotDefense,
  chooseBotSellCards,
  chooseBotTradeResponse,
} from './game/ai';
import { CARD_DEFINITIONS, isAttackCard } from './game/cards';
import {
  createInitialGame,
  initiateAttack,
  initiateBuy,
  initiateFoodSteal,
  initiateTrade,
  performTurnDraw,
  playDraw2Card,
  playShieldToTable,
  resolveBlockWithHandShield,
  resolveBlockWithTableShield,
  resolveFoodSteal,
  resolveSell,
  resolveTakeHitDropCard,
  resolveTrade,
  skipTurnAction,
} from './game/engine';
import {
  BotPace,
  CardInstance,
  FloatingFeedback,
  GameConfig,
  GameState,
  PersistentStats,
  PrivateReveal,
  ScreenMode,
} from './game/types';
import { setMusicEnabled, setMuted, sfx, warMarch } from './utils/sound';
import {
  clearStats,
  loadPrefs,
  loadStats,
  recordMatchStats,
  savePrefs,
} from './utils/storage';

let feedbackSeq = 0;
let effectSeq = 0;

const PACE_DELAYS: Record<BotPace, { draw: number; action: number; response: number }> = {
  slow: { draw: 1400, action: 2150, response: 1850 },
  normal: { draw: 950, action: 1500, response: 1250 },
  fast: { draw: 550, action: 850, response: 750 },
};

export default function App() {
  const initialPrefs = useRef(loadPrefs());

  const [screen, setScreen] = useState<ScreenMode>('TITLE_MENU');
  const [config, setConfig] = useState<GameConfig>({
    mode: 'solo',
    playerCount: 4,
    difficulty: 'normal',
    playerName: initialPrefs.current.playerName === 'You' ? '' : initialPrefs.current.playerName,
  });
  const [stats, setStats] = useState<PersistentStats>(() => loadStats());
  const [muted, setMutedState] = useState<boolean>(initialPrefs.current.muted);
  const [musicEnabled, setMusicEnabledState] = useState<boolean>(initialPrefs.current.musicEnabled);
  const [groupHand, setGroupHand] = useState<boolean>(initialPrefs.current.groupHand);
  const [botPace, setBotPace] = useState<BotPace>(initialPrefs.current.botPace);

  const [gameState, setGameState] = useState<GameState | null>(null);
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [targeting, setTargeting] = useState<TargetingState | null>(null);
  const [showTradePicker, setShowTradePicker] = useState(false);
  const [privateReveal, setPrivateReveal] = useState<PrivateReveal | null>(null);
  const [feedbacks, setFeedbacks] = useState<FloatingFeedback[]>([]);
  const [actionEffect, setActionEffect] = useState<ActionEffectEvent | null>(null);
  const [shakeClass, setShakeClass] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showLog, setShowLog] = useState(false);

  const recordedOutcomeRef = useRef<boolean>(false);
  const botTimerRef = useRef<number | null>(null);
  const effectClearTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setMuted(muted);
    setMusicEnabled(musicEnabled);
    savePrefs({
      muted,
      musicEnabled,
      playerName: config.playerName || 'You',
      groupHand,
      botPace,
    });
  }, [muted, musicEnabled, config.playerName, groupHand, botPace]);

  // Adjust war marching music intensity dynamically during play
  useEffect(() => {
    if (screen === 'PLAYING' && gameState) {
      const anyLowHand = gameState.players.some((p) => !p.eliminated && p.hand.length <= 3);
      warMarch.setIntensity(anyLowHand ? 'tension' : 'battle');
    } else {
      warMarch.setIntensity('menu');
    }
  }, [screen, gameState]);

  const pushFeedback = useCallback(
    (playerId: string, text: string, tone: FloatingFeedback['tone'] = 'ivory') => {
      const id = `fb_${++feedbackSeq}`;
      setFeedbacks((prev) => [...prev, { id, playerId, text, tone }]);
      window.setTimeout(() => {
        setFeedbacks((prev) => prev.filter((item) => item.id !== id));
      }, 2100);
    },
    []
  );

  const clearBotTimer = useCallback(() => {
    if (botTimerRef.current !== null) {
      window.clearTimeout(botTimerRef.current);
      botTimerRef.current = null;
    }
  }, []);

  const triggerEffect = useCallback((kind: ActionEffectKind, title: string, subtitle?: string) => {
    const id = ++effectSeq;
    setActionEffect({ id, kind, title, subtitle });
    if (effectClearTimerRef.current !== null) window.clearTimeout(effectClearTimerRef.current);
    effectClearTimerRef.current = window.setTimeout(() => {
      setActionEffect((prev) => (prev && prev.id === id ? null : prev));
    }, 1650);

    if (isHeavyShakeEffect(kind)) {
      setShakeClass(false);
      window.requestAnimationFrame(() => {
        setShakeClass(true);
        if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
        shakeTimerRef.current = window.setTimeout(() => setShakeClass(false), 380);
      });
    }
  }, []);

  useEffect(() => {
    return () => {
      clearBotTimer();
      warMarch.stop();
      if (effectClearTimerRef.current !== null) window.clearTimeout(effectClearTimerRef.current);
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
    };
  }, [clearBotTimer]);

  // Persist stats when game ends (once per game)
  useEffect(() => {
    if (!gameState?.outcome || recordedOutcomeRef.current) return;
    recordedOutcomeRef.current = true;
    const outcome = gameState.outcome;

    if (outcome.reason === 'king_killed') {
      sfx.regicide();
      triggerEffect('regicide', 'King Killed!', `${outcome.killerName} wins by regicide`);
    } else {
      sfx.victory();
      triggerEffect('victory', 'Victory!', `${outcome.winnerName} holds The King`);
    }

    const myId = gameState.players[0].id;
    const won = outcome.winnerId === myId;
    const updated = recordMatchStats({
      result: won ? 'win' : 'loss',
      reason: outcome.reason,
      playerCount: gameState.config.playerCount,
      mode: 'solo',
      turns: outcome.turnsPlayed,
      heldKingAtEnd: outcome.kingHolderId === myId,
    });
    setStats(updated);
    setScreen('GAME_OVER');
  }, [gameState, triggerEffect]);

  const startNewSoloGame = useCallback(() => {
    clearBotTimer();
    recordedOutcomeRef.current = false;
    const next = createInitialGame({
      ...config,
      mode: 'solo',
      playerName: config.playerName.trim() || 'You',
    });
    setGameState(next);
    setSelectedCardId(null);
    setTargeting(null);
    setShowTradePicker(false);
    setPrivateReveal(null);
    setFeedbacks([]);
    setShowLog(false);
    setScreen('PLAYING');
    if (musicEnabled && !muted) {
      warMarch.start('battle');
    }
    sfx.draw();
    const startPlayer = next.players[0];
    if (startPlayer.hand.some((c) => c.type === 'king')) {
      window.setTimeout(() => sfx.crown(), 260);
    } else if (startPlayer.hand.some((c) => c.type === 'gold')) {
      window.setTimeout(() => sfx.gold(true), 220);
    }
  }, [config, clearBotTimer, musicEnabled, muted]);

  const returnToMenu = useCallback(() => {
    clearBotTimer();
    setScreen('TITLE_MENU');
    setGameState(null);
    setTargeting(null);
    setSelectedCardId(null);
    setShowTradePicker(false);
    setPrivateReveal(null);
  }, [clearBotTimer]);

  const viewerPlayer = gameState ? gameState.players[0] : null;
  const activeTurnPlayer = gameState ? gameState.players[gameState.currentPlayerIndex] : null;
  const isViewerTurn = Boolean(
    viewerPlayer && activeTurnPlayer && activeTurnPlayer.id === viewerPlayer.id && !activeTurnPlayer.isBot
  );

  // Automated bot turns & responses
  useEffect(() => {
    if (!gameState || screen !== 'PLAYING' || gameState.outcome) {
      return;
    }
    if (privateReveal) return;

    clearBotTimer();
    const delays = PACE_DELAYS[botPace];

    if (gameState.pending) {
      const pending = gameState.pending;
      if (pending.kind === 'defense') {
        const defender = gameState.players.find((p) => p.id === pending.defenderId);
        if (defender?.isBot) {
          botTimerRef.current = window.setTimeout(() => {
            const decision = chooseBotDefense(gameState, pending, defender);
            if (decision.kind === 'table_shield') {
              const res = resolveBlockWithTableShield(gameState, decision.shieldId);
              sfx.shield();
              pushFeedback(defender.id, `Blocked ${res.blockedCount}`, 'steel');
              triggerEffect('shield', 'Blocked!', `${defender.name} deflected ${res.blockedCount} hit${res.blockedCount > 1 ? 's' : ''}`);
              setGameState(res.state);
            } else if (decision.kind === 'hand_shield') {
              const res = resolveBlockWithHandShield(gameState, decision.cardId);
              sfx.shield();
              pushFeedback(
                defender.id,
                res.savedOnTable ? 'Blocked (kept 1)' : `Blocked ${res.blockedCount}`,
                'steel'
              );
              triggerEffect('shield', 'Shield Block!', `${defender.name} blocked ${res.blockedCount} hit${res.blockedCount > 1 ? 's' : ''}`);
              setGameState(res.state);
            } else {
              const res = resolveTakeHitDropCard(gameState, decision.cardId);
              sfx.drop();
              pushFeedback(
                defender.id,
                res.kingKilled ? 'King killed!' : res.eliminated ? 'Eliminated!' : '-1 card',
                'crimson'
              );
              if (!res.kingKilled) {
                triggerEffect('hit', res.eliminated ? 'Eliminated!' : 'Direct Hit!', `${defender.name} dropped a card`);
              }
              setGameState(res.state);
            }
          }, delays.response);
          return;
        }
      }

      if (pending.kind === 'food_steal') {
        const actor = gameState.players.find((p) => p.id === pending.actorId);
        if (actor?.isBot) {
          botTimerRef.current = window.setTimeout(() => {
            const randomId =
              pending.shuffledCardIds[Math.floor(Math.random() * pending.shuffledCardIds.length)];
            const res = resolveFoodSteal(gameState, randomId);
            sfx.steal();
            pushFeedback(pending.targetId, 'Card stolen', 'gold');
            const victim = gameState.players.find((p) => p.id === pending.targetId);
            triggerEffect('food', 'Card Stolen!', `${actor.name} raided ${victim?.name ?? 'rival'}`);
            setGameState(res.state);
            if (res.stolenCard && gameState.players[0].id === pending.targetId) {
              setPrivateReveal({
                title: 'Card Stolen From You',
                subtitle: `${actor.name} played Food and randomly took:`,
                cards: [res.stolenCard],
                viewerId: pending.targetId,
                tone: res.stolenCard.type === 'king' ? 'crimson' : 'neutral',
              });
            }
          }, delays.response);
          return;
        }
      }

      if (pending.kind === 'sell') {
        const seller = gameState.players.find((p) => p.id === pending.sellerId);
        if (seller?.isBot) {
          botTimerRef.current = window.setTimeout(() => {
            const chosenIds = chooseBotSellCards(gameState, pending, seller);
            const res = resolveSell(gameState, chosenIds);
            if (pending.currencyType === 'gold') sfx.gold();
            else sfx.silver();
            pushFeedback(seller.id, `Sold ${res.transferred.length}`, 'gold');
            const buyer = gameState.players.find((p) => p.id === pending.buyerId);
            triggerEffect(
              pending.currencyType,
              pending.currencyType === 'gold' ? 'Gold Deal!' : 'Silver Deal!',
              `${buyer?.name ?? 'Buyer'} bought ${res.transferred.length} card${res.transferred.length > 1 ? 's' : ''}`
            );
            setGameState(res.state);
            if (pending.buyerId === gameState.players[0].id && res.transferred.length > 0) {
              const gotKing = res.transferred.some((c) => c.type === 'king');
              sfx.gainCards(res.transferred.map((c) => c.type));
              if (gotKing) triggerEffect('king', 'The King!', 'You received The King card');
              setPrivateReveal({
                title: gotKing ? 'You Bought The King!' : 'Cards Purchased',
                subtitle: `${seller.name} secretly handed you:`,
                cards: res.transferred,
                viewerId: pending.buyerId,
                tone: gotKing ? 'gold' : 'neutral',
              });
            }
          }, delays.response);
          return;
        }
      }

      if (pending.kind === 'trade_response') {
        const target = gameState.players.find((p) => p.id === pending.targetId);
        if (target?.isBot) {
          botTimerRef.current = window.setTimeout(() => {
            const decision = chooseBotTradeResponse(gameState, pending, target);
            const res = resolveTrade(gameState, decision.accept, decision.returnCardId);
            if (res.accepted) {
              sfx.trade();
              pushFeedback(target.id, 'Trade accepted', 'gold');
              const proposer = gameState.players.find((p) => p.id === pending.proposerId);
              triggerEffect('trade', 'Secret Trade!', `${proposer?.name ?? 'Player'} ↔ ${target.name}`);
              if (pending.proposerId === gameState.players[0].id && res.givenToProposer) {
                const gotKing = res.givenToProposer.type === 'king';
                sfx.gainCard(res.givenToProposer.type);
                if (gotKing) triggerEffect('king', 'The King!', 'You received The King in trade');
                setPrivateReveal({
                  title: gotKing ? 'You Received The King!' : 'Trade Completed',
                  subtitle: `${target.name} traded you:`,
                  cards: [res.givenToProposer],
                  viewerId: pending.proposerId,
                  tone: gotKing ? 'gold' : 'neutral',
                });
              }
            } else {
              pushFeedback(target.id, 'Trade declined', 'ivory');
            }
            setGameState(res.state);
          }, delays.response);
          return;
        }
      }

      return;
    }

    const current = gameState.players[gameState.currentPlayerIndex];
    if (!current || !current.isBot) return;

    if (gameState.phase === 'draw') {
      botTimerRef.current = window.setTimeout(() => {
        const res = performTurnDraw(gameState);
        sfx.draw();
        pushFeedback(current.id, '+1 card', 'ivory');
        setGameState(res.state);
      }, delays.draw);
      return;
    }

    if (gameState.phase === 'action') {
      botTimerRef.current = window.setTimeout(() => {
        const decision = chooseBotAction(gameState, current);
        if (decision.kind === 'play_draw2') {
          sfx.draw();
          pushFeedback(current.id, 'Draw 2 (+2)', 'steel');
          triggerEffect('draw2', 'Draw 2!', `${current.name} drew 2 extra cards`);
          setGameState(playDraw2Card(gameState, current.id, decision.cardId).state);
        } else if (decision.kind === 'play_shield') {
          sfx.shield();
          pushFeedback(current.id, 'Shield deployed', 'steel');
          triggerEffect('shield', 'Shield Raised!', `${current.name} fortified with 2 blocks`);
          setGameState(playShieldToTable(gameState, current.id, decision.cardId));
        } else if (decision.kind === 'play_food') {
          sfx.steal();
          const t = gameState.players.find((p) => p.id === decision.targetId);
          triggerEffect('food', 'Food Raid!', `${current.name} steals from ${t?.name ?? 'target'}`);
          setGameState(initiateFoodSteal(gameState, current.id, decision.cardId, decision.targetId));
        } else if (decision.kind === 'play_buy') {
          if (decision.currencyType === 'gold') sfx.gold();
          else sfx.silver();
          const t = gameState.players.find((p) => p.id === decision.targetId);
          triggerEffect(
            decision.currencyType,
            decision.currencyType === 'gold' ? 'Gold Offer!' : 'Silver Offer!',
            `${current.name} buys from ${t?.name ?? 'target'}`
          );
          setGameState(
            initiateBuy(gameState, current.id, decision.cardId, decision.currencyType, decision.targetId)
          );
        } else if (decision.kind === 'play_attack') {
          if (decision.cardType === 'sword') {
            sfx.sword();
            triggerEffect('sword', 'Sword Strike!', `${current.name} attacks`);
          } else if (decision.cardType === 'arrow') {
            sfx.arrow();
            triggerEffect('arrow', 'Arrow Volley!', `${current.name} fires 2 arrows`);
          } else {
            sfx.catapult();
            triggerEffect('catapult', 'Catapult Siege!', `${current.name} launches 3 hits`);
          }
          setGameState(
            initiateAttack(gameState, current.id, decision.cardId, decision.cardType, decision.assignments)
          );
        } else if (decision.kind === 'propose_trade') {
          sfx.trade();
          triggerEffect('trade', 'Trade Offered!', `${current.name} proposes a swap`);
          setGameState(initiateTrade(gameState, current.id, decision.targetId, decision.offeredCardId));
        } else {
          pushFeedback(current.id, 'Skipped', 'ivory');
          setGameState(skipTurnAction(gameState, current.id));
        }
      }, delays.action);
    }
  }, [gameState, screen, privateReveal, botPace, clearBotTimer, pushFeedback, triggerEffect]);

  const handleDrawCard = useCallback(() => {
    if (!gameState || !isViewerTurn || gameState.phase !== 'draw' || gameState.pending) return;
    const current = gameState.players[gameState.currentPlayerIndex];
    const res = performTurnDraw(gameState);
    if (res.drawn[0]) {
      sfx.gainCard(res.drawn[0].type);
      pushFeedback(
        current.id,
        `+ ${CARD_DEFINITIONS[res.drawn[0].type].name}`,
        res.drawn[0].type === 'king' || res.drawn[0].type === 'gold' ? 'gold' : 'ivory'
      );
    } else {
      sfx.draw();
      pushFeedback(current.id, '+1 card', 'ivory');
    }
    setGameState(res.state);
  }, [gameState, isViewerTurn, pushFeedback]);

  const beginCardAction = useCallback(
    (card: CardInstance) => {
      if (!gameState || !viewerPlayer || !isViewerTurn || gameState.phase !== 'action' || gameState.pending) {
        return;
      }
      const def = CARD_DEFINITIONS[card.type];
      if (!def.canPlayAsAction) return;

      if (card.type === 'draw2') {
        setSelectedCardId(null);
        const res = playDraw2Card(gameState, viewerPlayer.id, card.id);
        sfx.gainCards(res.drawn.map((c) => c.type));
        pushFeedback(viewerPlayer.id, 'Drew 2 extra', 'steel');
        triggerEffect('draw2', 'Draw 2!', `${viewerPlayer.name} drew 2 extra cards`);
        setGameState(res.state);
        return;
      }

      if (card.type === 'shield') {
        setSelectedCardId(null);
        sfx.shield();
        pushFeedback(viewerPlayer.id, 'Shield deployed', 'steel');
        triggerEffect('shield', 'Shield Raised!', `${viewerPlayer.name} fortified with 2 blocks`);
        setGameState(playShieldToTable(gameState, viewerPlayer.id, card.id));
        return;
      }

      if (isAttackCard(card.type)) {
        sfx.select();
        setSelectedCardId(null);
        const aliveOpps = gameState.players.filter(
          (p) => !p.eliminated && p.id !== viewerPlayer.id && p.hand.length > 0
        );
        const hits = def.hits ?? 1;
        const autoAssignments: Record<string, number> =
          aliveOpps.length === 1 ? { [aliveOpps[0].id]: hits } : {};
        setTargeting({
          kind: 'attack',
          cardId: card.id,
          cardType: card.type,
          maxHits: hits,
          assignments: autoAssignments,
        });
        return;
      }

      if (card.type === 'food' || card.type === 'silver' || card.type === 'gold') {
        sfx.select();
        setSelectedCardId(null);
        setTargeting({
          kind: 'single_target',
          cardId: card.id,
          cardType: card.type,
        });
      }
    },
    [gameState, viewerPlayer, isViewerTurn, pushFeedback, triggerEffect]
  );

  const handlePlaySelectedCard = useCallback(() => {
    if (!viewerPlayer || !selectedCardId) return;
    const card = viewerPlayer.hand.find((c) => c.id === selectedCardId);
    if (card) beginCardAction(card);
  }, [viewerPlayer, selectedCardId, beginCardAction]);

  const handleTargetPlayerClick = useCallback(
    (targetId: string) => {
      if (!gameState || !viewerPlayer || !targeting) return;

      if (targeting.kind === 'single_target') {
        const target = gameState.players.find((p) => p.id === targetId);
        if (targeting.cardType === 'food') {
          sfx.steal();
          triggerEffect('food', 'Food Raid!', `${viewerPlayer.name} steals from ${target?.name ?? 'target'}`);
          setGameState(initiateFoodSteal(gameState, viewerPlayer.id, targeting.cardId, targetId));
        } else {
          if (targeting.cardType === 'gold') sfx.gold();
          else sfx.silver();
          triggerEffect(
            targeting.cardType,
            targeting.cardType === 'gold' ? 'Gold Deal!' : 'Silver Deal!',
            `${viewerPlayer.name} buys from ${target?.name ?? 'target'}`
          );
          setGameState(
            initiateBuy(gameState, viewerPlayer.id, targeting.cardId, targeting.cardType, targetId)
          );
        }
        setTargeting(null);
        return;
      }

      if (targeting.kind === 'trade_pick_target') {
        sfx.trade();
        triggerEffect('trade', 'Trade Offered!', `${viewerPlayer.name} proposes a swap`);
        setGameState(initiateTrade(gameState, viewerPlayer.id, targetId, targeting.cardId));
        setTargeting(null);
        return;
      }

      if (targeting.kind === 'attack') {
        const assigned = Object.values(targeting.assignments).reduce((a, b) => a + b, 0);
        if (targeting.maxHits === 1) {
          sfx.sword();
          const target = gameState.players.find((p) => p.id === targetId);
          triggerEffect('sword', 'Sword Strike!', `${viewerPlayer.name} strikes ${target?.name ?? 'target'}`);
          setGameState(
            initiateAttack(gameState, viewerPlayer.id, targeting.cardId, 'sword', {
              [targetId]: 1,
            })
          );
          setTargeting(null);
          return;
        }
        if (assigned < targeting.maxHits) {
          sfx.select();
          setTargeting({
            ...targeting,
            assignments: {
              ...targeting.assignments,
              [targetId]: (targeting.assignments[targetId] ?? 0) + 1,
            },
          });
        }
      }
    },
    [gameState, viewerPlayer, targeting, triggerEffect]
  );

  const handleAdjustAttackHit = useCallback((targetId: string, delta: 1 | -1) => {
    setTargeting((prev) => {
      if (!prev || prev.kind !== 'attack') return prev;
      const total = Object.values(prev.assignments).reduce((a, b) => a + b, 0);
      const current = prev.assignments[targetId] ?? 0;
      const nextVal = current + delta;
      if (nextVal < 0) return prev;
      if (delta === 1 && total >= prev.maxHits) return prev;
      const nextAssignments = { ...prev.assignments };
      if (nextVal === 0) delete nextAssignments[targetId];
      else nextAssignments[targetId] = nextVal;
      return { ...prev, assignments: nextAssignments };
    });
  }, []);

  const handleConfirmAttack = useCallback(() => {
    if (!gameState || !viewerPlayer || !targeting || targeting.kind !== 'attack') return;
    if (targeting.cardType === 'sword') {
      sfx.sword();
      triggerEffect('sword', 'Sword Strike!', `${viewerPlayer.name} attacks`);
    } else if (targeting.cardType === 'arrow') {
      sfx.arrow();
      triggerEffect('arrow', 'Arrow Volley!', `${viewerPlayer.name} fires 2 arrows`);
    } else {
      sfx.catapult();
      triggerEffect('catapult', 'Catapult Siege!', `${viewerPlayer.name} launches 3 hits`);
    }
    setGameState(
      initiateAttack(
        gameState,
        viewerPlayer.id,
        targeting.cardId,
        targeting.cardType,
        targeting.assignments
      )
    );
    setTargeting(null);
  }, [gameState, viewerPlayer, targeting, triggerEffect]);

  const handleSkipTurn = useCallback(() => {
    if (!gameState || !viewerPlayer || !isViewerTurn || gameState.phase !== 'action' || gameState.pending) {
      return;
    }
    setSelectedCardId(null);
    setTargeting(null);
    pushFeedback(viewerPlayer.id, 'Skipped', 'ivory');
    setGameState(skipTurnAction(gameState, viewerPlayer.id));
  }, [gameState, viewerPlayer, isViewerTurn, pushFeedback]);

  const handleChangeBotPace = useCallback((pace: BotPace) => {
    setBotPace(pace);
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showRules) setShowRules(false);
        else if (showStats) setShowStats(false);
        else if (showLog) setShowLog(false);
        else if (showTradePicker) setShowTradePicker(false);
        else if (targeting) setTargeting(null);
        else if (selectedCardId) setSelectedCardId(null);
      } else if (
        (e.key === 'd' || e.key === 'D') &&
        screen === 'PLAYING' &&
        gameState &&
        !gameState.pending &&
        gameState.phase === 'draw' &&
        isViewerTurn &&
        !(e.target instanceof HTMLInputElement)
      ) {
        handleDrawCard();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    showRules,
    showStats,
    showLog,
    showTradePicker,
    targeting,
    selectedCardId,
    screen,
    gameState,
    isViewerTurn,
    handleDrawCard,
  ]);

  if (screen === 'TITLE_MENU' || !gameState || !viewerPlayer) {
    return (
      <>
        <TitleScreen
          config={config}
          stats={stats}
          musicEnabled={musicEnabled}
          muted={muted}
          onToggleMusic={() => {
            const next = !musicEnabled;
            setMusicEnabledState(next);
            if (next && !muted) warMarch.start('menu');
          }}
          onChangeConfig={(patch) => {
            setConfig((prev) => ({ ...prev, ...patch }));
          }}
          onStartGame={startNewSoloGame}
          onOpenRules={() => setShowRules(true)}
          onOpenStats={() => setShowStats(true)}
        />
        {showRules && <RulesModal onClose={() => setShowRules(false)} />}
        {showStats && (
          <StatsModal
            stats={stats}
            onClear={() => setStats(clearStats())}
            onClose={() => setShowStats(false)}
          />
        )}
      </>
    );
  }

  const pending = gameState.pending;
  const showDefenseModal = Boolean(
    pending && pending.kind === 'defense' && pending.defenderId === viewerPlayer.id
  );
  const showFoodStealModal = Boolean(
    pending && pending.kind === 'food_steal' && pending.actorId === viewerPlayer.id
  );
  const showSellModal = Boolean(
    pending && pending.kind === 'sell' && pending.sellerId === viewerPlayer.id
  );
  const showTradeResponseModal = Boolean(
    pending && pending.kind === 'trade_response' && pending.targetId === viewerPlayer.id
  );

  return (
    <div className={shakeClass ? 'animate-impact-shake' : ''}>
      <TableArena
        state={gameState}
        viewerPlayer={viewerPlayer}
        isViewerTurn={isViewerTurn}
        selectedCardId={selectedCardId}
        targeting={targeting}
        groupHand={groupHand}
        muted={muted}
        musicEnabled={musicEnabled}
        botPace={botPace}
        feedbacks={feedbacks}
        onSelectCard={(id) => {
          if (id) {
            const card = viewerPlayer.hand.find((c) => c.id === id);
            if (card) sfx.selectCard(card.type);
            else sfx.select();
          }
          setSelectedCardId(id);
        }}
        onDrawCard={handleDrawCard}
        onPlaySelectedCard={handlePlaySelectedCard}
        onDoubleClickCard={beginCardAction}
        onSkipTurn={handleSkipTurn}
        onOpenTradeMode={() => setShowTradePicker(true)}
        onTargetPlayerClick={handleTargetPlayerClick}
        onAdjustAttackHit={handleAdjustAttackHit}
        onConfirmAttack={handleConfirmAttack}
        onCancelTargeting={() => setTargeting(null)}
        onToggleGroupHand={() => setGroupHand((v) => !v)}
        onToggleMute={() => setMutedState((m) => !m)}
        onToggleMusic={() => {
          const next = !musicEnabled;
          setMusicEnabledState(next);
          if (next && !muted) warMarch.start('battle');
        }}
        onChangeBotPace={handleChangeBotPace}
        onOpenRules={() => setShowRules(true)}
        onOpenLog={() => setShowLog(true)}
        onRequestNewGame={returnToMenu}
      />
      <ActionEffectsOverlay effect={actionEffect} />

      {/* Defense Modal */}
      {showDefenseModal && pending?.kind === 'defense' && (
        <DefenseModal
          state={gameState}
          pending={pending}
          defender={viewerPlayer}
          onBlockTableShield={(shieldId) => {
            const res = resolveBlockWithTableShield(gameState, shieldId);
            sfx.shield();
            pushFeedback(viewerPlayer.id, `Blocked ${res.blockedCount}`, 'steel');
            triggerEffect('shield', 'Blocked!', `You deflected ${res.blockedCount} hit${res.blockedCount > 1 ? 's' : ''}`);
            setGameState(res.state);
          }}
          onBlockHandShield={(cardId) => {
            const res = resolveBlockWithHandShield(gameState, cardId);
            sfx.shield();
            pushFeedback(
              viewerPlayer.id,
              res.savedOnTable ? 'Blocked (kept 1)' : `Blocked ${res.blockedCount}`,
              'steel'
            );
            triggerEffect('shield', 'Shield Block!', `You blocked ${res.blockedCount} hit${res.blockedCount > 1 ? 's' : ''}`);
            setGameState(res.state);
          }}
          onDropCard={(cardId) => {
            const res = resolveTakeHitDropCard(gameState, cardId);
            sfx.drop();
            pushFeedback(
              viewerPlayer.id,
              res.kingKilled ? 'King killed!' : res.eliminated ? 'Eliminated!' : '-1 card',
              'crimson'
            );
            if (!res.kingKilled) {
              triggerEffect('hit', res.eliminated ? 'Eliminated!' : 'Hit Taken!', `${viewerPlayer.name} dropped a card`);
            }
            setGameState(res.state);
          }}
        />
      )}

      {/* Food Steal Modal */}
      {showFoodStealModal && pending?.kind === 'food_steal' && (
        <FoodStealModal
          state={gameState}
          pending={pending}
          onPickCard={(cardId) => {
            const target = gameState.players.find((p) => p.id === pending.targetId);
            const res = resolveFoodSteal(gameState, cardId);
            sfx.steal();
            pushFeedback(pending.targetId, 'Card stolen', 'gold');
            setGameState(res.state);
            if (res.stolenCard) {
              sfx.gainCard(res.stolenCard.type);
              if (res.stolenCard.type === 'king') {
                triggerEffect('king', 'The King!', 'You stole The King card');
              }
              setPrivateReveal({
                title: res.stolenCard.type === 'king' ? 'You Stole The King!' : 'Card Stolen',
                subtitle: `You randomly took this card from ${target?.name ?? 'opponent'}:`,
                cards: [res.stolenCard],
                viewerId: pending.actorId,
                tone: res.stolenCard.type === 'king' ? 'gold' : 'neutral',
              });
            }
          }}
        />
      )}

      {/* Sell Modal */}
      {showSellModal && pending?.kind === 'sell' && (
        <SellModal
          state={gameState}
          pending={pending}
          seller={viewerPlayer}
          onConfirmSell={(cardIds) => {
            const res = resolveSell(gameState, cardIds);
            if (pending.currencyType === 'gold') sfx.gold();
            else sfx.silver();
            pushFeedback(viewerPlayer.id, `Sold ${res.transferred.length}`, 'gold');
            setGameState(res.state);
          }}
        />
      )}

      {/* Trade Offer Picker */}
      {showTradePicker && (
        <TradeOfferModal
          player={viewerPlayer}
          onSelectCard={(cardId) => {
            setShowTradePicker(false);
            setSelectedCardId(null);
            setTargeting({ kind: 'trade_pick_target', cardId });
          }}
          onClose={() => setShowTradePicker(false)}
        />
      )}

      {/* Trade Response Modal */}
      {showTradeResponseModal && pending?.kind === 'trade_response' && (
        <TradeResponseModal
          state={gameState}
          pending={pending}
          target={viewerPlayer}
          onAccept={(returnCardId) => {
            const proposer = gameState.players.find((p) => p.id === pending.proposerId);
            const res = resolveTrade(gameState, true, returnCardId);
            sfx.trade();
            setGameState(res.state);
            if (res.givenToTarget) {
              const gotKing = res.givenToTarget.type === 'king';
              sfx.gainCard(res.givenToTarget.type);
              setPrivateReveal({
                title: gotKing ? 'You Received The King!' : 'Trade Completed',
                subtitle: `${proposer?.name ?? 'Opponent'} gave you:`,
                cards: [res.givenToTarget],
                viewerId: pending.targetId,
                tone: gotKing ? 'gold' : 'neutral',
              });
            }
          }}
          onDecline={() => {
            const res = resolveTrade(gameState, false);
            pushFeedback(viewerPlayer.id, 'Declined', 'ivory');
            setGameState(res.state);
          }}
        />
      )}

      {/* Private Reveal Modal */}
      {privateReveal && (
        <PrivateRevealModal
          reveal={privateReveal}
          onClose={() => setPrivateReveal(null)}
        />
      )}

      {/* Utility Modals */}
      {showRules && <RulesModal onClose={() => setShowRules(false)} />}
      {showStats && (
        <StatsModal
          stats={stats}
          onClear={() => setStats(clearStats())}
          onClose={() => setShowStats(false)}
        />
      )}
      {showLog && (
        <LogDrawer
          logs={gameState.logs}
          botPace={botPace}
          onChangeBotPace={handleChangeBotPace}
          onClose={() => setShowLog(false)}
        />
      )}

      {/* Game Over Modal */}
      {screen === 'GAME_OVER' && gameState.outcome && (
        <GameOverModal
          state={gameState}
          outcome={gameState.outcome}
          onPlayAgain={startNewSoloGame}
          onMainMenu={returnToMenu}
        />
      )}
    </div>
  );
}
