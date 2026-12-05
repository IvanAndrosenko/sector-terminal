export type Dir = "N" | "E" | "S" | "W";

export type Cmd = "MOVE" | "TURN_L" | "TURN_R" | "WAIT" | "ACTION";

export type DiskId = "A" | "B";

export type Cond =
  | { type: "obstacle" }
  | { type: "key" }
  | { type: "mark" }
  | { type: "always" }
  | { type: "every"; n: number };

export type Slot = { cmd: Cmd | null; cond: Cond | null };

export type Item = "armor" | "spring" | "cutter" | "turbo" | "tongs" | "cell";

export type Cell =
  | "wall"
  | "floor"
  | "pit"
  | "oil"
  | "goal"
  | "mark"
  | "key"
  | "gate"
  | "switch"
  | "plate"
  | "cache"
  | "fragile"
  | "laser"
  | "overwrite";

export type Outcome = "RUNNING" | "WIN" | "ERROR";

export type Pos = { x: number; y: number };

export type Enemy = {
  id: string;
  x: number;
  y: number;
  dir: Dir;
  loop: Cmd[];
  pc: number;
};

export type TurnState = {
  turn: number;
  robot: { x: number; y: number; dir: Dir };
  activeDisk: DiskId;
  slotIndex: Record<DiskId, number>;
  disks: Record<DiskId, Slot[]>;
  hasKey: boolean;
  keyPos: Pos | null;
  openGates: string[];
  switchesOn: boolean;
  bridged: string[];
  lasersDisabled: boolean;
  energy: number | null;
  armor: boolean;
  spring: number;
  cutter: number;
  turbo: number;
  tongs: "none" | "ready" | "holding";
  blocks: Pos[];
  takenCaches: string[];
  goneFragile: string[];
  enemies: Enemy[];
  outcome: Outcome;
  log: string;
  executed: { disk: DiskId; index: number } | null;
  failAt: Pos | null;
};

export type Level = {
  id: string;
  name: string;
  sector: 1 | 2 | 3 | 4 | 5;
  sectorName: string;
  briefing: string;
  hint: string;
  width: number;
  height: number;
  grid: Cell[][];
  start: { x: number; y: number; dir: Dir };
  goal: Pos;
  maxTurns: number;
  energy: number | null;
  slotsA: number;
  slotsB: number;
  conds: Cond["type"][];
  mustKey: boolean;
  pits: Pos[];
  oils: Pos[];
  marks: Pos[];
  lasers: { x: number; y: number; phase: "even" | "odd" | "always" }[];
  caches: { x: number; y: number; item: Item }[];
  gates: { x: number; y: number; opensWith: "key" | "switch" | "plate" }[];
  switches: Pos[];
  plates: Pos[];
  fragile: Pos[];
  overwrites: { x: number; y: number; slot: number; cmd: Cmd; cond: Cond | null }[];
  bridgeOnSwitch: boolean;
  lasersOnSwitch: boolean;
  key: Pos | null;
  blocks: Pos[];
  enemies: { x: number; y: number; dir: Dir; loop: Cmd[] }[];
  gear: {
    armor: boolean;
    spring: number;
    cutter: number;
    turbo: number;
    tongs: "none" | "ready";
  };
  solution: { A: Slot[]; B: Slot[] };
};
