import { useState } from "react";
import type { Cmd, Cond, DiskId, Level, Slot, TurnState } from "../game/types.ts";
import { upcomingSlot } from "../game/engine.ts";

const COMMANDS: { cmd: Cmd; glyph: string; name: string }[] = [
  { cmd: "MOVE", glyph: "↑", name: "Move" },
  { cmd: "TURN_L", glyph: "↺", name: "Turn left" },
  { cmd: "TURN_R", glyph: "↻", name: "Turn right" },
  { cmd: "WAIT", glyph: "⧗", name: "Wait" },
  { cmd: "ACTION", glyph: "⚙", name: "Take" },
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
  onSelect,
  onCommand,
  onCond,
  onCompile,
  onStep,
  onBack,
  onReset,
  playing,
  speed,
  onSpeed,
  ghost,
  onGhost,
  hint,
  onHint,
  muted,
  onMute,
}: {
  level: Level;
  state: TurnState;
  authored: Record<DiskId, Slot[]>;
  live: boolean;
  selected: { disk: DiskId; index: number } | null;
  onSelect: (disk: DiskId, index: number) => void;
  onCommand: (cmd: Cmd) => void;
  onCond: (cond: Cond["type"] | "none") => void;
  onCompile: () => void;
  onStep: () => void;
  onBack: () => void;
  onReset: () => void;
  playing: boolean;
  speed: 0 | 1 | 2;
  onSpeed: (speed: 0 | 1 | 2) => void;
  ghost: boolean;
  onGhost: () => void;
  hint: 0 | 1 | 2;
  onHint: () => void;
  muted: boolean;
  onMute: () => void;
}) {
  const next = upcomingSlot(level, state);
  const shown = live ? state.disks : authored;
  const [focus, setFocus] = useState<DiskId>("A");
  const slots = shown[focus];
  const used = slots.filter((entry) => entry.cmd || entry.cond).length;
  const led = state.outcome === "ERROR" ? "fault" : state.outcome === "WIN" ? "win" : playing ? "run" : "idle";

  return (
    <aside className="memory">
      <div className="drive-row">
        <div className={`leds ${led}`} aria-hidden="true">
          <i className="red" />
          <i className="amber" />
          <i className="green" />
        </div>
        <button
          type="button"
          className={`drive ${focus === "A" ? "is-active" : ""}`}
          onClick={() => setFocus("A")}
        >
          <span className="shutter" />
          <span className="letter">A</span>
          <span className="lines" />
        </button>
        <button
          type="button"
          className={`drive ${focus === "B" ? "is-active" : ""}`}
          disabled={level.slotsB === 0}
          onClick={() => setFocus("B")}
        >
          <span className="shutter" />
          <span className="letter">B</span>
          <span className="lines" />
        </button>
      </div>

      <h2>Program memory</h2>
      <Disk
        id={focus}
        slots={slots}
        selected={selected}
        next={next}
        executed={state.executed}
        fault={state.outcome === "ERROR"}
        onSelect={onSelect}
        locked={live}
      />

      <div className="palette" aria-label="Instructions">
        {COMMANDS.map((command) => (
          <button
            key={command.cmd}
            type="button"
            className={`cmd tone-${tone(command.cmd)}`}
            disabled={live || !selected || selected.disk !== focus}
            onClick={() => onCommand(command.cmd)}
          >
            <b>{command.glyph}</b>
            <small>{command.name}</small>
          </button>
        ))}
      </div>

      {level.conds.length > 0 && (
        <div className="conds">
          <span>Condition</span>
          <button type="button" className="cond" disabled={live || !selected} onClick={() => onCond("none")}>
            None
          </button>
          {level.conds.map((cond) => (
            <button
              key={cond}
              type="button"
              className="cond"
              disabled={live || !selected}
              onClick={() => onCond(cond)}
            >
              {COND_NAME[cond]}
            </button>
          ))}
        </div>
      )}

      <p className="lock-note">
        {live
          ? "Reset to edit the disks. Step back rewinds the run."
          : "Select a socket, then an instruction. Click it again to clear."}
      </p>

      <div className="load-row">
        <button type="button" onClick={() => setFocus("A")}>
          Load disk
        </button>
        <button type="button" onClick={() => setFocus("B")} disabled={level.slotsB === 0}>
          Disk B
        </button>
        <button type="button" className="run" onClick={onCompile}>
          {playing ? "Stop" : "Compile & run"}
        </button>
      </div>

      <div className="step-row">
        <label>
          Step back
          <button type="button" onClick={onBack} disabled={playing}>
            {"<<"}
          </button>
        </label>
        <label>
          Step fwd
          <button type="button" onClick={onStep} disabled={playing || state.outcome !== "RUNNING"}>
            {">>"}
          </button>
        </label>
        <div className="speed-box">
          <span>Speed</span>
          <div className="speeds" role="group" aria-label="Simulation speed">
            {(
              [
                [1, "1×"],
                [2, "2×"],
                [0, "Instant"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                aria-pressed={speed === value}
                className={speed === value ? "is-on" : ""}
                onClick={() => onSpeed(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="memory-foot">
        <button type="button" className={ghost ? "is-on" : ""} aria-pressed={ghost} onClick={onGhost}>
          Ghost
        </button>
        <button type="button" onClick={onMute} aria-pressed={muted}>
          {muted ? "Muted" : "Sound"}
        </button>
        <button type="button" onClick={onReset}>
          Reset
        </button>
        <span>
          Memory: {used}/{slots.length} slots
        </span>
      </div>

      <div className="terminal" aria-live="polite">
        <p className={state.outcome === "ERROR" ? "bad" : state.outcome === "WIN" ? "good" : ""}>
          {state.turn === 0 ? "READY" : `T${String(state.turn).padStart(2, "0")}  ${state.log}`}
        </p>
        <p className="term-sub">
          {next
            ? `NEXT ${next.disk}${String(next.index + 1).padStart(2, "0")} ${glyphOf(shown[next.disk][next.index])}`
            : state.outcome}
        </p>
      </div>

      <div className="hint-row">
        <button type="button" onClick={onHint}>
          {hint === 0 ? "Hint" : hint === 1 ? "Load disks" : "Loaded"}
        </button>
        {hint >= 1 && <p>{level.hint}</p>}
      </div>
    </aside>
  );
}

function Disk({
  id,
  slots,
  selected,
  next,
  executed,
  fault,
  onSelect,
  locked,
}: {
  id: DiskId;
  slots: Slot[];
  selected: { disk: DiskId; index: number } | null;
  next: { disk: DiskId; index: number } | null;
  executed: { disk: DiskId; index: number } | null;
  fault: boolean;
  onSelect: (disk: DiskId, index: number) => void;
  locked: boolean;
}) {
  return (
    <section className={locked ? "is-locked" : ""} aria-label={`Disk ${id}`}>
      <div className="sockets">
        {slots.map((entry, index) => {
          const on = selected?.disk === id && selected.index === index;
          const isNext = next?.disk === id && next.index === index;
          const isBad = fault && executed?.disk === id && executed.index === index;
          return (
            <button
              key={`${id}-${index}`}
              type="button"
              className={`socket ${entry.cmd ? `tone-${tone(entry.cmd)}` : ""} ${on ? "is-on" : ""} ${isNext ? "is-next" : ""} ${isBad ? "is-bad" : ""}`}
              onClick={() => onSelect(id, index)}
              aria-pressed={on}
              aria-label={`Disk ${id} socket ${index + 1}`}
            >
              <small>{String(index + 1).padStart(2, "0")}</small>
              <b className={entry.cmd ? `tone-${tone(entry.cmd)}` : ""}>{entry.cmd ? glyph(entry.cmd) : ""}</b>
              {entry.cond && <em>{COND_NAME[entry.cond.type]}</em>}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function tone(cmd: Cmd): string {
  if (cmd === "MOVE") return "move";
  if (cmd === "WAIT") return "wait";
  return "turn";
}

function glyph(cmd: Cmd): string {
  return COMMANDS.find((command) => command.cmd === cmd)?.glyph ?? "·";
}

function glyphOf(slot: Slot | undefined): string {
  if (!slot?.cmd && !slot?.cond) return "WAIT";
  const name = slot.cmd ? COMMANDS.find((command) => command.cmd === slot.cmd)?.name ?? slot.cmd : "WAIT";
  return slot.cond ? `${name} IF ${COND_NAME[slot.cond.type]}` : name;
}
