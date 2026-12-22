import { CatState, CoatId } from '../../shared/types';

export interface SpriteAnimDef {
  frames: string[];
  width: number;
  height: number;
  fps: number;
  loop?: boolean;
  /** Visual scale tweak so shorter curled/stretched poses match standing cat proportions. */
  scaleBoost?: number;
}

function makeFrames(prefix: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => `./sprites/${prefix}_${i}.png`);
}

export const SPRITE_ANIMS = {
  idle: { frames: makeFrames('idle', 4), width: 84, height: 100, fps: 3.0, loop: true },
  walk: { frames: makeFrames('walk', 4), width: 89, height: 100, fps: 7.5, loop: true },
  run: { frames: makeFrames('run', 4), width: 97, height: 95, fps: 11.0, loop: true },
  jump: { frames: makeFrames('jump', 3), width: 134, height: 101, fps: 6.0, loop: false, scaleBoost: 1.05 },
  sit: { frames: makeFrames('sit', 4), width: 81, height: 100, fps: 2.5, loop: true },
  lie_down: { frames: makeFrames('lie_down', 4), width: 97, height: 73, fps: 2.2, loop: true, scaleBoost: 0.92 },
  sleep: { frames: makeFrames('sleep', 3), width: 108, height: 71, fps: 1.5, loop: true, scaleBoost: 0.92 },
  wake_up: { frames: makeFrames('wake_up', 4), width: 95, height: 113, fps: 3.2, loop: false },
  yawn: { frames: makeFrames('yawn', 3), width: 86, height: 102, fps: 3.0, loop: true },
  stretch: { frames: makeFrames('stretch', 3), width: 91, height: 104, fps: 2.8, loop: true },
  groom: { frames: makeFrames('groom', 3), width: 89, height: 100, fps: 4.0, loop: true },
  scratch: { frames: makeFrames('scratch', 2), width: 107, height: 103, fps: 6.5, loop: true },
  look_around: { frames: makeFrames('look_around', 4), width: 90, height: 98, fps: 2.6, loop: true },
  play_yarn: { frames: makeFrames('play_yarn', 4), width: 102, height: 87, fps: 5.5, loop: true, scaleBoost: 0.96 },
  chase_cursor: { frames: makeFrames('chase_cursor', 3), width: 107, height: 105, fps: 9.0, loop: true },
  chase_butterfly: { frames: makeFrames('chase_butterfly', 3), width: 101, height: 93, fps: 9.0, loop: true },
  play_roll: { frames: makeFrames('play_roll', 3), width: 106, height: 88, fps: 5.5, loop: true, scaleBoost: 0.96 },
  play_pounce: { frames: makeFrames('play_pounce', 3), width: 97, height: 90, fps: 7.5, loop: true },
  happy: { frames: makeFrames('happy', 3), width: 113, height: 97, fps: 4.5, loop: true },
  excited: { frames: makeFrames('excited', 3), width: 93, height: 102, fps: 7.5, loop: true },
  curious: { frames: makeFrames('curious', 3), width: 83, height: 99, fps: 3.2, loop: true },
  sad: { frames: makeFrames('sad', 3), width: 82, height: 94, fps: 2.5, loop: true },
  hurt: { frames: makeFrames('hurt', 2), width: 87, height: 85, fps: 3.5, loop: true },
  angry: { frames: makeFrames('angry', 3), width: 82, height: 99, fps: 4.5, loop: true },
  confused: { frames: makeFrames('confused', 3), width: 77, height: 95, fps: 3.5, loop: true },
  follow_cursor: { frames: makeFrames('follow_cursor', 3), width: 94, height: 80, fps: 7.5, loop: true, scaleBoost: 0.95 },
  tail_play: { frames: makeFrames('tail_play', 3), width: 84, height: 76, fps: 6.5, loop: true, scaleBoost: 0.94 },
  roll_over: { frames: makeFrames('roll_over', 3), width: 81, height: 84, fps: 5.0, loop: true, scaleBoost: 0.94 },
} satisfies Record<string, SpriteAnimDef>;

export type SpriteAnimKey = keyof typeof SPRITE_ANIMS;

/** Maps every state machine CatState to its exact matching sprite animation. */
export function getSpriteAnimForState(state: CatState, funnyVariant = 0): SpriteAnimDef {
  switch (state) {
    case 'idle_sit':
      return SPRITE_ANIMS.sit;
    case 'idle_stand':
      return SPRITE_ANIMS.idle;
    case 'walk':
      return SPRITE_ANIMS.walk;
    case 'run':
      return SPRITE_ANIMS.run;
    case 'turn':
      return SPRITE_ANIMS.look_around;
    case 'jump':
      return SPRITE_ANIMS.jump;
    case 'falling':
      return SPRITE_ANIMS.jump;
    case 'look_around':
      return SPRITE_ANIMS.look_around;
    case 'sleep':
      return SPRITE_ANIMS.sleep;
    case 'yawn_stretch':
      return funnyVariant % 2 === 0 ? SPRITE_ANIMS.yawn : SPRITE_ANIMS.stretch;
    case 'scratch_ear':
      return SPRITE_ANIMS.scratch;
    case 'groom':
      return SPRITE_ANIMS.groom;
    case 'tail_wag':
      return SPRITE_ANIMS.happy;
    case 'curious_observe':
      return SPRITE_ANIMS.curious;
    case 'chase_butterfly':
      return SPRITE_ANIMS.chase_butterfly;
    case 'play_yarn':
      return SPRITE_ANIMS.play_yarn;
    case 'chase_tail':
      return SPRITE_ANIMS.tail_play;
    case 'roll_floor':
      return SPRITE_ANIMS.roll_over;
    case 'excited_bounce':
      return SPRITE_ANIMS.excited;
    case 'chase_cursor':
      return SPRITE_ANIMS.chase_cursor;
    case 'pet_happy':
      return SPRITE_ANIMS.happy;
    case 'head_boop':
      return SPRITE_ANIMS.confused;
    case 'body_poke':
      return SPRITE_ANIMS.angry;
    case 'eat':
      return SPRITE_ANIMS.lie_down;
    case 'dragged':
      return SPRITE_ANIMS.hurt;
    case 'funny_action':
      if (funnyVariant === 0) return SPRITE_ANIMS.play_roll;
      if (funnyVariant === 1) return SPRITE_ANIMS.play_pounce;
      return SPRITE_ANIMS.roll_over;
    default:
      return SPRITE_ANIMS.idle;
  }
}

/** Keeps the original sprite art untouched for Ginger Tabby, with gentle tints for alternate coats. */
export const COAT_CSS_FILTERS: Record<CoatId, string> = {
  ginger: 'none',
  tuxedo: 'grayscale(0.92) brightness(0.68) contrast(1.32)',
  calico: 'hue-rotate(-18deg) saturate(1.18) brightness(1.04)',
  snow: 'saturate(0.18) brightness(1.28) contrast(0.92)',
  charcoal: 'grayscale(0.95) brightness(0.94) contrast(1.12)',
};

let preloaded = false;

/** Preloads every sprite frame into browser cache once so frame swaps never flicker. */
export function preloadAllSprites(): void {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  Object.values(SPRITE_ANIMS).forEach((anim) => {
    anim.frames.forEach((src) => {
      const img = new Image();
      img.src = src;
    });
  });
}
