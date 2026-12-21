import React from 'react';
import { CoatPalette } from '../shared/types';
import { CatPose } from '../core/animation/pose';

interface CatSvgProps {
  pose: CatPose;
  palette: CoatPalette;
  visualFacing: number;
  size: number;
  onHeadPointerDown?: (e: React.PointerEvent) => void;
  onBodyPointerDown?: (e: React.PointerEvent) => void;
  onDoubleClick?: (e: React.MouseEvent) => void;
  onContextMenu?: (e: React.MouseEvent) => void;
  onPointerEnter?: () => void;
  onPointerLeave?: () => void;
}

/**
 * Computes a smooth 3-segment tail path radiating from tail root (-24, -28).
 */
function buildTailPath(
  baseDeg: number,
  midDeg: number,
  tipDeg: number
): { d: string; tipX: number; tipY: number } {
  const r1 = (baseDeg * Math.PI) / 180;
  const r2 = ((baseDeg + midDeg) * Math.PI) / 180;
  const r3 = ((baseDeg + midDeg + tipDeg) * Math.PI) / 180;

  // Tail grows leftward & upward from root (-22, -26)
  const x0 = -21;
  const y0 = -28;
  const l1 = 16;
  const l2 = 16;
  const l3 = 13;

  const clampFloor = (y: number) => Math.min(-3, y);
  const x1 = x0 - Math.cos(r1) * l1;
  const y1 = clampFloor(y0 + Math.sin(r1) * l1);
  const x2 = x1 - Math.cos(r2) * l2;
  const y2 = clampFloor(y1 + Math.sin(r2) * l2);
  const x3 = x2 - Math.cos(r3) * l3;
  const y3 = clampFloor(y2 + Math.sin(r3) * l3);

  const d = `M ${x0.toFixed(1)} ${y0.toFixed(1)} C ${x1.toFixed(1)} ${y1.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)} ${x3.toFixed(1)} ${y3.toFixed(1)}`;
  return { d, tipX: x3, tipY: y3 };
}

export const CatSvg: React.FC<CatSvgProps> = ({
  pose,
  palette,
  visualFacing,
  size,
  onHeadPointerDown,
  onBodyPointerDown,
  onDoubleClick,
  onContextMenu,
  onPointerEnter,
  onPointerLeave,
}) => {
  const facingScale =
    Math.abs(visualFacing) < 0.08 ? 0.08 * (visualFacing >= 0 ? 1 : -1) : visualFacing;

  const sit = pose.sitFactor;
  const curl = pose.sleepCurl;

  // Interpolate body geometry smoothly between standing quadruped and seated / curled loaf
  const bodyRx = 27 + curl * 6 - sit * 6;
  const bodyRy = 17 + sit * 5 - curl * 2;
  const bodyCy = -27 - sit * 4 + curl * 11;

  // Head anchors higher & closer when sitting, tucked lower when sleeping
  const headBaseX = 19 - sit * 11 - curl * 2 + pose.headX;
  const headBaseY = -52 - sit * 6 + curl * 20 + pose.headY;

  // Leg base coordinates
  const blX = -15 + sit * 4 + pose.backLeftLeg.x;
  const blY = -12 + sit * 5 + pose.backLeftLeg.y;
  const brX = -9 + sit * 2 + pose.backRightLeg.x;
  const brY = -12 + sit * 5 + pose.backRightLeg.y;
  const flX = 13 - sit * 4 + pose.frontLeftLeg.x;
  const flY = -12 + sit * 2 + pose.frontLeftLeg.y;
  const frX = 19 - sit * 6 + pose.frontRightLeg.x;
  const frY = -12 + sit * 2 + pose.frontRightLeg.y;

  // Tail geometry
  const tail = buildTailPath(pose.tailBaseAngle, pose.tailMidAngle, pose.tailTipAngle);

  // Grooming / swatting paw lift override
  const liftedPawX = frX + pose.groomPawAmount * 7;
  const liftedPawY = frY - pose.groomPawAmount * 30;
  const liftedPawRot = pose.frontRightLeg.rot - pose.groomPawAmount * 52;

  const strokeW = 2.6;

  // Render eye helper
  const renderEye = (cx: number, cy: number, isRightEye: boolean) => {
    const style =
      pose.eyeStyle === 'wink' && isRightEye ? 'happy' : pose.eyeStyle === 'wink' ? 'normal' : pose.eyeStyle;

    if (style === 'happy') {
      return (
        <path
          d={`M ${cx - 5.2} ${cy + 1.5} Q ${cx} ${cy - 5.8} ${cx + 5.2} ${cy + 1.5}`}
          fill="none"
          stroke={palette.outline}
          strokeWidth={2.7}
          strokeLinecap="round"
        />
      );
    }
    if (style === 'sleepy' || style === 'blink') {
      return (
        <path
          d={`M ${cx - 5} ${cy} Q ${cx} ${cy + 3.6} ${cx + 5} ${cy}`}
          fill="none"
          stroke={palette.outline}
          strokeWidth={2.4}
          strokeLinecap="round"
        />
      );
    }
    if (style === 'dizzy') {
      return (
        <g stroke={palette.outline} strokeWidth={2.1} fill="none" strokeLinecap="round">
          <path d={`M ${cx - 4} ${cy - 3.5} L ${cx + 4} ${cy + 3.5}`} />
          <path d={`M ${cx + 4} ${cy - 3.5} L ${cx - 4} ${cy + 3.5}`} />
        </g>
      );
    }

    const r = style === 'wide' ? 5.6 : 4.8;
    const pupilR = style === 'wide' ? 3.5 : 3.0;
    const px = cx + pose.pupilX;
    const py = cy + pose.pupilY;

    return (
      <g>
        <circle cx={cx} cy={cy} r={r} fill="#FFFDFC" stroke={palette.outline} strokeWidth={1.8} />
        <circle cx={px} cy={py} r={r - 1.0} fill={palette.eyeIris} />
        <circle cx={px + pose.pupilX * 0.2} cy={py + pose.pupilY * 0.2} r={pupilR * 0.88} fill="#211C1A" />
        {/* Sparkly highlights */}
        <circle cx={px - 1.7} cy={py - 1.8} r={1.65} fill="#FFFFFF" />
        <circle cx={px + 1.8} cy={py + 1.4} r={0.85} fill="#FFFFFF" opacity={0.85} />
      </g>
    );
  };

  // Render mouth helper
  const renderMouth = () => {
    switch (pose.mouthStyle) {
      case 'yawn':
        return (
          <g>
            <ellipse cx={6.5} cy={10.2} rx={5.2} ry={6.2} fill="#E07282" stroke={palette.outline} strokeWidth={1.8} />
            <ellipse cx={6.5} cy={12.8} rx={3.3} ry={2.4} fill="#F4A5B0" />
          </g>
        );
      case 'open':
        return (
          <g>
            <path
              d="M 1.5 8 Q 6.5 16 11.5 8 Z"
              fill="#E57A89"
              stroke={palette.outline}
              strokeWidth={1.7}
              strokeLinejoin="round"
            />
            <ellipse cx={6.5} cy={10.8} rx={2.4} ry={1.4} fill="#F7B3BC" />
          </g>
        );
      case 'o':
        return (
          <ellipse cx={6.5} cy={9.6} rx={2.5} ry={3.0} fill="#E57A89" stroke={palette.outline} strokeWidth={1.6} />
        );
      case 'lick':
        return (
          <g>
            <path
              d="M 1.5 7.8 Q 4 10.6 6.5 8.2 Q 9 10.6 11.5 7.8"
              fill="none"
              stroke={palette.outline}
              strokeWidth={1.9}
              strokeLinecap="round"
            />
            <path
              d="M 4.5 9.2 Q 6.5 15.2 9.2 10.4"
              fill="#F28D99"
              stroke={palette.outline}
              strokeWidth={1.4}
              strokeLinecap="round"
            />
          </g>
        );
      case 'w':
        return (
          <path
            d="M 0.8 7.5 Q 3.6 11.6 6.5 8 Q 9.4 11.6 12.2 7.5"
            fill="none"
            stroke={palette.outline}
            strokeWidth={2.0}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        );
      case 'sleep':
        return (
          <path
            d="M 3.5 8.5 Q 6.5 10.4 9.5 8.5"
            fill="none"
            stroke={palette.outline}
            strokeWidth={1.7}
            strokeLinecap="round"
          />
        );
      default:
        return (
          <path
            d="M 2.2 7.8 Q 4.4 10.6 6.5 8 Q 8.6 10.6 10.8 7.8"
            fill="none"
            stroke={palette.outline}
            strokeWidth={1.85}
            strokeLinecap="round"
          />
        );
    }
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="-68 -106 136 118"
      style={{ overflow: 'visible', display: 'block', pointerEvents: 'none' }}
      onDoubleClick={onDoubleClick}
      onContextMenu={onContextMenu}
    >
      {/* Grounded contact shadow */}
      <ellipse
        cx={0}
        cy={2}
        rx={32 * pose.shadowScale}
        ry={6.5 * pose.shadowScale}
        fill="#2A1F18"
        opacity={pose.shadowOpacity}
      />

      {/* Character group with smooth facing & global transforms */}
      <g
        transform={`translate(${pose.bodyX.toFixed(2)}, ${pose.bodyY.toFixed(2)}) scale(${facingScale.toFixed(3)}, 1) rotate(${(pose.bodyRot + pose.rollAngle).toFixed(2)}, 0, -28) scale(${pose.bodyScaleX.toFixed(3)}, ${pose.bodyScaleY.toFixed(3)})`}
      >
        {/* ---- Fluffy Animated Tail ---- */}
        <g
          style={{ pointerEvents: 'auto', cursor: 'grab' }}
          onPointerDown={onBodyPointerDown}
          onDoubleClick={onDoubleClick}
          onContextMenu={onContextMenu}
          onPointerEnter={onPointerEnter}
          onPointerLeave={onPointerLeave}
        >
          {/* Tail outline */}
          <path
            d={tail.d}
            fill="none"
            stroke={palette.outline}
            strokeWidth={13}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Tail main fur */}
          <path
            d={tail.d}
            fill="none"
            stroke={palette.body}
            strokeWidth={8.2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Tail stripe accents */}
          <path
            d={tail.d}
            fill="none"
            stroke={palette.stripes}
            strokeWidth={8.2}
            strokeDasharray="4 7"
            strokeDashoffset="5"
            strokeLinecap="round"
            opacity={0.75}
          />
          {/* Cute pale tail tip */}
          <circle cx={tail.tipX} cy={tail.tipY} r={4.2} fill={palette.tailTip} />
        </g>

        {/* ---- Far Legs (behind body) ---- */}
        {curl < 0.7 && (
          <>
            <g transform={`translate(${blX.toFixed(1)}, ${blY.toFixed(1)}) rotate(${pose.backLeftLeg.rot.toFixed(1)})`}>
              <rect x={-5.5} y={-8} width={11} height={19} rx={5.5} fill={palette.body} stroke={palette.outline} strokeWidth={strokeW} />
              <ellipse cx={1.5} cy={10.5} rx={6.2} ry={4.1} fill={palette.paws} stroke={palette.outline} strokeWidth={2.2} />
            </g>
            <g transform={`translate(${flX.toFixed(1)}, ${flY.toFixed(1)}) rotate(${pose.frontLeftLeg.rot.toFixed(1)})`}>
              <rect x={-5.2} y={-8} width={10.4} height={19} rx={5.2} fill={palette.body} stroke={palette.outline} strokeWidth={strokeW} />
              <ellipse cx={1.5} cy={10.5} rx={6.0} ry={4.0} fill={palette.paws} stroke={palette.outline} strokeWidth={2.2} />
            </g>
          </>
        )}

        {/* ---- Main Chubby Body (interactive body hitbox!) ---- */}
        <g
          style={{ pointerEvents: 'auto', cursor: 'grab' }}
          onPointerDown={onBodyPointerDown}
          onDoubleClick={onDoubleClick}
          onContextMenu={onContextMenu}
          onPointerEnter={onPointerEnter}
          onPointerLeave={onPointerLeave}
        >
          <ellipse
            cx={0}
            cy={bodyCy}
            rx={bodyRx}
            ry={bodyRy}
            fill={palette.body}
            stroke={palette.outline}
            strokeWidth={strokeW}
          />
          {/* Soft cream belly */}
          <ellipse
            cx={2 - sit * 2}
            cy={bodyCy + bodyRy * 0.42}
            rx={bodyRx * 0.62}
            ry={bodyRy * 0.45}
            fill={palette.belly}
          />
          {/* Back tabby stripes / calico patch */}
          {palette.patch ? (
            <ellipse
              cx={-10}
              cy={bodyCy - bodyRy * 0.48}
              rx={11}
              ry={6.5}
              fill={palette.patch}
              opacity={0.92}
            />
          ) : null}
          <path
            d={`M -12 ${bodyCy - bodyRy + 3} Q -10 ${bodyCy - 5} -13 ${bodyCy + 2}`}
            fill="none"
            stroke={palette.stripes}
            strokeWidth={4.2}
            strokeLinecap="round"
            opacity={0.75}
          />
          <path
            d={`M -2 ${bodyCy - bodyRy + 2} Q 0 ${bodyCy - 6} -2 ${bodyCy + 1}`}
            fill="none"
            stroke={palette.stripes}
            strokeWidth={4.2}
            strokeLinecap="round"
            opacity={0.75}
          />
          <path
            d={`M 8 ${bodyCy - bodyRy + 4} Q 10 ${bodyCy - 5} 7 ${bodyCy + 1}`}
            fill="none"
            stroke={palette.stripes}
            strokeWidth={3.8}
            strokeLinecap="round"
            opacity={0.68}
          />
        </g>

        {/* ---- Near Legs (in front of body) ---- */}
        {curl < 0.7 && (
          <g
            style={{ pointerEvents: 'auto', cursor: 'grab' }}
            onPointerDown={onBodyPointerDown}
            onDoubleClick={onDoubleClick}
            onContextMenu={onContextMenu}
            onPointerEnter={onPointerEnter}
            onPointerLeave={onPointerLeave}
          >
            <g transform={`translate(${brX.toFixed(1)}, ${brY.toFixed(1)}) rotate(${pose.backRightLeg.rot.toFixed(1)})`}>
              <ellipse cx={-1} cy={-2} rx={8.5} ry={10} fill={palette.body} stroke={palette.outline} strokeWidth={strokeW} />
              <rect x={-5.2} y={-2} width={10.8} height={13} rx={5.2} fill={palette.body} stroke={palette.outline} strokeWidth={2.3} />
              <ellipse cx={1.8} cy={10.6} rx={6.4} ry={4.2} fill={palette.paws} stroke={palette.outline} strokeWidth={2.2} />
            </g>
            <g transform={`translate(${liftedPawX.toFixed(1)}, ${liftedPawY.toFixed(1)}) rotate(${liftedPawRot.toFixed(1)})`}>
              <rect x={-5.0} y={-8} width={10.2} height={19} rx={5.1} fill={palette.body} stroke={palette.outline} strokeWidth={strokeW} />
              <ellipse cx={1.6} cy={10.5} rx={6.0} ry={4.0} fill={palette.paws} stroke={palette.outline} strokeWidth={2.2} />
              {/* Tiny pink toe beans when paw lifted */}
              {pose.groomPawAmount > 0.35 && (
                <g opacity={Math.min(1, pose.groomPawAmount * 1.4)}>
                  <circle cx={2.2} cy={10.2} r={1.8} fill={palette.earInner} />
                  <circle cx={0.2} cy={8.6} r={0.95} fill={palette.earInner} />
                  <circle cx={2.4} cy={8.0} r={0.95} fill={palette.earInner} />
                  <circle cx={4.2} cy={8.8} r={0.95} fill={palette.earInner} />
                </g>
              )}
            </g>
          </g>
        )}

        {/* Tucked loaf paws when sleeping curled up */}
        {curl >= 0.7 && (
          <g>
            <ellipse cx={11} cy={-3} rx={7} ry={4.4} fill={palette.paws} stroke={palette.outline} strokeWidth={2.2} />
            <ellipse cx={2} cy={-1.5} rx={7} ry={4.4} fill={palette.paws} stroke={palette.outline} strokeWidth={2.2} />
          </g>
        )}

        {/* ---- Expressive Head (distinct head hitbox!) ---- */}
        <g
          transform={`translate(${headBaseX.toFixed(2)}, ${headBaseY.toFixed(2)}) rotate(${pose.headRot.toFixed(2)})`}
          style={{ pointerEvents: 'auto', cursor: 'pointer' }}
          onPointerDown={onHeadPointerDown}
          onDoubleClick={onDoubleClick}
          onContextMenu={onContextMenu}
          onPointerEnter={onPointerEnter}
          onPointerLeave={onPointerLeave}
        >
          {/* Left (back) Ear */}
          <g transform={`translate(-15, -14) rotate(${(-14 + pose.earLeftRot).toFixed(1)})`}>
            <path
              d="M -7 8 L -3 -16 Q 0 -20 4 -15 L 10 6 Z"
              fill={palette.earOuter}
              stroke={palette.outline}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
            <path d="M -3 4 L 0 -11 L 6 4 Z" fill={palette.earInner} opacity={0.9} />
          </g>

          {/* Right (front) Ear */}
          <g transform={`translate(11, -15) rotate(${(16 + pose.earRightRot).toFixed(1)})`}>
            <path
              d="M -9 7 L -2 -16 Q 1 -20 5 -15 L 10 8 Z"
              fill={palette.patch ?? palette.earOuter}
              stroke={palette.outline}
              strokeWidth={strokeW}
              strokeLinejoin="round"
            />
            <path d="M -5 4 L 1 -11 L 6 5 Z" fill={palette.earInner} opacity={0.9} />
          </g>

          {/* Head Shape (cute slightly wide chubby cheeks) */}
          <path
            d="M -25 2 C -26 -15 -14 -24 2 -24 C 18 -24 27 -13 27 2 C 27 16 16 23 1 23 C -15 23 -24 15 -25 2 Z"
            fill={palette.body}
            stroke={palette.outline}
            strokeWidth={strokeW}
            strokeLinejoin="round"
          />

          {/* Calico forehead patch */}
          {palette.patch && (
            <path
              d="M -19 -8 C -17 -20 -4 -23 5 -22 C 0 -12 -10 -7 -19 -8 Z"
              fill={palette.patch}
              opacity={0.92}
            />
          )}

          {/* Cream muzzle / cheeks */}
          <ellipse cx={6.5} cy={9.5} rx={12.5} ry={9.2} fill={palette.belly} opacity={0.95} />

          {/* Forehead Tabby Stripes ("M" mark!) */}
          <g stroke={palette.stripes} strokeWidth={3.1} strokeLinecap="round" opacity={0.82}>
            <line x1={1} y1={-21} x2={1.5} y2={-12} />
            <line x1={-6} y1={-19} x2={-4} y2={-12} />
            <line x1={8} y1={-19} x2={6.5} y2={-12} />
          </g>

          {/* Side cheek stripes */}
          <g stroke={palette.stripes} strokeWidth={2.4} strokeLinecap="round" opacity={0.55}>
            <line x1={-22} y1={2} x2={-16} y2={3.5} />
            <line x1={-21} y1={8} x2={-15} y2={8} />
          </g>

          {/* Rosy Blush Cheeks */}
          <ellipse cx={-7} cy={6.8} rx={4.6} ry={2.8} fill={palette.blush} opacity={pose.blush} />
          <ellipse cx={18.5} cy={6.8} rx={4.4} ry={2.6} fill={palette.blush} opacity={pose.blush} />

          {/* Eyes */}
          {renderEye(-3.5, -1.5, false)}
          {renderEye(14.5, -1.5, true)}

          {/* Little Triangle Pink Nose */}
          <path
            d="M 3.6 3.5 L 9.4 3.5 Q 6.5 7.4 3.6 3.5 Z"
            fill={palette.nose}
            stroke={palette.outline}
            strokeWidth={1.3}
            strokeLinejoin="round"
          />

          {/* Mouth */}
          {renderMouth()}

          {/* Cute Whiskers */}
          <g stroke={palette.outline} strokeWidth={1.4} strokeLinecap="round" opacity={0.7}>
            <line x1={-12} y1={5.5} x2={-27} y2={3.5} />
            <line x1={-12} y1={8.5} x2={-28} y2={9.2} />
            <line x1={21} y1={5.5} x2={34} y2={3.8} />
            <line x1={21} y1={8.5} x2={35} y2={9.5} />
          </g>
        </g>
      </g>
    </svg>
  );
};
