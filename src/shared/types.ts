export type Mood =
  | 'happy'
  | 'sleepy'
  | 'curious'
  | 'playful'
  | 'lazy'
  | 'excited';

export type CatState =
  | 'idle_sit'
  | 'idle_stand'
  | 'walk'
  | 'run'
  | 'turn'
  | 'jump'
  | 'look_around'
  | 'sleep'
  | 'yawn_stretch'
  | 'scratch_ear'
  | 'groom'
  | 'tail_wag'
  | 'curious_observe'
  | 'chase_butterfly'
  | 'play_yarn'
  | 'chase_tail'
  | 'roll_floor'
  | 'excited_bounce'
  | 'chase_cursor'
  | 'pet_happy'
  | 'head_boop'
  | 'body_poke'
  | 'eat'
  | 'dragged'
  | 'falling'
  | 'funny_action';

export type CoatId = 'ginger' | 'tuxedo' | 'calico' | 'snow' | 'charcoal';

export interface CoatPalette {
  id: CoatId;
  name: string;
  body: string;
  belly: string;
  stripes: string;
  earOuter: string;
  earInner: string;
  nose: string;
  blush: string;
  outline: string;
  paws: string;
  tailTip: string;
  eyeIris: string;
  patch?: string;
}

export interface CatSettings {
  animationSpeed: number; // 0.5 to 2.0
  movementFrequency: number; // 0.2 to 2.0
  catSize: number; // 0.6 to 1.8
  soundEnabled: boolean;
  autonomousEnabled: boolean;
  startWithWindows: boolean;
  followCursor: boolean;
  stopMoving: boolean;
  coat: CoatId;
}

export type CatActionCommand =
  | { type: 'pet' }
  | { type: 'play'; toy?: 'butterfly' | 'yarn' | 'tail' }
  | { type: 'feed' }
  | { type: 'sleep' }
  | { type: 'wake' }
  | { type: 'toggle_follow_cursor' }
  | { type: 'toggle_stop_moving' }
  | { type: 'funny' }
  | { type: 'jump' };

export interface CatStatusSnapshot {
  state: CatState;
  mood: Mood;
  energy: number; // 0..100
  happiness: number; // 0..100
  hunger: number; // 0..100 (higher = fuller)
  displayIndex: number;
  displayCount: number;
}

export interface CursorBroadcast {
  /** Cursor X relative to overlay window left edge (px). */
  x: number;
  /** Cursor Y relative to overlay window top edge (px). */
  y: number;
  /** Global cursor X (screen px). */
  screenX: number;
  /** Global cursor Y (screen px). */
  screenY: number;
  /** Whether cursor is currently inside the overlay window bounds. */
  insideOverlay: boolean;
  /** Estimated cursor speed (px/s). */
  speed: number;
}

export interface OverlayBoundsInfo {
  width: number;
  height: number;
  displayIndex: number;
  displayCount: number;
}

export interface DesktopCatAPI {
  getSettings: () => Promise<CatSettings>;
  updateSettings: (partial: Partial<CatSettings>) => Promise<CatSettings>;
  onSettingsChanged: (cb: (settings: CatSettings) => void) => () => void;

  setIgnoreMouseEvents: (ignore: boolean) => void;
  showContextMenu: () => void;
  openSettings: () => void;
  quitApp: () => void;

  sendCommand: (command: CatActionCommand) => void;
  onCommand: (cb: (command: CatActionCommand) => void) => () => void;

  reportStatus: (status: CatStatusSnapshot) => void;
  getStatus: () => Promise<CatStatusSnapshot | null>;
  onStatusChanged: (cb: (status: CatStatusSnapshot) => void) => () => void;

  onCursorUpdate: (cb: (cursor: CursorBroadcast) => void) => () => void;
  getOverlayBounds: () => Promise<OverlayBoundsInfo>;
  onOverlayBoundsChanged: (cb: (info: OverlayBoundsInfo) => void) => () => void;

  startDragWindow: () => void;
  moveDragToCursor: (screenX: number, screenY: number) => void;
  endDragWindow: (screenX: number, screenY: number) => void;

  switchDisplay: (displayIndex: number) => void;
}
