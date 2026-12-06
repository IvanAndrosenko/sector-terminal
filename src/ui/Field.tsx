import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { cellName, isBridged, laserActive, tick } from "../game/engine.ts";
import type { Dir, Level, TurnState } from "../game/types.ts";

function faceClass(dir: Dir): string {
  return `face-${dir}`;
}

export function Field({
  level,
  state,
  showGhost,
  heading,
  onIndex,
}: {
  level: Level;
  state: TurnState;
  showGhost: boolean;
  heading: string;
  onIndex: () => void;
}) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [tw, setTw] = useState(52);

  useEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    const measure = () => {
      const width = node.clientWidth - 28;
      const height = node.clientHeight - 8;
      if (width < 80 || height < 80) return;
      const span = level.width + level.height;
      const byWidth = width / (span * 0.52);
      const byHeight = height / (span * 0.24 + 0.55);
      setTw(Math.max(30, Math.min(74, Math.floor(Math.min(byWidth, byHeight)))));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [level.width, level.height]);

  const th = tw / 2;
  const floorLift = Math.max(8, Math.round(tw * 0.16));
  const wallLift = Math.max(18, Math.round(tw * 0.5));
  const originX = (level.height - 1) * (tw / 2);
  const sceneW = (level.width + level.height) * (tw / 2) + tw;
  const sceneH = (level.width + level.height) * (th / 2) + wallLift + th;
  const ghost = showGhost && state.outcome === "RUNNING" ? tick(level, state) : null;

  const style = {
    "--tw": `${tw}px`,
    "--th": `${th}px`,
    "--floor": `${floorLift}px`,
    "--wall": `${wallLift}px`,
    width: sceneW,
    height: sceneH,
  } as CSSProperties;

  const tiles = level.grid.flatMap((row, y) => row.map((kind, x) => ({ x, y, kind })));
  tiles.sort((a, b) => a.x + a.y - (b.x + b.y));

  return (
    <div className="field">
      <div className="schematic-bar">
        <span>Retro Schematics</span>
        <strong>{heading}</strong>
        <button type="button" onClick={onIndex}>
          Index
        </button>
      </div>
      <div className="diorama" ref={stageRef}>
        <div className="backdrop-bot" aria-hidden="true">
          <span className="antenna" />
          <span className="head" />
          <span className="torso" />
        </div>
        <div className="iso-scene" style={style}>
          {tiles.map(({ x, y, kind }) => {
            const pos = { x, y };
            const id = `${x},${y}`;
            const open = state.openGates.includes(id);
            const bridged = kind === "pit" && isBridged(state, pos);
            const hot = kind === "laser" && laserActive(level, state, pos);
            const taken = kind === "cache" && state.takenCaches.includes(id);
            const cut = kind === "fragile" && state.goneFragile.includes(id);
            const keyed = kind === "key" && state.keyPos;
            const wall = kind === "wall" || (kind === "fragile" && !cut);
            const lip = wall && (y === level.height - 1 || x === level.width - 1);
            const lift = wall && !lip ? wallLift : floorLift;
            const left = (x - y) * (tw / 2) + originX;
            const top = (x + y) * (th / 2);
            const className = [
              "iso",
              wall && !lip ? "is-wall" : "is-floor",
              lip ? "is-lip" : "",
              kind,
              open ? "is-open" : "",
              bridged ? "is-bridged" : "",
              hot ? "is-hot" : "",
              taken || cut || (kind === "key" && !keyed) ? "is-clear" : "",
              level.goal.x === x && level.goal.y === y ? "is-goal" : "",
              state.failAt?.x === x && state.failAt?.y === y ? "is-fail" : "",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <div
                key={id}
                className={className}
                title={cellName(pos)}
                style={{ left, top, height: th + lift, zIndex: (x + y) * 2 + (wall ? 1 : 0) }}
              >
                <span className="cap" />
                <span className="west" />
                <span className="east" />
                {kind === "laser" && <span className={`beam ${beamAxis(level, x, y)}`} />}
                {kind === "key" && keyed && <span className="crystal" />}
                {kind === "gate" && !open && <span className="lock" />}
                {kind === "cache" && !taken && <span className="cache-box" />}
              </div>
            );
          })}
          {state.blocks.map((block) => (
            <Marker key={`b-${block.x}-${block.y}`} x={block.x} y={block.y} tw={tw} th={th} originX={originX} className="prop crate" />
          ))}
          {state.enemies.map((enemy) => (
            <Marker
              key={enemy.id}
              x={enemy.x}
              y={enemy.y}
              tw={tw}
              th={th}
              originX={originX}
              className={`prop sentry ${faceClass(enemy.dir)}`}
            />
          ))}
          {ghost &&
            (ghost.robot.x !== state.robot.x ||
              ghost.robot.y !== state.robot.y ||
              ghost.robot.dir !== state.robot.dir) && (
              <Marker
                x={ghost.robot.x}
                y={ghost.robot.y}
                tw={tw}
                th={th}
                originX={originX}
                className={`prop bot ghost ${faceClass(ghost.robot.dir)}`}
              />
            )}
          <Marker
            x={state.robot.x}
            y={state.robot.y}
            tw={tw}
            th={th}
            originX={originX}
            className={`prop bot ${faceClass(state.robot.dir)}`}
          >
            <span className="antenna" />
            <span className="head" />
            <span className="torso" />
          </Marker>
        </div>
      </div>
    </div>
  );
}

function Marker({
  x,
  y,
  tw,
  th,
  originX,
  className,
  children,
}: {
  x: number;
  y: number;
  tw: number;
  th: number;
  originX: number;
  className: string;
  children?: ReactNode;
}) {
  const left = (x - y) * (tw / 2) + originX;
  const top = (x + y) * (th / 2);
  return (
    <div className={className} style={{ left, top, zIndex: (x + y) * 2 + 2 }}>
      {children}
    </div>
  );
}

function beamAxis(level: Level, x: number, y: number): string {
  const laser = (cx: number, cy: number) => level.grid[cy]?.[cx] === "laser";
  const horizontal = laser(x - 1, y) || laser(x + 1, y);
  const vertical = laser(x, y - 1) || laser(x, y + 1);
  if (horizontal && !vertical) return "axis-x";
  if (vertical && !horizontal) return "axis-y";
  return "axis-both";
}
