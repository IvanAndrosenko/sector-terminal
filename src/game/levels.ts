import { padSlots } from "./engine.ts";
import type { Cell, Cmd, Cond, Dir, Item, Level, Pos, Slot } from "./types.ts";

const SECTORS = {
  1: "Core Terminal",
  2: "Hazards & Timing",
  3: "Surfaces & Caches",
  4: "Memory Constraints",
  5: "Autonomous Security",
} as const;

type Draft = {
  id: string;
  name: string;
  sector: 1 | 2 | 3 | 4 | 5;
  briefing: string;
  hint: string;
  rows: string[];
  dir?: Dir;
  maxTurns: number;
  energy?: number | null;
  slotsA: number;
  slotsB?: number;
  conds?: Cond["type"][];
  mustKey?: boolean;
  bridge?: boolean;
  laserLock?: boolean;
  laserPhase?: "even" | "odd" | "always";
  cacheItems?: Item[];
  overwrite?: { slot: number; cmd: Cmd; cond?: Cond | null };
  enemies?: Level["enemies"];
  gear?: Partial<Level["gear"]>;
  solution: { A: Slot[]; B?: Slot[] };
};

function slot(cmd: Cmd | null, cond: Cond | null = null): Slot {
  return { cmd, cond };
}

function parse(draft: Draft): Level {
  const height = draft.rows.length;
  const width = draft.rows[0]?.length ?? 0;
  const grid: Cell[][] = [];
  let start: Pos | null = null;
  let goal: Pos | null = null;
  let key: Pos | null = null;
  const pits: Pos[] = [];
  const oils: Pos[] = [];
  const marks: Pos[] = [];
  const lasers: Level["lasers"] = [];
  const caches: Level["caches"] = [];
  const gates: Level["gates"] = [];
  const switches: Pos[] = [];
  const plates: Pos[] = [];
  const fragile: Pos[] = [];
  const overwrites: Level["overwrites"] = [];
  const blocks: Pos[] = [];
  let cacheCursor = 0;

  for (let y = 0; y < height; y += 1) {
    const row = draft.rows[y];
    if (!row || row.length !== width) throw new Error(`${draft.id} has a ragged row`);
    const line: Cell[] = [];
    for (let x = 0; x < width; x += 1) {
      const at = { x, y };
      const ch = row[x];
      switch (ch) {
        case "#":
          line.push("wall");
          break;
        case ".":
          line.push("floor");
          break;
        case "@":
          if (start) throw new Error(`${draft.id} has two starts`);
          start = at;
          line.push("floor");
          break;
        case "G":
          if (goal) throw new Error(`${draft.id} has two goals`);
          goal = at;
          line.push("goal");
          break;
        case "~":
          pits.push(at);
          line.push("pit");
          break;
        case "o":
          oils.push(at);
          line.push("oil");
          break;
        case "M":
          marks.push(at);
          line.push("mark");
          break;
        case "K":
          key = at;
          line.push("key");
          break;
        case "D":
          gates.push({ ...at, opensWith: "key" });
          line.push("gate");
          break;
        case "d":
          gates.push({ ...at, opensWith: "switch" });
          line.push("gate");
          break;
        case "g":
          gates.push({ ...at, opensWith: "plate" });
          line.push("gate");
          break;
        case "Q":
          if (goal) throw new Error(`${draft.id} has two goals`);
          goal = at;
          gates.push({ ...at, opensWith: "plate" });
          line.push("gate");
          break;
        case "S":
          switches.push(at);
          line.push("switch");
          break;
        case "P":
          plates.push(at);
          line.push("plate");
          break;
        case "L":
          lasers.push({ ...at, phase: draft.laserPhase ?? "even" });
          line.push("laser");
          break;
        case "C": {
          const item = draft.cacheItems?.[cacheCursor] ?? "armor";
          cacheCursor += 1;
          caches.push({ ...at, item });
          line.push("cache");
          break;
        }
        case "F":
          fragile.push(at);
          line.push("fragile");
          break;
        case "W":
          if (!draft.overwrite) throw new Error(`${draft.id} has a rewrite pad without a payload`);
          overwrites.push({
            ...at,
            slot: draft.overwrite.slot,
            cmd: draft.overwrite.cmd,
            cond: draft.overwrite.cond ?? null,
          });
          line.push("overwrite");
          break;
        case "B":
          blocks.push(at);
          line.push("floor");
          break;
        default:
          throw new Error(`${draft.id} has unknown tile '${ch ?? ""}'`);
      }
    }
    grid.push(line);
  }

  if (!start || !goal) throw new Error(`${draft.id} needs a start and a goal`);

  return {
    id: draft.id,
    name: draft.name,
    sector: draft.sector,
    sectorName: SECTORS[draft.sector],
    briefing: draft.briefing,
    hint: draft.hint,
    width,
    height,
    grid,
    start: { ...start, dir: draft.dir ?? "E" },
    goal,
    maxTurns: draft.maxTurns,
    energy: draft.energy ?? null,
    slotsA: draft.slotsA,
    slotsB: draft.slotsB ?? 0,
    conds: draft.conds ?? [],
    mustKey: draft.mustKey ?? false,
    pits,
    oils,
    marks,
    lasers,
    caches,
    gates,
    switches,
    plates,
    fragile,
    overwrites,
    bridgeOnSwitch: draft.bridge ?? false,
    lasersOnSwitch: draft.laserLock ?? false,
    key,
    blocks,
    enemies: draft.enemies ?? [],
    gear: {
      armor: false,
      spring: 0,
      cutter: 0,
      turbo: 0,
      tongs: "none",
      ...draft.gear,
    },
    solution: {
      A: padSlots(draft.solution.A, draft.slotsA),
      B: padSlots(draft.solution.B ?? [], draft.slotsB ?? 0),
    },
  };
}

const MOVE = slot("MOVE");
const LEFT = slot("TURN_L");
const RIGHT = slot("TURN_R");
const WAIT = slot("WAIT");
const ACT = slot("ACTION");

export const LEVELS: Level[] = [
  parse({
    id: "boot",
    name: "Boot",
    sector: 1,
    briefing:
      "The unit has no joystick. Load MOVE into every socket on DISK A. Empty sockets are WAIT. Compile, then run. The loop repeats until the goal or a fault.",
    hint: "Four MOVE instructions. The goal is four tiles east.",
    rows: ["#######", "#.#...#", "#.....#", "#@...G#", "#.....#", "#...#.#", "#######"],
    maxTurns: 6,
    slotsA: 4,
    solution: { A: [MOVE, MOVE, MOVE, MOVE] },
  }),
  parse({
    id: "right-angle",
    name: "Right Angle",
    sector: 1,
    briefing:
      "A blank socket waits one turn. This chamber is a right-hand corridor: two steps, turn right, and let the loop repeat.",
    hint: "DISK A: MOVE, MOVE, TURN R, and leave the last socket empty.",
    rows: ["#######", "#.....#", "#.@..##", "#.##..#", "#.G...#", "#...#.#", "#######"],
    maxTurns: 12,
    slotsA: 4,
    solution: { A: [MOVE, MOVE, RIGHT] },
  }),
  parse({
    id: "access",
    name: "Access Point",
    sector: 1,
    briefing:
      "ACTION on the access point takes the key. ACTION facing the gate opens it. MOVE into a closed gate faults as BLOCKED.",
    hint: "MOVE, ACTION, ACTION, MOVE, MOVE. Take the key before you try the gate.",
    rows: ["#######", "#..#..#", "#..#..#", "#@KDG.#", "#..#..#", "#..#..#", "#######"],
    maxTurns: 7,
    slotsA: 5,
    mustKey: true,
    solution: { A: [MOVE, ACT, ACT, MOVE, MOVE] },
  }),
  parse({
    id: "second-disk",
    name: "Second Disk",
    sector: 1,
    briefing:
      "A socket can carry a condition. KEY on the last socket of DISK A means: if the unit is holding the key, run DISK B this turn instead, and stay on B.",
    hint: "A: MOVE, MOVE, ACTION, and a KEY branch with no command. B: MOVE, TURN R, MOVE, MOVE, TURN R, MOVE.",
    rows: ["#######", "#..#..#", "#@.K..#", "####..#", "#.G...#", "#.....#", "#######"],
    maxTurns: 14,
    slotsA: 4,
    slotsB: 6,
    conds: ["key"],
    mustKey: true,
    solution: {
      A: [MOVE, MOVE, ACT, slot(null, { type: "key" })],
      B: [MOVE, RIGHT, MOVE, MOVE, RIGHT, MOVE],
    },
  }),
  parse({
    id: "wall-branch",
    name: "Wall Branch",
    sector: 1,
    briefing:
      "WALL on a MOVE socket means: if the next tile is blocked, run DISK B this turn instead. DISK B turns right, and on the following turn ALWAYS hands control back to A.",
    hint: "A is a single MOVE with WALL. B is a single TURN R with ALWAYS.",
    rows: ["#######", "#.....#", "#.@..##", "#.##..#", "#.G...#", "#...#.#", "#######"],
    maxTurns: 12,
    slotsA: 1,
    slotsB: 1,
    conds: ["obstacle", "always"],
    solution: {
      A: [slot("MOVE", { type: "obstacle" })],
      B: [slot("TURN_R", { type: "always" })],
    },
  }),
  parse({
    id: "even-beam",
    name: "Even Beam",
    sector: 2,
    briefing:
      "The beam is live on even turns. WAIT holds the tile. Cross the beam on an odd turn, then step off before the next even tick.",
    hint: "MOVE, WAIT, MOVE, MOVE. Do not stand on the beam when the turn counter is even.",
    rows: ["#######", "#.#L..#", "#..L..#", "#@.L.G#", "#..L..#", "#..L#.#", "#######"],
    maxTurns: 8,
    slotsA: 4,
    laserPhase: "even",
    solution: { A: [MOVE, WAIT, MOVE, MOVE] },
  }),
  parse({
    id: "bridge",
    name: "Bridge",
    sector: 2,
    briefing:
      "The pit faults the run. ACTION on the floor switch closes it. After that, the pit is floor.",
    hint: "MOVE onto the switch, ACTION, then MOVE across and into the goal.",
    rows: ["#######", "#..#..#", "#..~..#", "#@S~G.#", "#..~..#", "#..#..#", "#######"],
    maxTurns: 6,
    slotsA: 4,
    bridge: true,
    solution: { A: [MOVE, ACT, MOVE, MOVE] },
  }),
  parse({
    id: "oil",
    name: "Oil Slick",
    sector: 3,
    briefing:
      "Stepping onto oil slides the unit one extra tile forward if that tile is open. The slide does not spend a socket.",
    hint: "Three MOVE instructions. The second one lands on oil and slides.",
    rows: ["#######", "#.#...#", "#..o..#", "#@.o.G#", "#.....#", "#...#.#", "#######"],
    maxTurns: 6,
    slotsA: 4,
    solution: { A: [MOVE, MOVE, MOVE] },
  }),
  parse({
    id: "spring",
    name: "Spring",
    sector: 3,
    briefing:
      "ACTION on the cache loads a spring. The next MOVE, faced with a pit, leaps it and lands two tiles ahead. One charge.",
    hint: "MOVE onto the cache, ACTION, MOVE. The leap lands on the goal.",
    rows: ["#######", "#..#..#", "#..~..#", "#@C~G.#", "#..~..#", "#..#..#", "#######"],
    maxTurns: 5,
    slotsA: 4,
    cacheItems: ["spring"],
    solution: { A: [MOVE, ACT, MOVE] },
  }),
  parse({
    id: "grapple",
    name: "Grapple",
    sector: 3,
    briefing:
      "Tongs are already mounted. ACTION on a block picks it up. ACTION again sets it down on the tile in front, including a pressure plate. The plate opens the gate and keeps it open.",
    hint: "ACTION, MOVE, TURN R, ACTION, TURN L, MOVE. The plate is south of the block's tile. The open gate is the goal.",
    rows: ["#######", "#..#..#", "#..#..#", "#@BQ..#", "#.P#..#", "#..#..#", "#######"],
    maxTurns: 8,
    slotsA: 6,
    gear: { tongs: "ready" },
    solution: { A: [ACT, MOVE, RIGHT, ACT, LEFT, MOVE] },
  }),
  parse({
    id: "breach",
    name: "Breach",
    sector: 3,
    briefing:
      "The cache holds a breach cutter. ACTION loads it. ACTION again, facing the fragile wall, cuts it. Then the tile is floor.",
    hint: "MOVE, ACTION, ACTION, MOVE, MOVE.",
    rows: ["#######", "#..#..#", "#..#..#", "#@CFG.#", "#..#..#", "#..#..#", "#######"],
    maxTurns: 7,
    slotsA: 5,
    cacheItems: ["cutter"],
    solution: { A: [MOVE, ACT, ACT, MOVE, MOVE] },
  }),
  parse({
    id: "armor",
    name: "Armor",
    sector: 3,
    briefing:
      "This beam is live every turn. Laser armor in the cache absorbs one hit and then shatters. The readout says ARMOR BROKEN and the run continues.",
    hint: "MOVE, ACTION, MOVE, MOVE. Take the armor before the beam.",
    rows: ["#######", "#..L..#", "#..L..#", "#@CLG.#", "#..L..#", "#..L..#", "#######"],
    maxTurns: 6,
    slotsA: 4,
    laserPhase: "always",
    cacheItems: ["armor"],
    solution: { A: [MOVE, ACT, MOVE, MOVE] },
  }),
  parse({
    id: "rewrite",
    name: "Rewrite",
    sector: 4,
    briefing:
      "The amber pad overwrites socket 01 of the active disk with TURN R when the unit stands on it. Load two MOVE instructions. The chamber supplies the turn.",
    hint: "DISK A: MOVE, MOVE. Do not put the turn in yourself. Charge is limited.",
    rows: ["#######", "#.....#", "#@.W#.#", "#.#G..#", "#.....#", "#..#..#", "#######"],
    maxTurns: 6,
    energy: 6,
    slotsA: 2,
    overwrite: { slot: 0, cmd: "TURN_R" },
    solution: { A: [MOVE, MOVE] },
  }),
  parse({
    id: "patrol",
    name: "Patrol",
    sector: 5,
    briefing:
      "The sentry runs a fixed loop after your turn. You cannot enter its tile. Wait until it has stepped back into the alcove, cross on the quiet tick, then leave before it returns.",
    hint: "WAIT, WAIT, WAIT, WAIT, MOVE, MOVE.",
    rows: ["#######", "#.#...#", "##.#..#", "#@.G..#", "#.....#", "#..#..#", "#######"],
    maxTurns: 8,
    slotsA: 6,
    enemies: [{ x: 2, y: 2, dir: "S", loop: ["MOVE", "TURN_R", "TURN_R", "MOVE", "WAIT"] }],
    solution: { A: [WAIT, WAIT, WAIT, WAIT, MOVE, MOVE] },
  }),
];

export function levelById(id: string): Level | undefined {
  return LEVELS.find((level) => level.id === id);
}
