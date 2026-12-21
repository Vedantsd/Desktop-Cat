import React, { useEffect, useRef, useState } from 'react';
import { CatSettings } from '../shared/types';
import {
  BASE_CAT_SIZE,
  DEFAULT_SETTINGS,
  GROUND_PADDING,
  OVERLAY_HEIGHT,
} from '../shared/constants';
import { CatEngine, EngineSnapshot } from '../core/simulation/catEngine';
import {
  getSpriteAnimForState,
  preloadAllSprites,
} from '../core/animation/spriteConfig';
import { CatSprite } from './CatSprite';
import { ScenePropsView } from './SceneProps';

interface PointerState {
  part: 'head' | 'body';
  startScreenX: number;
  startScreenY: number;
  mode: 'pending' | 'petting' | 'dragging';
  holdTimer: number | null;
}

export const CatOverlay: React.FC = () => {
  const [settings, setSettings] = useState<CatSettings>(DEFAULT_SETTINGS);
  const [bounds, setBounds] = useState({
    width: window.innerWidth || 1280,
    height: window.innerHeight || OVERLAY_HEIGHT,
  });

  const engineRef = useRef<CatEngine | null>(null);
  if (!engineRef.current) {
    engineRef.current = new CatEngine((status) => {
      window.desktopCat?.reportStatus(status);
    });
  }

  const [snapshot, setSnapshot] = useState<EngineSnapshot>(() =>
    engineRef.current!.step(0.016)
  );

  const hoverRef = useRef(false);
  const ignoreMouseRef = useRef(true);
  const pointerRef = useRef<PointerState | null>(null);
  const lastClickRef = useRef<number>(0);

  const updateIgnoreMouse = (ignore: boolean) => {
    if (pointerRef.current?.mode === 'dragging' || pointerRef.current?.mode === 'petting') {
      ignore = false;
    }
    if (ignoreMouseRef.current !== ignore) {
      ignoreMouseRef.current = ignore;
      window.desktopCat?.setIgnoreMouseEvents(ignore);
    }
  };

  useEffect(() => {
    preloadAllSprites();
    const engine = engineRef.current!;
    let unsubSettings: (() => void) | undefined;
    let unsubCommand: (() => void) | undefined;
    let unsubCursor: (() => void) | undefined;
    let unsubBounds: (() => void) | undefined;

    const init = async () => {
      if (window.desktopCat) {
        const [initialSettings, initialBounds] = await Promise.all([
          window.desktopCat.getSettings(),
          window.desktopCat.getOverlayBounds(),
        ]);
        setSettings(initialSettings);
        engine.setSettings(initialSettings);
        setBounds({ width: initialBounds.width, height: initialBounds.height });
        engine.setBounds(
          initialBounds.width,
          initialBounds.height,
          initialBounds.displayIndex,
          initialBounds.displayCount
        );
        engine.centerCat();

        unsubSettings = window.desktopCat.onSettingsChanged((next) => {
          setSettings(next);
          engine.setSettings(next);
        });

        unsubCommand = window.desktopCat.onCommand((cmd) => {
          engine.executeCommand(cmd);
        });

        unsubBounds = window.desktopCat.onOverlayBoundsChanged((info) => {
          setBounds({ width: info.width, height: info.height });
          engine.setBounds(info.width, info.height, info.displayIndex, info.displayCount);
        });

        unsubCursor = window.desktopCat.onCursorUpdate((cursor) => {
          engine.updateCursor(cursor);

          // Safety hit-test sync so moving cat under a stationary cursor stays interactive
          if (!pointerRef.current) {
            const catSize = engine.getCatVisualSize();
            const halfW = catSize * 0.56;
            const catTopY = infoHeightRef.current - engine.elevation - catSize * 1.05;
            const catBottomY = infoHeightRef.current - engine.elevation + 8;
            const insideCat =
              cursor.insideOverlay &&
              cursor.x >= engine.x - halfW &&
              cursor.x <= engine.x + halfW &&
              cursor.y >= catTopY &&
              cursor.y <= catBottomY;
            if (insideCat && ignoreMouseRef.current) {
              hoverRef.current = true;
              updateIgnoreMouse(false);
            } else if (!insideCat && !hoverRef.current && !ignoreMouseRef.current) {
              updateIgnoreMouse(true);
            }
          }
        });
      } else {
        // Standalone browser preview fallback
        engine.setBounds(window.innerWidth, window.innerHeight, 0, 1);
        engine.centerCat();
      }
    };

    init();

    const handleResize = () => {
      setBounds({ width: window.innerWidth, height: window.innerHeight });
      engine.setBounds(window.innerWidth, window.innerHeight, 0, 1);
    };
    window.addEventListener('resize', handleResize);

    // 60 FPS animation & simulation loop
    let rafId = 0;
    let lastTs = performance.now();
    const tick = (ts: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;
      const next = engine.step(dt);
      setSnapshot(next);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      unsubSettings?.();
      unsubCommand?.();
      unsubCursor?.();
      unsubBounds?.();
    };
  }, []);

  const infoHeightRef = useRef(bounds.height);
  infoHeightRef.current = bounds.height;

  // Window-level pointer move/up handlers for smooth dragging & hold-petting
  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const ps = pointerRef.current;
      if (!ps) {
        if (!window.desktopCat) {
          engineRef.current?.updateCursor({
            x: e.clientX,
            y: e.clientY,
            screenX: e.screenX,
            screenY: e.screenY,
            insideOverlay: true,
            speed: 0,
          });
        }
        return;
      }

      const dist = Math.hypot(e.screenX - ps.startScreenX, e.screenY - ps.startScreenY);
      if (ps.mode !== 'dragging' && dist > 8) {
        if (ps.holdTimer !== null) {
          window.clearTimeout(ps.holdTimer);
          ps.holdTimer = null;
        }
        ps.mode = 'dragging';
        engineRef.current?.startDragging();
        window.desktopCat?.startDragWindow();
      }

      if (ps.mode === 'dragging') {
        engineRef.current?.updateDragPosition(e.clientX, e.clientY);
        window.desktopCat?.moveDragToCursor(e.screenX, e.screenY);
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const ps = pointerRef.current;
      if (!ps) return;
      if (ps.holdTimer !== null) {
        window.clearTimeout(ps.holdTimer);
        ps.holdTimer = null;
      }

      const engine = engineRef.current!;
      if (ps.mode === 'dragging') {
        engine.stopDragging();
        window.desktopCat?.endDragWindow(e.screenX, e.screenY);
      } else if (ps.mode === 'petting') {
        engine.stopPetting();
      } else {
        // Quick click — detect double-click for excited bounce!
        const now = performance.now();
        if (now - lastClickRef.current < 320) {
          lastClickRef.current = 0;
          engine.handleDoubleClick();
        } else {
          lastClickRef.current = now;
          if (ps.part === 'head') engine.handleHeadClick();
          else engine.handleBodyClick();
        }
      }

      pointerRef.current = null;
      if (!hoverRef.current) {
        updateIgnoreMouse(true);
      }
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
    };
  }, []);

  const beginPointer = (part: 'head' | 'body') => (e: React.PointerEvent) => {
    if (e.button === 2) return; // handled by contextMenu
    if (e.button !== 0) return;
    e.stopPropagation();
    e.preventDefault();

    hoverRef.current = true;
    updateIgnoreMouse(false);

    const holdTimer = window.setTimeout(() => {
      if (pointerRef.current && pointerRef.current.mode === 'pending') {
        pointerRef.current.mode = 'petting';
        engineRef.current?.startPetting();
      }
    }, 220);

    pointerRef.current = {
      part,
      startScreenX: e.screenX,
      startScreenY: e.screenY,
      mode: 'pending',
      holdTimer,
    };
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    window.desktopCat?.showContextMenu();
  };

  const handlePointerEnter = () => {
    hoverRef.current = true;
    updateIgnoreMouse(false);
  };

  const handlePointerLeave = () => {
    hoverRef.current = false;
    if (!pointerRef.current) {
      updateIgnoreMouse(true);
    }
  };

  const catSize = BASE_CAT_SIZE * snapshot.scale;
  const spriteAnim = getSpriteAnimForState(snapshot.state, snapshot.funnyVariant);
  const rawFrame = Math.floor(snapshot.stateTime * spriteAnim.fps);
  const frameIndex =
    spriteAnim.loop === false
      ? Math.min(rawFrame, spriteAnim.frames.length - 1)
      : rawFrame % spriteAnim.frames.length;
  const hideDuplicateYarn = snapshot.state === 'play_yarn';

  return (
    <div
      style={{
        position: 'relative',
        width: '100vw',
        height: '100vh',
        overflow: 'hidden',
        background: 'transparent',
        pointerEvents: 'none',
      }}
    >
      {/* Background toys, food bowl, butterfly, floating particles */}
      <ScenePropsView
        height={bounds.height}
        particles={snapshot.particles}
        butterfly={snapshot.butterfly}
        yarn={hideDuplicateYarn ? { ...snapshot.yarn, active: false } : snapshot.yarn}
        foodBowl={snapshot.foodBowl}
      />

      {/* Animated sprite cat positioned at (snapshot.x, bottom + elevation) */}
      <div
        style={{
          position: 'absolute',
          left: `${(snapshot.x - catSize / 2).toFixed(1)}px`,
          bottom: `${(GROUND_PADDING + snapshot.elevation).toFixed(1)}px`,
          width: `${catSize}px`,
          height: `${catSize}px`,
          pointerEvents: 'none',
          willChange: 'left, bottom',
        }}
      >
        <CatSprite
          state={snapshot.state}
          pose={snapshot.pose}
          coat={settings.coat}
          visualFacing={snapshot.visualFacing}
          size={catSize}
          frameIndex={frameIndex}
          funnyVariant={snapshot.funnyVariant}
          onHeadPointerDown={beginPointer('head')}
          onBodyPointerDown={beginPointer('body')}
          onContextMenu={handleContextMenu}
          onPointerEnter={handlePointerEnter}
          onPointerLeave={handlePointerLeave}
        />
      </div>
    </div>
  );
};
