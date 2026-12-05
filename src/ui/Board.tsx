import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { keyOf } from "../game/engine.ts";
import type { Dir, LevelDef, World } from "../game/types.ts";

export function PipSprite({
  facing,
  abbr,
  fx,
  tick,
}: {
  facing: Dir;
  abbr: string;
  fx: string;
  tick: number;
}) {
  return (
    <div className={`turntable face-${facing}`}>
      <div key={tick} className={`bob fx-${fx}`}>
        <div className="pip">
          <span className="tread top" />
          <span className="body">
            <span className="visor">{abbr}</span>
            <span className="nose" />
          </span>
          <span className="tread bottom" />
        </div>
      </div>
    </div>
  );
}

function useFit(cols: number, rows: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [cell, setCell] = useState(48);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth - 28;
      const h = el.clientHeight - 28;
      if (w < 40 || h < 40) return;
      const size = Math.floor(Math.min(w / cols, h / rows));
      setCell(Math.max(32, Math.min(62, size)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [cols, rows]);

  return { ref, cell };
}

export function Stage({
  world,
  level,
  snap,
  abbr,
  standby,
  children,
}: {
  world: World;
  level: LevelDef;
  snap: boolean;
  abbr: string;
  standby: boolean;
  children?: ReactNode;
}) {
  const { ref, cell } = useFit(world.width, world.height);
  const route = new Set<string>();
  for (const enemy of world.enemies) {
    for (const pos of enemy.path) route.add(keyOf(pos));
  }

  const style = {
    "--cols": world.width,
    "--rows": world.height,
    "--cell": `${cell}px`,
  } as CSSProperties;

  return (
    <div className="stage" ref={ref}>
      <div
        className={`board ${world.outcome === "reboot" ? "is-reboot" : ""}`}
        style={style}
        role="img"
        aria-label={`${level.name}. Pip is on row ${world.robot.y + 1}, column ${world.robot.x + 1}, facing ${facingName(world.robot.facing)}.`}
      >
        {world.tiles.map((row, y) =>
          row.map((tile, x) => {
            const key = `${x},${y}`;
            const spent = world.spentPads.includes(key);
            const plugged = world.plugs.includes(key);
            const classes = [
              "tile",
              tile,
              spent ? "is-spent" : "",
              plugged ? "is-plugged" : "",
              tile === "door" && world.doorsOpen ? "is-open" : "",
              tile === "plate" && world.plateSpent ? "is-spent" : "",
              route.has(key) ? "on-route" : "",
              (x + y) % 2 === 0 ? "alt" : "",
            ]
              .filter(Boolean)
              .join(" ");
            return (
              <div key={key} className={classes}>
                {tile === "exit" && <span className="moon" />}
                {tile === "plate" && <span className="led" />}
                {tile === "door" && (
                  <span className="slats">
                    <i />
                    <i />
                    <i />
                  </span>
                )}
                {plugged && <span className="plug" />}
              </div>
            );
          }),
        )}

        {world.crates.map((crate) => (
          <div
            key={crate.id}
            className="actor crate"
            style={{ "--x": crate.x, "--y": crate.y } as CSSProperties}
          >
            <span>CR</span>
          </div>
        ))}

        {world.enemies.map((enemy) => {
          const at = enemy.path[enemy.index];
          const len = enemy.path.length;
          const prev = enemy.path[(enemy.index - 1 + len) % len];
          const jump = !prev || Math.abs(prev.x - at.x) + Math.abs(prev.y - at.y) > 1;
          return (
            <div
              key={enemy.id}
              className={`actor sweeper ${jump || snap ? "snap" : ""}`}
              style={{ "--x": at.x, "--y": at.y } as CSSProperties}
            >
              <span className="shell">
                <span className="lamp" />
              </span>
            </div>
          );
        })}

        <div
          className={`actor robot ${snap ? "snap" : ""} ${standby ? "is-standby" : ""}`}
          style={{ "--x": world.robot.x, "--y": world.robot.y } as CSSProperties}
        >
          <PipSprite
            facing={world.robot.facing}
            abbr={abbr}
            fx={world.lastNote ?? "idle"}
            tick={world.tick}
          />
        </div>
      </div>
      {children}
    </div>
  );
}

function facingName(dir: Dir): string {
  switch (dir) {
    case "N":
      return "north";
    case "E":
      return "east";
    case "S":
      return "south";
    case "W":
      return "west";
  }
}
