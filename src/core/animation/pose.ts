export type EyeStyle = 'normal' | 'happy' | 'sleepy' | 'blink' | 'dizzy' | 'wink' | 'wide';
export type MouthStyle = 'smile' | 'open' | 'yawn' | 'o' | 'lick' | 'w' | 'sleep';

export interface LimbPose {
  x: number;
  y: number;
  rot: number;
}

export interface CatPose {
  bodyX: number;
  bodyY: number;
  bodyRot: number;
  bodyScaleX: number;
  bodyScaleY: number;

  headX: number;
  headY: number;
  headRot: number;

  earLeftRot: number;
  earRightRot: number;

  tailBaseAngle: number;
  tailMidAngle: number;
  tailTipAngle: number;

  frontLeftLeg: LimbPose;
  frontRightLeg: LimbPose;
  backLeftLeg: LimbPose;
  backRightLeg: LimbPose;

  eyeOpen: number;
  eyeStyle: EyeStyle;
  pupilX: number;
  pupilY: number;
  mouthStyle: MouthStyle;
  blush: number;
  tongueOut: number;

  sitFactor: number; // 0 = standing, 1 = seated
  sleepCurl: number; // 0 = awake, 1 = curled loaf sleeping
  rollAngle: number; // degrees for rolling on back
  groomPawAmount: number; // 0..1 raises front paw to cheek
  scratchAmount: number; // 0..1 raises back paw to ear

  shadowScale: number;
  shadowOpacity: number;
}

export function createNeutralPose(): CatPose {
  return {
    bodyX: 0,
    bodyY: 0,
    bodyRot: 0,
    bodyScaleX: 1,
    bodyScaleY: 1,

    headX: 0,
    headY: 0,
    headRot: 0,

    earLeftRot: 0,
    earRightRot: 0,

    tailBaseAngle: -18,
    tailMidAngle: -28,
    tailTipAngle: -12,

    frontLeftLeg: { x: 0, y: 0, rot: 0 },
    frontRightLeg: { x: 0, y: 0, rot: 0 },
    backLeftLeg: { x: 0, y: 0, rot: 0 },
    backRightLeg: { x: 0, y: 0, rot: 0 },

    eyeOpen: 1,
    eyeStyle: 'normal',
    pupilX: 0,
    pupilY: 0,
    mouthStyle: 'smile',
    blush: 0.25,
    tongueOut: 0,

    sitFactor: 0,
    sleepCurl: 0,
    rollAngle: 0,
    groomPawAmount: 0,
    scratchAmount: 0,

    shadowScale: 1,
    shadowOpacity: 0.22,
  };
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lerpLimb(a: LimbPose, b: LimbPose, t: number): LimbPose {
  return {
    x: lerp(a.x, b.x, t),
    y: lerp(a.y, b.y, t),
    rot: lerp(a.rot, b.rot, t),
  };
}

export function blendPose(current: CatPose, target: CatPose, alpha: number): CatPose {
  const t = clamp(alpha, 0, 1);
  return {
    bodyX: lerp(current.bodyX, target.bodyX, t),
    bodyY: lerp(current.bodyY, target.bodyY, t),
    bodyRot: lerp(current.bodyRot, target.bodyRot, t),
    bodyScaleX: lerp(current.bodyScaleX, target.bodyScaleX, t),
    bodyScaleY: lerp(current.bodyScaleY, target.bodyScaleY, t),

    headX: lerp(current.headX, target.headX, t),
    headY: lerp(current.headY, target.headY, t),
    headRot: lerp(current.headRot, target.headRot, t),

    earLeftRot: lerp(current.earLeftRot, target.earLeftRot, t),
    earRightRot: lerp(current.earRightRot, target.earRightRot, t),

    tailBaseAngle: lerp(current.tailBaseAngle, target.tailBaseAngle, t),
    tailMidAngle: lerp(current.tailMidAngle, target.tailMidAngle, t),
    tailTipAngle: lerp(current.tailTipAngle, target.tailTipAngle, t),

    frontLeftLeg: lerpLimb(current.frontLeftLeg, target.frontLeftLeg, t),
    frontRightLeg: lerpLimb(current.frontRightLeg, target.frontRightLeg, t),
    backLeftLeg: lerpLimb(current.backLeftLeg, target.backLeftLeg, t),
    backRightLeg: lerpLimb(current.backRightLeg, target.backRightLeg, t),

    eyeOpen: lerp(current.eyeOpen, target.eyeOpen, t),
    eyeStyle: target.eyeStyle,
    pupilX: lerp(current.pupilX, target.pupilX, t),
    pupilY: lerp(current.pupilY, target.pupilY, t),
    mouthStyle: target.mouthStyle,
    blush: lerp(current.blush, target.blush, t),
    tongueOut: lerp(current.tongueOut, target.tongueOut, t),

    sitFactor: lerp(current.sitFactor, target.sitFactor, t),
    sleepCurl: lerp(current.sleepCurl, target.sleepCurl, t),
    rollAngle: lerp(current.rollAngle, target.rollAngle, t),
    groomPawAmount: lerp(current.groomPawAmount, target.groomPawAmount, t),
    scratchAmount: lerp(current.scratchAmount, target.scratchAmount, t),

    shadowScale: lerp(current.shadowScale, target.shadowScale, t),
    shadowOpacity: lerp(current.shadowOpacity, target.shadowOpacity, t),
  };
}
