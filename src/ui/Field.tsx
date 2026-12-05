import { useEffect, useRef, useState, type CSSProperties } from "react";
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
  const [cell, setCell] = useState(46);

  useEffect(() => {
    const node = stageRef.current;
    if (!node) return;
    const measure = () => {
      const width = node.clientWidth - 36;
      const height = node.clientHeight - 36;
      if (width < 40 || height < 40) return;
      const size = Math.floor(Math.min(width / level.width, height / level.height));
      setCell(Math.max(28, Math.min(58, size)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [level.width, level.height]);

  const ghost = showGhost && state.outcome === "RUNNING" ? tick(level, state) : null;
  const style = { "--cell": `${cell}px` } as CSSProperties;

  return (
    <div className="field" ref={stageRef}>
      <div className="schematic-bar">
        <span>Schematics</span>
        <strong>{heading}</strong>
        <button type="button" onClick={onIndex}>
          Index
        </button>
      </div>
      <div className="sheet" style={style}>
        <div className="col-labels" style={{ gridTemplateColumns: `22px repeat(${level.width}, var(--cell))` }}>
          <span />
          {Array.from({ length: level.width }, (_, x) => (
            <span key={x}>{String.fromCharCode(65 + x)}</span>
          ))}
        </div>
        <div className="sheet-body">
          <div className="row-labels">
            {Array.from({ length: level.height }, (_, y) => (
              <span key={y}>{y + 1}</span>
            ))}
          </div>
          <div
            className="grid"
            style={{ gridTemplateColumns: `repeat(${level.width}, var(--cell))` }}
            role="img"
            aria-label={`${level.name}. Unit at ${cellName(state.robot)}, facing ${state.robot.dir}.`}
          >
            {level.grid.map((row, y) =>
              row.map((kind, x) => {
                const pos = { x, y };
                const id = `${x},${y}`;
                const open = state.openGates.includes(id);
                const bridged = kind === "pit" && isBridged(state, pos);
                const hot = kind === "laser" && laserActive(level, state, pos);
                const taken = kind === "cache" && state.takenCaches.includes(id);
                const cut = kind === "fragile" && state.goneFragile.includes(id);
                const keyed = kind === "key" && state.keyPos;
                const fail = state.failAt?.x === x && state.failAt?.y === y;
                const ghostFail = ghost?.failAt?.x === x && ghost?.failAt?.y === y;
                const className = [
                  "cell",
                  kind,
                  open ? "is-open" : "",
                  bridged ? "is-bridged" : "",
                  hot ? "is-hot" : "",
                  taken || cut ? "is-clear" : "",
                  !keyed && kind === "key" ? "is-clear" : "",
                  fail || ghostFail ? "is-fail" : "",
                  level.goal.x === x && level.goal.y === y ? "is-goal" : "",
                ]
                  .filter(Boolean)
                  .join(" ");
                return (
                  <div key={id} className={className} title={cellName(pos)}>
                    {kind === "laser" && <span className={`beam ${beamAxis(level, x, y)}`} />}
                    {kind === "key" && keyed && (
                      <span className="access">
                        <small>Access</small>
                        <i />
                      </span>
                    )}
                    {kind === "gate" && !open && <span className="lock" />}
                  </div>
                );
              }),
            )}
            {state.blocks.map((block) => (
              <div key={`b-${block.x}-${block.y}`} className="actor block" style={posStyle(block)} />
            ))}
            {state.enemies.map((enemy) => (
              <div key={enemy.id} className={`actor sentry ${faceClass(enemy.dir)}`} style={posStyle(enemy)}>
                <i />
              </div>
            ))}
            {ghost &&
              state.outcome === "RUNNING" &&
              (ghost.robot.x !== state.robot.x ||
                ghost.robot.y !== state.robot.y ||
                ghost.robot.dir !== state.robot.dir) && (
                <div className={`actor ghost ${faceClass(ghost.robot.dir)}`} style={posStyle(ghost.robot)} />
              )}
            <div className={`actor unit ${faceClass(state.robot.dir)}`} style={posStyle(state.robot)}>
              <span className="chevron" />
              <span className="body" />
            </div>
          </div>
        </div>
        <div className="col-labels bottom" style={{ gridTemplateColumns: `22px repeat(${level.width}, var(--cell))` }}>
          <span />
          {Array.from({ length: level.width }, (_, x) => (
            <span key={x}>{String.fromCharCode(65 + x)}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

function posStyle(pos: { x: number; y: number }): CSSProperties {
  return { "--x": pos.x, "--y": pos.y } as CSSProperties;
}

function beamAxis(level: Level, x: number, y: number): string {
  const laser = (cx: number, cy: number) => level.grid[cy]?.[cx] === "laser";
  const horizontal = laser(x - 1, y) || laser(x + 1, y);
  const vertical = laser(x, y - 1) || laser(x, y + 1);
  if (horizontal && !vertical) return "axis-h";
  if (vertical && !horizontal) return "axis-v";
  return "axis-both";
}
