import type {
  Cell,
  Cmd,
  Cond,
  Dir,
  DiskId,
  Enemy,
  Level,
  Pos,
  Slot,
  TurnState,
} from "./types.ts";

const DIRS: Dir[] = ["N", "E", "S", "W"];

export function turnDir(dir: Dir, way: "L" | "R"): Dir {
  const index = DIRS.indexOf(dir);
  return DIRS[(index + (way === "L" ? 3 : 1)) % 4];
}

export function ahead(origin: { x: number; y: number; dir: Dir }, distance = 1): Pos {
  switch (origin.dir) {
    case "N":
      return { x: origin.x, y: origin.y - distance };
    case "E":
      return { x: origin.x + distance, y: origin.y };
    case "S":
      return { x: origin.x, y: origin.y + distance };
    case "W":
      return { x: origin.x - distance, y: origin.y };
  }
}

export function keyOf(pos: Pos): string {
  return `${pos.x},${pos.y}`;
}

export function columnLabel(x: number): string {
  return String.fromCharCode(65 + x);
}

export function cellName(pos: Pos): string {
  return `${columnLabel(pos.x)}${pos.y + 1}`;
}

export function emptySlot(): Slot {
  return { cmd: null, cond: null };
}

export function padSlots(slots: Slot[], count: number): Slot[] {
  const copy = slots.slice(0, count).map((slot) => ({
    cmd: slot.cmd,
    cond: slot.cond ? { ...slot.cond } : null,
  }));
  while (copy.length < count) copy.push(emptySlot());
  return copy;
}

export function initialState(level: Level, authored?: { A: Slot[]; B: Slot[] }): TurnState {
  const source = authored ?? { A: [], B: [] };
  return {
    turn: 0,
    robot: { ...level.start },
    activeDisk: "A",
    slotIndex: { A: 0, B: 0 },
    disks: {
      A: padSlots(source.A, level.slotsA),
      B: padSlots(source.B, level.slotsB),
    },
    hasKey: false,
    keyPos: level.key ? { ...level.key } : null,
    openGates: [],
    switchesOn: false,
    bridged: [],
    lasersDisabled: false,
    energy: level.energy,
    armor: level.gear.armor,
    spring: level.gear.spring,
    cutter: level.gear.cutter,
    turbo: level.gear.turbo,
    tongs: level.gear.tongs,
    blocks: level.blocks.map((block) => ({ ...block })),
    takenCaches: [],
    goneFragile: [],
    enemies: level.enemies.map((enemy, index) => ({
      id: `e${index}`,
      x: enemy.x,
      y: enemy.y,
      dir: enemy.dir,
      loop: [...enemy.loop],
      pc: 0,
    })),
    outcome: "RUNNING",
    log: "READY",
    executed: null,
    failAt: null,
  };
}

function baseCell(level: Level, pos: Pos): Cell | null {
  if (pos.x < 0 || pos.y < 0 || pos.x >= level.width || pos.y >= level.height) return null;
  return level.grid[pos.y]?.[pos.x] ?? null;
}

function same(a: Pos, b: Pos): boolean {
  return a.x === b.x && a.y === b.y;
}

function hasPos(list: Pos[], pos: Pos): boolean {
  return list.some((item) => same(item, pos));
}

export function isBridged(state: TurnState, pos: Pos): boolean {
  return state.bridged.includes(keyOf(pos));
}

function gateAt(level: Level, pos: Pos) {
  return level.gates.find((gate) => same(gate, pos));
}

function gateOpen(state: TurnState, pos: Pos): boolean {
  return state.openGates.includes(keyOf(pos));
}

function blockAt(state: TurnState, pos: Pos): boolean {
  return hasPos(state.blocks, pos);
}

function fragileAt(level: Level, state: TurnState, pos: Pos): boolean {
  return hasPos(level.fragile, pos) && !state.goneFragile.includes(keyOf(pos));
}

export function occupiedCell(level: Level, state: TurnState, pos: Pos): Cell | "block" | null {
  const base = baseCell(level, pos);
  if (base === null) return null;
  if (blockAt(state, pos)) return "block";
  if (base === "pit" && isBridged(state, pos)) return "floor";
  if (base === "fragile" && !fragileAt(level, state, pos)) return "floor";
  if (base === "gate" && gateOpen(state, pos)) return "floor";
  if (base === "key" && !state.keyPos) return "floor";
  if (base === "cache" && state.takenCaches.includes(keyOf(pos))) return "floor";
  return base;
}

function blockedAhead(level: Level, state: TurnState): boolean {
  const next = ahead(state.robot);
  const cell = occupiedCell(level, state, next);
  if (cell === null || cell === "wall" || cell === "block" || cell === "fragile" || cell === "gate") {
    return true;
  }
  if (cell === "pit") return true;
  return false;
}

function conditionTrue(cond: Cond | null, level: Level, state: TurnState): boolean {
  if (!cond) return false;
  switch (cond.type) {
    case "always":
      return true;
    case "key":
      return state.hasKey;
    case "mark":
      return baseCell(level, state.robot) === "mark";
    case "obstacle":
      return blockedAhead(level, state);
    case "every":
      return (state.turn + 1) % cond.n === 0;
  }
}

function spendEnergy(state: TurnState): boolean {
  if (state.energy === null) return true;
  if (state.energy <= 0) {
    state.outcome = "ERROR";
    state.log = "ENERGY DEPLETED";
    return false;
  }
  state.energy -= 1;
  return true;
}

function canWalk(level: Level, state: TurnState, pos: Pos): boolean {
  const cell = occupiedCell(level, state, pos);
  if (cell === null || cell === "wall" || cell === "block" || cell === "fragile" || cell === "gate") {
    return false;
  }
  return true;
}

function fail(state: TurnState, log: string, at: Pos | null) {
  state.outcome = "ERROR";
  state.log = log;
  state.failAt = at;
}

function stepOnce(level: Level, state: TurnState): boolean {
  const next = ahead(state.robot);
  const nextCell = occupiedCell(level, state, next);
  if (nextCell === "pit" && state.spring > 0) {
    const land = ahead(state.robot, 2);
    const landCell = occupiedCell(level, state, land);
    if (
      landCell === null ||
      landCell === "wall" ||
      landCell === "block" ||
      landCell === "fragile" ||
      landCell === "gate" ||
      landCell === "pit"
    ) {
      fail(state, "BLOCKED", next);
      return false;
    }
    state.spring -= 1;
    state.robot.x = land.x;
    state.robot.y = land.y;
    state.log = "SPRING";
    return true;
  }
  if (!canWalk(level, state, next)) {
    fail(state, "BLOCKED", next);
    return false;
  }
  state.robot.x = next.x;
  state.robot.y = next.y;
  if (occupiedCell(level, state, state.robot) === "pit") {
    fail(state, "PIT", { ...state.robot });
    return false;
  }
  if (enemyOverlap(state)) {
    fail(state, "ENEMY CONTACT", { ...state.robot });
    return false;
  }
  const landed = baseCell(level, state.robot);
  if (landed === "oil") {
    const slide = ahead(state.robot);
    const slideCell = occupiedCell(level, state, slide);
    if (slideCell === "pit") {
      state.robot.x = slide.x;
      state.robot.y = slide.y;
      fail(state, "SLIP -> PIT", { ...slide });
      return false;
    }
    if (
      slideCell !== null &&
      slideCell !== "wall" &&
      slideCell !== "block" &&
      slideCell !== "fragile" &&
      slideCell !== "gate"
    ) {
      state.robot.x = slide.x;
      state.robot.y = slide.y;
      state.log = "SLIDE";
      if (enemyOverlap(state)) {
        fail(state, "ENEMY CONTACT", { ...state.robot });
        return false;
      }
    }
  }
  if (state.log === "READY" || state.log.startsWith("BRANCH")) state.log = "MOVE";
  return true;
}

function enemyOverlap(state: TurnState): boolean {
  return state.enemies.some((enemy) => enemy.x === state.robot.x && enemy.y === state.robot.y);
}

function applyMove(level: Level, state: TurnState) {
  if (!spendEnergy(state)) return;
  const steps = state.turbo > 0 ? 2 : 1;
  if (state.turbo > 0) state.turbo -= 1;
  for (let step = 0; step < steps; step += 1) {
    if (!stepOnce(level, state)) return;
    if (state.log !== "SLIDE" && state.log !== "SPRING") state.log = "MOVE";
  }
}

function openGates(state: TurnState, level: Level, kind: "key" | "switch" | "plate") {
  for (const gate of level.gates) {
    if (gate.opensWith === kind) state.openGates.push(keyOf(gate));
  }
  state.openGates = [...new Set(state.openGates)];
}

function activateSwitch(level: Level, state: TurnState) {
  state.switchesOn = true;
  if (level.bridgeOnSwitch) state.bridged = level.pits.map((pit) => keyOf(pit));
  if (level.lasersOnSwitch) state.lasersDisabled = true;
  openGates(state, level, "switch");
  state.log = "SWITCH";
}

function takeCache(level: Level, state: TurnState, pos: Pos): boolean {
  const id = keyOf(pos);
  if (state.takenCaches.includes(id)) return false;
  const cache = level.caches.find((item) => same(item, pos));
  if (!cache) return false;
  state.takenCaches.push(id);
  switch (cache.item) {
    case "armor":
      state.armor = true;
      state.log = "ARMOR ONLINE";
      break;
    case "spring":
      state.spring += 1;
      state.log = "SPRING LOADED";
      break;
    case "cutter":
      state.cutter += 1;
      state.log = "CUTTER LOADED";
      break;
    case "turbo":
      state.turbo += 4;
      state.log = "TURBO ONLINE";
      break;
    case "tongs":
      state.tongs = "ready";
      state.log = "TONGS ONLINE";
      break;
    case "cell":
      if (state.energy !== null) state.energy += 4;
      state.log = "CELL CHARGED";
      break;
  }
  return true;
}

function applyAction(level: Level, state: TurnState) {
  if (!spendEnergy(state)) return;
  const here = { x: state.robot.x, y: state.robot.y };
  const front = ahead(state.robot);

  if (state.tongs === "holding") {
    const cell = occupiedCell(level, state, front);
    if (
      cell !== null &&
      cell !== "wall" &&
      cell !== "block" &&
      cell !== "fragile" &&
      cell !== "gate" &&
      cell !== "pit"
    ) {
      state.blocks.push({ ...front });
      state.tongs = "ready";
      state.log = "PLACE";
      return;
    }
    state.log = "NO TARGET";
    return;
  }

  if (state.tongs === "ready" && blockAt(state, front)) {
    state.blocks = state.blocks.filter((block) => !same(block, front));
    state.tongs = "holding";
    state.log = "GRAPPLE";
    return;
  }

  if (baseCell(level, here) === "cache" && takeCache(level, state, here)) return;
  if (baseCell(level, front) === "cache" && takeCache(level, state, front)) return;

  if (state.keyPos && (same(state.keyPos, here) || same(state.keyPos, front))) {
    state.hasKey = true;
    state.keyPos = null;
    state.log = "KEY";
    return;
  }

  if (state.cutter > 0 && fragileAt(level, state, front)) {
    state.goneFragile.push(keyOf(front));
    state.cutter -= 1;
    state.log = "CUT";
    return;
  }

  if (hasPos(level.switches, here) || hasPos(level.switches, front)) {
    activateSwitch(level, state);
    return;
  }

  const gate = gateAt(level, front);
  if (gate && !gateOpen(state, front)) {
    if (gate.opensWith === "key" && state.hasKey) {
      state.openGates.push(keyOf(front));
      state.log = "GATE";
      return;
    }
    if (gate.opensWith === "switch" && state.switchesOn) {
      state.openGates.push(keyOf(front));
      state.log = "GATE";
      return;
    }
    state.log = "LOCKED";
    return;
  }

  state.log = "NO TARGET";
}

function applyCommand(level: Level, state: TurnState, cmd: Cmd | null) {
  switch (cmd) {
    case "MOVE":
      applyMove(level, state);
      return;
    case "TURN_L":
      state.robot.dir = turnDir(state.robot.dir, "L");
      state.log = "TURN L";
      return;
    case "TURN_R":
      state.robot.dir = turnDir(state.robot.dir, "R");
      state.log = "TURN R";
      return;
    case "ACTION":
      applyAction(level, state);
      return;
    case "WAIT":
    case null:
      state.log = "WAIT";
      return;
  }
}

function pressPlates(level: Level, state: TurnState) {
  const pressed = level.plates.some(
    (plate) =>
      same(plate, state.robot) || state.blocks.some((block) => same(block, plate)),
  );
  if (pressed) openGates(state, level, "plate");
}

function rewriteSlots(level: Level, state: TurnState) {
  for (const pad of level.overwrites) {
    if (!same(pad, state.robot)) continue;
    const disk = state.disks[state.activeDisk];
    if (!disk[pad.slot]) continue;
    disk[pad.slot] = { cmd: pad.cmd, cond: pad.cond ? { ...pad.cond } : null };
    if (state.outcome === "RUNNING") state.log = "REWRITE";
  }
}

function stepEnemy(level: Level, state: TurnState, enemy: Enemy): Enemy {
  const command = enemy.loop[enemy.pc % enemy.loop.length] ?? "WAIT";
  const pc = (enemy.pc + 1) % enemy.loop.length;
  if (command === "TURN_L" || command === "TURN_R") {
    return { ...enemy, dir: turnDir(enemy.dir, command === "TURN_L" ? "L" : "R"), pc };
  }
  if (command !== "MOVE") return { ...enemy, pc };
  const next = ahead(enemy);
  const cell = occupiedCell(level, state, next);
  if (
    cell === null ||
    cell === "wall" ||
    cell === "block" ||
    cell === "fragile" ||
    cell === "gate" ||
    cell === "pit"
  ) {
    return { ...enemy, pc };
  }
  return { ...enemy, x: next.x, y: next.y, pc };
}

export function laserActive(level: Level, state: TurnState, pos: Pos): boolean {
  if (state.lasersDisabled) return false;
  const beam = level.lasers.find((laser) => same(laser, pos));
  if (!beam) return false;
  if (beam.phase === "always") return true;
  if (beam.phase === "even") return state.turn % 2 === 0;
  return state.turn % 2 === 1;
}

function resolveLaser(level: Level, state: TurnState): boolean {
  if (!laserActive(level, state, state.robot)) return false;
  if (state.armor) {
    state.armor = false;
    state.log = "ARMOR BROKEN";
    return false;
  }
  fail(state, "LASER HIT", { ...state.robot });
  return true;
}

function objectivesMet(level: Level, state: TurnState): boolean {
  if (level.mustKey && !state.hasKey) return false;
  return true;
}

export function tick(level: Level, previous: TurnState): TurnState {
  if (previous.outcome !== "RUNNING") return previous;
  const state = structuredClone(previous) as TurnState;
  state.failAt = null;

  let disk: DiskId = state.activeDisk;
  let index = state.slotIndex[disk] ?? 0;
  let slot = state.disks[disk][index] ?? emptySlot();
  let branched = false;

  if (slot.cond && conditionTrue(slot.cond, level, state)) {
    const other: DiskId = disk === "A" ? "B" : "A";
    if (state.disks[other].length > 0) {
      disk = other;
      state.activeDisk = other;
      index = state.slotIndex[disk] ?? 0;
      slot = state.disks[disk][index] ?? emptySlot();
      branched = true;
    }
  }

  applyCommand(level, state, slot.cmd);
  const length = state.disks[disk].length || 1;
  state.slotIndex[disk] = (index + 1) % length;
  state.executed = { disk, index };
  if (branched && state.outcome === "RUNNING" && !state.log.startsWith("BRANCH")) {
    state.log = `BRANCH ${disk} · ${state.log}`;
  }

  if (state.outcome === "ERROR") {
    state.turn += 1;
    return state;
  }

  pressPlates(level, state);
  rewriteSlots(level, state);

  state.turn += 1;
  state.enemies = state.enemies.map((enemy) => stepEnemy(level, state, enemy));
  if (enemyOverlap(state)) {
    fail(state, "ENEMY CONTACT", { ...state.robot });
    return state;
  }
  if (resolveLaser(level, state)) return state;

  if (same(state.robot, level.goal) && objectivesMet(level, state)) {
    state.outcome = "WIN";
    state.log = "GOAL REACHED";
    return state;
  }
  if (state.turn > level.maxTurns) {
    fail(state, "TURN LIMIT", null);
  }
  return state;
}

export type Sim = { history: TurnState[]; cursor: number };

export function bootSim(level: Level, disks: { A: Slot[]; B: Slot[] }): Sim {
  return { history: [initialState(level, disks)], cursor: 0 };
}

export function viewOf(sim: Sim): TurnState {
  return sim.history[sim.cursor] ?? sim.history[0];
}

export function stepForward(level: Level, sim: Sim): Sim {
  if (sim.cursor < sim.history.length - 1) {
    return { ...sim, cursor: sim.cursor + 1 };
  }
  const current = viewOf(sim);
  if (current.outcome !== "RUNNING") return sim;
  const next = tick(level, current);
  return { history: [...sim.history, next], cursor: sim.cursor + 1 };
}

export function stepBack(sim: Sim): Sim {
  if (sim.cursor === 0) return sim;
  return { ...sim, cursor: sim.cursor - 1 };
}

export function runInstant(level: Level, sim: Sim): Sim {
  let current = sim;
  for (let guard = 0; guard < 300; guard += 1) {
    const view = viewOf(current);
    if (view.outcome !== "RUNNING") return current;
    current = stepForward(level, current);
  }
  return current;
}

export function upcomingSlot(level: Level, state: TurnState): { disk: DiskId; index: number } | null {
  if (state.outcome !== "RUNNING") return state.executed;
  let disk = state.activeDisk;
  let index = state.slotIndex[disk] ?? 0;
  const slot = state.disks[disk][index];
  if (slot?.cond && conditionTrue(slot.cond, level, state)) {
    const other: DiskId = disk === "A" ? "B" : "A";
    if (state.disks[other].length > 0) {
      disk = other;
      index = state.slotIndex[disk] ?? 0;
    }
  }
  return { disk, index };
}
