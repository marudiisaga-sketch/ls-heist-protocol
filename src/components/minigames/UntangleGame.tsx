import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Difficulty, MinigameProps } from '../../types/game';
import { sound } from '../../utils/sound';
import { TerminalShell } from './TerminalShell';

interface UntangleConfig {
  nodes: number;
  timeLimitMs: number;
}

const CONFIG: Record<Difficulty, UntangleConfig> = {
  easy: { nodes: 6, timeLimitMs: 35000 },
  normal: { nodes: 8, timeLimitMs: 32000 },
  hard: { nodes: 10, timeLimitMs: 30000 },
  expert: { nodes: 12, timeLimitMs: 28000 },
};

interface NodePt {
  x: number;
  y: number;
}

type Edge = [number, number];

const W = 540;
const H = 340;
const PAD = 34;

function ccw(a: NodePt, b: NodePt, c: NodePt): number {
  return (c.y - a.y) * (b.x - a.x) - (b.y - a.y) * (c.x - a.x);
}

function segmentsIntersect(a: NodePt, b: NodePt, c: NodePt, d: NodePt): boolean {
  const ab1 = ccw(a, b, c);
  const ab2 = ccw(a, b, d);
  const cd1 = ccw(c, d, a);
  const cd2 = ccw(c, d, b);
  return ab1 * ab2 < 0 && cd1 * cd2 < 0;
}

function countIntersections(nodes: NodePt[], edges: Edge[]): { total: number; crossingEdgeIdx: Set<number> } {
  const crossingEdgeIdx = new Set<number>();
  let total = 0;
  for (let i = 0; i < edges.length; i++) {
    const [u1, v1] = edges[i];
    for (let j = i + 1; j < edges.length; j++) {
      const [u2, v2] = edges[j];
      if (u1 === u2 || u1 === v2 || v1 === u2 || v1 === v2) continue;
      if (segmentsIntersect(nodes[u1], nodes[v1], nodes[u2], nodes[v2])) {
        total += 1;
        crossingEdgeIdx.add(i);
        crossingEdgeIdx.add(j);
      }
    }
  }
  return { total, crossingEdgeIdx };
}

function generateSolvableGraph(count: number): { nodes: NodePt[]; edges: Edge[] } {
  // Build a guaranteed planar graph: outer cycle + non-crossing chords
  const edges: Edge[] = [];
  for (let i = 0; i < count; i++) {
    edges.push([i, (i + 1) % count]);
  }
  // Add non-crossing chords (triangulate sequentially from node 0 & alternates)
  const chordCandidates: Edge[] = [];
  for (let i = 2; i < count - 1; i++) {
    chordCandidates.push([0, i]);
  }
  // Pick ~half of the valid chords so it is interesting without being too cluttered
  const chordCount = Math.max(2, Math.floor(count * 0.55));
  for (let i = 0; i < Math.min(chordCount, chordCandidates.length); i++) {
    edges.push(chordCandidates[i]);
  }

  // Place nodes randomly on a circle in scrambled order until tangled
  const cx = W / 2;
  const cy = H / 2;
  const rx = 195;
  const ry = 128;

  let nodes: NodePt[] = [];
  for (let attempt = 0; attempt < 25; attempt++) {
    const slots = Array.from({ length: count }, (_, i) => i).sort(() => Math.random() - 0.5);
    nodes = slots.map((slot) => {
      const angle = (slot / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.16;
      const jitterR = 0.85 + Math.random() * 0.18;
      return {
        x: Math.max(PAD, Math.min(W - PAD, cx + Math.cos(angle) * rx * jitterR)),
        y: Math.max(PAD, Math.min(H - PAD, cy + Math.sin(angle) * ry * jitterR)),
      };
    });
    if (countIntersections(nodes, edges).total >= Math.max(3, Math.floor(count / 2))) {
      break;
    }
  }
  return { nodes, edges };
}

export const UntangleGame: React.FC<MinigameProps> = ({ difficulty, contextLabel, onComplete }) => {
  const cfg = CONFIG[difficulty];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startTimeRef = useRef(performance.now());
  const finishedRef = useRef(false);

  const graphRef = useRef(generateSolvableGraph(cfg.nodes));
  const dragIdxRef = useRef<number | null>(null);

  const [crossings, setCrossings] = useState(
    () => countIntersections(graphRef.current.nodes, graphRef.current.edges).total
  );
  const [timeLeftMs, setTimeLeftMs] = useState(cfg.timeLimitMs);
  const [resultState, setResultState] = useState<'playing' | 'success' | 'fail'>('playing');
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const finishTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (finishTimerRef.current !== null) window.clearTimeout(finishTimerRef.current);
    };
  }, []);

  const finish = useCallback((success: boolean) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    setResultState(success ? 'success' : 'fail');
    if (success) sound.success();
    else sound.fail();
    const elapsed = performance.now() - startTimeRef.current;
    finishTimerRef.current = window.setTimeout(() => {
      onCompleteRef.current({ success, timeTakenMs: elapsed, mistakes: 0 });
    }, 650);
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { nodes, edges } = graphRef.current;
    const { total, crossingEdgeIdx } = countIntersections(nodes, edges);

    ctx.clearRect(0, 0, W, H);

    // Subtle blueprint grid
    ctx.strokeStyle = 'rgba(0, 229, 255, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 30) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 0; y <= H; y += 30) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Draw edges
    edges.forEach(([u, v], idx) => {
      const isCross = crossingEdgeIdx.has(idx);
      ctx.beginPath();
      ctx.moveTo(nodes[u].x, nodes[u].y);
      ctx.lineTo(nodes[v].x, nodes[v].y);
      ctx.lineWidth = isCross ? 2.5 : 3;
      ctx.strokeStyle = isCross ? 'rgba(255, 71, 87, 0.85)' : 'rgba(92, 230, 122, 0.9)';
      ctx.shadowColor = isCross ? '#ff4757' : '#5ce67a';
      ctx.shadowBlur = isCross ? 8 : 10;
      ctx.stroke();
      ctx.shadowBlur = 0;
    });

    // Draw nodes
    nodes.forEach((n, idx) => {
      const isDragged = dragIdxRef.current === idx;
      ctx.beginPath();
      ctx.arc(n.x, n.y, isDragged ? 14 : 11, 0, Math.PI * 2);
      ctx.fillStyle = isDragged ? '#00e5ff' : total === 0 ? '#5ce67a' : '#182433';
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = isDragged ? '#ffffff' : total === 0 ? '#ffffff' : '#00e5ff';
      ctx.stroke();

      ctx.fillStyle = isDragged || total === 0 ? '#061117' : '#e2e8f0';
      ctx.font = '700 10px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(idx + 1), n.x, n.y);
    });
  }, []);

  useEffect(() => {
    draw();
  }, [draw]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      if (finishedRef.current) return;
      const elapsed = performance.now() - startTimeRef.current;
      const rem = Math.max(0, cfg.timeLimitMs - elapsed);
      setTimeLeftMs(rem);
      if (rem <= 0) {
        finish(false);
      }
    }, 50);
    return () => window.clearInterval(interval);
  }, [cfg.timeLimitMs, finish]);

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (finishedRef.current) return;
    const pos = getPointerPos(e);
    const nodes = graphRef.current.nodes;
    let bestIdx: number | null = null;
    let bestDist = 24;
    nodes.forEach((n, i) => {
      const d = Math.hypot(n.x - pos.x, n.y - pos.y);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    });
    if (bestIdx !== null) {
      dragIdxRef.current = bestIdx;
      e.currentTarget.setPointerCapture(e.pointerId);
      sound.click();
      draw();
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragIdxRef.current === null || finishedRef.current) return;
    const pos = getPointerPos(e);
    const node = graphRef.current.nodes[dragIdxRef.current];
    node.x = Math.max(PAD, Math.min(W - PAD, pos.x));
    node.y = Math.max(PAD, Math.min(H - PAD, pos.y));
    const { total } = countIntersections(graphRef.current.nodes, graphRef.current.edges);
    setCrossings(total);
    draw();
  };

  const handlePointerUp = () => {
    if (dragIdxRef.current === null) return;
    dragIdxRef.current = null;
    const { total } = countIntersections(graphRef.current.nodes, graphRef.current.edges);
    setCrossings(total);
    draw();
    if (total === 0) {
      finish(true);
    }
  };

  return (
    <TerminalShell
      title="UNTANGLE // CIRCUIT BYPASS"
      jpTitle="配線交差解除パズル"
      difficulty={difficulty}
      contextLabel={contextLabel}
      timeRemainingMs={timeLeftMs}
      totalTimeMs={cfg.timeLimitMs}
      statusText={`残りの配線交差: ${crossings} 箇所（すべての線を緑にせよ）`}
      controlsHint="ノードをドラッグ移動"
      accent="#5ce67a"
      resultState={resultState}
    >
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          style={{
            width: '100%',
            maxWidth: W,
            height: 'auto',
            background: '#081018',
            border: '1px solid rgba(92, 230, 122, 0.25)',
            borderRadius: 4,
            touchAction: 'none',
            cursor: 'grab',
          }}
        />
      </div>
    </TerminalShell>
  );
};
