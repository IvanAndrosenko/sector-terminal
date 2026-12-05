import { describe, expect, it } from "vitest";
import { bootSim, runInstant, stepBack, stepForward, viewOf } from "./engine.ts";
import { LEVELS } from "./levels.ts";
import type { Level } from "./types.ts";

function trace(level: Level): string[] {
  let sim = bootSim(level, level.solution);
  const lines: string[] = [];
  for (let guard = 0; guard < level.maxTurns + 3; guard += 1) {
    const before = viewOf(sim);
    if (before.outcome !== "RUNNING") break;
    sim = stepForward(level, sim);
    const state = viewOf(sim);
    lines.push(
      `${state.turn} ${state.robot.x},${state.robot.y}${state.robot.dir} ${state.log} ${state.outcome} disk ${state.activeDisk}`,
    );
    if (state.outcome !== "RUNNING") break;
  }
  return lines;
}

describe("chambers", () => {
  for (const level of LEVELS) {
    it(`${level.sector} ${level.name} clears with the listed disks`, () => {
      const done = viewOf(runInstant(level, bootSim(level, level.solution)));
      expect(done.outcome, trace(level).join("\n")).toBe("WIN");
    });
  }
});

describe("faults and history", () => {
  it("walking the beam on an even turn is a laser hit", () => {
    const level = LEVELS.find((item) => item.id === "even-beam");
    if (!level) throw new Error("missing");
    const disks = {
      A: [
        { cmd: "MOVE" as const, cond: null },
        { cmd: "MOVE" as const, cond: null },
        { cmd: "MOVE" as const, cond: null },
        { cmd: "MOVE" as const, cond: null },
      ],
      B: [],
    };
    const done = viewOf(runInstant(level, bootSim(level, disks)));
    expect(done.outcome).toBe("ERROR");
    expect(done.log).toBe("LASER HIT");
  });

  it("a pit without the switch is a pit fault", () => {
    const level = LEVELS.find((item) => item.id === "bridge");
    if (!level) throw new Error("missing");
    const disks = {
      A: [
        { cmd: "MOVE" as const, cond: null },
        { cmd: "MOVE" as const, cond: null },
        { cmd: "MOVE" as const, cond: null },
        { cmd: "MOVE" as const, cond: null },
      ],
      B: [],
    };
    const done = viewOf(runInstant(level, bootSim(level, disks)));
    expect(done.log).toBe("PIT");
  });

  it("step back restores an earlier turn", () => {
    const level = LEVELS[0];
    let sim = bootSim(level, level.solution);
    sim = stepForward(level, sim);
    sim = stepForward(level, sim);
    const later = viewOf(sim).robot.x;
    sim = stepBack(sim);
    expect(viewOf(sim).robot.x).toBeLessThan(later);
    expect(viewOf(sim).turn).toBe(1);
  });

  it("armor breaks and the run continues", () => {
    const level = LEVELS.find((item) => item.id === "armor");
    if (!level) throw new Error("missing");
    let sim = bootSim(level, level.solution);
    const logs: string[] = [];
    for (let i = 0; i < 6; i += 1) {
      sim = stepForward(level, sim);
      logs.push(viewOf(sim).log);
      if (viewOf(sim).outcome !== "RUNNING") break;
    }
    expect(logs).toContain("ARMOR BROKEN");
    expect(viewOf(sim).outcome).toBe("WIN");
  });
});
