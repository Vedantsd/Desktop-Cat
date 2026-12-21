import React from 'react';
import {
  ButterflyProp,
  FoodBowlProp,
  Particle,
  YarnProp,
} from '../core/simulation/catEngine';

interface ScenePropsViewProps {
  height: number;
  particles: Particle[];
  butterfly: ButterflyProp;
  yarn: YarnProp;
  foodBowl: FoodBowlProp;
}

export const ScenePropsView: React.FC<ScenePropsViewProps> = ({
  height,
  particles,
  butterfly,
  yarn,
  foodBowl,
}) => {
  return (
    <svg
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        overflow: 'visible',
      }}
    >
      {/* ---- Yarn Ball + Trailing String ---- */}
      {yarn.active && (
        <g>
          {yarn.trail.length > 1 && (
            <polyline
              fill="none"
              stroke={yarn.color}
              strokeWidth={2.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity={0.75}
              points={yarn.trail
                .map((p, i) => `${p.x.toFixed(1)},${(height - p.y + Math.sin(i) * 2).toFixed(1)}`)
                .join(' ')}
            />
          )}
          <g
            transform={`translate(${yarn.x.toFixed(1)}, ${(height - yarn.y - 14).toFixed(1)}) rotate(${yarn.rotation.toFixed(1)})`}
          >
            <ellipse cx={0} cy={14} rx={12} ry={3.5} fill="#2A1F18" opacity={0.18} />
            <circle cx={0} cy={0} r={14} fill={yarn.color} stroke="#4A2E2B" strokeWidth={2.2} />
            <path d="M -11 -4 Q 0 -10 12 -2" fill="none" stroke="#FFFFFF" strokeWidth={1.8} opacity={0.45} />
            <path d="M -12 4 Q 0 -2 11 6" fill="none" stroke="#4A2E2B" strokeWidth={1.5} opacity={0.35} />
            <path d="M -6 -12 Q 2 0 -4 12" fill="none" stroke="#4A2E2B" strokeWidth={1.5} opacity={0.35} />
            <path d="M 4 -12 Q -3 2 6 11" fill="none" stroke="#FFFFFF" strokeWidth={1.5} opacity={0.4} />
          </g>
        </g>
      )}

      {/* ---- Cozy Food Bowl ---- */}
      {foodBowl.active && (
        <g transform={`translate(${foodBowl.x.toFixed(1)}, ${(height - 4).toFixed(1)})`}>
          <ellipse cx={0} cy={1} rx={26} ry={5} fill="#2A1F18" opacity={0.2} />
          {/* Kibble pile shrinking with bitesLeft */}
          {foodBowl.bitesLeft > 0 && (
            <g>
              {Array.from({ length: foodBowl.bitesLeft * 3 }).map((_, idx) => {
                const angle = (idx / Math.max(1, foodBowl.bitesLeft * 3)) * Math.PI * 2;
                const rx = 4 + (idx % 3) * 4.5;
                const cx = Math.cos(angle) * rx;
                const cy = -14 - (idx % 2) * 3.5 - (foodBowl.bitesLeft > 3 ? 2 : 0);
                return (
                  <circle
                    key={idx}
                    cx={cx}
                    cy={cy}
                    r={3.2}
                    fill={idx % 2 === 0 ? '#A0623A' : '#854B27'}
                    stroke="#5B3A29"
                    strokeWidth={0.9}
                  />
                );
              })}
            </g>
          )}
          {/* Ceramic bowl body */}
          <path
            d="M -23 -14 L -18 -2 Q 0 3 18 -2 L 23 -14 Z"
            fill="#F9A8A0"
            stroke="#5B3A29"
            strokeWidth={2.2}
            strokeLinejoin="round"
          />
          {/* Rim */}
          <ellipse cx={0} cy={-14} rx={23} ry={5.5} fill="#FFD5CE" stroke="#5B3A29" strokeWidth={2.2} />
          {/* Tiny fish icon on bowl */}
          <path d="M -5 -7 Q 0 -10 5 -7 Q 0 -4 -5 -7 M 4 -7 L 8 -9.5 L 8 -4.5 Z" fill="#FFF8F0" opacity={0.9} />
        </g>
      )}

      {/* ---- Fluttering Butterfly ---- */}
      {butterfly.active && (
        <g
          transform={`translate(${butterfly.x.toFixed(1)}, ${(height - butterfly.y).toFixed(1)}) rotate(${Math.sin(butterfly.wingPhase * 0.25) * 14})`}
        >
          {(() => {
            const flap = 0.28 + Math.abs(Math.sin(butterfly.wingPhase)) * 0.72;
            return (
              <g>
                {/* Left wing */}
                <g transform={`scale(${flap.toFixed(2)}, 1)`}>
                  <ellipse cx={-9} cy={-5} rx={10} ry={7} fill={butterfly.color} stroke="#3B2B47" strokeWidth={1.6} transform="rotate(-20 -9 -5)" />
                  <ellipse cx={-7} cy={4} rx={6.5} ry={5} fill={butterfly.color} stroke="#3B2B47" strokeWidth={1.5} opacity={0.92} />
                  <circle cx={-10} cy={-5} r={2.3} fill="#FFFFFF" opacity={0.65} />
                </g>
                {/* Right wing */}
                <g transform={`scale(${flap.toFixed(2)}, 1)`}>
                  <ellipse cx={9} cy={-5} rx={10} ry={7} fill={butterfly.color} stroke="#3B2B47" strokeWidth={1.6} transform="rotate(20 9 -5)" />
                  <ellipse cx={7} cy={4} rx={6.5} ry={5} fill={butterfly.color} stroke="#3B2B47" strokeWidth={1.5} opacity={0.92} />
                  <circle cx={10} cy={-5} r={2.3} fill="#FFFFFF" opacity={0.65} />
                </g>
                {/* Body & antennae */}
                <ellipse cx={0} cy={0} rx={2.2} ry={8} fill="#3B2B47" />
                <path d="M -1 -7 Q -5 -13 -8 -14 M 1 -7 Q 5 -13 8 -14" fill="none" stroke="#3B2B47" strokeWidth={1.2} strokeLinecap="round" />
              </g>
            );
          })()}
        </g>
      )}

      {/* ---- Floating Particles ---- */}
      {particles.map((pt) => {
        const progress = 1 - pt.life / pt.maxLife;
        const opacity = progress < 0.2 ? progress / 0.2 : Math.max(0, 1 - (progress - 0.2) / 0.8);
        const py = height - pt.y;
        const s = pt.scale * (pt.type === 'dust' ? 0.6 + progress * 0.9 : 0.85 + Math.sin(progress * Math.PI) * 0.25);

        return (
          <g
            key={pt.id}
            transform={`translate(${pt.x.toFixed(1)}, ${py.toFixed(1)}) scale(${s.toFixed(2)})`}
            opacity={opacity}
          >
            {pt.type === 'heart' && (
              <path
                d="M 0 5 C -11 -2 -11 -11 -4 -11 C -1 -11 0 -8 0 -7 C 0 -8 1 -11 4 -11 C 11 -11 11 -2 0 5 Z"
                fill="#F46B82"
                stroke="#6A2E38"
                strokeWidth={1.2}
              />
            )}
            {pt.type === 'zzz' && (
              <text
                x={0}
                y={0}
                textAnchor="middle"
                fontFamily="system-ui, -apple-system, sans-serif"
                fontWeight={800}
                fontSize={16}
                fill="#6C85C9"
                stroke="#FFFFFF"
                strokeWidth={3}
                paintOrder="stroke"
              >
                Z
              </text>
            )}
            {pt.type === 'sparkle' && (
              <path
                d="M 0 -9 L 2.2 -2.2 L 9 0 L 2.2 2.2 L 0 9 L -2.2 2.2 L -9 0 L -2.2 -2.2 Z"
                fill="#FCD34D"
                stroke="#925E12"
                strokeWidth={0.9}
              />
            )}
            {pt.type === 'note' && (
              <g fill="#E8799B" stroke="#6A2E38" strokeWidth={0.8}>
                <ellipse cx={-3} cy={3} rx={3.5} ry={2.6} transform="rotate(-20 -3 3)" />
                <line x1={0} y1={2} x2={0} y2={-9} stroke="#6A2E38" strokeWidth={2} strokeLinecap="round" />
                <path d="M 0 -9 Q 7 -7 6 -2" fill="none" stroke="#6A2E38" strokeWidth={2} strokeLinecap="round" />
              </g>
            )}
            {pt.type === 'dust' && (
              <circle cx={0} cy={0} r={7} fill="#E9E0D6" stroke="#B6A89A" strokeWidth={0.8} />
            )}
            {pt.type === 'crumb' && (
              <circle cx={0} cy={0} r={2.8} fill="#9A5C34" />
            )}
            {pt.type === 'question' && (
              <text
                x={0}
                y={0}
                textAnchor="middle"
                fontFamily="system-ui, -apple-system, sans-serif"
                fontWeight={900}
                fontSize={19}
                fill="#4F7CAC"
                stroke="#FFFFFF"
                strokeWidth={3.5}
                paintOrder="stroke"
              >
                ?
              </text>
            )}
            {pt.type === 'exclaim' && (
              <text
                x={0}
                y={0}
                textAnchor="middle"
                fontFamily="system-ui, -apple-system, sans-serif"
                fontWeight={900}
                fontSize={19}
                fill="#E86F51"
                stroke="#FFFFFF"
                strokeWidth={3.5}
                paintOrder="stroke"
              >
                !
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
};
