import type { ReactNode } from "react";
import { cellName, isBridged, laserActive, tick } from "../game/engine.ts";
import type { Cell, Dir, Level, TurnState } from "../game/types.ts";

const W = 64;
const H = 32;
const Z = 34;
const BACK_WALL = 0.95;
const FRONT_WALL = 0.2;
const BASE = 0.55;

type Pt = [number, number];

function p(gx: number, gy: number, z = 0): Pt {
  return [(gx - gy) * (W / 2), (gx + gy) * (H / 2) - z * Z];
}

function pts(list: Pt[]): string {
  return list.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
}

function diamond(x: number, y: number, z: number, inset = 0): string {
  return pts([p(x + inset, y + inset, z), p(x + 1 - inset, y + inset, z), p(x + 1 - inset, y + 1 - inset, z), p(x + inset, y + 1 - inset, z)]);
}

function center(x: number, y: number, z = 0): Pt {
  return p(x + 0.5, y + 0.5, z);
}

function hash(x: number, y: number): number {
  return ((x * 73856093) ^ (y * 19349663)) >>> 0;
}

function Block({
  x,
  y,
  inset = 0,
  h,
  top,
  left,
  right,
  stroke = "#0a0f0e",
  hideLeft,
  hideRight,
  children,
}: {
  x: number;
  y: number;
  inset?: number;
  h: number;
  top: string;
  left: string;
  right: string;
  stroke?: string;
  hideLeft?: boolean;
  hideRight?: boolean;
  children?: ReactNode;
}) {
  const a = inset;
  const b = 1 - inset;
  return (
    <g>
      {!hideLeft && (
        <polygon points={pts([p(x + a, y + b), p(x + b, y + b), p(x + b, y + b, h), p(x + a, y + b, h)])} fill={left} stroke={stroke} strokeWidth={1} />
      )}
      {!hideRight && (
        <polygon points={pts([p(x + b, y + a), p(x + b, y + b), p(x + b, y + b, h), p(x + b, y + a, h)])} fill={right} stroke={stroke} strokeWidth={1} />
      )}
      <polygon points={diamond(x, y, h, inset)} fill={top} stroke={stroke} strokeWidth={1} />
      {children}
    </g>
  );
}

function along(inset: number, u: number): number {
  return inset + (1 - 2 * inset) * u;
}

function faceLeft(x: number, y: number, inset: number, z0: number, z1: number, u0: number, u1: number): string {
  const fy = y + 1 - inset;
  return pts([p(x + along(inset, u0), fy, z0), p(x + along(inset, u1), fy, z0), p(x + along(inset, u1), fy, z1), p(x + along(inset, u0), fy, z1)]);
}

function faceRight(x: number, y: number, inset: number, z0: number, z1: number, u0: number, u1: number): string {
  const fx = x + 1 - inset;
  return pts([p(fx, y + along(inset, u0), z0), p(fx, y + along(inset, u1), z0), p(fx, y + along(inset, u1), z1), p(fx, y + along(inset, u0), z1)]);
}

function leftLine(x: number, y: number, inset: number, z: number, u0: number, u1: number): string {
  const fy = y + 1 - inset;
  return pts([p(x + along(inset, u0), fy, z), p(x + along(inset, u1), fy, z)]);
}

function Partition({ x, y, joins }: { x: number; y: number; joins: { n: boolean; e: boolean; s: boolean; w: boolean } }) {
  const h = 0.72;
  const x0 = x + (joins.w ? 0 : 0.18);
  const x1 = x + (joins.e ? 1 : 0.82);
  const y0 = y + (joins.n ? 0 : 0.18);
  const y1 = y + (joins.s ? 1 : 0.82);
  const edge = "#7ef0ff";
  return (
    <g>
      <polygon points={pts([p(x0, y1), p(x1, y1), p(x1, y1, h), p(x0, y1, h)])} fill="url(#wallFace)" stroke="#0a0f0e" />
      <polygon points={pts([p(x1, y0), p(x1, y1), p(x1, y1, h), p(x1, y0, h)])} fill="#1d2826" stroke="#0a0f0e" />
      <polygon points={pts([p(x0, y0, h), p(x1, y0, h), p(x1, y1, h), p(x0, y1, h)])} fill="#2f3f3d" />
      {!joins.s && <polyline points={pts([p(x0, y1, h), p(x1, y1, h)])} stroke={edge} strokeWidth={2} filter="url(#soft)" />}
      {!joins.e && <polyline points={pts([p(x1, y0, h), p(x1, y1, h)])} stroke={edge} strokeWidth={2} filter="url(#soft)" />}
      {!joins.n && <polyline points={pts([p(x0, y0, h), p(x1, y0, h)])} stroke={edge} strokeOpacity={0.6} strokeWidth={1.5} />}
      {!joins.w && <polyline points={pts([p(x0, y0, h), p(x0, y1, h)])} stroke={edge} strokeOpacity={0.6} strokeWidth={1.5} />}
      {hash(x, y) % 2 === 0 && (
        <polygon points={pts([p(x0 + (x1 - x0) * 0.25, y1, 0.22), p(x0 + (x1 - x0) * 0.75, y1, 0.22), p(x0 + (x1 - x0) * 0.75, y1, 0.5), p(x0 + (x1 - x0) * 0.25, y1, 0.5)])} fill="#0c2a17" stroke="#3dff6e" strokeOpacity={0.7} />
      )}
    </g>
  );
}

function Prop({ x, y }: { x: number; y: number }) {
  const kind = hash(x, y) % 3;
  if (kind === 0) {
    const i = 0.1;
    const h = 0.5;
    return (
      <Block x={x} y={y} inset={i} h={h} top="#2b3634" left="#1a2221" right="#222c2b">
        <polygon points={diamond(x, y, h, 0.24)} fill="#0c2a17" stroke="#3dff6e" strokeWidth={1} filter="url(#soft)" />
        <polygon points={faceLeft(x, y, i, 0.1, 0.4, 0.15, 0.85)} fill="#0e3a1d" stroke="#3dff6e" strokeOpacity={0.7} />
        <polyline points={leftLine(x, y, i, 0.32, 0.25, 0.7)} stroke="#7dff9e" strokeWidth={1.2} />
        <polyline points={leftLine(x, y, i, 0.24, 0.25, 0.6)} stroke="#7dff9e" strokeWidth={1.2} />
        <polyline points={leftLine(x, y, i, 0.16, 0.25, 0.65)} stroke="#7dff9e" strokeWidth={1.2} />
        <polygon points={faceRight(x, y, i, 0.12, 0.38, 0.6, 0.85)} fill="#101615" stroke="#3a4a48" />
      </Block>
    );
  }
  if (kind === 1) {
    const i = 0.14;
    const h = 0.46;
    const lx = along(i, 1);
    return (
      <Block x={x} y={y} inset={i} h={h} top="#5d665f" left="#3a413c" right="#474f49">
        <polyline points={pts([p(x + i, y + lx, 0.04), p(x + lx, y + lx, h - 0.04)])} stroke="#262c28" strokeWidth={1.5} />
        <polyline points={pts([p(x + lx, y + lx, 0.04), p(x + i, y + lx, h - 0.04)])} stroke="#262c28" strokeWidth={1.5} />
        <polyline points={pts([p(x + lx, y + i, 0.04), p(x + lx, y + lx, h - 0.04)])} stroke="#2e3430" strokeWidth={1.5} />
        <polyline points={pts([p(x + lx, y + lx, 0.04), p(x + lx, y + i, h - 0.04)])} stroke="#2e3430" strokeWidth={1.5} />
      </Block>
    );
  }
  const i = 0.16;
  const h = 0.82;
  return (
    <Block x={x} y={y} inset={i} h={h} top="#2e3a3e" left="#182024" right="#1f292d">
      {[0.2, 0.36, 0.52, 0.68].map((z, n) => {
        const dot = p(x + along(i, 0.15), y + 1 - i, z + 0.05);
        return (
          <g key={z}>
            <polyline points={leftLine(x, y, i, z, 0.1, 0.9)} stroke="#0b1012" strokeWidth={2} />
            <circle cx={dot[0]} cy={dot[1]} r={1.6} fill={n % 3 === 1 ? "#ffb020" : "#3dff6e"} filter="url(#soft)" />
          </g>
        );
      })}
    </Block>
  );
}

function Robot({ dir, ghost = false }: { dir: Dir; ghost?: boolean }) {
  const front = dir === "S" || dir === "E";
  const shift = dir === "E" || dir === "N" ? 3 : -3;
  const line = ghost ? "#8fb7bf" : "#0b1110";
  const metal = ghost ? "none" : "#b9c3bd";
  const metalDark = ghost ? "none" : "#7e8a84";
  return (
    <g opacity={ghost ? 0.55 : 1} strokeLinejoin="round">
      {!ghost && <ellipse cx={0} cy={0} rx={17} ry={8} fill="#000" opacity={0.45} />}
      <rect x={-15} y={-12} width={30} height={11} rx={2} fill={ghost ? "none" : "#2a302d"} stroke={line} strokeWidth={1.5} />
      {!ghost && [-10, -4, 2, 8].map((tx) => <rect key={tx} x={tx} y={-10} width={3} height={7} fill="#4a524e" />)}
      <rect x={-13} y={-31} width={26} height={20} rx={2} fill={metalDark} stroke={line} strokeWidth={1.5} />
      <rect x={-11} y={-30} width={22} height={6} fill={metal} />
      <rect x={-17} y={-28} width={4} height={12} fill={metalDark} stroke={line} strokeWidth={1.2} />
      <rect x={13} y={-28} width={4} height={12} fill={metalDark} stroke={line} strokeWidth={1.2} />
      {front && !ghost && <rect x={-5 + shift} y={-22} width={10} height={6} fill="#13221c" stroke="#3dff6e" strokeWidth={1} />}
      <rect x={-12} y={-50} width={24} height={19} rx={3} fill={metal} stroke={line} strokeWidth={1.5} />
      {front ? (
        <g>
          <rect x={-9 + shift} y={-46} width={18} height={10} rx={1} fill={ghost ? "none" : "#1a2422"} stroke={ghost ? line : "none"} />
          {!ghost && <rect x={-6 + shift} y={-43} width={4} height={4} fill="#7ef0ff" filter="url(#soft)" />}
          {!ghost && <rect x={2 + shift} y={-43} width={4} height={4} fill="#7ef0ff" filter="url(#soft)" />}
        </g>
      ) : (
        !ghost && [-44, -40, -36].map((vy) => <rect key={vy} x={-7 + shift} y={vy} width={14} height={2} fill="#5c6762" />)
      )}
      <line x1={0} y1={-50} x2={0} y2={-61} stroke={line} strokeWidth={2} />
      <circle cx={0} cy={-63} r={3.2} fill={ghost ? "none" : "#ffd23f"} stroke={ghost ? line : "none"} filter={ghost ? undefined : "url(#soft)"} />
    </g>
  );
}

function Sentry({ dir }: { dir: Dir }) {
  const shift = dir === "E" || dir === "N" ? 3 : -3;
  const front = dir === "S" || dir === "E";
  return (
    <g>
      <ellipse cx={0} cy={0} rx={15} ry={7} fill="#000" opacity={0.45} />
      <path d="M-14 -4 L-14 -22 Q0 -40 14 -22 L14 -4 Z" fill="#3a2a2c" stroke="#0b0a0a" strokeWidth={1.5} />
      <rect x={-14} y={-8} width={28} height={6} fill="#1d1415" />
      {front && <rect x={-6 + shift} y={-24} width={12} height={5} fill="#ff3b3b" filter="url(#glow)" />}
      <line x1={0} y1={-34} x2={0} y2={-42} stroke="#0b0a0a" strokeWidth={2} />
      <circle cx={0} cy={-43} r={2.5} fill="#ff3b3b" filter="url(#soft)" />
    </g>
  );
}

const ARROW: Record<Dir, Pt> = { N: [1, -0.5], E: [1, 0.5], S: [-1, 0.5], W: [-1, -0.5] };

function Heading({ dir }: { dir: Dir }) {
  const [dx, dy] = ARROW[dir];
  const tip: Pt = [dx * 30, dy * 30];
  const base: Pt = [dx * 20, dy * 20];
  const side: Pt = [-dy * 8, dx * 4];
  return (
    <polygon
      points={pts([tip, [base[0] + side[0] * 1.4, base[1] + side[1] * 1.4], [base[0] - side[0] * 1.4, base[1] - side[1] * 1.4]])}
      fill="#3dff6e"
      filter="url(#soft)"
      opacity={0.9}
    />
  );
}

export function Field({ level, state, showGhost }: { level: Level; state: TurnState; showGhost: boolean }) {
  const { width: w, height: h } = level;
  const X0 = 1;
  const Y0 = 1;
  const X1 = w - 1;
  const Y1 = h - 1;
  const ghost = showGhost && state.outcome === "RUNNING" ? tick(level, state) : null;
  const ghostMoved =
    ghost && (ghost.robot.x !== state.robot.x || ghost.robot.y !== state.robot.y || ghost.robot.dir !== state.robot.dir);
  const ring = (x: number, y: number) => x < X0 || y < Y0 || x >= X1 || y >= Y1;

  const holo = p(X1 - 1, Y0 - 1.6);
  const minX = p(X0, Y1)[0] - 20;
  const maxX = Math.max(p(X1, Y0)[0], holo[0] + 30) + 20;
  const minY = Math.min(p(X0, Y0, BACK_WALL)[1], holo[1] - 70) - 10;
  const maxY = p(X1, Y1, -BASE)[1] + 14;

  const cells = level.grid.flatMap((row, y) => row.map((kind, x) => ({ x, y, kind })));
  cells.sort((a, b) => a.x + a.y - (b.x + b.y) || a.x - b.x);

  const robotAt = center(state.robot.x, state.robot.y);
  const spanX = X1 - X0;
  const spanY = Y1 - Y0;

  const bodyFor = (x: number, y: number, kind: Cell): ReactNode => {
    const id = `${x},${y}`;
    const goal = level.goal.x === x && level.goal.y === y;
          let body: ReactNode = null;
    switch (kind) {
      case "wall": {
        const solid = (cx: number, cy: number) => !ring(cx, cy) && isBarrier(level.grid[cy]?.[cx]);
        const joins = { n: solid(x, y - 1), e: solid(x + 1, y), s: solid(x, y + 1), w: solid(x - 1, y) };
        body = joins.n || joins.e || joins.s || joins.w ? <Partition x={x} y={y} joins={joins} /> : <Prop x={x} y={y} />;
        break;
      }
      case "pit":
        body = isBridged(state, { x, y }) ? (
          <g>
            <polygon points={diamond(x, y, 0, 0.05)} fill="#2a3a30" stroke="#ffb020" strokeOpacity={0.6} />
            <polyline points={pts([p(x + 0.2, y + 0.5), p(x + 0.8, y + 0.5)])} stroke="#ffb020" strokeOpacity={0.5} strokeDasharray="4 4" />
          </g>
        ) : (
          <g>
            <polygon points={diamond(x, y, 0, 0.05)} fill="#050707" stroke="#1d2624" />
            <polygon points={diamond(x, y, 0, 0.24)} fill="#000" stroke="#ff3b3b" strokeOpacity={0.3} />
          </g>
        );
        break;
      case "oil":
        body = <ellipse cx={center(x, y)[0]} cy={center(x, y)[1]} rx={19} ry={8} fill="#2a1d08" stroke="#ffb020" strokeOpacity={0.55} />;
        break;
      case "mark":
        body = (
          <g stroke="#7ef0ff" strokeWidth={2} filter="url(#soft)">
            <polyline points={pts([p(x + 0.3, y + 0.3), p(x + 0.7, y + 0.7)])} />
            <polyline points={pts([p(x + 0.7, y + 0.3), p(x + 0.3, y + 0.7)])} />
          </g>
        );
        break;
      case "key":
        body = state.keyPos ? (
          <g>
            <circle cx={center(x, y, 0.35)[0]} cy={center(x, y, 0.35)[1]} r={20} fill="#ffd23f" opacity={0.22} filter="url(#glow)" />
            <Block x={x} y={y} inset={0.3} h={0.1} top="#3a3524" left="#24201a" right="#2e2a1f" />
            <Block x={x} y={y} inset={0.35} h={0.66} top="#fff2a8" left="#e0a81c" right="#ffc93a" stroke="#5a4208">
              <polyline points={pts([p(x + 0.52, y + 0.65, 0.18), p(x + 0.5, y + 0.65, 0.52)])} stroke="#fff6c8" strokeWidth={2} />
              <polyline points={pts([p(x + 0.65, y + 0.5, 0.18), p(x + 0.65, y + 0.5, 0.52)])} stroke="#fff6c8" strokeWidth={1.5} />
            </Block>
            <Block x={x} y={y} inset={0.32} h={0.74} top="#3a3524" left="#24201a" right="#2e2a1f" hideLeft hideRight />
          </g>
        ) : (
          <polygon points={diamond(x, y, 0.01, 0.3)} fill="none" stroke="#ffb020" strokeOpacity={0.5} />
        );
        break;
      case "gate":
        body = state.openGates.includes(id) ? (
          <polygon points={diamond(x, y, 0.01, 0.08)} fill={goal ? "#0f3a1d" : "none"} stroke="#3dff6e" strokeWidth={1.5} filter="url(#soft)" />
        ) : (
          <Block x={x} y={y} inset={0.05} h={0.75} top="#5a4a22" left="#3a2f14" right="#4a3c18" stroke="#120e05">
            {[0.22, 0.5, 0.78].map((u) => (
              <polyline key={u} points={pts([p(x + 0.05 + u * 0.9, y + 0.95, 0.06), p(x + 0.05 + u * 0.9, y + 0.95, 0.68)])} stroke="#ffb020" strokeWidth={2} />
            ))}
            {[0.22, 0.5, 0.78].map((u) => (
              <polyline key={`r${u}`} points={pts([p(x + 0.95, y + 0.05 + u * 0.9, 0.06), p(x + 0.95, y + 0.05 + u * 0.9, 0.68)])} stroke="#ffb020" strokeWidth={2} />
            ))}
          </Block>
        );
        break;
      case "switch":
        body = (
          <g>
            <ellipse cx={center(x, y)[0]} cy={center(x, y)[1]} rx={14} ry={7} fill="#1c201e" stroke="#0a0a0a" />
            <ellipse cx={center(x, y, 0.08)[0]} cy={center(x, y, 0.08)[1]} rx={9} ry={4.5} fill={state.switchesOn ? "#3dff6e" : "#ffb020"} filter="url(#soft)" />
          </g>
        );
        break;
      case "plate":
        body = <polygon points={diamond(x, y, 0.01, 0.16)} fill="#202826" stroke="#ffb020" strokeWidth={1.5} strokeDasharray="5 3" />;
        break;
      case "cache":
        body = state.takenCaches.includes(id) ? (
          <Block x={x} y={y} inset={0.26} h={0.2} top="#1f2826" left="#141a19" right="#19201f" />
        ) : (
          <Block x={x} y={y} inset={0.2} h={0.42} top="#22302b" left="#16201d" right="#1b2723">
            <polygon points={faceLeft(x, y, 0.2, 0.08, 0.32, 0.15, 0.85)} fill="#0c3a1a" stroke="#3dff6e" filter="url(#soft)" />
            <polygon points={faceRight(x, y, 0.2, 0.08, 0.32, 0.2, 0.8)} fill="#0c2a17" stroke="#3dff6e" strokeOpacity={0.5} />
          </Block>
        );
        break;
      case "fragile":
        body = state.goneFragile.includes(id) ? (
          <g fill="#4a524e">
            <circle cx={center(x, y)[0] - 8} cy={center(x, y)[1]} r={2.5} />
            <circle cx={center(x, y)[0] + 6} cy={center(x, y)[1] + 3} r={2} />
          </g>
        ) : (
          <Block x={x} y={y} inset={0.04} h={0.62} top="#4a4f48" left="#2c302b" right="#383d37">
            <polyline points={pts([p(x + 0.3, y + 0.96, 0.56), p(x + 0.45, y + 0.96, 0.36), p(x + 0.38, y + 0.96, 0.2), p(x + 0.55, y + 0.96, 0.05)])} stroke="#ffb020" strokeWidth={1.5} fill="none" />
            <polyline points={pts([p(x + 0.96, y + 0.4, 0.5), p(x + 0.96, y + 0.6, 0.3), p(x + 0.96, y + 0.5, 0.1)])} stroke="#ffb020" strokeWidth={1.5} fill="none" />
          </Block>
        );
        break;
      case "overwrite":
        body = (
          <g>
            <polygon points={diamond(x, y, 0.01, 0.12)} fill="#2a1c08" stroke="#ff9a2a" strokeWidth={1.5} filter="url(#soft)" />
            <polygon points={diamond(x, y, 0.01, 0.3)} fill="none" stroke="#ff9a2a" strokeOpacity={0.7} />
          </g>
        );
        break;
      default:
        break;
    }
    return body;
  };
  const tall = (x: number, y: number) => {
    const kind = level.grid[y]?.[x];
    if (!kind || ring(x, y)) return false;
    if (kind === "wall") return true;
    if (kind === "gate") return !state.openGates.includes(`${x},${y}`);
    if (kind === "fragile") return !state.goneFragile.includes(`${x},${y}`);
    return false;
  };
  const actors = [state.robot, ...state.enemies, ...(ghost && ghostMoved ? [ghost.robot] : [])];
  const front = new Map<string, { x: number; y: number; kind: Cell }>();
  for (const actor of actors) {
    for (const [dx, dy] of [[1, 0], [0, 1], [1, 1]] as const) {
      const x = actor.x + dx;
      const y = actor.y + dy;
      const kind = level.grid[y]?.[x];
      if (kind && tall(x, y)) front.set(`${x},${y}`, { x, y, kind });
    }
  }
  const overlay = [...front.values()].sort((m, n) => m.x + m.y - (n.x + n.y));

  return (
    <div className="diorama">
      <svg
        className="iso-svg"
        viewBox={`${minX} ${minY} ${maxX - minX} ${maxY - minY}`}
        preserveAspectRatio="xMidYMid meet"
        role="img"
        aria-label={`Chamber ${level.name}. Unit at ${cellName(state.robot)} facing ${state.robot.dir}.`}
      >
        <defs>
          <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="3.5" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <filter id="soft" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="1.6" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <radialGradient id="redwash" cx="50%" cy="55%" r="60%">
            <stop offset="0%" stopColor="#ff3b3b" stopOpacity={0.14} />
            <stop offset="100%" stopColor="#ff3b3b" stopOpacity={0} />
          </radialGradient>
          <linearGradient id="tile" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#3d4744" />
            <stop offset="100%" stopColor="#2a3230" />
          </linearGradient>
          <linearGradient id="beacon" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#3dff6e" stopOpacity={0.45} />
            <stop offset="100%" stopColor="#3dff6e" stopOpacity={0} />
          </linearGradient>
          <linearGradient id="wallFace" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2a3835" />
            <stop offset="100%" stopColor="#161e1c" />
          </linearGradient>
          <linearGradient id="outer" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#222c2a" />
            <stop offset="100%" stopColor="#0f1413" />
          </linearGradient>
        </defs>

        <g className="backdrop-bot" transform={`translate(${holo[0]} ${holo[1]})`}>
          <Robot dir="S" ghost />
        </g>

        <polygon points={pts([p(X0, Y1), p(X1, Y1), p(X1, Y1, -BASE), p(X0, Y1, -BASE)])} fill="url(#outer)" stroke="#0a0f0e" />
        <polygon points={pts([p(X1, Y0), p(X1, Y1), p(X1, Y1, -BASE), p(X1, Y0, -BASE)])} fill="url(#outer)" stroke="#0a0f0e" />
        <polyline points={pts([p(X0 + 0.3, Y1, -BASE * 0.45), p(X1 - 0.3, Y1, -BASE * 0.45)])} stroke="#ff3b3b" strokeWidth={3} filter="url(#glow)" />
        {Array.from({ length: Math.max(1, Math.floor(spanY / 2)) }, (_, i) => {
          const gy = Y0 + 0.4 + i * 2;
          return (
            <g key={`or-${gy}`}>
              <polygon points={pts([p(X1, gy, -BASE + 0.1), p(X1, gy + 0.9, -BASE + 0.1), p(X1, gy + 0.9, -0.08), p(X1, gy, -0.08)])} fill="#0c2414" stroke="#3dff6e" strokeOpacity={0.55} />
              <polyline points={pts([p(X1, gy + 0.2, -0.22), p(X1, gy + 0.6, -0.22)])} stroke="#7dff9e" strokeOpacity={0.8} />
              <circle cx={p(X1, gy - 0.25, -BASE * 0.5)[0]} cy={p(X1, gy - 0.25, -BASE * 0.5)[1]} r={2.2} fill={i % 2 ? "#3dff6e" : "#ff3b3b"} filter="url(#soft)" />
            </g>
          );
        })}

        <polygon points={pts([p(X0, Y0), p(X1, Y0), p(X1, Y0, BACK_WALL), p(X0, Y0, BACK_WALL)])} fill="url(#wallFace)" stroke="#0a0f0e" />
        <polygon points={pts([p(X0, Y1), p(X0, Y0), p(X0, Y0, BACK_WALL), p(X0, Y1, BACK_WALL)])} fill="#18211f" stroke="#0a0f0e" />
        {Array.from({ length: spanX - 1 }, (_, i) => (
          <polyline key={`seam-x${i}`} points={pts([p(X0 + i + 1, Y0, 0.02), p(X0 + i + 1, Y0, BACK_WALL)])} stroke="#0d1312" strokeWidth={1.5} />
        ))}
        {Array.from({ length: spanY - 1 }, (_, i) => (
          <polyline key={`seam-y${i}`} points={pts([p(X0, Y0 + i + 1, 0.02), p(X0, Y0 + i + 1, BACK_WALL)])} stroke="#0d1312" strokeWidth={1.5} />
        ))}
        {Array.from({ length: Math.max(1, Math.floor(spanX / 2)) }, (_, i) => {
          const gx = X0 + 0.6 + i * 2;
          if (i % 2 === 0) {
            return (
              <g key={`bp-${gx}`}>
                <polygon points={pts([p(gx, Y0, 0.3), p(gx + 0.8, Y0, 0.3), p(gx + 0.8, Y0, 0.78), p(gx, Y0, 0.78)])} fill="#0c2a17" stroke="#3dff6e" strokeWidth={1.2} filter="url(#soft)" />
                <polyline points={pts([p(gx + 0.15, Y0, 0.64), p(gx + 0.62, Y0, 0.64)])} stroke="#7dff9e" />
                <polyline points={pts([p(gx + 0.15, Y0, 0.52), p(gx + 0.5, Y0, 0.52)])} stroke="#7dff9e" />
                <polyline points={pts([p(gx + 0.15, Y0, 0.4), p(gx + 0.56, Y0, 0.4)])} stroke="#7dff9e" />
              </g>
            );
          }
          return (
            <g key={`bp-${gx}`}>
              <polygon points={pts([p(gx + 0.25, Y0, 0.15), p(gx + 0.55, Y0, 0.15), p(gx + 0.55, Y0, 0.85), p(gx + 0.25, Y0, 0.85)])} fill="#2a1416" stroke="#ff3b3b" strokeOpacity={0.6} />
              <polyline points={pts([p(gx + 0.4, Y0, 0.22), p(gx + 0.4, Y0, 0.78)])} stroke="#ff3b3b" strokeWidth={2.5} filter="url(#glow)" />
            </g>
          );
        })}
        {Array.from({ length: Math.max(1, Math.floor(spanY / 2)) }, (_, i) => {
          const gy = Y0 + 0.5 + i * 2;
          return i % 2 === 0 ? (
            <g key={`lp-${gy}`}>
              <polygon points={pts([p(X0, gy, 0.3), p(X0, gy + 0.9, 0.3), p(X0, gy + 0.9, 0.75), p(X0, gy, 0.75)])} fill="#2a1416" stroke="#ff3b3b" strokeOpacity={0.55} />
              <polyline points={pts([p(X0, gy + 0.1, 0.52), p(X0, gy + 0.8, 0.52)])} stroke="#ff3b3b" strokeWidth={2.5} filter="url(#glow)" />
            </g>
          ) : (
            <g key={`lp-${gy}`}>
              <polygon points={pts([p(X0, gy, 0.12), p(X0, gy + 0.8, 0.12), p(X0, gy + 0.8, 0.5), p(X0, gy, 0.5)])} fill="#141c1b" stroke="#3a4a48" />
              {[0.2, 0.3, 0.4].map((z) => (
                <polyline key={z} points={pts([p(X0, gy + 0.12, z), p(X0, gy + 0.68, z)])} stroke="#3a4a48" />
              ))}
            </g>
          );
        })}
        <polygon points={pts([p(X0, Y1, BACK_WALL), p(X0, Y0, BACK_WALL), p(X1, Y0, BACK_WALL), p(X1, Y0 - 0.14, BACK_WALL), p(X0 - 0.14, Y0 - 0.14, BACK_WALL), p(X0 - 0.14, Y1, BACK_WALL)])} fill="#2f3f3d" stroke="#0a0f0e" />
        <polygon points={pts([p(X0 - 0.14, Y1), p(X0 - 0.14, Y1, BACK_WALL), p(X0, Y1, BACK_WALL), p(X0, Y1)])} fill="#141b1a" />
        <polyline points={pts([p(X0, Y1, BACK_WALL), p(X0, Y0, BACK_WALL), p(X1, Y0, BACK_WALL)])} stroke="#7ef0ff" strokeWidth={3} fill="none" filter="url(#glow)" />
        <polyline points={pts([p(X0 - 0.14, Y1, BACK_WALL), p(X0 - 0.14, Y0 - 0.14, BACK_WALL), p(X1, Y0 - 0.14, BACK_WALL)])} stroke="#7ef0ff" strokeOpacity={0.5} strokeWidth={1.5} fill="none" />

        {cells.map(({ x, y, kind }) => {
          if (ring(x, y)) return null;
          const id = `${x},${y}`;
          const goal = level.goal.x === x && level.goal.y === y;
          const fail = state.failAt?.x === x && state.failAt?.y === y;
          const body = bodyFor(x, y, kind);
          return (
            <g key={id}>
              <title>{cellName({ x, y })}</title>
              <polygon points={diamond(x, y, 0)} fill="#0e1513" />
              {kind !== "pit" && <polygon points={diamond(x, y, 0, 0.035)} fill="url(#tile)" stroke="#56635f" strokeOpacity={0.35} />}
              {goal && kind !== "gate" && (
                <g>
                  <polygon points={diamond(x, y, 0.01, 0.08)} fill="#165a2c" stroke="#3dff6e" strokeWidth={2.5} filter="url(#glow)" />
                  <polygon points={diamond(x, y, 0.01, 0.26)} fill="#3dff6e" className="goal-pulse" />
                  <polygon points={pts([p(x + 0.3, y + 0.7), p(x + 0.7, y + 0.7), p(x + 0.7, y + 0.7, 1.1), p(x + 0.3, y + 0.7, 1.1)])} fill="url(#beacon)" />
                  <polygon points={pts([p(x + 0.7, y + 0.3), p(x + 0.7, y + 0.7), p(x + 0.7, y + 0.7, 1.1), p(x + 0.7, y + 0.3, 1.1)])} fill="url(#beacon)" opacity={0.7} />
                </g>
              )}
              {body}
              {fail && <polygon points={diamond(x, y, 0.02, 0.06)} fill="none" stroke="#ff3b3b" strokeWidth={2.5} filter="url(#glow)" className="fail-ring" />}
            </g>
          );
        })}

        <polygon points={pts([p(X0, Y0), p(X1, Y0), p(X1, Y1), p(X0, Y1)])} fill="url(#redwash)" pointerEvents="none" />

        {level.lasers.map((laser) => {
          const axis = beamAxis(level, laser.x, laser.y);
          const hot = laserActive(level, state, laser);
          const a = axis === "y" ? p(laser.x + 0.5, laser.y, 0.32) : p(laser.x, laser.y + 0.5, 0.32);
          const b = axis === "y" ? p(laser.x + 0.5, laser.y + 1, 0.32) : p(laser.x + 1, laser.y + 0.5, 0.32);
          return (
            <g key={`laser-${laser.x}-${laser.y}`}>
              <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#ff2d2d" strokeWidth={hot ? 4 : 1.5} strokeOpacity={hot ? 1 : 0.45} strokeDasharray={hot ? undefined : "4 5"} filter={hot ? "url(#glow)" : undefined} />
              {hot && <line x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke="#ffd6d6" strokeWidth={1.2} />}
            </g>
          );
        })}
        {wallEmitters(level).map(({ key, quad, dot }) => (
          <g key={key}>
            <polygon points={quad} fill="#3a1a1c" stroke="#ff3b3b" strokeOpacity={0.7} />
            <circle cx={dot[0]} cy={dot[1]} r={3} fill="#ff6b6b" filter="url(#glow)" />
          </g>
        ))}
        {laserEnds(level).map(({ x, y, axis }) => (
          <Block key={`emit-${x}-${y}`} x={x} y={y} inset={0.3} h={0.45} top="#3a2224" left="#24161a" right="#2e1c1f" stroke="#0a0606">
            <circle cx={center(x, y, 0.32)[0]} cy={center(x, y, 0.32)[1] + (axis === "y" ? 2 : 2)} r={3} fill="#ff3b3b" filter="url(#glow)" />
          </Block>
        ))}

        {state.blocks.map((block) => (
          <Block key={`block-${block.x}-${block.y}`} x={block.x} y={block.y} inset={0.2} h={0.5} top="#8a8f86" left="#5a5f57" right="#6e736a">
            <polyline points={pts([p(block.x + 0.2, block.y + 0.8, 0.05), p(block.x + 0.8, block.y + 0.8, 0.45)])} stroke="#3a3e37" strokeWidth={2} />
            <polyline points={pts([p(block.x + 0.8, block.y + 0.8, 0.05), p(block.x + 0.2, block.y + 0.8, 0.45)])} stroke="#3a3e37" strokeWidth={2} />
          </Block>
        ))}

        <FrontWall X0={X0} Y0={Y0} X1={X1} Y1={Y1} />

        {state.enemies.map((enemy) => {
          const [ex, ey] = center(enemy.x, enemy.y);
          return (
            <g key={enemy.id} className="actor" style={{ transform: `translate(${ex}px, ${ey}px)` }}>
              <Sentry dir={enemy.dir} />
            </g>
          );
        })}

        {ghost && ghostMoved && (
          <g className="actor" style={{ transform: `translate(${center(ghost.robot.x, ghost.robot.y)[0]}px, ${center(ghost.robot.x, ghost.robot.y)[1]}px)` }}>
            <Robot dir={ghost.robot.dir} ghost />
          </g>
        )}

        <g className="actor" style={{ transform: `translate(${robotAt[0]}px, ${robotAt[1]}px)` }}>
          <Heading dir={state.robot.dir} />
          <Robot dir={state.robot.dir} />
        </g>

        <g pointerEvents="none">
          {overlay.map(({ x, y, kind }) => (
            <g key={`over-${x}-${y}`}>{bodyFor(x, y, kind)}</g>
          ))}
        </g>
      </svg>
    </div>
  );
}

function FrontWall({ X0, Y0, X1, Y1 }: { X0: number; Y0: number; X1: number; Y1: number }) {
  const t = 0.14;
  const z = FRONT_WALL;
  return (
    <g pointerEvents="none">
      <polygon points={pts([p(X0, Y1), p(X1, Y1), p(X1, Y1, z), p(X0, Y1, z)])} fill="#1a2321" fillOpacity={0.8} stroke="#0a0f0e" />
      <polygon points={pts([p(X1, Y0), p(X1, Y1), p(X1, Y1, z), p(X1, Y0, z)])} fill="#202b29" fillOpacity={0.8} stroke="#0a0f0e" />
      <polygon points={pts([p(X0, Y1 - t, z), p(X1 - t, Y1 - t, z), p(X1 - t, Y0, z), p(X1, Y0, z), p(X1, Y1, z), p(X0, Y1, z)])} fill="#2f3f3d" />
      <polyline points={pts([p(X0, Y1 - t, z), p(X1 - t, Y1 - t, z), p(X1 - t, Y0, z)])} stroke="#7ef0ff" strokeWidth={3} fill="none" filter="url(#glow)" />
      <polyline points={pts([p(X0, Y1, z), p(X1, Y1, z), p(X1, Y0, z)])} stroke="#7ef0ff" strokeOpacity={0.55} strokeWidth={1.5} fill="none" />
      <polygon points={pts([p(X0 - 0.14, Y1, z), p(X0 - 0.14, Y1, BACK_WALL), p(X0, Y1 - t, BACK_WALL), p(X0, Y1 - t, z)])} fill="#24302e" stroke="#0a0f0e" />
      <polygon points={pts([p(X1, Y0 - 0.14, z), p(X1, Y0 - 0.14, BACK_WALL), p(X1 - t, Y0, BACK_WALL), p(X1 - t, Y0, z)])} fill="#24302e" stroke="#0a0f0e" />
      <polyline points={pts([p(X0, Y1, z), p(X0, Y1, BACK_WALL)])} stroke="#7ef0ff" strokeWidth={2} strokeOpacity={0.75} filter="url(#soft)" />
      <polyline points={pts([p(X1, Y0, z), p(X1, Y0, BACK_WALL)])} stroke="#7ef0ff" strokeWidth={2} strokeOpacity={0.75} filter="url(#soft)" />
    </g>
  );
}

function isBarrier(kind: string | undefined): boolean {
  return kind === "wall" || kind === "gate" || kind === "fragile";
}

function laserEnds(level: Level): { x: number; y: number; axis: "x" | "y" }[] {
  const ends: { x: number; y: number; axis: "x" | "y" }[] = [];
  const isLaser = (x: number, y: number) => level.grid[y]?.[x] === "laser";
  const usable = (x: number, y: number) => {
    const kind = level.grid[y]?.[x];
    return kind === "wall" && x > 0 && y > 0 && x < level.width - 1 && y < level.height - 1;
  };
  for (const laser of level.lasers) {
    const axis = beamAxis(level, laser.x, laser.y);
    const before = axis === "y" ? { x: laser.x, y: laser.y - 1 } : { x: laser.x - 1, y: laser.y };
    const after = axis === "y" ? { x: laser.x, y: laser.y + 1 } : { x: laser.x + 1, y: laser.y };
    for (const end of [before, after]) {
      if (!isLaser(end.x, end.y) && usable(end.x, end.y)) ends.push({ ...end, axis });
    }
  }
  return ends;
}

function wallEmitters(level: Level): { key: string; quad: string; dot: Pt }[] {
  const out: { key: string; quad: string; dot: Pt }[] = [];
  const isLaser = (x: number, y: number) => level.grid[y]?.[x] === "laser";
  for (const laser of level.lasers) {
    const axis = beamAxis(level, laser.x, laser.y);
    if (axis === "y" && laser.y === 1 && !isLaser(laser.x, 0)) {
      const gx = laser.x + 0.5;
      out.push({ key: `we-${laser.x}`, quad: pts([p(gx - 0.18, 1, 0.14), p(gx + 0.18, 1, 0.14), p(gx + 0.18, 1, 0.5), p(gx - 0.18, 1, 0.5)]), dot: p(gx, 1, 0.32) });
    }
    if (axis === "x" && laser.x === 1 && !isLaser(0, laser.y)) {
      const gy = laser.y + 0.5;
      out.push({ key: `wn-${laser.y}`, quad: pts([p(1, gy - 0.18, 0.14), p(1, gy + 0.18, 0.14), p(1, gy + 0.18, 0.5), p(1, gy - 0.18, 0.5)]), dot: p(1, gy, 0.32) });
    }
  }
  return out;
}

function beamAxis(level: Level, x: number, y: number): "x" | "y" {
  const laser = (cx: number, cy: number) => level.grid[cy]?.[cx] === "laser";
  if (laser(x, y - 1) || laser(x, y + 1)) return "y";
  return "x";
}
