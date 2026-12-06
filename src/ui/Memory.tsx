import { useState } from "react";
import type { Cmd, Cond, DiskId, Level, Slot, TurnState } from "../game/types.ts";

const COMMANDS: { cmd: Cmd; glyph: string; name: string }[] = [
  { cmd: "MOVE", glyph: "↑", name: "Move" },
  { cmd: "TURN_L", glyph: "↺", name: "Turn left" },
  { cmd: "TURN_R", glyph: "↻", name: "Turn right" },
  { cmd: "WAIT", glyph: "⧗", name: "Wait" },
  { cmd: "ACTION", glyph: "Take", name: "Take" },
];

const COND_NAME: Record<Cond["type"], string> = {
  obstacle: "WALL",
  key: "KEY",
  mark: "MARK",
  always: "ALWAYS",
  every: "EVERY",
};

export function Memory({
  level,
  state,
  authored,
  live,
  selected,
  next,
  onSelect,
  onCommand,
  onCond,
  onCompile,
  onStep,
  onBack,
  playing,
  speed,
  onSpeed,
}: {
  level: Level;
  state: TurnState;
  authored: Record<DiskId, Slot[]>;
  live: boolean;
  selected: { disk: DiskId; index: number } | null;
  next: { disk: DiskId; index: number } | null;
  onSelect: (disk: DiskId, index: number) => void;
  onCommand: (disk: DiskId, index: number, cmd: Cmd | null) => void;
  onCond: (cond: Cond["type"] | "none") => void;
  onCompile: () => void;
  onStep: () => void;
  onBack: () => void;
  playing: boolean;
  speed: 0 | 1 | 2;
  onSpeed: (speed: 0 | 1 | 2) => void;
}) {
  const shown = live ? state.disks : authored;
  const [focus, setFocus] = useState<DiskId>("A");
  const disk: DiskId = live && next ? next.disk : focus;
  const slots = shown[disk];
  const used = slots.filter((entry) => entry.cmd || entry.cond).length;
  const fault = state.outcome === "ERROR";
  const selectedSlot = selected?.disk === disk ? slots[selected.index] : undefined;

  return (
    <aside className="console" aria-label="Program console">
      <span className="screw tl" aria-hidden="true" />
      <span className="screw tr" aria-hidden="true" />
      <span className="screw bl" aria-hidden="true" />
      <span className="screw br" aria-hidden="true" />

      <div className="drive-row">
        <div className="leds" aria-hidden="true">
          <i className={`red ${fault ? "on" : ""}`} />
          <i className={`green ${playing || state.outcome === "WIN" ? "on" : ""}`} />
          <i className={`amber ${!playing && state.outcome === "RUNNING" ? "on" : ""}`} />
          <small>
            DISK
            <br />
            {disk}
          </small>
        </div>
        {(["A", "B"] as const).map((id) => (
          <button
            key={id}
            type="button"
            className={`bay ${disk === id ? "is-active" : ""}`}
            disabled={id === "B" && level.slotsB === 0}
            onClick={() => setFocus(id)}
            aria-label={`Disk ${id}${id === "B" && level.slotsB === 0 ? ", not used in this chamber" : ""}`}
            aria-pressed={disk === id}
          >
            <span className="floppy">
              <span className="shutter">
                <span className="hole" />
              </span>
              <span className="label">
                <b>DISK {id}</b>
                <i />
                <i />
              </span>
            </span>
          </button>
        ))}
      </div>

      <section className="program">
        <h2>
          <span>Program memory</span>
        </h2>
        <div className={`well ${live ? "is-locked" : ""}`}>
          {slots.map((entry, index) => {
            const on = !live && selected?.disk === disk && selected.index === index;
            const isNext = next?.disk === disk && next.index === index && state.outcome === "RUNNING";
            const isBad = fault && state.executed?.disk === disk && state.executed.index === index;
            const tone = entry.cmd ? toneOf(entry.cmd) : "empty";
            return (
              <button
                key={`${disk}-${index}`}
                type="button"
                className={`socket tone-${tone} ${on ? "is-on" : ""} ${isNext ? "is-next" : ""} ${isBad ? "is-bad" : ""}`}
                onClick={() => {
                  if (live) return;
                  onSelect(disk, index);
                  const order: (Cmd | null)[] = [null, "MOVE", "TURN_L", "TURN_R", "WAIT", "ACTION"];
                  const at = order.indexOf(entry.cmd);
                  onCommand(disk, index, order[(at + 1) % order.length] ?? null);
                }}
                aria-label={`Disk ${disk} socket ${index + 1}: ${describe(entry)}`}
              >
                {entry.cmd ? (
                  <b className={entry.cmd === "ACTION" ? "word" : ""}>
                    [{glyph(entry.cmd)}]
                  </b>
                ) : null}
                {entry.cond && <em>{COND_NAME[entry.cond.type]}</em>}
              </button>
            );
          })}
        </div>
        {level.conds.length > 0 && (
          <div className="conds" role="group" aria-label="Condition for the selected socket">
            <span>IF</span>
            {(["none", ...level.conds] as const).map((cond) => {
              const active = cond === "none" ? !selectedSlot?.cond : selectedSlot?.cond?.type === cond;
              return (
                <button
                  key={cond}
                  type="button"
                  className={active && selectedSlot ? "is-on" : ""}
                  disabled={live || !selectedSlot}
                  onClick={() => onCond(cond)}
                >
                  {cond === "none" ? "—" : COND_NAME[cond]}
                </button>
              );
            })}
          </div>
        )}
      </section>

      <div className="load-box">
        <button type="button" className="chip" onClick={() => setFocus("A")} aria-pressed={disk === "A"}>
          Load disk
        </button>
        <button type="button" className="chip" onClick={() => setFocus("B")} disabled={level.slotsB === 0} aria-pressed={disk === "B"}>
          Disk B
        </button>
        <button type="button" className={`run ${playing ? "is-stop" : ""}`} onClick={onCompile}>
          <span className="chev" aria-hidden="true">»</span>
          {playing ? "Stop run" : "Compile & run"}
          <span className="chev" aria-hidden="true">»</span>
        </button>
      </div>

      <div className="step-box">
        <div className="step">
          <span>Step back</span>
          <button type="button" className="chip" onClick={onBack} disabled={playing} aria-label="Step back">
            {"<<"}
          </button>
        </div>
        <div className="step">
          <span>Step fwd</span>
          <button type="button" className="chip" onClick={onStep} disabled={playing || state.outcome !== "RUNNING"} aria-label="Step forward">
            {">>"}
          </button>
        </div>
        <label className="speed">
          <span className="sr-only">Speed</span>
          <input
            type="range"
            min={0}
            max={2}
            step={1}
            value={speed === 1 ? 0 : speed === 2 ? 1 : 2}
            onChange={(event) => {
              const value = Number(event.target.value);
              onSpeed(value === 0 ? 1 : value === 1 ? 2 : 0);
            }}
          />
          <span className="ticks">
            <i>1x</i>
            <i>2x</i>
            <i>Instant</i>
          </span>
        </label>
      </div>

      <footer className="console-foot">
        <span className="chip-art" aria-hidden="true" />
        Memory: {used}/{slots.length} slots
      </footer>
    </aside>
  );
}

function toneOf(cmd: Cmd): string {
  if (cmd === "MOVE") return "move";
  if (cmd === "WAIT") return "wait";
  if (cmd === "ACTION") return "act";
  return "turn";
}

function glyph(cmd: Cmd): string {
  return COMMANDS.find((command) => command.cmd === cmd)?.glyph ?? "·";
}

function describe(slot: Slot | undefined): string {
  if (!slot?.cmd && !slot?.cond) return "empty, waits";
  const name = slot.cmd ? COMMANDS.find((command) => command.cmd === slot.cmd)?.name ?? slot.cmd : "Wait";
  return slot.cond ? `${name} if ${COND_NAME[slot.cond.type]}` : name;
}
