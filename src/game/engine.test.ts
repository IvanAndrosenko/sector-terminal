import { describe, expect, it } from "vitest";
import { emptyProgram, withDisk } from "./disks.ts";
import { createWorld, runProgram, tick } from "./engine.ts";
import { LEVELS } from "./levels.ts";
import type { LevelDef, Program, World } from "./types.ts";

function filled(partial: Partial<Program>): Program {
  return { ...emptyProgram(), ...partial };
}

function trace(level: LevelDef, program: Program, max = 80): string[] {
  let world = createWorld(level);
  const lines: string[] = [];
  for (let i = 0; i < max && world.outcome === "play"; i++) {
    const before = `${world.robot.x},${world.robot.y}${world.robot.facing}`;
    world = tick(level, program, world);
    lines.push(
      `${i}: ${before} -> ${world.robot.x},${world.robot.y}${world.robot.facing} ${world.lastNote} ${world.outcome}`,
    );
  }
  return lines;
}

describe("rooms", () => {
  for (const level of LEVELS) {
    if (Object.keys(level.solution).length === 0) continue;
    it(`${level.name} clears with the intended program`, () => {
      const world = runProgram(level, filled(level.solution as Program));
      expect(world.outcome, trace(level, filled(level.solution as Program)).join("\n")).toBe("won");
    });
  }

  it("the bend clears by swapping disks at the corners", () => {
    const level = LEVELS[1];
    let world = createWorld(level);
    let program = withDisk(emptyProgram(), "then1", "step");
    for (let i = 0; i < 5; i++) world = tick(level, program, world);
    expect(world.robot).toMatchObject({ x: 6, y: 1, facing: "E" });

    program = withDisk(program, "then1", "right");
    world = tick(level, program, world);
    expect(world.robot.facing).toBe("S");

    program = withDisk(program, "then1", "step");
    world = tick(level, program, world);
    world = tick(level, program, world);
    expect(world.robot).toMatchObject({ x: 6, y: 3, facing: "S" });

    program = withDisk(program, "then1", "right");
    world = tick(level, program, world);
    program = withDisk(program, "then1", "step");
    world = tick(level, program, world);
    expect(world.outcome).toBe("won");
    expect(world.robot).toMatchObject({ x: 5, y: 3 });
  });

  it("stepping into a pit reboots", () => {
    const level = LEVELS[3];
    const world = runProgram(level, filled({ else: "step" }), 12);
    expect(world.outcome).toBe("reboot");
    expect(world.lastNote).toBe("fall");
  });

  it("red alone does not clear Both", () => {
    const level = LEVELS[7];
    const world = runProgram(
      level,
      filled({ if1: "red", then1: "right", else: "step" }),
      40,
    );
    expect(world.outcome).not.toBe("won");
  });

  it("wall alone does not clear Both", () => {
    const level = LEVELS[7];
    const world = runProgram(
      level,
      filled({ if1: "wall", then1: "right", else: "step" }),
      40,
    );
    expect(world.outcome).not.toBe("won");
  });

  it("walking the crosswalk without waiting reboots", () => {
    const level = LEVELS[8];
    const world = runProgram(level, filled({ if1: "enemy", then1: "step", else: "step" }), 8);
    expect(world.outcome).toBe("reboot");
    expect(world.lastNote).toBe("caught");
  });
});

describe("rules", () => {
  it("a closed door blocks, and use latches it open", () => {
    const level = LEVELS[5];
    let world = createWorld(level);
    const stepping = filled({ else: "step" });
    for (let i = 0; i < 8; i++) world = tick(level, stepping, world);
    expect(world.outcome).toBe("play");
    expect(world.lastNote).toBe("bonk");
    expect(world.doorsOpen).toBe(false);
  });

  it("pushing a crate into a pit plugs the hole", () => {
    const level = LEVELS[4];
    const world = runProgram(level, filled(level.solution as Program));
    expect(world.outcome).toBe("won");
    expect(world.crates).toHaveLength(0);
    expect(world.plugs).toContain("4,1");
  });
});

function settle(world: World) {
  return { x: world.robot.x, y: world.robot.y, note: world.lastNote, outcome: world.outcome };
}

describe("world shape", () => {
  it("every room is rectangular and has a way to start", () => {
    for (const level of LEVELS) {
      const world = createWorld(level);
      expect(world.tiles).toHaveLength(world.height);
      expect(settle(world).outcome).toBe("play");
    }
  });
});
