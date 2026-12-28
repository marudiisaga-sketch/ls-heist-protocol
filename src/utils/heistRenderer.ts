import { StageConfig } from '../types/game';
import { GeneratedMaze, SecurityCamera } from './maze';

export interface RenderGuard {
  id: string;
  x: number;
  y: number;
  dirAngle: number;
  chasing: boolean;
}

export interface StageVisualTheme {
  bgVoid: string;
  floorLit: string;
  floorSeen: string;
  floorPattern: 'wood' | 'marble' | 'tile' | 'stone' | 'grate' | 'goldtile';
  wallLit: string;
  wallSeen: string;
  wallTrim: string;
  wallAccent: string;
  lootKind: 'cash' | 'gem' | 'data' | 'gold';
}

export const STAGE_THEMES: Record<string, StageVisualTheme> = {
  'house-robbery': {
    bgVoid: '#090706',
    floorLit: '#2b2018',
    floorSeen: '#1a130e',
    floorPattern: 'wood',
    wallLit: '#3a332e',
    wallSeen: '#221e1b',
    wallTrim: 'rgba(245, 210, 150, 0.35)',
    wallAccent: '#5ce67a',
    lootKind: 'cash',
  },
  'jewelry-store': {
    bgVoid: '#060a10',
    floorLit: '#182433',
    floorSeen: '#0e1620',
    floorPattern: 'marble',
    wallLit: '#253347',
    wallSeen: '#151e2b',
    wallTrim: 'rgba(0, 229, 255, 0.42)',
    wallAccent: '#00e5ff',
    lootKind: 'gem',
  },
  'fleeca-bank': {
    bgVoid: '#050c0b',
    floorLit: '#122423',
    floorSeen: '#0a1615',
    floorPattern: 'tile',
    wallLit: '#1e3533',
    wallSeen: '#11201f',
    wallTrim: 'rgba(92, 230, 122, 0.38)',
    wallAccent: '#29b6f6',
    lootKind: 'cash',
  },
  'paleto-bank': {
    bgVoid: '#08090c',
    floorLit: '#1e2128',
    floorSeen: '#12151a',
    floorPattern: 'stone',
    wallLit: '#313640',
    wallSeen: '#1d2128',
    wallTrim: 'rgba(245, 184, 46, 0.38)',
    wallAccent: '#f5b82e',
    lootKind: 'cash',
  },
  'oil-rig': {
    bgVoid: '#070a0e',
    floorLit: '#17202b',
    floorSeen: '#0e141c',
    floorPattern: 'grate',
    wallLit: '#2d2a24',
    wallSeen: '#1b1916',
    wallTrim: 'rgba(255, 107, 53, 0.48)',
    wallAccent: '#ff6b35',
    lootKind: 'data',
  },
  'union-depository': {
    bgVoid: '#090709',
    floorLit: '#1d1914',
    floorSeen: '#12100d',
    floorPattern: 'goldtile',
    wallLit: '#2d261d',
    wallSeen: '#1a1611',
    wallTrim: 'rgba(245, 184, 46, 0.5)',
    wallAccent: '#ff4757',
    lootKind: 'gold',
  },
};

export function getStageTheme(stageId: string): StageVisualTheme {
  return STAGE_THEMES[stageId] ?? STAGE_THEMES['fleeca-bank'];
}

function drawFloorTile(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  s: number,
  theme: StageVisualTheme,
  inVision: boolean
) {
  ctx.fillStyle = inVision ? theme.floorLit : theme.floorSeen;
  ctx.fillRect(px, py, s, s);

  ctx.save();
  if (theme.floorPattern === 'wood') {
    ctx.strokeStyle = inVision ? 'rgba(0,0,0,0.28)' : 'rgba(0,0,0,0.2)';
    ctx.lineWidth = 1;
    for (let i = 1; i <= 3; i++) {
      const ly = py + (s * i) / 4;
      ctx.beginPath();
      ctx.moveTo(px, ly);
      ctx.lineTo(px + s, ly);
      ctx.stroke();
    }
  } else if (theme.floorPattern === 'marble') {
    ctx.strokeStyle = inVision ? 'rgba(180, 235, 255, 0.14)' : 'rgba(180, 235, 255, 0.06)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 1, py + 1, s - 2, s - 2);
    ctx.beginPath();
    ctx.moveTo(px + s * 0.2, py + s * 0.8);
    ctx.lineTo(px + s * 0.8, py + s * 0.2);
    ctx.stroke();
  } else if (theme.floorPattern === 'grate') {
    ctx.strokeStyle = inVision ? 'rgba(255, 160, 80, 0.12)' : 'rgba(255, 160, 80, 0.05)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(px + (s * i) / 4, py);
      ctx.lineTo(px + (s * i) / 4, py + s);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(px, py + (s * i) / 4);
      ctx.lineTo(px + s, py + (s * i) / 4);
      ctx.stroke();
    }
  } else if (theme.floorPattern === 'goldtile') {
    ctx.strokeStyle = inVision ? 'rgba(245, 184, 46, 0.16)' : 'rgba(245, 184, 46, 0.07)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 1.5, py + 1.5, s - 3, s - 3);
  } else {
    ctx.strokeStyle = inVision ? 'rgba(255, 255, 255, 0.07)' : 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 1;
    ctx.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
  }
  ctx.restore();
}

function drawWallTile(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  s: number,
  theme: StageVisualTheme,
  inVision: boolean
) {
  ctx.fillStyle = inVision ? theme.wallLit : theme.wallSeen;
  ctx.fillRect(px, py, s, s);

  // Subtle top bevel for 2.5D architectural depth
  ctx.fillStyle = inVision ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.025)';
  ctx.fillRect(px + 1, py + 1, s - 2, Math.max(2, s * 0.16));

  // Oil rig industrial hazard hatching
  if (theme.floorPattern === 'grate' && inVision) {
    ctx.strokeStyle = 'rgba(255, 152, 0, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px + 3, py + s - 3);
    ctx.lineTo(px + s - 3, py + 3);
    ctx.stroke();
  }

  ctx.strokeStyle = inVision ? theme.wallTrim : 'rgba(148, 163, 184, 0.1)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
}

function drawLockedDoor(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  s: number,
  resolved: boolean,
  pulse: number
) {
  const cx = px + s / 2;
  const cy = py + s / 2;

  if (resolved) {
    // Open security frame
    ctx.strokeStyle = 'rgba(92, 230, 122, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(px + 3, py + 3, s - 6, s - 6);
    ctx.fillStyle = 'rgba(92, 230, 122, 0.2)';
    ctx.fillRect(px + 4, py + 4, 4, s - 8);
    ctx.fillRect(px + s - 8, py + 4, 4, s - 8);
    return;
  }

  // Heavy steel & laser barrier
  ctx.fillStyle = 'rgba(20, 14, 10, 0.88)';
  ctx.fillRect(px + 2, py + 2, s - 4, s - 4);

  // Horizontal steel bars
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 3; i++) {
    const by = py + (s * i) / 4;
    ctx.beginPath();
    ctx.moveTo(px + 4, by);
    ctx.lineTo(px + s - 4, by);
    ctx.stroke();
  }

  // Glowing laser lock frame
  ctx.strokeStyle = `rgba(245, 184, 46, ${0.7 + pulse * 0.3})`;
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 2.5, py + 2.5, s - 5, s - 5);

  // Padlock icon in center
  const pw = s * 0.34;
  const ph = s * 0.28;
  ctx.beginPath();
  ctx.arc(cx, cy - ph * 0.35, pw * 0.34, Math.PI, 0);
  ctx.strokeStyle = '#ffd54f';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#f5b82e';
  ctx.fillRect(cx - pw / 2, cy - ph * 0.25, pw, ph);
  ctx.fillStyle = '#0b0e11';
  ctx.beginPath();
  ctx.arc(cx, cy + ph * 0.2, Math.max(1.5, s * 0.05), 0, Math.PI * 2);
  ctx.fill();
}

function drawTerminal(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  s: number,
  resolved: boolean,
  pulse: number
) {
  const cx = px + s / 2;
  const cy = py + s / 2;
  const w = s * 0.68;
  const h = s * 0.56;

  // Console chassis
  ctx.fillStyle = '#0d1824';
  ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
  ctx.strokeStyle = resolved ? '#5ce67a' : '#00e5ff';
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - w / 2, cy - h / 2, w, h);

  // Glowing monitor screen
  ctx.fillStyle = resolved
    ? 'rgba(92, 230, 122, 0.35)'
    : `rgba(0, 229, 255, ${0.25 + pulse * 0.25})`;
  ctx.fillRect(cx - w * 0.38, cy - h * 0.34, w * 0.76, h * 0.44);

  // Code lines on screen
  ctx.fillStyle = resolved ? '#5ce67a' : '#80f0ff';
  ctx.fillRect(cx - w * 0.3, cy - h * 0.22, w * 0.42, 2);
  ctx.fillRect(cx - w * 0.3, cy - h * 0.06, w * 0.56, 2);

  // Status LED
  ctx.beginPath();
  ctx.arc(cx + w * 0.28, cy + h * 0.24, Math.max(2, s * 0.06), 0, Math.PI * 2);
  ctx.fillStyle = resolved ? '#5ce67a' : '#00e5ff';
  ctx.fill();
}

function drawLootItem(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  s: number,
  kind: StageVisualTheme['lootKind'],
  pulse: number
) {
  const cx = px + s / 2;
  const cy = py + s / 2;

  ctx.save();
  if (kind === 'gem') {
    // Sparkling Diamond
    const r = s * 0.28;
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = 10 + pulse * 6;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.9, cy - r * 0.15);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r * 0.9, cy - r * 0.15);
    ctx.closePath();
    ctx.fillStyle = '#40e8ff';
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Facet shine
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.5, cy - r * 0.15);
    ctx.lineTo(cx + r * 0.5, cy - r * 0.15);
    ctx.lineTo(cx, cy - r);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fill();
  } else if (kind === 'gold') {
    // Stacked Gold Bullion Bars
    const bw = s * 0.52;
    const bh = s * 0.22;
    ctx.shadowColor = '#f5b82e';
    ctx.shadowBlur = 10 + pulse * 6;
    ctx.fillStyle = '#d99a10';
    ctx.fillRect(cx - bw / 2, cy + 1, bw, bh);
    ctx.fillStyle = '#ffca28';
    ctx.fillRect(cx - bw * 0.42, cy - bh + 1, bw * 0.84, bh);
    ctx.strokeStyle = '#fff3b0';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - bw * 0.42, cy - bh + 1, bw * 0.84, bh);
  } else if (kind === 'data') {
    // Encrypted Data Drive
    const w = s * 0.44;
    const h = s * 0.52;
    ctx.shadowColor = '#ff6b35';
    ctx.shadowBlur = 10 + pulse * 5;
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
    ctx.strokeStyle = '#ff8a50';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(cx - w / 2, cy - h / 2, w, h);
    ctx.fillStyle = '#ff6b35';
    ctx.fillRect(cx - w * 0.3, cy - h * 0.25, w * 0.6, h * 0.2);
    ctx.fillStyle = '#5ce67a';
    ctx.fillRect(cx - w * 0.3, cy + h * 0.1, w * 0.35, 3);
  } else {
    // Banded Cash Stack ($)
    const w = s * 0.58;
    const h = s * 0.34;
    ctx.shadowColor = '#5ce67a';
    ctx.shadowBlur = 10 + pulse * 6;
    // Slight angled bill underneath
    ctx.fillStyle = '#25873e';
    ctx.fillRect(cx - w / 2 + 2, cy - h / 2 + 2, w, h);
    // Top crisp bill
    ctx.fillStyle = '#5ce67a';
    ctx.fillRect(cx - w / 2 - 1, cy - h / 2 - 1, w, h);
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(cx - w / 2 - 1, cy - h / 2 - 1, w, h);
    // Gold money strap
    ctx.fillStyle = '#f5b82e';
    ctx.fillRect(cx - w * 0.14, cy - h / 2 - 1, w * 0.26, h);
    ctx.fillStyle = '#081b0d';
    ctx.font = `900 ${Math.max(8, Math.floor(s * 0.22))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('$', cx - 0.5, cy);
  }
  ctx.restore();
}

function drawMainVault(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  s: number,
  breached: boolean,
  pulse: number
) {
  const cx = px + s / 2;
  const cy = py + s / 2;

  ctx.save();
  // Reinforced vault chamber plate
  ctx.fillStyle = breached ? 'rgba(92, 230, 122, 0.2)' : '#1c232d';
  ctx.fillRect(px + 2, py + 2, s - 4, s - 4);
  ctx.strokeStyle = breached ? '#5ce67a' : '#f5b82e';
  ctx.lineWidth = 2.4;
  ctx.shadowColor = breached ? '#5ce67a' : '#f5b82e';
  ctx.shadowBlur = breached ? 12 : 12 + pulse * 8;
  ctx.strokeRect(px + 2, py + 2, s - 4, s - 4);
  ctx.shadowBlur = 0;

  if (breached) {
    // Open vault glowing stash inside
    ctx.fillStyle = '#ffca28';
    ctx.fillRect(cx - s * 0.22, cy - s * 0.14, s * 0.44, s * 0.28);
    ctx.fillStyle = '#5ce67a';
    ctx.font = `900 ${Math.max(8, Math.floor(s * 0.22))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('OPEN', cx, cy + 0.5);
    ctx.restore();
    return;
  }

  // Heavy circular steel bank vault door
  const r = s * 0.34;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = '#334155';
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#f5b82e';
  ctx.stroke();

  // Vault wheel spokes
  ctx.strokeStyle = '#ffd54f';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72);
    ctx.stroke();
  }

  // Center lock hub
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.28, 0, Math.PI * 2);
  ctx.fillStyle = '#f5b82e';
  ctx.fill();
  ctx.restore();
}

function drawSecurityCamera(
  ctx: CanvasRenderingContext2D,
  cam: SecurityCamera,
  beamCells: Array<{ x: number; y: number }>,
  s: number,
  isStunned: boolean,
  nowMs: number
) {
  const cx = cam.x * s + s / 2;
  const cy = cam.y * s + s / 2;
  const [dx, dy] = cam.directions[cam.dirIndex % Math.max(1, cam.directions.length)] ?? [1, 0];
  const angle = Math.atan2(dy, dx);

  // Draw optical beam across scanned tiles
  if (!cam.disabled && beamCells.length > 0) {
    for (let i = 0; i < beamCells.length; i++) {
      const bc = beamCells[i];
      const alpha = (1 - i * 0.22) * (isStunned ? 0.16 : 0.28);
      ctx.fillStyle = isStunned ? `rgba(0, 229, 255, ${alpha})` : `rgba(255, 179, 0, ${alpha})`;
      ctx.fillRect(bc.x * s + 2, bc.y * s + 2, s - 4, s - 4);
      ctx.strokeStyle = isStunned ? 'rgba(0, 229, 255, 0.35)' : 'rgba(255, 196, 0, 0.5)';
      ctx.lineWidth = 1;
      ctx.strokeRect(bc.x * s + 2, bc.y * s + 2, s - 4, s - 4);
    }

    // Center scan beam cone
    const beamLen = beamCells.length * s + s * 0.35;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const grad = ctx.createLinearGradient(0, 0, beamLen, 0);
    if (isStunned) {
      grad.addColorStop(0, 'rgba(0, 229, 255, 0.45)');
      grad.addColorStop(1, 'rgba(0, 229, 255, 0.02)');
    } else {
      grad.addColorStop(0, 'rgba(255, 179, 0, 0.5)');
      grad.addColorStop(1, 'rgba(255, 71, 87, 0.04)');
    }
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(beamLen, -s * 0.42);
    ctx.lineTo(beamLen, s * 0.42);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  }

  // Camera body sprite rotated along viewing angle
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  // Mount base
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.18, 0, Math.PI * 2);
  ctx.fillStyle = '#1e293b';
  ctx.fill();
  ctx.strokeStyle = cam.disabled ? '#475569' : '#94a3b8';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Camera housing + lens hood
  const bw = s * 0.36;
  const bh = s * 0.24;
  ctx.fillStyle = cam.disabled ? '#334155' : isStunned ? '#0288d1' : '#e2e8f0';
  ctx.fillRect(-bw * 0.3, -bh / 2, bw, bh);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(bw * 0.55, -bh * 0.38, s * 0.1, bh * 0.76);

  // Blinking REC LED
  const recOn = !cam.disabled && !isStunned && Math.floor(nowMs / 420) % 2 === 0;
  ctx.beginPath();
  ctx.arc(0, 0, Math.max(2, s * 0.065), 0, Math.PI * 2);
  ctx.fillStyle = cam.disabled ? '#475569' : isStunned ? '#00e5ff' : recOn ? '#ff1744' : '#7f1d1d';
  ctx.fill();
  ctx.restore();

  if (cam.disabled) {
    ctx.strokeStyle = '#ff4757';
    ctx.lineWidth = 2;
    const d = s * 0.16;
    ctx.beginPath();
    ctx.moveTo(cx - d, cy - d);
    ctx.lineTo(cx + d, cy + d);
    ctx.moveTo(cx + d, cy - d);
    ctx.lineTo(cx - d, cy + d);
    ctx.stroke();
  }
}

function drawGuardCharacter(
  ctx: CanvasRenderingContext2D,
  g: RenderGuard,
  s: number,
  isStunned: boolean,
  nowMs: number
) {
  const gx = g.x * s + s / 2;
  const gy = g.y * s + s / 2;
  const bob = isStunned ? 0 : Math.sin(nowMs / 180 + g.x * 2) * 1.4;

  // Flashlight / Vision Cone
  if (!isStunned) {
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(g.dirAngle);
    const coneLen = s * 1.35;
    const grad = ctx.createLinearGradient(0, 0, coneLen, 0);
    grad.addColorStop(0, g.chasing ? 'rgba(255, 23, 68, 0.45)' : 'rgba(255, 71, 87, 0.28)');
    grad.addColorStop(1, 'rgba(255, 71, 87, 0)');
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, coneLen, -0.52, 0.52);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(gx, gy + bob);
  ctx.rotate(g.dirAngle);

  // Drop shadow
  ctx.beginPath();
  ctx.ellipse(0, 2, s * 0.32, s * 0.28, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.fill();

  // Security Uniform Shoulders (LSPD Navy Blue)
  ctx.beginPath();
  ctx.ellipse(-s * 0.04, 0, s * 0.22, s * 0.34, 0, 0, Math.PI * 2);
  ctx.fillStyle = isStunned ? '#0288d1' : '#1e3a8a';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = isStunned ? '#80d8ff' : '#93c5fd';
  ctx.stroke();

  // Flashlight held in right hand
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(s * 0.1, s * 0.14, s * 0.2, s * 0.09);

  // Guard Cap (Peak facing forward)
  ctx.beginPath();
  ctx.arc(s * 0.02, 0, s * 0.2, 0, Math.PI * 2);
  ctx.fillStyle = isStunned ? '#00e5ff' : '#172554';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Cap visor
  ctx.fillStyle = '#090d16';
  ctx.fillRect(s * 0.14, -s * 0.14, s * 0.12, s * 0.28);

  // Gold Police Badge on cap
  ctx.beginPath();
  ctx.arc(s * 0.1, 0, Math.max(1.8, s * 0.055), 0, Math.PI * 2);
  ctx.fillStyle = '#f5b82e';
  ctx.fill();

  ctx.restore();

  // Alert "!" mark when chasing
  if (!isStunned && g.chasing) {
    ctx.fillStyle = '#ff1744';
    ctx.font = `900 ${Math.max(12, Math.floor(s * 0.42))}px "Bebas Neue", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('!', gx, gy - s * 0.48);
  }

  // EMP Electric Sparks when stunned
  if (isStunned) {
    ctx.strokeStyle = '#00e5ff';
    ctx.lineWidth = 1.8;
    const phase = (nowMs / 90) % (Math.PI * 2);
    ctx.beginPath();
    ctx.arc(gx, gy, s * 0.4, phase, phase + 1.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(gx, gy, s * 0.4, phase + Math.PI, phase + Math.PI + 1.4);
    ctx.stroke();
  }
}

function drawRobberCharacter(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  dir: number,
  s: number,
  vaultBreached: boolean,
  hasLoot: boolean,
  nowMs: number
) {
  const cx = px * s + s / 2;
  const cy = py * s + s / 2;
  const pulse = (Math.sin(nowMs / 240) + 1) / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(dir);

  // Subtle tactical flashlight cone ahead of robber
  const lightLen = s * 1.8;
  const grad = ctx.createLinearGradient(0, 0, lightLen, 0);
  grad.addColorStop(0, 'rgba(220, 245, 255, 0.22)');
  grad.addColorStop(1, 'rgba(220, 245, 255, 0)');
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, lightLen, -0.48, 0.48);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Shadow
  ctx.beginPath();
  ctx.ellipse(0, 2, s * 0.34, s * 0.3, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fill();

  // Heist Duffel Bag on Back (swells & glows green/gold once carrying loot or vault cash!)
  const bagScale = vaultBreached ? 1.25 : hasLoot ? 1.08 : 0.9;
  ctx.beginPath();
  ctx.roundRect(-s * 0.34 * bagScale, -s * 0.22 * bagScale, s * 0.22 * bagScale, s * 0.44 * bagScale, 3);
  ctx.fillStyle = vaultBreached ? '#166534' : '#27272a';
  ctx.fill();
  ctx.strokeStyle = vaultBreached ? `rgba(92, 230, 122, ${0.7 + pulse * 0.3})` : '#52525b';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Robber Jacket Shoulders (Sleek Black Heist Suit)
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.22, s * 0.34, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#111827';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = vaultBreached ? '#5ce67a' : '#f5b82e';
  ctx.stroke();

  // Ski Mask / Balaclava Head
  ctx.beginPath();
  ctx.arc(s * 0.04, 0, s * 0.2, 0, Math.PI * 2);
  ctx.fillStyle = '#090d12';
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Tactical Night-Vision / Visor Goggles (glowing cyan)
  ctx.fillStyle = '#00e5ff';
  ctx.shadowColor = '#00e5ff';
  ctx.shadowBlur = 8;
  ctx.fillRect(s * 0.14, -s * 0.12, s * 0.1, s * 0.24);
  ctx.shadowBlur = 0;

  ctx.restore();
}

export interface RenderHeistParams {
  ctx: CanvasRenderingContext2D;
  canvasSize: number;
  stage: StageConfig;
  maze: GeneratedMaze;
  player: { x: number; y: number; dir: number };
  explored: Set<string>;
  radarRevealed: boolean;
  guards: RenderGuard[];
  cameras: SecurityCamera[];
  empStunLeft: number;
  vaultBreached: boolean;
  hasLoot: boolean;
  visionRadius: number;
  radarRadius: number;
  getCameraBeam: (cam: SecurityCamera) => Array<{ x: number; y: number }>;
  nowMs: number;
}

export function renderHeistCanvas(params: RenderHeistParams): void {
  const {
    ctx,
    canvasSize,
    stage,
    maze,
    player,
    explored,
    radarRevealed,
    guards,
    cameras,
    empStunLeft,
    vaultBreached,
    hasLoot,
    visionRadius,
    radarRadius,
    getCameraBeam,
    nowMs,
  } = params;

  const theme = getStageTheme(stage.id);
  const cellPx = canvasSize / maze.size;
  const pulse = (Math.sin(nowMs / 320) + 1) / 2;

  ctx.clearRect(0, 0, canvasSize, canvasSize);
  ctx.fillStyle = theme.bgVoid;
  ctx.fillRect(0, 0, canvasSize, canvasSize);

  // 1. Floor & Walls
  for (let y = 0; y < maze.size; y++) {
    for (let x = 0; x < maze.size; x++) {
      const k = `${x},${y}`;
      const dist = Math.hypot(x - player.x, y - player.y);
      const inVision = dist <= visionRadius;
      const seen = radarRevealed || explored.has(k);
      const px = x * cellPx;
      const py = y * cellPx;

      if (!seen) {
        ctx.fillStyle = theme.bgVoid;
        ctx.fillRect(px, py, cellPx, cellPx);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
        ctx.strokeRect(px, py, cellPx, cellPx);
        continue;
      }

      if (maze.grid[y][x] === 'wall') {
        drawWallTile(ctx, px, py, cellPx, theme, inVision);
      } else {
        drawFloorTile(ctx, px, py, cellPx, theme, inVision);
      }
    }
  }

  // 2. Entry / Escape Extraction Marker (GTA Mission Ring!)
  {
    const ex = maze.start.x * cellPx;
    const ey = maze.start.y * cellPx;
    const cx = ex + cellPx / 2;
    const cy = ey + cellPx / 2;
    const ringColor = vaultBreached ? '#5ce67a' : '#00e5ff';

    ctx.fillStyle = vaultBreached
      ? `rgba(92, 230, 122, ${0.18 + pulse * 0.22})`
      : 'rgba(0, 229, 255, 0.14)';
    ctx.beginPath();
    ctx.arc(cx, cy, cellPx * (0.36 + (vaultBreached ? pulse * 0.08 : 0)), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = ringColor;
    ctx.font = `800 ${Math.max(8, Math.floor(cellPx * 0.22))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(vaultBreached ? 'EXIT' : 'IN', cx, cy);
  }

  // 3. Doors, Terminals, Loot & Main Vault
  for (const ent of maze.entities) {
    const k = `${ent.x},${ent.y}`;
    if (!radarRevealed && !explored.has(k)) continue;
    const px = ent.x * cellPx;
    const py = ent.y * cellPx;

    if (ent.type === 'door') {
      drawLockedDoor(ctx, px, py, cellPx, ent.resolved, pulse);
    } else if (ent.type === 'terminal') {
      drawTerminal(ctx, px, py, cellPx, ent.resolved, pulse);
    } else if (ent.type === 'loot' && !ent.resolved) {
      drawLootItem(ctx, px, py, cellPx, theme.lootKind, pulse);
    } else if (ent.type === 'vault') {
      drawMainVault(ctx, px, py, cellPx, ent.resolved, pulse);
    }
  }

  // 4. Security Cameras + Optical Beams
  const isStunned = empStunLeft > 0;
  for (const cam of cameras) {
    const dist = Math.hypot(cam.x - player.x, cam.y - player.y);
    if (!radarRevealed && dist > radarRadius && !explored.has(`${cam.x},${cam.y}`)) continue;
    drawSecurityCamera(ctx, cam, getCameraBeam(cam), cellPx, isStunned, nowMs);
  }

  // 5. Patrol Guards
  for (const g of guards) {
    const dist = Math.hypot(g.x - player.x, g.y - player.y);
    if (!radarRevealed && dist > radarRadius && !explored.has(`${g.x},${g.y}`)) continue;
    drawGuardCharacter(ctx, g, cellPx, isStunned, nowMs);
  }

  // 6. Robber Character (Player)
  drawRobberCharacter(ctx, player.x, player.y, player.dir, cellPx, vaultBreached, hasLoot, nowMs);
}
