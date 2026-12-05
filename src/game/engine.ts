import { DISKS, verb } from "./disks.ts";
import type {
  ActionName,
  Dir,
  DiskId,
  LevelDef,
  Note,
  Pos,
  Program,
  Sensor,
  SlotId,
  TileKind,
  World,
} from "./types.ts";

const DIRS: Dir[] = ["N", "E", "S", "W"];

export function turnDir(dir: Dir, way: "L" | "R"): Dir {
  const index = DIRS.indexOf(dir);
  return DIRS[(index + (way === "R" ? 1 : 3)) % 4];
}

export function aheadOf(pos: Pos, dir: Dir, distance = 1): Pos {
  switch (dir) {
    case "N":
      return { x: pos.x, y: pos.y - distance };
    case "E":
      return { x: pos.x + distance, y: pos.y };
    case "S":
      return { x: pos.x, y: pos.y + distance };
    case "W":
      return { x: pos.x - distance, y: pos.y };
  }
}

export function keyOf(pos: Pos): string {
  return `${pos.x},${pos.y}`;
}

const CHAR_TILE: Record<string, TileKind | "spawn" | "crate"> = {
  "#": "wall",
  ".": "floor",
  "~": "pit",
  E: "exit",
  P: "plate",
  D: "door",
  R: "red",
  B: "blue",
  S: "spawn",
  C: "crate",
};

export function createWorld(level: LevelDef): World {
  const height = level.rows.length;
  const width = level.rows[0]?.length ?? 0;
  if (height === 0 || width === 0) throw new Error(`Level ${level.id} is empty`);

  const tiles: TileKind[][] = [];
  const crates: World["crates"] = [];
  let spawn: Pos | null = null;
  let exits = 0;

  for (let y = 0; y < height; y++) {
    const row = level.rows[y];
    if (row.length !== width) throw new Error(`Level ${level.id} has a ragged row`);
    const line: TileKind[] = [];
    for (let x = 0; x < width; x++) {
      const ch = row[x];
      const kind = CHAR_TILE[ch];
      if (!kind) throw new Error(`Level ${level.id} has unknown tile '${ch}'`);
      if (kind === "spawn") {
        if (spawn) throw new Error(`Level ${level.id} has two spawns`);
        spawn = { x, y };
        line.push("floor");
      } else if (kind === "crate") {
        crates.push({ id: crates.length + 1, x, y });
        line.push("floor");
      } else {
        if (kind === "exit") exits += 1;
        line.push(kind);
      }
    }
    tiles.push(line);
  }

  if (!spawn) throw new Error(`Level ${level.id} has no spawn`);
  if (exits !== 1) throw new Error(`Level ${level.id} should have one exit`);

  return {
    width,
    height,
    tiles,
    robot: { x: spawn.x, y: spawn.y, facing: level.facing },
    crates,
    enemies: (level.enemies ?? []).map((enemy) => ({
      id: enemy.id,
      path: enemy.path.map((pos) => ({ ...pos })),
      index: enemy.start,
    })),
    doorsOpen: false,
    plateSpent: false,
    spentPads: [],
    plugs: [],
    outcome: "play",
    lastNote: null,
    tick: 0,
  };
}

function clone(world: World): World {
  return {
    ...world,
    robot: { ...world.robot },
    crates: world.crates.map((crate) => ({ ...crate })),
    enemies: world.enemies.map((enemy) => ({
      ...enemy,
      path: enemy.path.map((pos) => ({ ...pos })),
    })),
    spentPads: [...world.spentPads],
    plugs: [...world.plugs],
  };
}

export function tileAt(world: World, x: number, y: number): TileKind | null {
  if (x < 0 || y < 0 || x >= world.width || y >= world.height) return null;
  return world.tiles[y][x] ?? null;
}

function plugged(world: World, pos: Pos): boolean {
  return world.plugs.includes(keyOf(pos));
}

function crateAt(world: World, pos: Pos): number {
  return world.crates.findIndex((crate) => crate.x === pos.x && crate.y === pos.y);
}

export function enemyAt(world: World, pos: Pos): boolean {
  return world.enemies.some((enemy) => {
    const at = enemy.path[enemy.index];
    return at.x === pos.x && at.y === pos.y;
  });
}

function solidAhead(world: World, pos: Pos): boolean {
  const tile = tileAt(world, pos.x, pos.y);
  if (tile === null || tile === "wall") return true;
  if (tile === "door" && !world.doorsOpen) return true;
  return false;
}

export function sensorTrue(world: World, sensor: Sensor): boolean {
  const front = aheadOf(world.robot, world.robot.facing);
  switch (sensor) {
    case "always":
      return true;
    case "wall":
      return solidAhead(world, front);
    case "pit": {
      const tile = tileAt(world, front.x, front.y);
      return tile === "pit" && !plugged(world, front);
    }
    case "crate":
      return crateAt(world, front) >= 0;
    case "plate":
      return tileAt(world, world.robot.x, world.robot.y) === "plate" && !world.plateSpent;
    case "red":
    case "blue": {
      const here = tileAt(world, world.robot.x, world.robot.y);
      return here === sensor && !world.spentPads.includes(keyOf(world.robot));
    }
    case "enemy":
      return enemyAt(world, front);
  }
}

const TRUE_PHRASE: Record<Sensor, string> = {
  wall: "a wall is ahead",
  pit: "a pit is ahead",
  crate: "a crate is ahead",
  plate: "Pip is on the plate",
  red: "Pip is on red paint",
  blue: "Pip is on blue paint",
  enemy: "a sweeper is ahead",
  always: "always is true",
};

const FALSE_PHRASE: Record<Sensor, string> = {
  wall: "no wall is ahead",
  pit: "no pit is ahead",
  crate: "no crate is ahead",
  plate: "Pip is not on the plate",
  red: "Pip is not on red paint",
  blue: "Pip is not on blue paint",
  enemy: "no sweeper is ahead",
  always: "always is true",
};

type Clause = {
  ok: boolean;
  summary: string;
  colors: Array<"red" | "blue">;
};

function readClause(level: LevelDef, program: Program, world: World, slots: SlotId[]): Clause | null {
  const enabled = slots.filter((slot) => level.slots.includes(slot));
  if (enabled.length === 0) return null;
  const filled = enabled.filter((slot) => program[slot]);
  if (filled.length === 0) return { ok: false, summary: "that clause is empty", colors: [] };

  const parts = filled.map((slot) => {
    const disk = program[slot] as DiskId;
    const sensor = DISKS[disk].sensor as Sensor;
    const on = sensorTrue(world, sensor);
    return { sensor, on };
  });

  const ok = parts.every((part) => part.on);
  const said = parts.filter((part) => (ok ? part.on : !part.on));
  const summary = said
    .map((part) => (part.on ? TRUE_PHRASE[part.sensor] : FALSE_PHRASE[part.sensor]))
    .join(" and ");
  const colors = parts
    .filter(
      (part): part is { sensor: "red" | "blue"; on: boolean } =>
        part.on && (part.sensor === "red" || part.sensor === "blue"),
    )
    .map((part) => part.sensor);

  return { ok, summary: cap(summary), colors };
}

function cap(text: string): string {
  if (!text) return text;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export type Decision = {
  action: ActionName | null;
  reason: string;
  spend: "red" | "blue" | null;
};

function actionOf(disk: DiskId | null): ActionName | null {
  if (!disk) return null;
  return DISKS[disk].action ?? null;
}

export function decide(level: LevelDef, program: Program, world: World): Decision {
  if (!level.slots.includes("if1")) {
    const action = actionOf(program.then1);
    if (!action) return { action: null, reason: "The DO slot is empty. Pip will idle.", spend: null };
    return { action, reason: `Pip will ${verb(action)}.`, spend: null };
  }

  const first = readClause(level, program, world, ["if1", "if2"]);
  if (first?.ok) {
    const action = actionOf(program.then1);
    if (!action) {
      return {
        action: null,
        reason: `${first.summary}, but THEN is empty. Pip will idle.`,
        spend: null,
      };
    }
    return {
      action,
      reason: `${first.summary}, so Pip will ${verb(action)}.`,
      spend: first.colors[0] ?? null,
    };
  }

  const second = readClause(level, program, world, ["elif1"]);
  const ifNote = first ? `The if is false (${lower(first.summary)}).` : "The if is false.";
  if (second?.ok) {
    const action = actionOf(program.then2);
    if (!action) {
      return {
        action: null,
        reason: `${ifNote} ${second.summary}, but THEN is empty. Pip will idle.`,
        spend: null,
      };
    }
    return {
      action,
      reason: `${ifNote} ${second.summary}, so Pip will ${verb(action)}.`,
      spend: second.colors[0] ?? null,
    };
  }

  const action = actionOf(program.else);
  const elifNote = second ? ` The else-if is false (${lower(second.summary)}).` : "";
  if (!action) {
    return {
      action: null,
      reason: `${ifNote}${elifNote} ELSE is empty. Pip will idle.`.replace(/\s+/g, " "),
      spend: null,
    };
  }
  return {
    action,
    reason: `${ifNote}${elifNote} Pip will ${verb(action)}.`.replace(/\s+/g, " "),
    spend: null,
  };
}

function lower(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

function canStand(world: World, pos: Pos, allowPit: boolean): boolean {
  const tile = tileAt(world, pos.x, pos.y);
  if (tile === null || tile === "wall") return false;
  if (tile === "door" && !world.doorsOpen) return false;
  if (crateAt(world, pos) >= 0) return false;
  if (tile === "pit" && !plugged(world, pos) && !allowPit) return false;
  return true;
}

function moveEnemies(world: World) {
  for (const enemy of world.enemies) {
    if (enemy.path.length === 0) continue;
    enemy.index = (enemy.index + 1) % enemy.path.length;
  }
}

function fail(world: World, note: Note) {
  world.lastNote = note;
  world.outcome = "reboot";
}

function finishIfDone(world: World): boolean {
  const here = tileAt(world, world.robot.x, world.robot.y);
  if (here === "pit" && !plugged(world, world.robot)) {
    fail(world, "fall");
    return true;
  }
  if (enemyAt(world, world.robot)) {
    fail(world, "caught");
    return true;
  }
  if (here === "exit") {
    world.outcome = "won";
    return true;
  }
  return false;
}

export function tick(level: LevelDef, program: Program, previous: World): World {
  if (previous.outcome !== "play") return previous;
  const world = clone(previous);
  world.tick += 1;

  const decision = decide(level, program, world);
  if (!decision.action) {
    world.lastNote = "idle";
  } else {
    applyAction(world, decision.action);
    if (decision.spend) {
      const here = tileAt(world, world.robot.x, world.robot.y);
      if (here === decision.spend) world.spentPads.push(keyOf(world.robot));
    }
  }

  if (finishIfDone(world)) return world;
  moveEnemies(world);
  if (enemyAt(world, world.robot)) fail(world, "caught");
  return world;
}

function applyAction(world: World, action: ActionName) {
  const robot = world.robot;
  if (action === "wait") {
    world.lastNote = "wait";
    return;
  }
  if (action === "left" || action === "right") {
    robot.facing = turnDir(robot.facing, action === "left" ? "L" : "R");
    world.lastNote = "turn";
    return;
  }
  if (action === "use") {
    const here = tileAt(world, robot.x, robot.y);
    if (here === "plate" && !world.plateSpent) {
      world.plateSpent = true;
      world.doorsOpen = true;
      world.lastNote = "use";
    } else {
      world.lastNote = "fizzle";
    }
    return;
  }
  if (action === "hop") {
    const gap = aheadOf(robot, robot.facing, 1);
    const land = aheadOf(robot, robot.facing, 2);
    const gapTile = tileAt(world, gap.x, gap.y);
    if (gapTile === "pit" && !plugged(world, gap) && canStand(world, land, false)) {
      robot.x = land.x;
      robot.y = land.y;
      world.lastNote = "hop";
    } else {
      world.lastNote = "bonk";
    }
    return;
  }
  if (action === "push") {
    const front = aheadOf(robot, robot.facing, 1);
    const beyond = aheadOf(robot, robot.facing, 2);
    const index = crateAt(world, front);
    if (index < 0) {
      world.lastNote = "fizzle";
      return;
    }
    const beyondTile = tileAt(world, beyond.x, beyond.y);
    if (beyondTile === "pit" && !plugged(world, beyond) && crateAt(world, beyond) < 0) {
      world.crates.splice(index, 1);
      world.plugs.push(keyOf(beyond));
      robot.x = front.x;
      robot.y = front.y;
      world.lastNote = "push";
      return;
    }
    if (canStand(world, beyond, false)) {
      const crate = world.crates[index];
      crate.x = beyond.x;
      crate.y = beyond.y;
      robot.x = front.x;
      robot.y = front.y;
      world.lastNote = "push";
      return;
    }
    world.lastNote = "bonk";
    return;
  }

  const front = aheadOf(robot, robot.facing, 1);
  if (canStand(world, front, true)) {
    robot.x = front.x;
    robot.y = front.y;
    world.lastNote = "step";
  } else {
    world.lastNote = "bonk";
  }
}

export function runProgram(level: LevelDef, program: Program, max = 80): World {
  let world = createWorld(level);
  for (let i = 0; i < max && world.outcome === "play"; i++) {
    world = tick(level, program, world);
  }
  return world;
}
