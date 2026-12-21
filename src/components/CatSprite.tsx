import React, { useMemo } from 'react';
import { CatState, CoatId } from '../shared/types';
import { CatPose } from '../core/animation/pose';
import {
  COAT_CSS_FILTERS,
  getSpriteAnimForState,
  SpriteAnimDef,
} from '../core/animation/spriteConfig';

interface CatSpriteProps {
  state: CatState;
  pose: CatPose;
  coat: CoatId;
  visualFacing: number;
  size: number;
  frameIndex: number;
  funnyVariant?: number;
  overrideAnim?: SpriteAnimDef;
  onHeadPointerDown?: (e: React.PointerEvent) => void;
  onBodyPointerDown?: (e: React.PointerEvent) => void;
  onDoubleClick?: (e: React.MouseEvent) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
}

export const CatSprite: React.FC<CatSpriteProps> = ({
  state,
  pose,
  coat,
  visualFacing,
  size,
  frameIndex,
  funnyVariant = 0,
  overrideAnim,
  onHeadPointerDown,
  onBodyPointerDown,
  onDoubleClick,
  onContextMenu,
  onPointerEnter,
  onPointerLeave,
}) => {
  const anim = overrideAnim ?? getSpriteAnimForState(state, funnyVariant);
  const src = anim.frames[Math.abs(frameIndex) % anim.frames.length];

  const facingScale =
    Math.abs(visualFacing) < 0.12 ? 0.12 * (visualFacing >= 0 ? 1 : -1) : visualFacing;

  // Keep every animation proportional to a 100px-tall standing cat reference
  const renderScale = (size / 100) * (anim.scaleBoost ?? 1);
  const imgW = anim.width * renderScale;
  const imgH = anim.height * renderScale;

  // Subtle dynamic squash/stretch & bounce overlaid onto the crisp sprite frames
  const subtleRot =
    state === 'dragged'
      ? pose.bodyRot * 0.65
      : state === 'jump' || state === 'falling'
        ? pose.bodyRot * 0.55
        : 0;
  const squashX = 1 + (pose.bodyScaleX - 1) * 0.35;
  const squashY = 1 + (pose.bodyScaleY - 1) * 0.35;

  const filter = COAT_CSS_FILTERS[coat] ?? 'none';

  const shadowStyle = useMemo<React.CSSProperties>(
    () => ({
      position: 'absolute',
      left: '50%',
      bottom: '0px',
      width: `${Math.max(36, imgW * 0.66) * pose.shadowScale}px`,
      height: `${Math.max(6, size * 0.095) * pose.shadowScale}px`,
      transform: 'translateX(-50%)',
      borderRadius: '999px',
      background: 'rgba(38, 28, 20, 0.32)',
      opacity: Math.max(0.18, pose.shadowOpacity * 1.4),
      filter: 'blur(2px)',
      pointerEvents: 'none',
    }),
    [imgW, size, pose.shadowScale, pose.shadowOpacity]
  );

  return (
    <div
      style={{
        position: 'relative',
        width: `${size}px`,
        height: `${size}px`,
        pointerEvents: 'none',
      }}
    >
      {/* Grounded contact shadow */}
      <div style={shadowStyle} />

      {/* Centered bottom-aligned sprite frame */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          bottom: '2px',
          width: `${imgW}px`,
          height: `${imgH}px`,
          transformOrigin: '50% 100%',
          transform: `translate(-50%, ${Math.max(-18, Math.min(8, pose.bodyY * 0.45)).toFixed(1)}px) scale(${(facingScale * squashX).toFixed(3)}, ${squashY.toFixed(3)}) rotate(${subtleRot.toFixed(1)}deg)`,
          willChange: 'transform',
          pointerEvents: 'none',
        }}
      >
        <img
          src={src}
          alt="Desktop Cat"
          draggable={false}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'contain',
            imageRendering: 'auto',
            filter,
            pointerEvents: 'none',
            display: 'block',
            userSelect: 'none',
            WebkitUserDrag: 'none',
          } as React.CSSProperties}
        />

        {/* Separate interactive head hit region (upper ~54% of sprite) */}
        <div
          style={{
            position: 'absolute',
            left: '6%',
            top: '0%',
            width: '88%',
            height: '54%',
            pointerEvents: 'auto',
            cursor: 'pointer',
          }}
          onPointerDown={onHeadPointerDown}
          onDoubleClick={onDoubleClick}
          onContextMenu={onContextMenu}
          onPointerEnter={onPointerEnter}
          onPointerLeave={onPointerLeave}
        />

        {/* Separate interactive body/paws hit region (lower ~50% of sprite) */}
        <div
          style={{
            position: 'absolute',
            left: '4%',
            bottom: '0%',
            width: '92%',
            height: '50%',
            pointerEvents: 'auto',
            cursor: state === 'dragged' ? 'grabbing' : 'grab',
          }}
          onPointerDown={onBodyPointerDown}
          onDoubleClick={onDoubleClick}
          onContextMenu={onContextMenu}
          onPointerEnter={onPointerEnter}
          onPointerLeave={onPointerLeave}
        />
      </div>
    </div>
  );
};
