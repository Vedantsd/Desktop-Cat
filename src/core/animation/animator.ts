import { CatState, Mood } from '../../shared/types';
import { CatPose, clamp, createNeutralPose } from './pose';

export interface AnimInput {
  state: CatState;
  mood: Mood;
  time: number; // global animation time (scaled by speed)
  stateTime: number; // time elapsed in current state
  stateDuration: number;
  vy: number; // vertical velocity (negative = going up)
  elevation: number; // distance above ground (px >= 0)
  facing: 1 | -1;
  lookAngleX: number; // -1..1 relative to facing
  lookAngleY: number; // -1..1 (negative = looking up)
  isBlinking: boolean;
  funnyVariant: number; // 0, 1, 2
  purring: boolean;
  swatPhase: number; // >0 when swatting butterfly/yarn
}

export function computeTargetPose(input: AnimInput): CatPose {
  const {
    state,
    mood,
    time,
    stateTime,
    stateDuration,
    vy,
    elevation,
    lookAngleX,
    lookAngleY,
    isBlinking,
    funnyVariant,
    purring,
    swatPhase,
  } = input;

  const p = createNeutralPose();

  // Gentle breathing & universal ear twitching
  const breath = Math.sin(time * 2.4);
  const earTwitch = Math.sin(time * 1.7) > 0.96 ? Math.sin(time * 32) * 10 : 0;
  p.earLeftRot = earTwitch * 0.6;
  p.earRightRot = -earTwitch;

  // Baseline pupil tracking
  p.pupilX = clamp(lookAngleX, -1, 1) * 3.0;
  p.pupilY = clamp(lookAngleY, -1, 1) * 2.2;

  // Mood warmth baseline
  if (mood === 'happy' || mood === 'excited') {
    p.blush = 0.48;
  } else if (mood === 'sleepy' || mood === 'lazy') {
    p.blush = 0.28;
    p.eyeStyle = 'sleepy';
  } else if (mood === 'curious') {
    p.earLeftRot -= 4;
    p.earRightRot += 4;
  }

  switch (state) {
    case 'idle_sit': {
      p.sitFactor = 1;
      p.bodyY = breath * 1.1;
      p.bodyScaleX = 1 - breath * 0.015;
      p.bodyScaleY = 1 + breath * 0.018;
      p.headRot = Math.sin(time * 1.1) * 3 + lookAngleY * 8;
      p.headY = breath * 1.2;
      p.tailBaseAngle = -8 + Math.sin(time * 2.1) * 12;
      p.tailMidAngle = -20 + Math.sin(time * 2.1 - 0.7) * 18;
      p.tailTipAngle = -14 + Math.sin(time * 2.1 - 1.3) * 22;
      p.mouthStyle = mood === 'happy' ? 'w' : 'smile';
      break;
    }

    case 'idle_stand': {
      p.bodyY = breath * 0.9;
      p.headRot = lookAngleY * 7 + Math.sin(time * 1.4) * 2;
      p.tailBaseAngle = -26 + Math.sin(time * 2.8) * 10;
      p.tailMidAngle = -38 + Math.sin(time * 2.8 - 0.6) * 16;
      p.tailTipAngle = -18 + Math.sin(time * 2.8 - 1.1) * 20;
      break;
    }

    case 'walk': {
      const freq = 9.5;
      const ph = time * freq;
      const s1 = Math.sin(ph);
      const c1 = Math.cos(ph);
      const s2 = Math.sin(ph + Math.PI);
      const c2 = Math.cos(ph + Math.PI);

      // Diagonal trot gait
      p.frontRightLeg = { x: s1 * 10, y: Math.min(0, c1 * 6), rot: s1 * 22 };
      p.backLeftLeg = { x: s1 * 9, y: Math.min(0, c1 * 6), rot: s1 * 20 };
      p.frontLeftLeg = { x: s2 * 10, y: Math.min(0, c2 * 6), rot: s2 * 22 };
      p.backRightLeg = { x: s2 * 9, y: Math.min(0, c2 * 6), rot: s2 * 20 };

      p.bodyY = -Math.abs(Math.sin(ph)) * 3.8;
      p.bodyRot = Math.sin(ph * 2) * 1.8 - 1;
      p.headY = Math.sin(ph * 2 - 0.6) * 2;
      p.headRot = Math.sin(ph) * 2.5;
      p.tailBaseAngle = -32 + Math.sin(ph * 0.5) * 10;
      p.tailMidAngle = -42 + Math.sin(ph * 0.5 - 0.8) * 14;
      p.tailTipAngle = -22 + Math.sin(ph * 0.5 - 1.4) * 18;
      p.mouthStyle = 'smile';
      break;
    }

    case 'run':
    case 'chase_cursor':
    case 'chase_butterfly': {
      const isSwatting = state === 'chase_butterfly' && swatPhase > 0;
      const freq = 15.5;
      const ph = time * freq;
      const fSin = Math.sin(ph);
      const fCos = Math.cos(ph);
      const bSin = Math.sin(ph - 1.1);
      const bCos = Math.cos(ph - 1.1);

      // Bounding gallop
      p.frontRightLeg = { x: fSin * 15, y: Math.min(0, fCos * 10), rot: fSin * 36 };
      p.frontLeftLeg = { x: Math.sin(ph + 0.45) * 14, y: Math.min(0, Math.cos(ph + 0.45) * 10), rot: Math.sin(ph + 0.45) * 34 };
      p.backRightLeg = { x: bSin * 15, y: Math.min(0, bCos * 10), rot: bSin * 38 };
      p.backLeftLeg = { x: Math.sin(ph - 0.65) * 14, y: Math.min(0, Math.cos(ph - 0.65) * 10), rot: Math.sin(ph - 0.65) * 36 };

      p.bodyY = -Math.abs(fSin) * 7.5;
      p.bodyRot = fCos * 6 - 3;
      p.bodyScaleX = 1.08 + Math.abs(fSin) * 0.05;
      p.bodyScaleY = 0.94 - Math.abs(fSin) * 0.03;
      p.headX = 4;
      p.headY = -2;
      p.headRot = -6 + lookAngleY * 10;
      p.earLeftRot = -12;
      p.earRightRot = -16;
      p.tailBaseAngle = -4 + Math.sin(ph) * 10;
      p.tailMidAngle = -8 + Math.sin(ph - 0.7) * 14;
      p.tailTipAngle = -4 + Math.sin(ph - 1.3) * 18;
      p.eyeStyle = state === 'chase_butterfly' ? 'wide' : 'normal';
      p.mouthStyle = 'open';
      p.blush = 0.55;

      if (isSwatting) {
        p.groomPawAmount = Math.sin(swatPhase * Math.PI);
        p.headRot = -14;
        p.bodyRot = -12;
      }
      break;
    }

    case 'turn': {
      const progress = clamp(stateTime / Math.max(0.18, stateDuration), 0, 1);
      const squash = Math.sin(progress * Math.PI);
      p.bodyScaleX = 1 - squash * 0.25;
      p.bodyScaleY = 1 + squash * 0.1;
      p.bodyY = -squash * 3;
      p.headRot = squash * 8;
      p.tailBaseAngle = -35;
      p.tailMidAngle = -20;
      p.tailTipAngle = 15;
      break;
    }

    case 'jump':
    case 'falling': {
      const rising = vy < 0;
      const apex = Math.abs(vy) < 90;
      p.bodyRot = clamp(vy * 0.055, -24, 24);
      if (apex) {
        p.bodyScaleX = 1.05;
        p.bodyScaleY = 0.96;
      } else if (rising) {
        p.bodyScaleX = 0.92;
        p.bodyScaleY = 1.12;
      } else {
        p.bodyScaleX = 0.95;
        p.bodyScaleY = 1.08;
      }

      const stretch = rising ? -8 : 7;
      p.frontLeftLeg = { x: 6, y: stretch, rot: rising ? -42 : 28 };
      p.frontRightLeg = { x: 8, y: stretch - 2, rot: rising ? -50 : 35 };
      p.backLeftLeg = { x: -7, y: -stretch * 0.6, rot: rising ? 38 : -25 };
      p.backRightLeg = { x: -9, y: -stretch * 0.5, rot: rising ? 44 : -32 };

      p.headRot = rising ? -8 : 10;
      p.earLeftRot = rising ? -8 : -16;
      p.earRightRot = rising ? -10 : -18;
      p.tailBaseAngle = rising ? 16 : -52;
      p.tailMidAngle = rising ? 24 : -58;
      p.tailTipAngle = rising ? 18 : -44;
      p.eyeStyle = state === 'falling' ? 'wide' : 'happy';
      p.mouthStyle = state === 'falling' ? 'o' : 'open';
      break;
    }

    case 'dragged': {
      const swing = Math.sin(time * 9) * 14;
      p.bodyRot = swing * 0.4;
      p.bodyScaleX = 0.94;
      p.bodyScaleY = 1.09;
      p.frontLeftLeg = { x: 0, y: 9, rot: 14 + swing * 0.8 };
      p.frontRightLeg = { x: 2, y: 10, rot: -10 + swing * 0.9 };
      p.backLeftLeg = { x: 0, y: 11, rot: 8 - swing * 0.7 };
      p.backRightLeg = { x: 0, y: 12, rot: -12 - swing * 0.6 };
      p.headRot = -swing * 0.35;
      p.earLeftRot = -10;
      p.earRightRot = -10;
      p.tailBaseAngle = 15 + swing * 0.8;
      p.tailMidAngle = 22 + swing * 1.1;
      p.tailTipAngle = 10 + swing * 1.4;
      p.eyeStyle = 'wide';
      p.mouthStyle = 'o';
      p.blush = 0.55;
      break;
    }

    case 'look_around': {
      const scan = Math.sin(stateTime * 2.2);
      p.sitFactor = 0.5;
      p.headRot = scan * 11;
      p.pupilX = scan * 3.8;
      p.pupilY = -0.8;
      p.earLeftRot = scan * 8;
      p.earRightRot = -scan * 6;
      p.tailBaseAngle = -24 + Math.sin(time * 2.6) * 10;
      p.tailMidAngle = -35 + Math.sin(time * 2.6 - 0.7) * 15;
      p.eyeStyle = 'normal';
      p.mouthStyle = 'o';
      break;
    }

    case 'sleep': {
      const slow = Math.sin(time * 1.35);
      p.sleepCurl = 1;
      p.sitFactor = 0.8;
      p.bodyY = slow * 1.2 + 8;
      p.bodyScaleX = 1.14 + slow * 0.025;
      p.bodyScaleY = 0.82 - slow * 0.02;
      p.headX = -6;
      p.headY = 12 + slow * 1.1;
      p.headRot = 18;
      p.earLeftRot = -14;
      p.earRightRot = -18;
      p.tailBaseAngle = 28;
      p.tailMidAngle = 42;
      p.tailTipAngle = 36 + slow * 5;
      p.eyeStyle = 'sleepy';
      p.eyeOpen = 0;
      p.mouthStyle = 'sleep';
      p.blush = 0.35;
      break;
    }

    case 'yawn_stretch': {
      const pr = clamp(stateTime / Math.max(1.5, stateDuration), 0, 1);
      const arch = Math.sin(pr * Math.PI);
      // Big front-paw stretch + wide yawn!
      p.bodyX = -arch * 4;
      p.bodyY = arch * 5;
      p.bodyRot = arch * 14;
      p.bodyScaleX = 1 + arch * 0.16;
      p.bodyScaleY = 1 - arch * 0.12;
      p.frontLeftLeg = { x: arch * 14, y: arch * 3, rot: -arch * 25 };
      p.frontRightLeg = { x: arch * 16, y: arch * 3, rot: -arch * 28 };
      p.backLeftLeg = { x: -arch * 4, y: 0, rot: arch * 10 };
      p.backRightLeg = { x: -arch * 4, y: 0, rot: arch * 10 };
      p.headY = -arch * 3;
      p.headRot = -arch * 16;
      p.earLeftRot = -arch * 16;
      p.earRightRot = -arch * 18;
      p.tailBaseAngle = -45 - arch * 28;
      p.tailMidAngle = -50 - arch * 18;
      p.tailTipAngle = -15 + arch * 25;
      p.eyeStyle = arch > 0.25 ? 'happy' : 'sleepy';
      p.mouthStyle = arch > 0.2 ? 'yawn' : 'smile';
      p.blush = 0.5;
      break;
    }

    case 'scratch_ear': {
      p.sitFactor = 1;
      const sc = Math.sin(time * 28);
      p.scratchAmount = 1;
      p.bodyRot = 8;
      p.headRot = -16 + sc * 2.5;
      p.headY = 4;
      p.earRightRot = -26 + sc * 12;
      p.backRightLeg = { x: 18, y: -32 + sc * 5, rot: -65 + sc * 16 };
      p.tailBaseAngle = -12 + Math.sin(time * 6) * 8;
      p.tailMidAngle = -18 + Math.sin(time * 6 - 0.5) * 10;
      p.eyeStyle = 'happy';
      p.mouthStyle = 'w';
      p.blush = 0.45;
      break;
    }

    case 'groom': {
      p.sitFactor = 1;
      const lickCycle = Math.sin(time * 5.2);
      p.groomPawAmount = 0.72 + lickCycle * 0.28;
      p.headRot = 12 + lickCycle * 6;
      p.headY = 4 + Math.max(0, lickCycle) * 3;
      p.tailBaseAngle = -10 + Math.sin(time * 2) * 12;
      p.tailMidAngle = -18 + Math.sin(time * 2 - 0.7) * 16;
      p.eyeStyle = 'happy';
      p.mouthStyle = lickCycle > 0.1 ? 'lick' : 'smile';
      p.tongueOut = lickCycle > 0.15 ? 1 : 0;
      p.blush = 0.4;
      break;
    }

    case 'tail_wag': {
      p.sitFactor = 0.9;
      const w = Math.sin(time * 7.5);
      p.bodyY = breath * 1.1;
      p.headRot = w * 3;
      p.tailBaseAngle = -35 + w * 28;
      p.tailMidAngle = -20 + Math.sin(time * 7.5 - 0.7) * 36;
      p.tailTipAngle = -10 + Math.sin(time * 7.5 - 1.3) * 42;
      p.eyeStyle = 'happy';
      p.mouthStyle = 'w';
      p.blush = 0.5;
      break;
    }

    case 'curious_observe': {
      p.sitFactor = 0.85;
      p.headRot = clamp(lookAngleY * 14, -18, 12) + 8;
      p.headX = 3;
      p.earLeftRot = -8;
      p.earRightRot = 6;
      p.tailBaseAngle = -30 + Math.sin(time * 4.5) * 14;
      p.tailMidAngle = -16 + Math.sin(time * 4.5 - 0.6) * 20;
      p.tailTipAngle = 12 + Math.sin(time * 4.5 - 1.1) * 26;
      p.eyeStyle = 'wide';
      p.mouthStyle = 'o';
      break;
    }

    case 'play_yarn': {
      const bat = Math.sin(time * 12);
      p.bodyY = -Math.abs(Math.sin(time * 7)) * 8;
      p.bodyRot = bat * 5;
      p.frontRightLeg = { x: 8 + Math.max(0, bat) * 12, y: -Math.max(0, bat) * 12, rot: -Math.max(0, bat) * 45 };
      p.headRot = -6 + bat * 4;
      p.tailBaseAngle = -42 + Math.sin(time * 8) * 18;
      p.tailMidAngle = -25 + Math.sin(time * 8 - 0.6) * 25;
      p.eyeStyle = 'wide';
      p.mouthStyle = 'open';
      p.blush = 0.55;
      break;
    }

    case 'chase_tail': {
      const spin = time * 14;
      p.bodyY = -Math.abs(Math.sin(spin * 0.5)) * 11;
      p.bodyRot = Math.sin(spin) * 14;
      p.headRot = -24 + Math.sin(spin * 1.2) * 8;
      p.tailBaseAngle = -50 + Math.sin(spin * 1.5) * 35;
      p.tailMidAngle = -60 + Math.cos(spin * 1.5) * 38;
      p.tailTipAngle = -45 + Math.sin(spin * 1.5 + 1) * 35;
      p.frontRightLeg = { x: Math.sin(spin) * 10, y: -4, rot: Math.sin(spin) * 35 };
      p.backLeftLeg = { x: -Math.sin(spin) * 10, y: -4, rot: -Math.sin(spin) * 35 };
      const dizzy = stateTime > stateDuration * 0.78;
      p.eyeStyle = dizzy ? 'dizzy' : 'wide';
      p.mouthStyle = dizzy ? 'o' : 'open';
      p.blush = 0.6;
      break;
    }

    case 'roll_floor': {
      const wiggle = Math.sin(time * 9);
      const pr = clamp(stateTime / Math.max(1.2, stateDuration), 0, 1);
      const env = Math.sin(pr * Math.PI);
      p.rollAngle = 158 * env + wiggle * 18 * env;
      p.bodyY = 12 * env;
      p.frontLeftLeg = { x: 4, y: -4 + wiggle * 5, rot: -20 + wiggle * 30 };
      p.frontRightLeg = { x: -2, y: -4 - wiggle * 5, rot: -30 - wiggle * 30 };
      p.backLeftLeg = { x: 4, y: -2 - wiggle * 4, rot: 20 - wiggle * 25 };
      p.backRightLeg = { x: -2, y: -2 + wiggle * 4, rot: 30 + wiggle * 25 };
      p.tailBaseAngle = -20 + wiggle * 35;
      p.tailMidAngle = -15 - wiggle * 30;
      p.eyeStyle = 'happy';
      p.mouthStyle = 'w';
      p.blush = 0.7;
      break;
    }

    case 'excited_bounce': {
      const hop = Math.abs(Math.sin(time * 12));
      p.bodyY = -hop * 18;
      p.bodyScaleX = hop > 0.35 ? 0.92 : 1.1;
      p.bodyScaleY = hop > 0.35 ? 1.1 : 0.9;
      p.headRot = Math.sin(time * 12) * 8;
      p.tailBaseAngle = -45 + Math.sin(time * 16) * 24;
      p.tailMidAngle = -35 + Math.sin(time * 16 - 0.6) * 30;
      p.tailTipAngle = -18 + Math.sin(time * 16 - 1.1) * 35;
      p.frontLeftLeg = { x: 3, y: -hop * 6, rot: -hop * 28 };
      p.frontRightLeg = { x: 5, y: -hop * 6, rot: -hop * 32 };
      p.eyeStyle = 'happy';
      p.mouthStyle = 'open';
      p.blush = 0.8;
      break;
    }

    case 'pet_happy': {
      const vib = Math.sin(time * 38) * 0.9;
      p.sitFactor = 1;
      p.bodyX = vib;
      p.bodyY = 2 + Math.sin(time * 4.5) * 1.5;
      p.bodyScaleX = 1.06;
      p.bodyScaleY = 0.94;
      p.headRot = -6 + Math.sin(time * 4.5) * 4;
      p.earLeftRot = -10;
      p.earRightRot = -10;
      p.tailBaseAngle = -28 + Math.sin(time * 6) * 18;
      p.tailMidAngle = -16 + Math.sin(time * 6 - 0.6) * 24;
      p.eyeStyle = 'happy';
      p.mouthStyle = 'w';
      p.blush = 0.85;
      break;
    }

    case 'head_boop': {
      const pr = clamp(stateTime / Math.max(0.5, stateDuration), 0, 1);
      const bounce = Math.sin(pr * Math.PI);
      p.sitFactor = 0.7;
      p.headY = bounce * 6;
      p.headRot = bounce * -12;
      p.earLeftRot = bounce * -20;
      p.earRightRot = bounce * -20;
      p.bodyScaleX = 1 + bounce * 0.08;
      p.bodyScaleY = 1 - bounce * 0.08;
      p.eyeStyle = pr < 0.55 ? 'wink' : 'happy';
      p.mouthStyle = pr < 0.55 ? 'o' : 'w';
      p.blush = 0.8;
      p.tailBaseAngle = -35 + Math.sin(time * 12) * 18;
      break;
    }

    case 'body_poke': {
      const pr = clamp(stateTime / Math.max(0.5, stateDuration), 0, 1);
      const pop = Math.sin(pr * Math.PI);
      p.bodyY = -pop * 10;
      p.bodyScaleX = 1 - pop * 0.1;
      p.bodyScaleY = 1 + pop * 0.12;
      p.tailBaseAngle = -68;
      p.tailMidAngle = -58;
      p.tailTipAngle = -48;
      p.earLeftRot = -14;
      p.earRightRot = -14;
      p.eyeStyle = 'wide';
      p.mouthStyle = 'o';
      p.blush = 0.6;
      break;
    }

    case 'eat': {
      const chomp = Math.sin(time * 10.5);
      p.bodyY = 4 + Math.max(0, chomp) * 1.5;
      p.bodyRot = 8;
      p.headX = 7;
      p.headY = 16 + chomp * 3.5;
      p.headRot = 24 + chomp * 5;
      p.tailBaseAngle = -28 + Math.sin(time * 5.5) * 18;
      p.tailMidAngle = -14 + Math.sin(time * 5.5 - 0.6) * 22;
      p.eyeStyle = 'happy';
      p.mouthStyle = chomp > 0 ? 'open' : 'w';
      p.blush = 0.65;
      break;
    }

    case 'funny_action': {
      if (funnyVariant === 0) {
        // Loaf wiggle!
        p.sleepCurl = 0.85;
        p.bodyX = Math.sin(time * 18) * 3;
        p.bodyY = 6 + Math.sin(time * 10) * 2;
        p.bodyScaleX = 1.18 + Math.sin(time * 14) * 0.05;
        p.bodyScaleY = 0.78 - Math.sin(time * 14) * 0.04;
        p.eyeStyle = 'wide';
        p.mouthStyle = 'w';
        p.blush = 0.75;
      } else if (funnyVariant === 1) {
        // Cute tiny sneeze hop!
        const pr = clamp(stateTime / Math.max(1.2, stateDuration), 0, 1);
        if (pr < 0.45) {
          p.headRot = -12;
          p.headY = -2;
          p.eyeStyle = 'happy';
          p.mouthStyle = 'o';
          p.bodyScaleX = 1.08;
          p.bodyScaleY = 0.92;
        } else {
          const hop = Math.sin(clamp((pr - 0.45) / 0.55, 0, 1) * Math.PI);
          p.bodyY = -hop * 16;
          p.headRot = hop * 18;
          p.earLeftRot = -22;
          p.earRightRot = -22;
          p.eyeStyle = 'dizzy';
          p.mouthStyle = 'open';
        }
      } else {
        // Happy tippy-taps!
        const tap = Math.sin(time * 22);
        p.sitFactor = 0.65;
        p.bodyY = -Math.abs(tap) * 4;
        p.frontLeftLeg = { x: 2, y: Math.min(0, tap * 9), rot: tap * 22 };
        p.frontRightLeg = { x: 4, y: Math.min(0, -tap * 9), rot: -tap * 22 };
        p.tailBaseAngle = -45 + Math.sin(time * 12) * 26;
        p.eyeStyle = 'happy';
        p.mouthStyle = 'w';
        p.blush = 0.7;
      }
      break;
    }
  }

  // Apply natural blinking (except when sleeping/happy/dizzy/wink)
  if (
    isBlinking &&
    (p.eyeStyle === 'normal' || p.eyeStyle === 'wide' || p.eyeStyle === 'sleepy')
  ) {
    p.eyeStyle = 'blink';
    p.eyeOpen = 0;
  }

  // Purr vibe shimmer
  if (purring && state !== 'sleep') {
    p.bodyX += Math.sin(time * 42) * 0.6;
  }

  // Ground shadow scales with jump height
  const hFactor = clamp(1 - elevation / 220, 0.25, 1);
  p.shadowScale = hFactor * (state === 'sleep' ? 1.15 : 1);
  p.shadowOpacity = hFactor * 0.24;

  return p;
}
