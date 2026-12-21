import {
  CatActionCommand,
  CatSettings,
  CatState,
  CatStatusSnapshot,
  CursorBroadcast,
  Mood,
} from '../../shared/types';
import { BASE_CAT_SIZE, DEFAULT_SETTINGS } from '../../shared/constants';
import { computeTargetPose } from '../animation/animator';
import { blendPose, CatPose, clamp, createNeutralPose, lerp } from '../animation/pose';
import { soundEngine } from '../audio/soundEngine';
import { BehaviorStats, chooseNextState, computeMood } from '../behavior/stateMachine';

export type ParticleType =
  | 'heart'
  | 'zzz'
  | 'sparkle'
  | 'note'
  | 'dust'
  | 'question'
  | 'exclaim'
  | 'crumb';

export interface Particle {
  id: number;
  type: ParticleType;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  scale: number;
}

export interface ButterflyProp {
  active: boolean;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  vx: number;
  vy: number;
  wingPhase: number;
  life: number;
  color: string;
}

export interface YarnProp {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  rotation: number;
  life: number;
  color: string;
  trail: Array<{ x: number; y: number }>;
}

export interface FoodBowlProp {
  active: boolean;
  x: number;
  bitesLeft: number;
  maxBites: number;
  eatTimer: number;
}

export interface EngineSnapshot {
  x: number;
  elevation: number;
  visualFacing: number;
  scale: number;
  pose: CatPose;
  state: CatState;
  mood: Mood;
  stateTime: number;
  funnyVariant: number;
  particles: Particle[];
  butterfly: ButterflyProp;
  yarn: YarnProp;
  foodBowl: FoodBowlProp;
}

const BUTTERFLY_COLORS = ['#A78BFA', '#F472B6', '#60A5FA', '#FBBF24'];
const YARN_COLORS = ['#E86F6F', '#5CA8E6', '#72C289', '#D67BD6'];

export class CatEngine {
  private settings: CatSettings = { ...DEFAULT_SETTINGS };
  private width = 1280;
  private height = 320;
  private displayIndex = 0;
  private displayCount = 1;

  x = 640;
  elevation = 0;
  vx = 0;
  vy = 0;
  facing: 1 | -1 = 1;
  visualFacing = 1;

  state: CatState = 'idle_sit';
  mood: Mood = 'happy';
  stats: BehaviorStats = { energy: 80, happiness: 78, hunger: 72 };
  stateTime = 0;
  stateDuration = 4.0;
  nextStateAfterTurn: CatState = 'walk';
  nextDurationAfterTurn = 4.0;

  animTime = 0;
  pose: CatPose = createNeutralPose();
  blinkTimer = 2.6;
  blinkDuration = 0;
  funnyVariant = 0;
  swatPhase = 0;
  swatCooldown = 0;
  particleTimer = 0;
  munchTimer = 0;
  dustTimer = 0;
  statusReportTimer = 0;
  purring = false;
  petHoldActive = false;
  petPurrTimer = 0;

  cursor: CursorBroadcast = {
    x: 640,
    y: 120,
    screenX: 640,
    screenY: 120,
    insideOverlay: false,
    speed: 0,
  };
  lastCursorReactTime = 0;

  private nextParticleId = 1;
  particles: Particle[] = [];
  butterfly: ButterflyProp = {
    active: false,
    x: 0,
    y: 100,
    targetX: 0,
    targetY: 100,
    vx: 0,
    vy: 0,
    wingPhase: 0,
    life: 0,
    color: BUTTERFLY_COLORS[0],
  };
  yarn: YarnProp = {
    active: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    rotation: 0,
    life: 0,
    color: YARN_COLORS[0],
    trail: [],
  };
  foodBowl: FoodBowlProp = {
    active: false,
    x: 0,
    bitesLeft: 0,
    maxBites: 5,
    eatTimer: 0,
  };

  private onStatusReport?: (status: CatStatusSnapshot) => void;

  constructor(onStatusReport?: (status: CatStatusSnapshot) => void) {
    this.onStatusReport = onStatusReport;
  }

  getCatVisualSize(): number {
    return BASE_CAT_SIZE * this.settings.catSize;
  }

  getEdgeMargin(): number {
    return Math.max(48, this.getCatVisualSize() * 0.52);
  }

  setBounds(width: number, height: number, displayIndex: number, displayCount: number): void {
    this.width = Math.max(300, width);
    this.height = Math.max(180, height);
    this.displayIndex = displayIndex;
    this.displayCount = displayCount;
    const margin = this.getEdgeMargin();
    this.x = clamp(this.x, margin, this.width - margin);
    if (this.foodBowl.active) {
      this.foodBowl.x = clamp(this.foodBowl.x, margin, this.width - margin);
    }
    if (this.yarn.active) {
      this.yarn.x = clamp(this.yarn.x, margin, this.width - margin);
    }
  }

  setSettings(settings: CatSettings): void {
    const prevStop = this.settings.stopMoving;
    const prevFollow = this.settings.followCursor;
    this.settings = { ...settings };
    soundEngine.setEnabled(settings.soundEnabled);

    const margin = this.getEdgeMargin();
    this.x = clamp(this.x, margin, this.width - margin);

    if (settings.stopMoving && !prevStop) {
      this.vx = 0;
      if (this.state === 'walk' || this.state === 'run' || this.state === 'chase_cursor') {
        this.transitionTo('idle_sit', 5);
      }
    } else if (settings.followCursor && !prevFollow) {
      this.wakeAndAlert();
      soundEngine.chirp();
      this.spawnParticle('exclaim', this.x + this.facing * 12, this.getCatVisualSize() * 0.92);
    }
  }

  updateCursor(cursor: CursorBroadcast): void {
    this.cursor = cursor;
  }

  centerCat(): void {
    this.x = this.width / 2;
    this.elevation = 0;
  }

  private wakeAndAlert(): void {
    if (this.state === 'sleep') {
      this.transitionTo('yawn_stretch', 2.0);
      this.stats.energy = Math.min(100, this.stats.energy + 10);
    }
  }

  transitionTo(next: CatState, duration: number): void {
    this.state = next;
    this.stateTime = 0;
    this.stateDuration = duration;
    this.purring = next === 'pet_happy' || next === 'roll_floor';

    if (next === 'funny_action') {
      this.funnyVariant = Math.floor(Math.random() * 3);
      if (this.funnyVariant === 1) soundEngine.chirp();
      else soundEngine.trill();
    } else if (next === 'jump') {
      if (this.elevation <= 2) {
        this.vy = -440 * clamp(Math.sqrt(this.settings.catSize), 0.8, 1.25);
        this.vx = this.facing * (120 + Math.random() * 80);
        soundEngine.jump();
        this.spawnDustBurst(this.x, 3);
      }
    } else if (next === 'yawn_stretch') {
      soundEngine.yawn();
    } else if (next === 'excited_bounce') {
      soundEngine.trill();
      this.spawnParticle('sparkle', this.x - 18, this.getCatVisualSize() * 0.8);
      this.spawnParticle('sparkle', this.x + 18, this.getCatVisualSize() * 0.9);
    } else if (next === 'head_boop') {
      soundEngine.boop();
      this.spawnParticle('heart', this.x + this.facing * 12, this.getCatVisualSize() * 0.95);
    } else if (next === 'body_poke') {
      soundEngine.chirp();
      this.spawnParticle('exclaim', this.x + this.facing * 10, this.getCatVisualSize() * 0.92);
    } else if (next === 'pet_happy') {
      soundEngine.purr();
      this.spawnParticle('heart', this.x, this.getCatVisualSize() * 0.92);
    } else if (next === 'chase_butterfly') {
      this.spawnButterfly();
      soundEngine.chirp();
    } else if (next === 'play_yarn') {
      this.spawnYarn();
      soundEngine.chirp();
    } else if (next === 'chase_tail') {
      soundEngine.trill();
    } else if (next === 'roll_floor') {
      soundEngine.purr();
    }

    this.mood = computeMood(this.stats, this.state);
  }

  executeCommand(command: CatActionCommand): void {
    switch (command.type) {
      case 'pet':
        this.stats.happiness = Math.min(100, this.stats.happiness + 18);
        this.transitionTo('pet_happy', 3.4);
        this.spawnHeartBurst(3);
        break;

      case 'play': {
        this.stats.happiness = Math.min(100, this.stats.happiness + 15);
        this.stats.energy = Math.max(15, this.stats.energy - 4);
        const toy =
          command.toy ??
          (['butterfly', 'yarn', 'tail'] as const)[Math.floor(Math.random() * 3)];
        if (toy === 'butterfly') this.transitionTo('chase_butterfly', 9.0);
        else if (toy === 'yarn') this.transitionTo('play_yarn', 9.0);
        else this.transitionTo('chase_tail', 3.8);
        break;
      }

      case 'feed':
        this.spawnFoodBowl();
        soundEngine.meow();
        this.spawnParticle('heart', this.x, this.getCatVisualSize() * 0.95);
        break;

      case 'sleep':
        this.vx = 0;
        this.transitionTo('sleep', 25);
        break;

      case 'wake':
        if (this.state === 'sleep') {
          this.stats.energy = Math.min(100, this.stats.energy + 25);
          this.transitionTo('yawn_stretch', 2.4);
          soundEngine.meow();
        } else {
          this.transitionTo('idle_stand', 2.0);
          soundEngine.chirp();
        }
        break;

      case 'funny':
        this.transitionTo('funny_action', 2.8);
        break;

      case 'jump':
        this.transitionTo('jump', 1.2);
        break;

      default:
        break;
    }
  }


  handleHeadClick(): void {
    if (this.state === 'sleep') {
      this.stats.energy = Math.min(100, this.stats.energy + 10);
      this.transitionTo('look_around', 2.2);
      soundEngine.meow();
      this.spawnParticle('question', this.x + this.facing * 14, this.getCatVisualSize() * 0.95);
      return;
    }
    this.stats.happiness = Math.min(100, this.stats.happiness + 10);
    const r = Math.random();
    if (r < 0.65) {
      this.transitionTo('head_boop', 1.0);
    } else {
      this.transitionTo('pet_happy', 2.2);
      this.spawnHeartBurst(2);
    }
  }

  handleBodyClick(): void {
    if (this.state === 'sleep') {
      this.stats.energy = Math.min(100, this.stats.energy + 8);
      this.transitionTo('yawn_stretch', 2.2);
      soundEngine.yawn();
      return;
    }
    this.stats.happiness = Math.min(100, this.stats.happiness + 8);
    const r = Math.random();
    if (r < 0.45) {
      this.transitionTo('body_poke', 0.85);
    } else if (r < 0.78) {
      this.transitionTo('roll_floor', 2.6);
    } else {
      this.transitionTo('funny_action', 2.4);
    }
  }

  handleDoubleClick(): void {
    this.stats.happiness = Math.min(100, this.stats.happiness + 20);
    this.transitionTo('excited_bounce', 2.6);
    this.spawnHeartBurst(4);
  }

  startPetting(): void {
    this.petHoldActive = true;
    this.petPurrTimer = 0;
    if (this.state !== 'dragged' && this.state !== 'falling') {
      this.transitionTo('pet_happy', 1.6);
      this.stats.happiness = Math.min(100, this.stats.happiness + 12);
    }
  }

  stopPetting(): void {
    this.petHoldActive = false;
  }

  startDragging(): void {
    this.petHoldActive = false;
    this.vx = 0;
    this.vy = 0;
    this.transitionTo('dragged', 999);
    soundEngine.chirp();
  }

  updateDragPosition(relX: number, relY: number): void {
    const margin = this.getEdgeMargin() * 0.6;
    this.x = clamp(relX, margin, this.width - margin);
    const desiredElevation = this.height - relY - this.getCatVisualSize() * 0.42;
    this.elevation = clamp(desiredElevation, 0, this.height - this.getCatVisualSize() * 0.72);
  }

  stopDragging(): void {
    if (this.elevation > 4) {
      this.transitionTo('falling', 10);
      this.vy = 0;
    } else {
      this.elevation = 0;
      this.transitionTo('idle_sit', 2.4);
      this.pose.bodyScaleX = 1.18;
      this.pose.bodyScaleY = 0.84;
      this.spawnDustBurst(this.x, 4);
    }
  }


  private spawnButterfly(): void {
    const margin = this.getEdgeMargin();
    const spawnRight = this.x < this.width * 0.5;
    const bx = clamp(
      this.x + (spawnRight ? 180 : -180),
      margin,
      this.width - margin
    );
    this.butterfly = {
      active: true,
      x: bx,
      y: 110 + Math.random() * 60,
      targetX: bx,
      targetY: 95 + Math.random() * 65,
      vx: 0,
      vy: 0,
      wingPhase: 0,
      life: 9.5,
      color: BUTTERFLY_COLORS[Math.floor(Math.random() * BUTTERFLY_COLORS.length)],
    };
  }

  private spawnYarn(): void {
    const margin = this.getEdgeMargin();
    const dir = this.x < this.width * 0.5 ? 1 : -1;
    this.facing = dir;
    this.yarn = {
      active: true,
      x: clamp(this.x + dir * 90, margin, this.width - margin),
      y: 55,
      vx: dir * (130 + Math.random() * 60),
      vy: -140,
      rotation: 0,
      life: 10.5,
      color: YARN_COLORS[Math.floor(Math.random() * YARN_COLORS.length)],
      trail: [],
    };
  }

  private spawnFoodBowl(): void {
    const margin = this.getEdgeMargin();
    const offset = this.x < this.width * 0.5 ? 115 : -115;
    this.foodBowl = {
      active: true,
      x: clamp(this.x + offset, margin + 20, this.width - margin - 20),
      bitesLeft: 5,
      maxBites: 5,
      eatTimer: 0,
    };
    this.facing = this.foodBowl.x >= this.x ? 1 : -1;
    this.transitionTo('walk', 5.0);
  }


  spawnParticle(type: ParticleType, x: number, y: number): void {
    if (this.particles.length > 28) {
      this.particles.shift();
    }
    const maxLife =
      type === 'zzz' ? 2.1 : type === 'dust' ? 0.45 : type === 'crumb' ? 0.55 : 1.35;
    this.particles.push({
      id: this.nextParticleId++,
      type,
      x: x + (Math.random() - 0.5) * 14,
      y: Math.max(0, y),
      vx:
        type === 'zzz'
          ? 12 + Math.random() * 8
          : type === 'dust' || type === 'crumb'
            ? (Math.random() - 0.5) * 60
            : (Math.random() - 0.5) * 24,
      vy:
        type === 'zzz'
          ? 24 + Math.random() * 10
          : type === 'dust'
            ? 25 + Math.random() * 20
            : type === 'crumb'
              ? 40 + Math.random() * 35
              : 34 + Math.random() * 18,
      life: maxLife,
      maxLife,
      scale: 0.8 + Math.random() * 0.45,
    });
  }

  private spawnHeartBurst(count: number): void {
    const h = this.getCatVisualSize();
    for (let i = 0; i < count; i++) {
      this.spawnParticle('heart', this.x + (i - (count - 1) / 2) * 18, h * (0.78 + i * 0.08));
    }
  }

  private spawnDustBurst(x: number, count: number): void {
    for (let i = 0; i < count; i++) {
      this.spawnParticle('dust', x + (Math.random() - 0.5) * 26, 4);
    }
  }


  step(rawDt: number): EngineSnapshot {
    const dt = clamp(rawDt, 0.001, 0.05);
    const speed = this.settings.animationSpeed;
    const scaledDt = dt * speed;
    this.animTime += scaledDt;
    this.stateTime += scaledDt;

    if (this.swatCooldown > 0) this.swatCooldown -= dt;
    if (this.swatPhase > 0) {
      this.swatPhase = Math.min(1, this.swatPhase + dt * 3.8);
      if (this.swatPhase >= 1) this.swatPhase = 0;
    }

    if (this.state === 'sleep') {
      this.stats.energy = clamp(this.stats.energy + dt * 4.5, 0, 100);
    } else if (this.state === 'run' || this.state === 'chase_butterfly' || this.state === 'play_yarn') {
      this.stats.energy = clamp(this.stats.energy - dt * 1.6, 0, 100);
    } else {
      this.stats.energy = clamp(this.stats.energy - dt * 0.35, 0, 100);
    }
    this.stats.hunger = clamp(this.stats.hunger - dt * 0.2, 0, 100);
    this.stats.happiness = clamp(this.stats.happiness - dt * 0.1, 0, 100);

    if (this.petHoldActive && this.state !== 'dragged' && this.state !== 'falling') {
      this.state = 'pet_happy';
      this.stateDuration = 1.6;
      this.stateTime = Math.min(this.stateTime, 1.0);
      this.purring = true;
      this.petPurrTimer += dt;
      if (this.petPurrTimer >= 0.45) {
        this.petPurrTimer = 0;
        soundEngine.purr();
        this.spawnParticle(
          Math.random() < 0.65 ? 'heart' : 'note',
          this.x + (Math.random() - 0.5) * 20,
          this.getCatVisualSize() * 0.9
        );
      }
    }

    // Blinking
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkDuration = 0.13;
      this.blinkTimer = 2.4 + Math.random() * 4.2;
    }
    if (this.blinkDuration > 0) this.blinkDuration -= dt;

    // Update props
    this.updateButterfly(dt);
    this.updateYarn(dt);
    this.updateFoodBowl(dt);

    // Handle active movement & AI transitions
    this.updateStatePhysics(dt, scaledDt);

    // Update particles
    this.updateParticles(dt);

    // Smooth visual facing flip (natural turn-around squash!)
    const targetFacing = this.facing;
    this.visualFacing = lerp(this.visualFacing, targetFacing, 1 - Math.exp(-15 * dt));

    // Compute eye look direction toward target (butterfly / yarn / food / cursor)
    let lookTargetX = this.cursor.x;
    let lookTargetY = this.height - this.cursor.y;
    if (this.butterfly.active && this.state === 'chase_butterfly') {
      lookTargetX = this.butterfly.x;
      lookTargetY = this.butterfly.y;
    } else if (this.yarn.active && this.state === 'play_yarn') {
      lookTargetX = this.yarn.x;
      lookTargetY = this.yarn.y;
    } else if (this.foodBowl.active && this.state === 'eat') {
      lookTargetX = this.foodBowl.x;
      lookTargetY = 12;
    }

    const headWorldY = this.elevation + this.getCatVisualSize() * 0.62;
    const dxLook = (lookTargetX - this.x) * this.facing;
    const dyLook = headWorldY - lookTargetY; // positive = looking down
    const lookAngleX = clamp(dxLook / 220, -1, 1);
    const lookAngleY = clamp(dyLook / 180, -1, 1);

    const targetPose = computeTargetPose({
      state: this.state,
      mood: this.mood,
      time: this.animTime,
      stateTime: this.stateTime,
      stateDuration: this.stateDuration,
      vy: this.vy,
      elevation: this.elevation,
      facing: this.facing,
      lookAngleX,
      lookAngleY,
      isBlinking: this.blinkDuration > 0,
      funnyVariant: this.funnyVariant,
      purring: this.purring,
      swatPhase: this.swatPhase,
    });

    const blendRate =
      this.state === 'dragged' || this.state === 'head_boop' || this.state === 'body_poke'
        ? 18
        : this.state === 'walk' || this.state === 'run' || this.state === 'chase_cursor'
          ? 14
          : 10;
    this.pose = blendPose(this.pose, targetPose, 1 - Math.exp(-blendRate * dt));

    // Periodic status report to Settings window
    this.statusReportTimer += dt;
    if (this.statusReportTimer >= 0.4 && this.onStatusReport) {
      this.statusReportTimer = 0;
      this.onStatusReport({
        state: this.state,
        mood: this.mood,
        energy: Math.round(this.stats.energy),
        happiness: Math.round(this.stats.happiness),
        hunger: Math.round(this.stats.hunger),
        displayIndex: this.displayIndex,
        displayCount: this.displayCount,
      });
    }

    return {
      x: this.x,
      elevation: this.elevation,
      visualFacing: this.visualFacing,
      scale: this.settings.catSize,
      pose: this.pose,
      state: this.state,
      mood: this.mood,
      stateTime: this.stateTime,
      funnyVariant: this.funnyVariant,
      particles: this.particles,
      butterfly: this.butterfly,
      yarn: this.yarn,
      foodBowl: this.foodBowl,
    };
  }

  private updateStatePhysics(dt: number, _scaledDt: number): void {
    const margin = this.getEdgeMargin();
    const speedMult = clamp(this.settings.animationSpeed, 0.5, 2.0);
    const catSize = this.getCatVisualSize();

    // Vertical gravity for jumping/falling
    if (this.state !== 'dragged' && (this.elevation > 0 || this.vy < 0)) {
      this.vy += 1050 * dt; // gravity pulls down (positive vy)
      this.elevation -= this.vy * dt;
      if (this.elevation <= 0) {
        this.elevation = 0;
        const impact = Math.abs(this.vy);
        this.vy = 0;
        // Landing squash!
        const squash = clamp(impact / 700, 0.12, 0.28);
        this.pose.bodyScaleX = 1 + squash;
        this.pose.bodyScaleY = 1 - squash;
        this.spawnDustBurst(this.x, 4);

        if (this.state === 'falling' || this.state === 'jump') {
          this.vx *= 0.25;
          this.transitionTo('idle_sit', 1.5);
          return;
        }
      }
    }

    // Horizontal motion by state
    if (this.state === 'dragged' || this.state === 'falling') {
      return;
    }

    // Food bowl override: walk over & eat!
    if (this.foodBowl.active && this.state !== 'eat') {
      const dist = this.foodBowl.x - this.x;
      if (Math.abs(dist) > catSize * 0.48) {
        this.facing = dist >= 0 ? 1 : -1;
        this.state = 'walk';
        this.vx = this.facing * 92 * speedMult;
      } else {
        this.vx = 0;
        this.facing = dist >= 0 ? 1 : -1;
        this.transitionTo('eat', 6.5);
      }
    }

    // Explicit Follow Cursor mode
    if (
      this.settings.followCursor &&
      !this.foodBowl.active &&
      !this.petHoldActive &&
      this.state !== 'sleep' &&
      this.state !== 'eat' &&
      this.state !== 'head_boop' &&
      this.state !== 'body_poke'
    ) {
      const dist = this.cursor.x - this.x;
      if (Math.abs(dist) > 52) {
        this.facing = dist >= 0 ? 1 : -1;
        const fast = Math.abs(dist) > 220;
        this.state = fast ? 'chase_cursor' : 'walk';
        this.vx = this.facing * (fast ? 210 : 105) * speedMult;
      } else {
        this.vx = 0;
        if (this.state !== 'curious_observe') {
          this.state = 'curious_observe';
        }
      }
    }

    // Subtle autonomous cursor reaction (when cursor passes briskly near the cat!)
    if (
      this.settings.autonomousEnabled &&
      !this.settings.stopMoving &&
      !this.settings.followCursor &&
      !this.foodBowl.active &&
      this.state !== 'sleep' &&
      this.state !== 'pet_happy' &&
      this.state !== 'chase_butterfly' &&
      this.state !== 'play_yarn' &&
      this.state !== 'eat' &&
      Date.now() - this.lastCursorReactTime > 6500
    ) {
      const dx = this.cursor.x - this.x;
      const dy = this.height - this.cursor.y - this.elevation;
      const dist = Math.hypot(dx, dy);
      if (dist < 190 && this.cursor.speed > 260 && this.cursor.insideOverlay) {
        this.lastCursorReactTime = Date.now();
        this.facing = dx >= 0 ? 1 : -1;
        if (Math.random() < 0.45 && Math.abs(dx) > 55) {
          this.transitionTo('chase_cursor', 2.0);
          soundEngine.chirp();
          this.spawnParticle('exclaim', this.x, catSize * 0.9);
        } else {
          this.transitionTo('curious_observe', 2.2);
          this.spawnParticle('question', this.x, catSize * 0.9);
        }
      }
    }

    switch (this.state) {
      case 'walk':
        if (!this.settings.followCursor && !this.foodBowl.active) {
          this.vx = this.facing * 72 * speedMult;
        }
        break;

      case 'run':
        this.vx = this.facing * 185 * speedMult;
        this.dustTimer += dt;
        if (this.dustTimer >= 0.14) {
          this.dustTimer = 0;
          this.spawnParticle('dust', this.x - this.facing * 20, 3);
        }
        break;

      case 'chase_cursor': {
        const dx = this.cursor.x - this.x;
        if (Math.abs(dx) > 36) {
          this.facing = dx >= 0 ? 1 : -1;
          this.vx = this.facing * 205 * speedMult;
          this.dustTimer += dt;
          if (this.dustTimer >= 0.14) {
            this.dustTimer = 0;
            this.spawnParticle('dust', this.x - this.facing * 20, 3);
          }
        } else {
          this.vx = 0;
        }
        break;
      }

      case 'chase_butterfly': {
        if (this.butterfly.active) {
          const dx = this.butterfly.x - this.x;
          this.facing = dx >= 0 ? 1 : -1;
          if (Math.abs(dx) > 28) {
            this.vx = this.facing * clamp(Math.abs(dx) * 1.9, 85, 220) * speedMult;
          } else {
            this.vx = 0;
          }
          // Swat or hop toward butterfly when close!
          if (
            Math.abs(dx) < 58 &&
            this.butterfly.y < catSize * 1.45 &&
            this.swatCooldown <= 0
          ) {
            this.swatCooldown = 1.1;
            this.swatPhase = 0.01;
            if (this.elevation <= 2 && this.butterfly.y > catSize * 0.72) {
              this.vy = -330;
              soundEngine.jump();
            }
            this.spawnParticle('sparkle', this.butterfly.x, this.butterfly.y);
            // Shoo butterfly upward/sideways playfully
            this.butterfly.targetX = clamp(
              this.butterfly.x + (Math.random() < 0.5 ? -180 : 180),
              margin,
              this.width - margin
            );
            this.butterfly.targetY = 95 + Math.random() * 85;
          }
        }
        break;
      }

      case 'play_yarn': {
        if (this.yarn.active) {
          const dx = this.yarn.x - this.x;
          this.facing = dx >= 0 ? 1 : -1;
          if (Math.abs(dx) > catSize * 0.34) {
            this.vx = this.facing * clamp(Math.abs(dx) * 1.6, 80, 195) * speedMult;
          } else {
            this.vx = 0;
            // Bat the yarn ball!
            if (Math.abs(this.yarn.vx) < 95 && this.swatCooldown <= 0) {
              this.swatCooldown = 0.75;
              const batDir = Math.random() < 0.75 ? this.facing : -this.facing;
              this.yarn.vx = batDir * (190 + Math.random() * 110);
              this.yarn.vy = -120 - Math.random() * 60;
              soundEngine.boop();
              this.spawnParticle('sparkle', this.yarn.x, this.yarn.y + 18);
            }
          }
        }
        break;
      }

      case 'eat': {
        this.vx = 0;
        if (this.foodBowl.active) {
          this.munchTimer += dt;
          if (this.munchTimer >= 0.75) {
            this.munchTimer = 0;
            this.foodBowl.bitesLeft -= 1;
            soundEngine.munch();
            this.spawnParticle('crumb', this.foodBowl.x, 12);
            this.stats.hunger = clamp(this.stats.hunger + 12, 0, 100);
            this.stats.happiness = clamp(this.stats.happiness + 4, 0, 100);
            if (this.foodBowl.bitesLeft <= 0) {
              this.foodBowl.active = false;
              this.spawnHeartBurst(2);
              this.transitionTo('groom', 2.8);
            }
          }
        }
        break;
      }

      case 'sleep':
        this.vx = 0;
        this.particleTimer += dt;
        if (this.particleTimer >= 1.35) {
          this.particleTimer = 0;
          this.spawnParticle('zzz', this.x + this.facing * 20, catSize * 0.52);
        }
        break;

      case 'pet_happy':
        this.vx = 0;
        this.particleTimer += dt;
        if (this.particleTimer >= 0.9) {
          this.particleTimer = 0;
          this.spawnParticle(
            Math.random() < 0.7 ? 'heart' : 'note',
            this.x + (Math.random() - 0.5) * 18,
            catSize * 0.88
          );
        }
        break;

      case 'excited_bounce':
        this.vx = Math.sin(this.stateTime * 6) * 65 * speedMult;
        this.particleTimer += dt;
        if (this.particleTimer >= 0.45) {
          this.particleTimer = 0;
          this.spawnParticle('sparkle', this.x + (Math.random() - 0.5) * 40, catSize * 0.95);
        }
        break;

      case 'turn':
        this.vx = 0;
        break;

      default:
        this.vx *= Math.exp(-8 * dt);
        if (Math.abs(this.vx) < 2) this.vx = 0;
        break;
    }

    // Apply horizontal velocity and bounce/turn nicely at screen edges
    this.x += this.vx * dt;
    if (this.x <= margin) {
      this.x = margin;
      if (this.state === 'walk' || this.state === 'run') {
        this.facing = 1;
        this.vx = Math.abs(this.vx);
      }
    } else if (this.x >= this.width - margin) {
      this.x = this.width - margin;
      if (this.state === 'walk' || this.state === 'run') {
        this.facing = -1;
        this.vx = -Math.abs(this.vx);
      }
    }

    // Autonomous state transitions
    if (
      this.stateTime >= this.stateDuration &&
      !this.petHoldActive &&
      !this.settings.followCursor &&
      !(this.foodBowl.active && this.state === 'eat')
    ) {
      if (this.state === 'turn') {
        this.facing = this.facing === 1 ? -1 : 1;
        this.transitionTo(this.nextStateAfterTurn, this.nextDurationAfterTurn);
        return;
      }

      if (this.settings.autonomousEnabled) {
        this.mood = computeMood(this.stats, this.state);
        const decision = chooseNextState({
          mood: this.mood,
          stats: this.stats,
          movementFrequency: this.settings.movementFrequency,
          stopMoving: this.settings.stopMoving,
          previousState: this.state,
        });
        if (decision.shouldTurn) {
          this.nextStateAfterTurn = decision.state;
          this.nextDurationAfterTurn = decision.duration;
          this.transitionTo('turn', 0.28);
        } else {
          this.transitionTo(decision.state, decision.duration);
        }
      } else {
        // Autonomous off: settle peacefully sitting or sleeping
        this.transitionTo('idle_sit', 5.0);
      }
    }
  }

  private updateButterfly(dt: number): void {
    const b = this.butterfly;
    if (!b.active) return;
    b.wingPhase += dt * 20;
    b.life -= dt;
    if (b.life <= 0) {
      b.active = false;
      return;
    }
    const margin = this.getEdgeMargin();
    if (Math.hypot(b.targetX - b.x, b.targetY - b.y) < 35 || Math.random() < dt * 0.65) {
      b.targetX = clamp(
        margin + Math.random() * (this.width - margin * 2),
        margin,
        this.width - margin
      );
      b.targetY = 65 + Math.random() * 115;
    }
    const dx = b.targetX - b.x;
    const dy = b.targetY - b.y;
    const desiredVx = clamp(dx * 2.2, -165, 165);
    const desiredVy = clamp(dy * 2.2, -95, 95) + Math.sin(b.wingPhase * 0.3) * 32;
    b.vx = lerp(b.vx, desiredVx, 1 - Math.exp(-3.5 * dt));
    b.vy = lerp(b.vy, desiredVy, 1 - Math.exp(-3.5 * dt));
    b.x = clamp(b.x + b.vx * dt, margin, this.width - margin);
    b.y = clamp(b.y + b.vy * dt, 48, this.height - 45);
  }

  private updateYarn(dt: number): void {
    const y = this.yarn;
    if (!y.active) return;
    y.life -= dt;
    if (y.life <= 0) {
      y.active = false;
      return;
    }
    const margin = 28;
    y.vy += 680 * dt;
    y.y -= y.vy * dt;
    if (y.y <= 0) {
      y.y = 0;
      if (Math.abs(y.vy) > 65) {
        y.vy = -y.vy * 0.56;
      } else {
        y.vy = 0;
      }
      y.vx *= Math.exp(-1.4 * dt);
    }
    y.x += y.vx * dt;
    if (y.x < margin) {
      y.x = margin;
      y.vx = Math.abs(y.vx) * 0.82;
    } else if (y.x > this.width - margin) {
      y.x = this.width - margin;
      y.vx = -Math.abs(y.vx) * 0.82;
    }
    y.rotation += (y.vx * dt * 180) / (Math.PI * 14);

    // Keep short trailing yarn string
    y.trail.unshift({ x: y.x, y: y.y + 8 });
    if (y.trail.length > 10) y.trail.pop();
  }

  private updateFoodBowl(dt: number): void {
    if (!this.foodBowl.active) return;
    this.foodBowl.eatTimer += dt;
  }

  private updateParticles(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.type === 'crumb') {
        pt.vy -= 180 * dt;
      } else if (pt.type === 'dust') {
        pt.vx *= Math.exp(-4 * dt);
        pt.vy *= Math.exp(-4 * dt);
      }
    }
  }
}
