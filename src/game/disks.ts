import type { ActionName, DiskId, Sensor, SlotId } from "./types.ts";

export type DiskDef = {
  id: DiskId;
  kind: "cond" | "action";
  label: string;
  blurb: string;
  sensor?: Sensor;
  action?: ActionName;
  chip?: string;
};

export const DISKS: Record<DiskId, DiskDef> = {
  wall: {
    id: "wall",
    kind: "cond",
    label: "WALL",
    blurb: "True when a wall or a closed door is in front of Pip.",
    sensor: "wall",
  },
  pit: {
    id: "pit",
    kind: "cond",
    label: "PIT",
    blurb: "True when the next tile is an open hole.",
    sensor: "pit",
  },
  crate: {
    id: "crate",
    kind: "cond",
    label: "CRATE",
    blurb: "True when a crate is on the next tile.",
    sensor: "crate",
  },
  plate: {
    id: "plate",
    kind: "cond",
    label: "PLATE",
    blurb: "True while Pip stands on an unused floor plate.",
    sensor: "plate",
  },
  red: {
    id: "red",
    kind: "cond",
    label: "RED",
    blurb: "True while Pip stands on fresh red paint.",
    sensor: "red",
    chip: "red",
  },
  blue: {
    id: "blue",
    kind: "cond",
    label: "BLUE",
    blurb: "True while Pip stands on fresh blue paint.",
    sensor: "blue",
    chip: "blue",
  },
  enemy: {
    id: "enemy",
    kind: "cond",
    label: "SWEEP",
    blurb: "True when a sweeper occupies the tile in front of Pip.",
    sensor: "enemy",
  },
  always: {
    id: "always",
    kind: "cond",
    label: "ALWAYS",
    blurb: "Always true. A blank condition.",
    sensor: "always",
  },
  step: {
    id: "step",
    kind: "action",
    label: "STEP",
    blurb: "Walk one tile forward.",
    action: "step",
  },
  left: {
    id: "left",
    kind: "action",
    label: "TURN L",
    blurb: "Turn left. Pip stays on the same tile.",
    action: "left",
  },
  right: {
    id: "right",
    kind: "action",
    label: "TURN R",
    blurb: "Turn right. Pip stays on the same tile.",
    action: "right",
  },
  hop: {
    id: "hop",
    kind: "action",
    label: "HOP",
    blurb: "Jump a single pit and land on the tile beyond it.",
    action: "hop",
  },
  push: {
    id: "push",
    kind: "action",
    label: "PUSH",
    blurb: "Push a crate forward. A crate shoved into a pit wedges there and becomes a bridge.",
    action: "push",
  },
  use: {
    id: "use",
    kind: "action",
    label: "USE",
    blurb: "Trigger the plate Pip is standing on. The door latches open.",
    action: "use",
  },
  wait: {
    id: "wait",
    kind: "action",
    label: "WAIT",
    blurb: "Stay put for one beat.",
    action: "wait",
  },
};

export const SLOT_IDS: SlotId[] = ["if1", "if2", "then1", "elif1", "then2", "else"];

export const SLOT_ACCEPTS: Record<SlotId, "cond" | "action"> = {
  if1: "cond",
  if2: "cond",
  then1: "action",
  elif1: "cond",
  then2: "action",
  else: "action",
};

export function emptyProgram(): Record<SlotId, DiskId | null> {
  return {
    if1: null,
    if2: null,
    then1: null,
    elif1: null,
    then2: null,
    else: null,
  };
}

export function withDisk(
  program: Record<SlotId, DiskId | null>,
  slot: SlotId,
  disk: DiskId,
): Record<SlotId, DiskId | null> {
  const next = { ...program };
  for (const key of SLOT_IDS) {
    if (next[key] === disk) next[key] = null;
  }
  next[slot] = disk;
  return next;
}

export function withoutDisk(
  program: Record<SlotId, DiskId | null>,
  disk: DiskId,
): Record<SlotId, DiskId | null> {
  const next = { ...program };
  for (const key of SLOT_IDS) {
    if (next[key] === disk) next[key] = null;
  }
  return next;
}

export function slotAccepts(slot: SlotId, disk: DiskId): boolean {
  return SLOT_ACCEPTS[slot] === DISKS[disk].kind;
}

export function verb(action: ActionName): string {
  switch (action) {
    case "step":
      return "step";
    case "left":
      return "turn left";
    case "right":
      return "turn right";
    case "hop":
      return "hop";
    case "push":
      return "push";
    case "use":
      return "use the plate";
    case "wait":
      return "wait";
  }
}
