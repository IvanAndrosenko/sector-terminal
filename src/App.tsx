import { useCallback, useEffect, useRef, useState } from "react";
import { playTone, unlockAudio } from "./game/audio.ts";
import { bootSim, padSlots, runInstant, stepBack, stepForward, upcomingSlot, viewOf, type Sim } from "./game/engine.ts";
import { LEVELS } from "./game/levels.ts";
import type { DiskId, Level, Slot } from "./game/types.ts";
import { Field } from "./ui/Field.tsx";
import { Memory } from "./ui/Memory.tsx";
import { ChamberIndex, TitleScreen } from "./ui/Screens.tsx";

type Phase = "title" | "index" | "play";
type Speed = 0 | 1 | 2;

const SAVE_KEY = "sector-terminal-save";

function loadSave(): { cleared: string[]; muted: boolean } {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return { cleared: [], muted: false };
    const data = JSON.parse(raw) as { cleared?: unknown; muted?: unknown };
    return {
      cleared: Array.isArray(data.cleared)
        ? data.cleared.filter((item): item is string => typeof item === "string")
        : [],
      muted: data.muted === true,
    };
  } catch {
    return { cleared: [], muted: false };
  }
}

function blank(level: Level): Record<DiskId, Slot[]> {
  return { A: padSlots([], level.slotsA), B: padSlots([], level.slotsB) };
}

function firstOpen(cleared: string[]): number {
  const index = LEVELS.findIndex((level) => !cleared.includes(level.id));
  return index === -1 ? 0 : index;
}

export default function App() {
  const save = loadSave();
  const [phase, setPhase] = useState<Phase>("title");
  const [index, setIndex] = useState(0);
  const [authored, setAuthored] = useState<Record<DiskId, Slot[]>>(() => blank(LEVELS[0]));
  const [sim, setSim] = useState<Sim>(() => bootSim(LEVELS[0], blank(LEVELS[0])));
  const [selected, setSelected] = useState<{ disk: DiskId; index: number } | null>(null);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<Speed>(1);
  const [ghost, setGhost] = useState(true);
  const [hint, setHint] = useState<0 | 1 | 2>(0);
  const [cleared, setCleared] = useState<string[]>(save.cleared);
  const [muted, setMuted] = useState(save.muted);
  const mutedRef = useRef(muted);

  const level = LEVELS[index] ?? LEVELS[0];
  const state = viewOf(sim);
  const auto = playing && state.outcome === "RUNNING";
  if (state.outcome === "WIN" && !cleared.includes(level.id)) {
    setCleared((current) => (current.includes(level.id) ? current : [...current, level.id]));
  }

  useEffect(() => {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ cleared, muted }));
  }, [cleared, muted]);

  useEffect(() => {
    if (!auto) return;
    const delay = speed === 2 ? 320 : 700;
    const timer = window.setTimeout(() => {
      setSim((current) => stepForward(level, current));
    }, delay);
    return () => window.clearTimeout(timer);
  }, [auto, state.turn, speed, level]);

  useEffect(() => {
    if (state.turn === 0) return;
    if (state.outcome === "WIN") playTone("win", mutedRef.current);
    else if (state.outcome === "ERROR") playTone("fault", mutedRef.current);
    else playTone("tick", mutedRef.current);
  }, [state.turn, state.log, state.outcome]);

  const openLevel = useCallback((next: number) => {
    const room = LEVELS[next];
    if (!room) return;
    const fresh = blank(room);
    setIndex(next);
    setAuthored(fresh);
    setSim(bootSim(room, fresh));
    setSelected(null);
    setPlaying(false);
    setHint(0);
    setPhase("play");
  }, []);

  function updateSlot(disk: DiskId, socket: number, patch: Partial<Slot>) {
    if (sim.cursor > 0) return;
    setPlaying(false);
    setAuthored((current) => {
      const next = {
        A: current.A.map((entry) => ({ ...entry })),
        B: current.B.map((entry) => ({ ...entry })),
      };
      const target = next[disk][socket];
      if (!target) return current;
      next[disk][socket] = { ...target, ...patch };
      setSim(bootSim(level, next));
      return next;
    });
    playTone("click", muted);
  }

  function compile() {
    const fresh = bootSim(level, authored);
    if (speed === 0) {
      setSim(runInstant(level, fresh));
      setPlaying(false);
      return;
    }
    setSim(fresh);
    setPlaying(true);
  }

  function onHint() {
    if (hint === 0) {
      setHint(1);
      return;
    }
    if (hint === 1) {
      setPlaying(false);
      setAuthored({ A: level.solution.A.map((entry) => ({ ...entry })), B: level.solution.B.map((entry) => ({ ...entry })) });
      setSim(bootSim(level, level.solution));
      setHint(2);
    }
  }

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || phase !== "play") return;
      if (event.code === "Space") {
        event.preventDefault();
        if (playing && viewOf(sim).outcome === "RUNNING") setPlaying(false);
        else compile();
      } else if (event.code === "ArrowRight") {
        event.preventDefault();
        setPlaying(false);
        setSim((current) => stepForward(level, current));
      } else if (event.code === "ArrowLeft") {
        event.preventDefault();
        setPlaying(false);
        setSim((current) => stepBack(current));
      } else if (event.code === "KeyR") {
        setPlaying(false);
        setSim(bootSim(level, authored));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  if (phase === "title") {
    return (
      <div className="app" onPointerDown={unlockAudio}>
        <TitleScreen
          cleared={cleared}
          onStart={() => openLevel(firstOpen(cleared))}
          onIndex={() => setPhase("index")}
        />
      </div>
    );
  }

  if (phase === "index") {
    return (
      <div className="app" onPointerDown={unlockAudio}>
        <ChamberIndex
          cleared={cleared}
          onPlay={openLevel}
          onBack={() => setPhase("title")}
        />
      </div>
    );
  }

  const last = index >= LEVELS.length - 1;

  const next = upcomingSlot(level, state);
  const reset = () => {
    setPlaying(false);
    setSim(bootSim(level, authored));
  };
  const readout =
    state.turn === 0
      ? "READY"
      : `T${String(state.turn).padStart(2, "0")} ${state.log}`;
  const gear = [
    state.energy !== null && `CHG ${state.energy}`,
    state.hasKey && "KEY",
    state.armor && "ARMOR",
    state.spring > 0 && `SPRING ${state.spring}`,
    state.cutter > 0 && `CUTTER ${state.cutter}`,
    state.turbo > 0 && `TURBO ${state.turbo}`,
    state.tongs === "ready" && "TONGS",
    state.tongs === "holding" && "HOLDING",
  ].filter(Boolean);

  return (
    <div className="app is-play" onPointerDown={unlockAudio}>
      <div className="bezel">
        <section className="stage" aria-label="Chamber view">
          <header className="stage-head">
            <h1>Retro Schematics</h1>
            <span className="room-id">
              {String(index + 1).padStart(2, "0")} {level.name}
            </span>
            <nav className="tools" aria-label="Chamber tools">
              <button type="button" onClick={() => { setPlaying(false); setPhase("index"); }}>
                Index
              </button>
              <button type="button" onClick={onHint} aria-expanded={hint > 0}>
                {hint === 0 ? "Hint" : hint === 1 ? "Solve" : "Solved"}
              </button>
              <button type="button" onClick={reset}>
                Reset
              </button>
              <button type="button" className={ghost ? "is-on" : ""} aria-pressed={ghost} onClick={() => setGhost((value) => !value)}>
                Ghost
              </button>
              <button
                type="button"
                aria-pressed={muted}
                onClick={() =>
                  setMuted((value) => {
                    mutedRef.current = !value;
                    return !value;
                  })
                }
              >
                {muted ? "Muted" : "Sound"}
              </button>
            </nav>
          </header>
          <Field level={level} state={state} showGhost={ghost} />
          <div className="readout" aria-live="polite">
            <p className={`line ${state.outcome === "ERROR" ? "bad" : state.outcome === "WIN" ? "good" : ""}`}>
              <span>{readout}</span>
              <span className="meta">
                TURN {String(state.turn).padStart(2, "0")}/{String(level.maxTurns).padStart(2, "0")} · {state.robot.dir}{" "}
                {String.fromCharCode(65 + state.robot.x)}
                {state.robot.y + 1}
                {gear.length > 0 && ` · ${gear.join(" · ")}`}
              </span>
            </p>
            <p className="brief">{hint > 0 ? `HINT: ${level.hint}` : level.briefing}</p>
          </div>
          {state.outcome !== "RUNNING" && (
            <div className="stamp-wrap">
              <div className={`stamp ${state.outcome === "WIN" ? "good" : "bad"}`} role="dialog" aria-label={state.outcome === "WIN" ? "Chamber clear" : "Fault"}>
                <p className="kicker">{state.outcome === "WIN" ? "Chamber clear" : "Fault"}</p>
                <h2>{state.log}</h2>
                {state.outcome === "WIN" ? (
                  <div className="row">
                    {last ? (
                      <button type="button" className="run" onClick={() => setPhase("index")}>
                        Chamber index
                      </button>
                    ) : (
                      <button type="button" className="run" onClick={() => openLevel(index + 1)}>
                        Next chamber
                      </button>
                    )}
                    <button type="button" className="chip" onClick={reset}>
                      Replay
                    </button>
                  </div>
                ) : (
                  <div className="row">
                    <button type="button" className="chip" onClick={() => { setPlaying(false); setSim((current) => stepBack(current)); }}>
                      Step back
                    </button>
                    <button type="button" className="chip" onClick={reset}>
                      Reset
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
        <Memory
          key={level.id}
          level={level}
          state={state}
          authored={authored}
          live={sim.cursor > 0}
          selected={selected}
          next={next}
          onSelect={(disk, socket) => setSelected({ disk, index: socket })}
          onCommand={(disk, socket, cmd) => {
            updateSlot(disk, socket, { cmd });
            setSelected({ disk, index: socket });
          }}
          onCond={(cond) => {
            if (!selected) return;
            updateSlot(selected.disk, selected.index, {
              cond: cond === "none" ? null : cond === "every" ? { type: "every", n: 2 } : { type: cond },
            });
          }}
          onCompile={() => {
            if (auto) setPlaying(false);
            else compile();
          }}
          onStep={() => {
            setPlaying(false);
            setSim((current) => stepForward(level, current));
          }}
          onBack={() => {
            setPlaying(false);
            setSim((current) => stepBack(current));
          }}
          playing={auto}
          speed={speed}
          onSpeed={setSpeed}
        />
      </div>
    </div>
  );
}
