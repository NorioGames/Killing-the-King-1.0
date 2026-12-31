import { CardType } from '../game/types';

let audioCtx: AudioContext | null = null;
let sfxGain: GainNode | null = null;
let musicGain: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;

let soundMuted = false;
let musicEnabled = true;
let musicPlaying = false;
let musicTimer: number | null = null;
let marchStep = 0; // 16th-note step counter
let nextNoteTime = 0;
let marchIntensity: 'menu' | 'battle' | 'tension' = 'menu';

const TEMPO_BPM = 96; // Classic heavy medieval war march cadence
const SECONDS_PER_STEP = 60 / TEMPO_BPM / 4; // 16th note
const TOTAL_STEPS = 128; // 8 bars of 4/4 (16 steps per bar)

function ensureAudio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();

    const compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-12, audioCtx.currentTime);
    compressor.knee.setValueAtTime(18, audioCtx.currentTime);
    compressor.ratio.setValueAtTime(4, audioCtx.currentTime);
    compressor.attack.setValueAtTime(0.004, audioCtx.currentTime);
    compressor.release.setValueAtTime(0.18, audioCtx.currentTime);
    compressor.connect(audioCtx.destination);

    sfxGain = audioCtx.createGain();
    sfxGain.gain.value = soundMuted ? 0 : 0.95;
    sfxGain.connect(compressor);

    musicGain = audioCtx.createGain();
    musicGain.gain.value = !soundMuted && musicEnabled ? 0.34 : 0;
    musicGain.connect(audioCtx.destination);
  }

  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (!noiseBuffer) {
    const length = Math.floor(ctx.sampleRate * 1.4);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    noiseBuffer = buffer;
  }
  return noiseBuffer;
}

function updateGainLevels() {
  if (!audioCtx) return;
  const now = audioCtx.currentTime;
  if (sfxGain) {
    sfxGain.gain.cancelScheduledValues(now);
    sfxGain.gain.setTargetAtTime(soundMuted ? 0 : 0.95, now, 0.04);
  }
  if (musicGain) {
    musicGain.gain.cancelScheduledValues(now);
    const target = !soundMuted && musicEnabled && musicPlaying ? (marchIntensity === 'menu' ? 0.24 : 0.34) : 0;
    musicGain.gain.setTargetAtTime(target, now, 0.14);
  }
}

export function setMuted(muted: boolean) {
  soundMuted = muted;
  updateGainLevels();
}

export function isMuted(): boolean {
  return soundMuted;
}

export function setMusicEnabled(enabled: boolean) {
  musicEnabled = enabled;
  if (enabled && !soundMuted) {
    warMarch.start();
  }
  updateGainLevels();
}

export function isMusicEnabled(): boolean {
  return musicEnabled;
}

function playTone(
  freq: number,
  duration: number,
  type: OscillatorType = 'triangle',
  volume = 0.08,
  endFreq?: number,
  delay = 0,
  targetGain: GainNode | null = null,
  startTime?: number
) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const dest = targetGain ?? sfxGain;
  if (!dest) return;

  const now = (startTime ?? ctx.currentTime) + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.015, duration * 0.25));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(dest);
  osc.start(now);
  osc.stop(now + duration + 0.03);
}

function playFilteredTone(
  freq: number,
  duration: number,
  type: OscillatorType,
  filterFreq: number,
  filterType: BiquadFilterType,
  volume: number,
  delay = 0,
  dest: GainNode | null = null,
  startTime?: number,
  filterEndFreq?: number
) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const out = dest ?? sfxGain;
  if (!out) return;

  const now = (startTime ?? ctx.currentTime) + delay;
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  filter.type = filterType;
  filter.frequency.setValueAtTime(filterFreq, now);
  if (filterEndFreq !== undefined) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(40, filterEndFreq), now + duration);
  }
  filter.Q.setValueAtTime(1.4, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.08, duration * 0.22));
  gain.gain.setValueAtTime(volume * 0.85, now + duration * 0.65);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(out);
  osc.start(now);
  osc.stop(now + duration + 0.04);
}

function playNoise(
  duration: number,
  filterFreq: number,
  volume = 0.05,
  delay = 0,
  q = 1.2,
  filterType: BiquadFilterType = 'bandpass',
  dest: GainNode | null = null,
  startTime?: number,
  filterEndFreq?: number
) {
  const ctx = ensureAudio();
  if (!ctx) return;
  const out = dest ?? sfxGain;
  if (!out) return;

  const now = (startTime ?? ctx.currentTime) + delay;
  const source = ctx.createBufferSource();
  source.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(filterFreq, now);
  if (filterEndFreq !== undefined) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, filterEndFreq), now + duration);
  }
  filter.Q.setValueAtTime(q, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + Math.min(0.008, duration * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  source.connect(filter);
  filter.connect(gain);
  gain.connect(out);
  source.start(now, Math.random() * 0.3, duration + 0.02);
  source.stop(now + duration + 0.03);
}

/**
 * Crisp metallic coin / steel / armor clink using inharmonic partials
 * (real metal rings with non-integer overtone ratios).
 */
function playMetalClink(
  baseFreq: number,
  volume = 0.05,
  decay = 0.22,
  delay = 0,
  dest: GainNode | null = null
) {
  playTone(baseFreq, decay, 'sine', volume, baseFreq * 0.99, delay, dest);
  playTone(baseFreq * 1.49, decay * 0.72, 'sine', volume * 0.58, baseFreq * 1.48, delay, dest);
  playTone(baseFreq * 2.32, decay * 0.5, 'sine', volume * 0.38, undefined, delay, dest);
  playNoise(0.022, baseFreq * 1.8, volume * 0.75, delay, 3.8, 'bandpass', dest);
}

/**
 * Dual-blade steel clash ring with closely detuned inharmonic partials
 * that produce authentic metallic shimmer and beating as two swords ring together.
 */
function playSwordRing(baseFreq: number, volume = 0.08, decay = 0.52, delay = 0) {
  // Primary ringing steel blade
  playTone(baseFreq, decay, 'sine', volume, baseFreq * 0.994, delay);
  playTone(baseFreq * 1.011, decay * 0.92, 'sine', volume * 0.65, baseFreq * 1.005, delay); // metallic beating
  // Secondary inharmonic steel overtones
  playTone(baseFreq * 1.54, decay * 0.7, 'sine', volume * 0.52, baseFreq * 1.52, delay);
  playTone(baseFreq * 2.27, decay * 0.5, 'sine', volume * 0.34, baseFreq * 2.25, delay);
  playTone(baseFreq * 3.19, decay * 0.34, 'sine', volume * 0.2, undefined, delay);
  // Crisp steel-on-steel impact transient & edge scrape
  playNoise(0.028, baseFreq * 2.1, volume * 1.15, delay, 3.2, 'bandpass');
  playNoise(0.085, baseFreq * 2.6, volume * 0.5, delay + 0.008, 2.4, 'highpass', null, undefined, baseFreq * 1.3);
}

/** Sharp razor blade slicing air/rope ("shing!") */
function playBladeSlice(delay = 0, volume = 0.085) {
  playNoise(0.11, 5600, volume, delay, 3.4, 'bandpass', null, undefined, 2100);
  playTone(2850, 0.14, 'sine', volume * 0.32, 1650, delay);
  playTone(4320, 0.1, 'sine', volume * 0.18, 2400, delay + 0.008);
}

/** Single launched arrow: bowstring twang -> fletching zip -> flying Doppler whoosh -> thud */
function playArrowShot(delay = 0, pitchMul = 1.0, volume = 0.085) {
  // 1. Bowstring twang & wood flex
  playTone(178 * pitchMul, 0.13, 'triangle', volume * 0.92, 86 * pitchMul, delay);
  playTone(356 * pitchMul, 0.08, 'sine', volume * 0.42, 150 * pitchMul, delay);
  playNoise(0.032, 2400 * pitchMul, volume * 0.65, delay, 1.8, 'bandpass');

  // 2. High-speed fletching release zip
  playNoise(0.075, 4800 * pitchMul, volume * 0.72, delay + 0.015, 2.8, 'bandpass', null, undefined, 2500 * pitchMul);

  // 3. Flying arrow whistling through the air (Doppler sweep high -> low)
  playNoise(0.24, 3400 * pitchMul, volume * 0.78, delay + 0.045, 3.6, 'bandpass', null, undefined, 980 * pitchMul);
  playTone(1240 * pitchMul, 0.21, 'sine', volume * 0.16, 460 * pitchMul, delay + 0.05);

  // 4. Arrow embedding into wood/target shield thud
  playTone(125 * pitchMul, 0.08, 'sine', volume * 0.75, 48, delay + 0.26);
  playNoise(0.042, 520, volume * 0.52, delay + 0.26, 1.1, 'lowpass');
}

/** Realistic coin drop & bounce with tiny spin rattle */
function playCoinBounce(
  baseFreq: number,
  volume = 0.06,
  decay = 0.28,
  delay = 0,
  isGold = true
) {
  // Metallic coin harmonics (gold is warmer/denser, silver is brighter/crisper)
  const h2 = isGold ? 1.46 : 1.53;
  const h3 = isGold ? 2.18 : 2.39;
  const h4 = isGold ? 2.94 : 3.28;

  // Initial strike
  playTone(baseFreq, decay, 'sine', volume, baseFreq * 0.996, delay);
  playTone(baseFreq * h2, decay * 0.78, 'sine', volume * 0.55, undefined, delay);
  playTone(baseFreq * h3, decay * 0.55, 'sine', volume * 0.36, undefined, delay);
  playTone(baseFreq * h4, decay * 0.34, 'sine', volume * 0.2, undefined, delay);
  playNoise(0.014, baseFreq * 1.9, volume * 0.72, delay, 5.2, 'bandpass');

  // Subtle rapid coin bounce 1
  const b1 = delay + 0.048 + Math.random() * 0.012;
  playTone(baseFreq * 1.03, decay * 0.62, 'sine', volume * 0.45, undefined, b1);
  playTone(baseFreq * h2 * 1.02, decay * 0.45, 'sine', volume * 0.26, undefined, b1);
  playNoise(0.01, baseFreq * 2.1, volume * 0.4, b1, 5.5, 'bandpass');

  // Subtle coin bounce 2 / settle clink
  const b2 = b1 + 0.036 + Math.random() * 0.012;
  playTone(baseFreq * 1.06, decay * 0.38, 'sine', volume * 0.25, undefined, b2);
}

/** Distant medieval war horn swell */
function playWarHorn(freq: number, duration: number, volume = 0.06, delay = 0, dest: GainNode | null = null) {
  playFilteredTone(freq, duration, 'sawtooth', freq * 3.8, 'lowpass', volume, delay, dest, undefined, freq * 2.1);
  playFilteredTone(freq * 1.004, duration, 'triangle', freq * 4.5, 'lowpass', volume * 0.65, delay, dest);
  playFilteredTone(freq * 0.5, duration, 'triangle', freq * 2.4, 'lowpass', volume * 0.5, delay, dest);
}

/** Heavy siege / timpani drum hit */
function playWarDrum(
  startFreq: number,
  volume = 0.14,
  duration = 0.32,
  delay = 0,
  dest: GainNode | null = null,
  startTime?: number
) {
  playTone(startFreq, duration, 'sine', volume, 38, delay, dest, startTime);
  playTone(startFreq * 1.45, duration * 0.45, 'triangle', volume * 0.45, 55, delay, dest, startTime);
  playNoise(0.08, 220, volume * 0.38, delay, 0.9, 'lowpass', dest, startTime);
}

/** Crisp military snare march stroke */
function playMarchSnare(volume = 0.05, isBuzz = false, startTime?: number) {
  if (!musicGain) return;
  playNoise(isBuzz ? 0.07 : 0.055, 2200, volume, 0, 1.3, 'highpass', musicGain, startTime);
  playNoise(0.045, 920, volume * 0.65, 0, 1.8, 'bandpass', musicGain, startTime);
  if (isBuzz) {
    playNoise(0.055, 2500, volume * 0.65, 0.04, 1.4, 'highpass', musicGain, startTime);
  }
}

/** Subtle marching armor/chainmail clink pulse */
function playMarchClink(volume = 0.018, startTime?: number) {
  if (!musicGain) return;
  playNoise(0.025, 6200, volume, 0, 4.2, 'bandpass', musicGain, startTime);
  playTone(3180, 0.038, 'sine', volume * 0.35, 3100, 0, musicGain, startTime);
}

/* =========================================================
   PROCEDURAL WAR MARCHING MUSIC ENGINE (96 BPM, D DORIAN)
   ========================================================= */

const D_DORIAN_HORN_BARS: Array<Array<{ step: number; freq: number; dur: number; vol: number }>> = [
  // Bar 0: solemn D3 call
  [{ step: 0, freq: 146.83, dur: 1.8, vol: 0.065 }],
  // Bar 1: F3 -> E3 answer
  [
    { step: 0, freq: 174.61, dur: 0.9, vol: 0.055 },
    { step: 8, freq: 164.81, dur: 0.9, vol: 0.05 },
  ],
  // Bar 2: D3 -> A2 resolute drop
  [
    { step: 0, freq: 146.83, dur: 1.1, vol: 0.06 },
    { step: 10, freq: 110.0, dur: 0.7, vol: 0.05 },
  ],
  // Bar 3: C3 -> D3 hold
  [
    { step: 0, freq: 130.81, dur: 0.85, vol: 0.052 },
    { step: 8, freq: 146.83, dur: 1.2, vol: 0.065 },
  ],
  // Bar 4: rising war horn phrase D3 -> G3
  [
    { step: 0, freq: 146.83, dur: 0.9, vol: 0.062 },
    { step: 8, freq: 196.0, dur: 1.0, vol: 0.07 },
  ],
  // Bar 5: F3 -> E3 -> D3 march
  [
    { step: 0, freq: 174.61, dur: 0.6, vol: 0.062 },
    { step: 6, freq: 164.81, dur: 0.55, vol: 0.058 },
    { step: 12, freq: 146.83, dur: 0.8, vol: 0.064 },
  ],
  // Bar 6: low fifth power (A2 + E3)
  [
    { step: 0, freq: 110.0, dur: 1.6, vol: 0.068 },
    { step: 0, freq: 164.81, dur: 1.5, vol: 0.042 },
  ],
  // Bar 7: dark turnaround C3 -> D3 -> tension snare build
  [
    { step: 0, freq: 130.81, dur: 0.85, vol: 0.058 },
    { step: 8, freq: 146.83, dur: 1.1, vol: 0.072 },
  ],
];

function scheduleMarchStep(step: number, time: number) {
  if (!musicGain || soundMuted || !musicEnabled) return;

  const bar = Math.floor(step / 16) % 8;
  const beatStep = step % 16;
  const isTension = marchIntensity === 'tension';
  const isMenu = marchIntensity === 'menu';

  // 1. Heavy war drum pulse (taiko / timpani)
  if (beatStep === 0) {
    playWarDrum(92, isMenu ? 0.16 : 0.22, 0.42, 0, musicGain, time);
  } else if (beatStep === 8) {
    playWarDrum(82, isMenu ? 0.13 : 0.18, 0.36, 0, musicGain, time);
  } else if (beatStep === 14 && (bar % 2 === 1 || isTension)) {
    playWarDrum(74, 0.11, 0.22, 0, musicGain, time);
  } else if (beatStep === 4 && !isMenu) {
    playWarDrum(68, 0.085, 0.2, 0, musicGain, time);
  } else if (beatStep === 12 && isTension) {
    playWarDrum(72, 0.1, 0.24, 0, musicGain, time);
  }

  // 2. Crisp military field snare cadence
  if (!isMenu || bar >= 2) {
    const snareBase = isMenu ? 0.028 : isTension ? 0.055 : 0.042;
    if (beatStep === 4 || beatStep === 12) {
      playMarchSnare(snareBase, false, time);
    } else if (beatStep === 10) {
      playMarchSnare(snareBase * 0.72, false, time);
    } else if (beatStep === 14) {
      playMarchSnare(snareBase * 0.85, true, time);
    } else if (beatStep === 15 && bar % 4 === 3) {
      // Turnaround roll leading into the next 4-bar phrase
      playMarchSnare(snareBase * 0.9, true, time);
    }
  }

  // 3. Subtle marching chainmail / plate clink cadence
  if (beatStep === 2 || beatStep === 6 || beatStep === 10 || beatStep === 14) {
    playMarchClink(isMenu ? 0.01 : 0.017, time);
  }

  // 4. Low dark cello / drone chord every 2 bars (D2 + A2)
  if (beatStep === 0 && bar % 2 === 0) {
    const droneVol = isMenu ? 0.036 : 0.048;
    const rootFreq = bar === 6 ? 65.41 : bar === 4 ? 73.42 : 73.42; // C2 on bar 6, D2 otherwise
    const fifthFreq = bar === 6 ? 98.0 : 110.0;
    const barDuration = SECONDS_PER_STEP * 32;
    playFilteredTone(rootFreq, barDuration, 'sawtooth', 240, 'lowpass', droneVol, 0, musicGain, time);
    playFilteredTone(fifthFreq, barDuration, 'triangle', 320, 'lowpass', droneVol * 0.65, 0, musicGain, time);
  }

  // 5. Distant war horns melody
  const barNotes = D_DORIAN_HORN_BARS[bar];
  for (const n of barNotes) {
    if (n.step === beatStep) {
      const hornVol = isMenu ? n.vol * 0.62 : isTension ? n.vol * 1.18 : n.vol;
      playFilteredTone(
        n.freq,
        n.dur,
        'sawtooth',
        n.freq * 3.2,
        'lowpass',
        hornVol,
        0,
        musicGain,
        time,
        n.freq * 1.85
      );
      playFilteredTone(
        n.freq * 1.003,
        n.dur,
        'triangle',
        n.freq * 4.0,
        'lowpass',
        hornVol * 0.55,
        0,
        musicGain,
        time
      );
    }
  }
}

function schedulerTick() {
  if (!musicPlaying || !audioCtx) return;
  const lookAhead = 0.25;
  while (nextNoteTime < audioCtx.currentTime + lookAhead) {
    scheduleMarchStep(marchStep, nextNoteTime);
    marchStep = (marchStep + 1) % TOTAL_STEPS;
    nextNoteTime += SECONDS_PER_STEP;
  }
}

export const warMarch = {
  start(intensity?: 'menu' | 'battle' | 'tension') {
    if (intensity) marchIntensity = intensity;
    const ctx = ensureAudio();
    if (!ctx) return;

    if (!musicPlaying) {
      musicPlaying = true;
      nextNoteTime = ctx.currentTime + 0.08;
      if (musicTimer !== null) window.clearInterval(musicTimer);
      musicTimer = window.setInterval(schedulerTick, 85);
    }
    updateGainLevels();
  },
  stop() {
    musicPlaying = false;
    if (musicTimer !== null) {
      window.clearInterval(musicTimer);
      musicTimer = null;
    }
    updateGainLevels();
  },
  setIntensity(intensity: 'menu' | 'battle' | 'tension') {
    marchIntensity = intensity;
    updateGainLevels();
  },
};

/* =========================================================
   ITEM-SPECIFIC WAR SOUNDS & CLINKING EFFECTS
   ========================================================= */

export const sfx = {
  /** Subtle paper shuffle + faint armor rustle */
  draw() {
    playNoise(0.08, 1750, 0.055);
    playTone(300, 0.075, 'sine', 0.025, 420);
  },

  /** Generic crisp metallic UI click/clink */
  select() {
    playMetalClink(1580, 0.028, 0.11);
  },

  /** Card-type tactile clink when clicking a card in hand */
  selectCard(type: CardType) {
    switch (type) {
      case 'sword':
        playSwordRing(2080, 0.042, 0.24);
        break;
      case 'silver':
        playCoinBounce(3120, 0.036, 0.19, 0, false);
        break;
      case 'gold':
        playCoinBounce(2380, 0.042, 0.22, 0, true);
        break;
      case 'shield':
        playMetalClink(740, 0.052, 0.22);
        break;
      case 'rock':
        playTone(190, 0.068, 'triangle', 0.06, 102);
        playNoise(0.05, 760, 0.048);
        break;
      case 'king':
        playMetalClink(1180, 0.042, 0.28);
        playTone(293.66, 0.18, 'triangle', 0.032, undefined, 0.02);
        break;
      default:
        playMetalClink(1580, 0.026, 0.1);
    }
  },

  /**
   * Plays a distinctive war sound or clink when the player ACQUIRES a card
   * (drawn from deck, Draw 2, Food steal, Silver/Gold buy, or Trade).
   */
  gainCard(type: CardType) {
    switch (type) {
      case 'sword':
        // Unsheathe blade slice + light steel clink
        playBladeSlice(0, 0.06);
        playSwordRing(1940, 0.055, 0.34, 0.035);
        break;
      case 'arrow':
        // Bowstring twang + whistling arrow release
        playArrowShot(0, 1.08, 0.062);
        break;
      case 'catapult':
        // Quick rope-tension creak + heavy stone thud
        playTone(132, 0.24, 'sawtooth', 0.036, 72, 0);
        playNoise(0.14, 340, 0.075, 0.08, 1.0, 'lowpass');
        playWarDrum(98, 0.14, 0.34, 0.1);
        break;
      case 'shield':
        // Resonant iron shield clank
        playMetalClink(620, 0.078, 0.32);
        playMetalClink(980, 0.044, 0.22, 0.025);
        playTone(180, 0.12, 'triangle', 0.068, 95);
        break;
      case 'silver':
        sfx.silver(true);
        break;
      case 'gold':
        sfx.gold(true);
        break;
      case 'rock':
        // Heavy pebble/boulder clack
        playTone(170, 0.09, 'triangle', 0.08, 82);
        playNoise(0.065, 620, 0.06, 0);
        playTone(235, 0.06, 'triangle', 0.048, 125, 0.065);
        break;
      case 'food':
        // Warm tavern pluck + light clink
        playTone(392, 0.14, 'triangle', 0.05, 440);
        playTone(493.88, 0.16, 'sine', 0.04, 523, 0.06);
        break;
      case 'draw2':
        // Quick rallying war horn double-stab
        playWarHorn(220, 0.18, 0.04, 0);
        playWarHorn(293.66, 0.22, 0.045, 0.09);
        break;
      case 'king':
        // Dramatic royal war horn chord + crown clink
        playWarHorn(146.83, 0.62, 0.065, 0);
        playWarHorn(220.0, 0.58, 0.055, 0.06);
        playWarHorn(293.66, 0.65, 0.052, 0.12);
        playMetalClink(2480, 0.042, 0.38, 0.16);
        break;
    }
  },

  /** Plays the highest-priority war/clink sound from a batch of received cards */
  gainCards(types: CardType[]) {
    if (types.length === 0) return;
    const priority: Record<CardType, number> = {
      king: 10,
      catapult: 9,
      gold: 8,
      sword: 7,
      arrow: 6,
      shield: 5,
      silver: 4,
      draw2: 3,
      food: 2,
      rock: 1,
    };
    const sorted = [...types].sort((a, b) => priority[b] - priority[a]);
    sfx.gainCard(sorted[0]);
    if (sorted.length > 1) {
      window.setTimeout(() => {
        if (sorted[1] === 'gold') playCoinBounce(2640, 0.04, 0.22, 0, true);
        else if (sorted[1] === 'silver') playCoinBounce(3240, 0.036, 0.2, 0, false);
        else playMetalClink(2280, 0.032, 0.18);
      }, 150);
    }
  },

  /** Swords clinking and clashing together: blade swing + heavy steel clang + parry clink rebound */
  sword() {
    // Incoming blade swing whoosh
    playNoise(0.095, 3600, 0.06, 0, 2.0, 'bandpass', null, undefined, 1400);
    // Primary hard swords colliding clang
    playSwordRing(1480, 0.095, 0.54, 0.032);
    playSwordRing(2260, 0.055, 0.42, 0.038);
    // Quick secondary blade clink/parry rebound
    playSwordRing(1760, 0.072, 0.38, 0.135);
    // Subtle third glancing tip ring
    playMetalClink(2980, 0.044, 0.28, 0.215);
    // Low hilt thud underneath the clash
    playTone(210, 0.11, 'triangle', 0.07, 74, 0.032);
  },

  /** Twin arrow volley: bowstring twangs, fletching zip, whistling arrows flying, and target thuds */
  arrow() {
    playArrowShot(0, 1.0, 0.09);
    playArrowShot(0.14, 1.12, 0.082);
    // Subtle third distant volley whistle for fullness
    playNoise(0.22, 3050, 0.035, 0.24, 3.8, 'bandpass', null, undefined, 880);
  },

  /**
   * Catapult launch: sword slicing the taut rope -> rope snapping -> timber arm swing & boulder whoosh
   * -> massive rock crashing & crumbling debris cascade.
   */
  catapult() {
    // 1. Sword cutting the taut rope ("SHING!")
    playBladeSlice(0, 0.095);

    // 2. Taut rope snapping & whipping loose
    playTone(285, 0.11, 'sawtooth', 0.065, 88, 0.082);
    playNoise(0.06, 1850, 0.095, 0.085, 1.8, 'bandpass', null, undefined, 420);

    // 3. Heavy catapult timber arm creaking/swinging + boulder whistling through the air
    playTone(112, 0.34, 'sawtooth', 0.045, 58, 0.14);
    playNoise(0.36, 540, 0.085, 0.16, 1.1, 'bandpass', null, undefined, 180);
    playNoise(0.28, 1280, 0.05, 0.24, 1.6, 'bandpass', null, undefined, 320);

    // 4. Massive boulder crashing impact & stone shatter
    playTone(118, 0.42, 'sine', 0.22, 28, 0.52);
    playWarDrum(92, 0.2, 0.48, 0.52);
    playNoise(0.28, 420, 0.18, 0.52, 0.75, 'lowpass');
    playNoise(0.22, 1650, 0.11, 0.525, 1.2, 'bandpass', null, undefined, 480);

    // 5. Tumbling rock shards & gravel debris settling
    const debrisTimes = [0.64, 0.71, 0.79, 0.86, 0.96, 1.05];
    debrisTimes.forEach((t, i) => {
      const vol = 0.072 * (1 - i * 0.12);
      const pitch = 210 + i * 48 + Math.random() * 60;
      playTone(pitch, 0.065, 'triangle', vol, pitch * 0.55, t);
      playNoise(0.055, 860 + i * 240, vol * 0.85, t, 1.4, 'bandpass');
    });
  },

  /** Heavy iron-bossed shield clank/block */
  shield() {
    playMetalClink(580, 0.095, 0.36);
    playMetalClink(1140, 0.062, 0.26, 0.015);
    playTone(195, 0.14, 'triangle', 0.088, 86);
    playNoise(0.08, 480, 0.075, 0, 1.0, 'lowpass');
  },

  /** Card drop / hit impact */
  drop() {
    playWarDrum(115, 0.12, 0.22);
    playMetalClink(980, 0.025, 0.12, 0.02);
  },

  /** Rich cascading gold metal coins */
  gold(subtle = false) {
    const v = subtle ? 0.72 : 1.0;
    playCoinBounce(2080, 0.068 * v, 0.3, 0, true);
    playCoinBounce(2490, 0.066 * v, 0.32, 0.075, true);
    playCoinBounce(2280, 0.06 * v, 0.28, 0.16, true);
    if (!subtle) {
      playCoinBounce(2780, 0.062 * v, 0.36, 0.24, true);
      playCoinBounce(2360, 0.044 * v, 0.3, 0.33, true);
    }
  },

  /** Crisp bright silver metal coins */
  silver(subtle = false) {
    const v = subtle ? 0.72 : 1.0;
    playCoinBounce(2880, 0.06 * v, 0.24, 0, false);
    playCoinBounce(3420, 0.058 * v, 0.26, 0.08, false);
    if (!subtle) {
      playCoinBounce(3120, 0.054 * v, 0.28, 0.17, false);
      playCoinBounce(3760, 0.04 * v, 0.24, 0.26, false);
    }
  },

  /** Generic cascading coin clink (aliases rich gold/silver blend) */
  coin() {
    playCoinBounce(2320, 0.058, 0.26, 0, true);
    playCoinBounce(2940, 0.054, 0.28, 0.08, false);
    playCoinBounce(3280, 0.042, 0.26, 0.16, true);
  },

  /** Secret trade swap: quick parchment rustle + twin clink */
  trade() {
    playNoise(0.08, 1900, 0.055, 0);
    playCoinBounce(2560, 0.048, 0.22, 0.06, true);
    playCoinBounce(3180, 0.042, 0.2, 0.14, false);
  },

  /** Stealthy steal pluck + quick clink */
  steal() {
    playTone(340, 0.11, 'triangle', 0.05, 640);
    playMetalClink(1960, 0.032, 0.14, 0.05);
  },

  /** Regal horn fanfare when The King changes hands */
  crown() {
    playWarHorn(146.83, 0.65, 0.075, 0);
    playWarHorn(220.0, 0.62, 0.06, 0.08);
    playWarHorn(293.66, 0.72, 0.065, 0.16);
    playMetalClink(2420, 0.045, 0.36, 0.2);
  },

  /** Dramatic war drums + low falling horn when The King is killed */
  regicide() {
    playWarDrum(84, 0.22, 0.65, 0);
    playWarDrum(68, 0.2, 0.75, 0.22);
    playWarHorn(196.0, 0.65, 0.07, 0);
    playWarHorn(146.83, 0.85, 0.075, 0.22);
    playWarHorn(110.0, 1.1, 0.085, 0.48);
    playSwordRing(1240, 0.065, 0.58, 0.04);
  },

  /** Triumphant march victory brass chord */
  victory() {
    playWarDrum(110, 0.18, 0.45, 0);
    playWarHorn(261.63, 0.55, 0.06, 0);
    playWarHorn(329.63, 0.55, 0.055, 0.12);
    playWarHorn(392.0, 0.65, 0.065, 0.24);
    playWarHorn(523.25, 0.9, 0.07, 0.38);
    playCoinBounce(2640, 0.052, 0.4, 0.4, true);
  },
};
