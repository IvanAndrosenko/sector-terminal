import { emptyProgram } from "./disks.ts";
import { createWorld, tick } from "./engine.ts";
import { LEVELS } from "./levels.ts";
import type { Save } from "./save.ts";
import type { DiskId, Note, Program, World } from "./types.ts";

export type Phase = "title" | "rooms" | "play" | "ending";

export type Toast = { id: number; text: string };

export type State = {
  phase: Phase;
  levelIndex: number;
  world: World;
  program: Program;
  powered: boolean;
  slow: boolean;
  hint: 0 | 1 | 2;
  falls: number;
  cleared: string[];
  muted: boolean;
  selected: DiskId | null;
  toast: Toast | null;
  toastSeq: number;
  generation: number;
  streakNote: Note | null;
  streak: number;
  warnedBonk: boolean;
  warnedWait: boolean;
};

export type Action =
  | { type: "title" }
  | { type: "rooms" }
  | { type: "continue" }
  | { type: "play"; index: number }
  | { type: "power" }
  | { type: "slow" }
  | { type: "tick" }
  | { type: "beat" }
  | { type: "reset" }
  | { type: "hint" }
  | { type: "select"; disk: DiskId | null }
  | { type: "program"; program: Program }
  | { type: "respawn" }
  | { type: "next" }
  | { type: "ending" }
  | { type: "mute" }
  | { type: "toast"; text: string }
  | { type: "dismiss-toast"; id: number };

export function isUnlocked(cleared: string[], index: number): boolean {
  if (index <= 0) return true;
  const previous = LEVELS[index - 1];
  return previous ? cleared.includes(previous.id) : false;
}

export function firstUncleared(cleared: string[]): number {
  const index = LEVELS.findIndex((level) => !cleared.includes(level.id));
  return index === -1 ? 0 : index;
}

export function createState(save: Save): State {
  return {
    phase: "title",
    levelIndex: 0,
    world: createWorld(LEVELS[0]),
    program: emptyProgram(),
    powered: false,
    slow: false,
    hint: 0,
    falls: 0,
    cleared: save.cleared,
    muted: save.muted,
    selected: null,
    toast: null,
    toastSeq: 0,
    generation: 0,
    streakNote: null,
    streak: 0,
    warnedBonk: false,
    warnedWait: false,
  };
}

function enterLevel(state: State, index: number): State {
  const level = LEVELS[index];
  if (!level || !isUnlocked(state.cleared, index)) return state;
  return {
    ...state,
    phase: "play",
    levelIndex: index,
    world: createWorld(level),
    program: emptyProgram(),
    powered: false,
    hint: 0,
    falls: 0,
    selected: null,
    toast: null,
    generation: state.generation + 1,
    streakNote: null,
    streak: 0,
    warnedBonk: false,
    warnedWait: false,
  };
}

function toast(state: State, text: string): State {
  return { ...state, toastSeq: state.toastSeq + 1, toast: { id: state.toastSeq + 1, text } };
}

function advance(state: State): State {
  const level = LEVELS[state.levelIndex];
  const world = tick(level, state.program, state.world);
  let next: State = { ...state, world };

  if (world.outcome === "won" && !state.cleared.includes(level.id)) {
    next = { ...next, cleared: [...state.cleared, level.id] };
  }
  if (world.outcome === "reboot") {
    next = { ...next, falls: state.falls + 1, powered: false };
  }

  if (world.lastNote === "bonk") {
    const streak = state.streakNote === "bonk" ? state.streak + 1 : 1;
    next.streakNote = "bonk";
    next.streak = streak;
    if (streak >= 4 && !state.warnedBonk) {
      next.warnedBonk = true;
      next = {
        ...toast(next, "Pip is bumping something solid. Power off and change the disk."),
        warnedBonk: true,
        streak,
        streakNote: "bonk",
      };
    }
  } else if (
    world.lastNote === "wait" &&
    world.robot.x === state.world.robot.x &&
    world.robot.y === state.world.robot.y
  ) {
    const streak = state.streakNote === "wait" ? state.streak + 1 : 1;
    next.streakNote = "wait";
    next.streak = streak;
    if (streak >= 6 && !state.warnedWait) {
      next = {
        ...toast(next, "Pip is waiting and not moving. That condition may stay true."),
        warnedWait: true,
        streak,
        streakNote: "wait",
      };
    }
  } else {
    next.streakNote = world.lastNote;
    next.streak = 1;
  }

  return next;
}

export function reduce(state: State, action: Action): State {
  switch (action.type) {
    case "title":
      return { ...state, phase: "title", powered: false, selected: null };
    case "rooms":
      return { ...state, phase: "rooms", powered: false, selected: null };
    case "continue":
      if (state.cleared.length >= LEVELS.length) return enterLevel(state, 0);
      return enterLevel(state, firstUncleared(state.cleared));
    case "play":
      return enterLevel(state, action.index);
    case "power":
      if (state.phase !== "play" || state.world.outcome === "reboot") return state;
      return { ...state, powered: !state.powered };
    case "slow":
      return { ...state, slow: !state.slow };
    case "tick":
      if (state.phase !== "play" || !state.powered || state.world.outcome !== "play") return state;
      return advance(state);
    case "beat":
      if (state.phase !== "play" || state.powered || state.world.outcome !== "play") return state;
      return advance(state);
    case "reset":
      if (state.phase !== "play") return state;
      return {
        ...state,
        world: createWorld(LEVELS[state.levelIndex]),
        powered: false,
        falls: 0,
        selected: null,
        generation: state.generation + 1,
        streak: 0,
        streakNote: null,
        warnedBonk: false,
        warnedWait: false,
      };
    case "hint":
      return { ...state, hint: Math.min(2, state.hint + 1) as 0 | 1 | 2 };
    case "select":
      return {
        ...state,
        selected: state.selected === action.disk ? null : action.disk,
      };
    case "program":
      return {
        ...state,
        program: action.program,
        selected: null,
        warnedBonk: false,
        warnedWait: false,
        streak: 0,
        streakNote: null,
      };
    case "respawn":
      if (state.world.outcome !== "reboot") return state;
      return {
        ...state,
        world: createWorld(LEVELS[state.levelIndex]),
        powered: false,
        generation: state.generation + 1,
        streak: 0,
        streakNote: null,
      };
    case "next": {
      if (state.world.outcome !== "won") return state;
      if (state.levelIndex >= LEVELS.length - 1) return { ...state, phase: "ending", powered: false };
      return enterLevel(state, state.levelIndex + 1);
    }
    case "ending":
      return { ...state, phase: "ending", powered: false };
    case "mute":
      return { ...state, muted: !state.muted };
    case "toast":
      return toast(state, action.text);
    case "dismiss-toast":
      if (state.toast?.id !== action.id) return state;
      return { ...state, toast: null };
    default:
      return state;
  }
}
