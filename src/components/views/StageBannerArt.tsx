import React from 'react';

interface StageBannerArtProps {
  stageId: string;
  accent: string;
}

export const StageBannerArt: React.FC<StageBannerArtProps> = ({ stageId, accent }) => {
  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: 92,
        borderRadius: 4,
        overflow: 'hidden',
        border: `1px solid ${accent}44`,
        background: '#080c12',
      }}
    >
      {stageId === 'house-robbery' && (
        <svg viewBox="0 0 360 92" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="sky1" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1b1426" />
              <stop offset="100%" stopColor="#2e1f27" />
            </linearGradient>
          </defs>
          <rect width="360" height="92" fill="url(#sky1)" />
          <circle cx="305" cy="24" r="14" fill="#fde68a" opacity="0.85" />
          {/* Hills & Palm Trees */}
          <path d="M0 92 L0 64 Q80 44 170 62 T360 55 L360 92 Z" fill="#141820" />
          {/* Vinewood Luxury Villa */}
          <rect x="95" y="42" width="130" height="38" fill="#1f2530" stroke="#5ce67a" strokeOpacity="0.45" />
          <polygon points="88,42 160,18 232,42" fill="#2c3545" />
          <rect x="112" y="52" width="24" height="16" fill="#f5b82e" opacity="0.75" />
          <rect x="148" y="52" width="28" height="16" fill="#f5b82e" opacity="0.55" />
          <rect x="190" y="50" width="18" height="30" fill="#10151c" />
          {/* Cash Bundle Badge */}
          <rect x="265" y="54" width="38" height="22" rx="2" fill="#5ce67a" />
          <rect x="279" y="54" width="10" height="22" fill="#f5b82e" />
        </svg>
      )}

      {stageId === 'jewelry-store' && (
        <svg viewBox="0 0 360 92" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="sky2" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#081a29" />
              <stop offset="100%" stopColor="#162d47" />
            </linearGradient>
          </defs>
          <rect width="360" height="92" fill="url(#sky2)" />
          {/* Boutique Windows */}
          <rect x="24" y="20" width="90" height="58" fill="#0d2236" stroke="#00e5ff" strokeOpacity="0.5" />
          <rect x="135" y="20" width="90" height="58" fill="#0d2236" stroke="#00e5ff" strokeOpacity="0.5" />
          <rect x="246" y="20" width="90" height="58" fill="#0d2236" stroke="#00e5ff" strokeOpacity="0.5" />
          {/* Sparkling Diamonds */}
          {[69, 180, 291].map((cx) => (
            <g key={cx}>
              <polygon points={`${cx},30 ${cx + 18},46 ${cx},66 ${cx - 18},46`} fill="#00e5ff" opacity="0.88" />
              <polygon points={`${cx},30 ${cx + 9},46 ${cx - 9},46`} fill="#e0f7fa" opacity="0.7" />
            </g>
          ))}
        </svg>
      )}

      {stageId === 'fleeca-bank' && (
        <svg viewBox="0 0 360 92" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
          <rect width="360" height="92" fill="#08191a" />
          {/* Classical Bank Pillars */}
          <rect x="40" y="14" width="280" height="10" fill="#1f3b3c" />
          {[65, 115, 165, 215, 265].map((x) => (
            <rect key={x} x={x} y="24" width="16" height="56" fill="#172d2f" stroke="#29b6f6" strokeOpacity="0.35" />
          ))}
          <rect x="30" y="78" width="300" height="10" fill="#234547" />
          {/* Circular Bank Vault Door */}
          <circle cx="180" cy="52" r="24" fill="#102024" stroke="#5ce67a" strokeWidth="3" />
          <circle cx="180" cy="52" r="7" fill="#5ce67a" />
          <line x1="164" y1="36" x2="196" y2="68" stroke="#5ce67a" strokeWidth="2.5" />
          <line x1="196" y1="36" x2="164" y2="68" stroke="#5ce67a" strokeWidth="2.5" />
        </svg>
      )}

      {stageId === 'paleto-bank' && (
        <svg viewBox="0 0 360 92" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
          <rect width="360" height="92" fill="#14171f" />
          {/* Mountain Silhouette */}
          <polygon points="0,92 65,24 140,92" fill="#1e2430" />
          <polygon points="210,92 290,18 360,92" fill="#1e2430" />
          {/* Fortress Bank */}
          <rect x="92" y="34" width="176" height="52" fill="#262c38" stroke="#f5b82e" strokeOpacity="0.6" />
          {/* Lights Out Security Grid */}
          {[0, 1, 2].map((r) =>
            [0, 1, 2].map((c) => (
              <rect
                key={`${r}-${c}`}
                x={152 + c * 20}
                y={42 + r * 13}
                width="14"
                height="9"
                rx="1"
                fill={(r + c) % 2 === 0 ? '#29b6f6' : '#0f172a'}
              />
            ))
          )}
          {/* Patrol Red/Blue Glow */}
          <circle cx="52" cy="72" r="10" fill="#ff4757" opacity="0.65" />
          <circle cx="308" cy="72" r="10" fill="#2979ff" opacity="0.65" />
        </svg>
      )}

      {stageId === 'oil-rig' && (
        <svg viewBox="0 0 360 92" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
          <rect width="360" height="92" fill="#09131d" />
          {/* Ocean Waves */}
          <rect x="0" y="70" width="360" height="22" fill="#0d2538" />
          {/* Rig Legs & Platform */}
          <rect x="92" y="48" width="16" height="44" fill="#334155" />
          <rect x="252" y="48" width="16" height="44" fill="#334155" />
          <rect x="64" y="36" width="232" height="14" fill="#475569" stroke="#ff6b35" strokeWidth="2" />
          {/* Derrick Tower */}
          <polygon points="158,36 180,6 202,36" fill="none" stroke="#ff6b35" strokeWidth="2.5" />
          <line x1="166" y1="24" x2="194" y2="24" stroke="#ff6b35" strokeWidth="2" />
          <circle cx="180" cy="8" r="4" fill="#ff4757" />
          {/* Helipad H */}
          <rect x="236" y="26" width="44" height="10" fill="#1e293b" stroke="#f5b82e" />
        </svg>
      )}

      {stageId === 'union-depository' && (
        <svg viewBox="0 0 360 92" width="100%" height="100%" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="goldGlow" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#1b1214" />
              <stop offset="50%" stopColor="#2e2112" />
              <stop offset="100%" stopColor="#1b1214" />
            </linearGradient>
          </defs>
          <rect width="360" height="92" fill="url(#goldGlow)" />
          {/* Downtown Towers */}
          <rect x="18" y="18" width="34" height="74" fill="#17171f" />
          <rect x="308" y="12" width="34" height="80" fill="#17171f" />
          {/* Massive Gold Vault Arch */}
          <path d="M96 92 L96 42 A84 42 0 0 1 264 42 L264 92 Z" fill="#1f1b15" stroke="#f5b82e" strokeWidth="2.5" />
          {/* Gold Bullion Pyramid */}
          {[0, 1, 2, 3].map((i) => (
            <rect key={`b-${i}`} x={122 + i * 30} y="68" width="26" height="12" rx="1" fill="#f5b82e" stroke="#fff3b0" />
          ))}
          {[0, 1, 2].map((i) => (
            <rect key={`m-${i}`} x={137 + i * 30} y="54" width="26" height="12" rx="1" fill="#ffca28" stroke="#fff3b0" />
          ))}
          {[0, 1].map((i) => (
            <rect key={`t-${i}`} x={152 + i * 30} y="40" width="26" height="12" rx="1" fill="#ffd54f" stroke="#fff8e1" />
          ))}
          {/* Red Laser Beams */}
          <line x1="70" y1="16" x2="290" y2="82" stroke="#ff4757" strokeWidth="1.5" opacity="0.7" />
          <line x1="290" y1="16" x2="70" y2="82" stroke="#ff4757" strokeWidth="1.5" opacity="0.7" />
        </svg>
      )}

      {/* GTA Film Grain / Vignette Overlay */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          background: 'linear-gradient(180deg, rgba(0,0,0,0.08) 0%, rgba(8,11,15,0.65) 100%)',
          pointerEvents: 'none',
        }}
      />
    </div>
  );
};
