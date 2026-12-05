import type { Cmd, Cond, DiskId, Level, Slot, TurnState } from "../game/types.ts";
import { upcomingSlot } from "../game/engine.ts";

const COMMANDS: { cmd: Cmd; glyph: string; name: string }[] = [
  { cmd: "MOVE", glyph: "↑", name: "Move" },
  { cmd: "TURN_L", glyph: "↺", name: "Turn left" },
  { cmd: "TURN_R", glyph: "↻", name: "Turn right" },
  { cmd: "WAIT", glyph: "⧗", name: "Wait" },
  { cmd: "ACTION", glyph: "⚙", name: "Action" },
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

  return (
    <aside className="memory">
      <div className="memory-head">
        <span>Program memory</span>
        <button type="button" className="texty" onClick={onMute} aria-pressed={muted}>
          {muted ? "Muted" : "Sound"}
        </button>
      </div>

      <Disk
        id="A"
        slots={shown.A}
        selected={selected}
        next={next}
        executed={state.executed}
        fault={state.outcome === "ERROR"}
        onSelect={onSelect}
        locked={live}
      />
      {level.slotsB > 0 && (
        <Disk
          id="B"
          slots={shown.B}
          selected={selected}
          next={next}
          executed={state.executed}
          fault={state.outcome === "ERROR"}
          onSelect={onSelect}
          locked={live}
        />
      )}

      <div className="palette" aria-label="Instructions">
        {COMMANDS.map((command) => (
          <button
            key={command.cmd}
            type="button"
            className="cmd"
            disabled={live || !selected}
            onClick={() => onCommand(command.cmd)}
          >
            <b>{command.glyph}</b>
            {command.name}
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

      <div className="transport">
        <button type="button" className="run" onClick={onCompile}>
          {playing ? "Stop" : "Compile & run"}
        </button>
        <button type="button" onClick={onBack} disabled={playing}>
          Step −1
        </button>
        <button type="button" onClick={onStep} disabled={playing || state.outcome !== "RUNNING"}>
          Step +1
        </button>
        <button type="button" onClick={onReset}>
          Reset
        </button>
      </div>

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
      <button type="button" className={`preview-toggle ${ghost ? "is-on" : ""}`} aria-pressed={ghost} onClick={onGhost}>
        Ghost preview {ghost ? "on" : "off"}
      </button>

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
    <section className={`floppy ${locked ? "is-locked" : ""}`}>
      <header>
        <span className="shutter" />
        <strong>DISK {id}</strong>
      </header>
      <div className="sockets">
        {slots.map((entry, index) => {
          const on = selected?.disk === id && selected.index === index;
          const isNext = next?.disk === id && next.index === index;
          const isBad = fault && executed?.disk === id && executed.index === index;
          return (
            <button
              key={`${id}-${index}`}
              type="button"
              className={`socket ${on ? "is-on" : ""} ${isNext ? "is-next" : ""} ${isBad ? "is-bad" : ""}`}
              onClick={() => onSelect(id, index)}
              aria-pressed={on}
              aria-label={`Disk ${id} socket ${index + 1}`}
            >
              <small>{String(index + 1).padStart(2, "0")}</small>
              <b>{entry.cmd ? glyph(entry.cmd) : "·"}</b>
              {entry.cond && <em>{COND_NAME[entry.cond.type]}</em>}
            </button>
          );
        })}
      </div>
    </section>
  );
}

function glyph(cmd: Cmd): string {
  return COMMANDS.find((command) => command.cmd === cmd)?.glyph ?? "·";
}

function glyphOf(slot: Slot | undefined): string {
  if (!slot?.cmd && !slot?.cond) return "WAIT";
  const name = slot.cmd ? COMMANDS.find((command) => command.cmd === slot.cmd)?.name ?? slot.cmd : "WAIT";
  return slot.cond ? `${name} IF ${COND_NAME[slot.cond.type]}` : name;
}
