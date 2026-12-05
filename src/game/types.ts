export type Dir = "N" | "E" | "S" | "W";

export type TileKind =
  | "floor"
  | "wall"
  | "pit"
  | "exit"
  | "plate"
  | "door"
  | "red"
  | "blue";

export type Sensor =
  | "wall"
  | "pit"
  | "crate"
  | "plate"
  | "red"
  | "blue"
  | "enemy"
  | "always";

export type ActionName =
  | "step"
  | "left"
  | "right"
  | "hop"
  | "push"
  | "use"
  | "wait";

export type DiskId =
  | "wall"
  | "pit"
  | "crate"
  | "plate"
  | "red"
  | "blue"
  | "enemy"
  | "always"
  | "step"
  | "left"
  | "right"
  | "hop"
  | "push"
  | "use"
  | "wait";

export type SlotId = "if1" | "if2" | "then1" | "elif1" | "then2" | "else";

export type Program = Record<SlotId, DiskId | null>;

export type Pos = { x: number; y: number };

export type Note =
  | "idle"
  | "step"
  | "turn"
  | "hop"
  | "push"
  | "use"
  | "wait"
  | "bonk"
  | "fizzle"
  | "fall"
  | "caught";

export type Outcome = "play" | "won" | "reboot";

export type Crate = { id: number; x: number; y: number };

export type Enemy = {
  id: string;
  path: Pos[];
  index: number;
};

export type World = {
  width: number;
  height: number;
  tiles: TileKind[][];
  robot: { x: number; y: number; facing: Dir };
  crates: Crate[];
  enemies: Enemy[];
  doorsOpen: boolean;
  plateSpent: boolean;
  spentPads: string[];
  plugs: string[];
  outcome: Outcome;
  lastNote: Note | null;
  tick: number;
};

export type LevelDef = {
  id: string;
  name: string;
  log: string;
  hint: string;
  rows: string[];
  facing: Dir;
  disks: DiskId[];
  slots: SlotId[];
  hintDisks: DiskId[];
  solution: Partial<Record<SlotId, DiskId>>;
  enemies?: { id: string; path: Pos[]; start: number }[];
};
