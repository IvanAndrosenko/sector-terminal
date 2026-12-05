import { useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { DISKS, SLOT_IDS, slotAccepts, withDisk, withoutDisk } from "../game/disks.ts";
import type { Decision } from "../game/engine.ts";
import type { DiskId, LevelDef, Program, SlotId } from "../game/types.ts";

type Drag = {
  disk: DiskId;
  x: number;
  y: number;
  ox: number;
  oy: number;
  active: boolean;
};

export function Drive({
  level,
  program,
  decision,
  powered,
  slow,
  hint,
  selected,
  onProgram,
  onSelect,
  onPower,
  onBeat,
  onSlow,
}: {
  level: LevelDef;
  program: Program;
  decision: Decision;
  powered: boolean;
  slow: boolean;
  hint: 0 | 1 | 2;
  selected: DiskId | null;
  onProgram: (program: Program) => void;
  onSelect: (disk: DiskId | null) => void;
  onPower: () => void;
  onBeat: () => void;
  onSlow: () => void;
}) {
  const [drag, setDrag] = useState<Drag | null>(null);
  const suppressClick = useRef(false);
  const rack = level.disks.filter((disk) => !SLOT_IDS.some((slot) => program[slot] === disk));
  const hinted = hint >= 1;

  function commit(next: Program) {
    if (SLOT_IDS.every((slot) => next[slot] === program[slot])) return;
    onProgram(next);
  }

  function onDiskPointerDown(event: ReactPointerEvent<HTMLButtonElement>, disk: DiskId) {
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({
      disk,
      x: event.clientX,
      y: event.clientY,
      ox: event.clientX,
      oy: event.clientY,
      active: false,
    });
  }

  function onDiskPointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
    setDrag((current) => {
      if (!current || current.disk !== diskFrom(event)) return current;
      const active =
        current.active || Math.hypot(event.clientX - current.ox, event.clientY - current.oy) > 6;
      return { ...current, x: event.clientX, y: event.clientY, active };
    });
  }

  function onDiskPointerUp(event: ReactPointerEvent<HTMLButtonElement>, disk: DiskId) {
    const current = drag;
    setDrag(null);
    if (!current || current.disk !== disk) return;
    if (!current.active) return;
    suppressClick.current = true;
    const hit = document.elementFromPoint(event.clientX, event.clientY);
    const slot = hit?.closest<HTMLElement>("[data-slot]")?.dataset.slot as SlotId | undefined;
    if (slot && level.slots.includes(slot) && slotAccepts(slot, disk)) {
      commit(withDisk(program, slot, disk));
      onSelect(null);
      return;
    }
    if (hit?.closest("[data-rack]")) commit(withoutDisk(program, disk));
  }

  function onDiskClick(disk: DiskId) {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    const home = SLOT_IDS.find((slot) => program[slot] === disk);
    if (selected && selected !== disk && home && slotAccepts(home, selected)) {
      commit(withDisk(program, home, selected));
      return;
    }
    if (!selected && home) {
      commit(withoutDisk(program, disk));
      return;
    }
    onSelect(disk);
  }

  function onWellClick(slot: SlotId) {
    if (!selected || !level.slots.includes(slot) || !slotAccepts(slot, selected)) return;
    commit(withDisk(program, slot, selected));
  }

  const standby = !powered;
  const readout =
    decision.reason.startsWith("Pip will") && standby
      ? `Standby. ${decision.reason}`
      : standby
        ? `Standby. ${decision.reason}`
        : decision.reason;

  return (
    <aside className="bay">
      <div className="bay-head">
        <span>Drive bay</span>
        <span className="serial">PIP-04</span>
      </div>

      <div className="readout-row">
        <svg id="beat-ring" viewBox="0 0 36 36" className={powered ? "is-live" : ""} aria-hidden="true">
          <circle className="track" cx="18" cy="18" r="14" />
          <circle className="value" cx="18" cy="18" r="14" />
        </svg>
        <p className="readout" aria-live="polite">
          <span className={`lamp ${powered ? "is-on" : ""}`} />
          {readout}
        </p>
      </div>

      <div className="controls">
        <button
          type="button"
          className={`power ${powered ? "is-on" : ""}`}
          aria-pressed={powered}
          aria-label={powered ? "Power is on. Activate to switch off." : "Power is off. Activate to switch on."}
          onClick={onPower}
        >
          <span className="power-lamp" />
          <span className="power-word">
            <small>Power</small>
            {powered ? "ON" : "OFF"}
          </span>
        </button>
        <button type="button" className="minor" onClick={onBeat} disabled={powered}>
          Single beat
        </button>
        <button type="button" className={`minor ${slow ? "is-on" : ""}`} onClick={onSlow} aria-pressed={slow}>
          {slow ? "Slow pace" : "Normal pace"}
        </button>
      </div>

      <div className="clauses">
        {!level.slots.includes("if1") ? (
          <div className="clause clause-do">
            <Slot
              id="then1"
              label="DO"
              program={program}
              selected={selected}
              hinted={hinted}
              hintDisks={level.hintDisks}
              dragDisk={drag?.active ? drag.disk : null}
              enabled
              onWellClick={onWellClick}
              onDiskPointerDown={onDiskPointerDown}
              onDiskPointerMove={onDiskPointerMove}
              onDiskPointerUp={onDiskPointerUp}
              onDiskClick={onDiskClick}
            />
          </div>
        ) : (
          <>
            <div className="clause clause-if">
              <Slot id="if1" label="IF" program={program} selected={selected} hinted={hinted} hintDisks={level.hintDisks} dragDisk={drag?.active ? drag.disk : null} enabled={level.slots.includes("if1")} onWellClick={onWellClick} onDiskPointerDown={onDiskPointerDown} onDiskPointerMove={onDiskPointerMove} onDiskPointerUp={onDiskPointerUp} onDiskClick={onDiskClick} />
              {level.slots.includes("if2") && (
                <Slot id="if2" label="AND" program={program} selected={selected} hinted={hinted} hintDisks={level.hintDisks} dragDisk={drag?.active ? drag.disk : null} enabled onWellClick={onWellClick} onDiskPointerDown={onDiskPointerDown} onDiskPointerMove={onDiskPointerMove} onDiskPointerUp={onDiskPointerUp} onDiskClick={onDiskClick} />
              )}
              <Slot id="then1" label="THEN" program={program} selected={selected} hinted={hinted} hintDisks={level.hintDisks} dragDisk={drag?.active ? drag.disk : null} enabled onWellClick={onWellClick} onDiskPointerDown={onDiskPointerDown} onDiskPointerMove={onDiskPointerMove} onDiskPointerUp={onDiskPointerUp} onDiskClick={onDiskClick} />
            </div>
            {level.slots.includes("elif1") && (
              <div className="clause clause-elif">
                <Slot id="elif1" label="ELSE IF" program={program} selected={selected} hinted={hinted} hintDisks={level.hintDisks} dragDisk={drag?.active ? drag.disk : null} enabled onWellClick={onWellClick} onDiskPointerDown={onDiskPointerDown} onDiskPointerMove={onDiskPointerMove} onDiskPointerUp={onDiskPointerUp} onDiskClick={onDiskClick} />
                <Slot id="then2" label="THEN" program={program} selected={selected} hinted={hinted} hintDisks={level.hintDisks} dragDisk={drag?.active ? drag.disk : null} enabled onWellClick={onWellClick} onDiskPointerDown={onDiskPointerDown} onDiskPointerMove={onDiskPointerMove} onDiskPointerUp={onDiskPointerUp} onDiskClick={onDiskClick} />
              </div>
            )}
            {level.slots.includes("else") && (
              <div className="clause clause-else">
                <Slot id="else" label="ELSE" program={program} selected={selected} hinted={hinted} hintDisks={level.hintDisks} dragDisk={drag?.active ? drag.disk : null} enabled onWellClick={onWellClick} onDiskPointerDown={onDiskPointerDown} onDiskPointerMove={onDiskPointerMove} onDiskPointerUp={onDiskPointerUp} onDiskClick={onDiskClick} />
              </div>
            )}
          </>
        )}
      </div>

      <div className="rack-block">
        <div className="rack-label">Floppy rack</div>
        <div className="rack" data-rack>
          {rack.length === 0 && <p className="rack-empty">Every disk is in the drive.</p>}
          {rack.map((disk) => (
            <DiskButton
              key={disk}
              disk={disk}
              selected={selected === disk}
              hinted={hinted && level.hintDisks.includes(disk)}
              ghosting={drag?.active === true && drag.disk === disk}
              onPointerDown={onDiskPointerDown}
              onPointerMove={onDiskPointerMove}
              onPointerUp={onDiskPointerUp}
              onClick={onDiskClick}
            />
          ))}
        </div>
        <p className="blurb">
          {selected
            ? DISKS[selected].blurb
            : "Coral tab is a condition. Violet tab is an action. Click a disk, then a slot — or drag it. Click a seated disk to eject it."}
        </p>
        {hint >= 2 && <p className="hint-text">{level.hint}</p>}
      </div>

      <p className="keys">Space power · B beat · R reset · H hint · M mute</p>

      {drag?.active && (
        <div className="drag-ghost" style={{ left: drag.x, top: drag.y }}>
          <DiskFace disk={drag.disk} />
        </div>
      )}
    </aside>
  );
}

function diskFrom(event: ReactPointerEvent<HTMLButtonElement>): DiskId | null {
  return (event.currentTarget.dataset.disk as DiskId | undefined) ?? null;
}

function Slot({
  id,
  label,
  program,
  selected,
  hinted,
  hintDisks,
  dragDisk,
  enabled,
  onWellClick,
  onDiskPointerDown,
  onDiskPointerMove,
  onDiskPointerUp,
  onDiskClick,
}: {
  id: SlotId;
  label: string;
  program: Program;
  selected: DiskId | null;
  hinted: boolean;
  hintDisks: DiskId[];
  dragDisk: DiskId | null;
  enabled: boolean;
  onWellClick: (slot: SlotId) => void;
  onDiskPointerDown: (event: ReactPointerEvent<HTMLButtonElement>, disk: DiskId) => void;
  onDiskPointerMove: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onDiskPointerUp: (event: ReactPointerEvent<HTMLButtonElement>, disk: DiskId) => void;
  onDiskClick: (disk: DiskId) => void;
}) {
  const disk = program[id];
  const hot = Boolean(
    (selected && slotAccepts(id, selected)) || (dragDisk && slotAccepts(id, dragDisk)),
  );
  return (
    <div className={`slot ${hot ? "is-hot" : ""} ${enabled ? "" : "is-off"}`}>
      <span className="slot-name">{label}</span>
      <div
        className="well"
        data-slot={id}
        onClick={() => onWellClick(id)}
        onKeyDown={(event) => {
          if (!disk && (event.key === "Enter" || event.key === " ")) {
            event.preventDefault();
            event.stopPropagation();
            onWellClick(id);
          }
        }}
        role={disk ? undefined : "button"}
        tabIndex={disk ? undefined : 0}
        aria-label={disk ? undefined : `${label} slot, empty`}
      >
        {disk ? (
          <DiskButton
            disk={disk}
            selected={selected === disk}
            hinted={hinted && hintDisks.includes(disk)}
            ghosting={dragDisk === disk}
            onPointerDown={onDiskPointerDown}
            onPointerMove={onDiskPointerMove}
            onPointerUp={onDiskPointerUp}
            onClick={onDiskClick}
          />
        ) : (
          <span className="well-empty">empty</span>
        )}
      </div>
    </div>
  );
}

function DiskButton({
  disk,
  selected,
  hinted,
  ghosting,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onClick,
}: {
  disk: DiskId;
  selected: boolean;
  hinted: boolean;
  ghosting: boolean;
  onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>, disk: DiskId) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLButtonElement>, disk: DiskId) => void;
  onClick: (disk: DiskId) => void;
}) {
  return (
    <button
      type="button"
      className={`disk ${DISKS[disk].kind} ${selected ? "is-selected" : ""} ${hinted ? "is-hinted" : ""} ${ghosting ? "is-ghosting" : ""}`}
      data-disk={disk}
      aria-pressed={selected}
      aria-label={`${DISKS[disk].label}. ${DISKS[disk].blurb}`}
      onPointerDown={(event) => onPointerDown(event, disk)}
      onPointerMove={onPointerMove}
      onPointerUp={(event) => onDiskUp(event, disk, onPointerUp)}
      onClick={(event) => {
        event.stopPropagation();
        onClick(disk);
      }}
    >
      <DiskFace disk={disk} />
    </button>
  );
}

function onDiskUp(
  event: ReactPointerEvent<HTMLButtonElement>,
  disk: DiskId,
  handler: (event: ReactPointerEvent<HTMLButtonElement>, disk: DiskId) => void,
) {
  event.stopPropagation();
  handler(event, disk);
}

function DiskFace({ disk }: { disk: DiskId }) {
  const def = DISKS[disk];
  return (
    <>
      <span className="shutter" />
      <span className="label">
        {def.chip && <i className={`chip chip-${def.chip}`} />}
        {def.label}
      </span>
      <span className={`tab ${def.kind}`} />
    </>
  );
}
