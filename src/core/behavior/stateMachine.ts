import { CatState, Mood } from '../../shared/types';

export interface BehaviorStats {
  energy: number; // 0..100
  happiness: number; // 0..100
  hunger: number; // 0..100 (higher = fuller)
}

export interface DecisionContext {
  mood: Mood;
  stats: BehaviorStats;
  movementFrequency: number;
  stopMoving: boolean;
  previousState: CatState;
}

export interface StateDecision {
  state: CatState;
  duration: number;
  shouldTurn?: boolean;
}

function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function pickWeighted<T>(items: Array<{ item: T; weight: number }>): T {
  const total = items.reduce((acc, it) => acc + Math.max(0, it.weight), 0);
  if (total <= 0) return items[0].item;
  let r = Math.random() * total;
  for (const entry of items) {
    r -= Math.max(0, entry.weight);
    if (r <= 0) return entry.item;
  }
  return items[items.length - 1].item;
}

/**
 * Computes the cat's dominant mood from its internal needs and recent interactions.
 */
export function computeMood(stats: BehaviorStats, currentState: CatState): Mood {
  if (currentState === 'excited_bounce' || (stats.happiness > 85 && stats.energy > 65)) {
    return 'excited';
  }
  if (currentState === 'sleep' || stats.energy < 22) {
    return 'sleepy';
  }
  if (currentState === 'curious_observe' || currentState === 'look_around') {
    return 'curious';
  }
  if (
    currentState === 'chase_butterfly' ||
    currentState === 'play_yarn' ||
    currentState === 'chase_tail' ||
    (stats.energy > 55 && stats.happiness > 60)
  ) {
    return 'playful';
  }
  if (stats.energy < 42) {
    return 'lazy';
  }
  return 'happy';
}

/**
 * Chooses the next autonomous state using mood-weighted transitions
 * and the user's movementFrequency setting.
 */
export function chooseNextState(ctx: DecisionContext): StateDecision {
  const { mood, stats, movementFrequency, stopMoving, previousState } = ctx;
  const moveW = stopMoving ? 0 : Math.max(0.15, movementFrequency);

  if (stats.energy < 18 && previousState !== 'sleep') {
    return { state: 'sleep', duration: randRange(12, 22) };
  }

  if (previousState === 'sleep') {
    return { state: 'yawn_stretch', duration: randRange(2.4, 3.4) };
  }

  const options: Array<{ item: CatState; weight: number }> = [
    { item: 'idle_sit', weight: mood === 'lazy' ? 28 : 18 },
    { item: 'idle_stand', weight: 10 },
    { item: 'look_around', weight: mood === 'curious' ? 20 : 10 },
    { item: 'tail_wag', weight: mood === 'happy' ? 16 : 8 },
    { item: 'groom', weight: mood === 'lazy' || mood === 'happy' ? 13 : 6 },
    { item: 'scratch_ear', weight: 9 },
    { item: 'yawn_stretch', weight: mood === 'sleepy' ? 22 : mood === 'lazy' ? 12 : 5 },
    { item: 'sleep', weight: mood === 'sleepy' ? 32 : mood === 'lazy' ? 16 : 4 },

    { item: 'walk', weight: (mood === 'lazy' ? 10 : 24) * moveW },
    { item: 'run', weight: (mood === 'excited' ? 20 : mood === 'playful' ? 12 : 5) * moveW },
    { item: 'jump', weight: (mood === 'playful' || mood === 'excited' ? 10 : 4) * moveW },

    { item: 'chase_butterfly', weight: (mood === 'playful' || mood === 'curious' ? 11 : 4) * moveW },
    { item: 'play_yarn', weight: (mood === 'playful' ? 12 : 4) * moveW },
    { item: 'chase_tail', weight: (mood === 'playful' || mood === 'excited' ? 9 : 3.5) * moveW },
    { item: 'roll_floor', weight: mood === 'happy' || mood === 'playful' ? 10 : 5 },
    { item: 'excited_bounce', weight: (mood === 'excited' ? 14 : 2.5) * moveW },
    { item: 'funny_action', weight: 6 },
  ];

  for (const opt of options) {
    if (opt.item === previousState) {
      opt.weight *= 0.25;
    }
  }

  const chosen = pickWeighted(options);
  const shouldTurn =
    (chosen === 'walk' || chosen === 'run') && Math.random() < 0.35;

  let duration = 4;
  switch (chosen) {
    case 'idle_sit':
      duration = randRange(3.5, 7.5);
      break;
    case 'idle_stand':
      duration = randRange(2.0, 4.2);
      break;
    case 'walk':
      duration = randRange(3.2, 6.8);
      break;
    case 'run':
      duration = randRange(2.2, 4.0);
      break;
    case 'jump':
      duration = 1.2;
      break;
    case 'look_around':
      duration = randRange(2.4, 4.2);
      break;
    case 'sleep':
      duration = randRange(10, 20);
      break;
    case 'yawn_stretch':
      duration = randRange(2.4, 3.2);
      break;
    case 'scratch_ear':
      duration = randRange(2.0, 3.2);
      break;
    case 'groom':
      duration = randRange(3.0, 4.8);
      break;
    case 'tail_wag':
      duration = randRange(2.6, 4.6);
      break;
    case 'chase_butterfly':
      duration = randRange(5.5, 9.0);
      break;
    case 'play_yarn':
      duration = randRange(5.5, 9.0);
      break;
    case 'chase_tail':
      duration = randRange(2.8, 4.2);
      break;
    case 'roll_floor':
      duration = randRange(2.8, 4.5);
      break;
    case 'excited_bounce':
      duration = randRange(2.0, 3.2);
      break;
    case 'funny_action':
      duration = randRange(2.0, 3.2);
      break;
    default:
      duration = randRange(2.5, 4.5);
  }

  return { state: chosen, duration, shouldTurn };
}
