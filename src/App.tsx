import { useCallback, useEffect, useRef, useState } from "react";
import { playSound, unlockAudio, type SoundName } from "./game/audio.ts";
import { decide } from "./game/engine.ts";
import { LEVELS } from "./game/levels.ts";
import { createState, reduce, type Action, type State } from "./game/reduce.ts";
import { loadSave, writeSave } from "./game/save.ts";
import type { Note } from "./game/types.ts";
import { Stage } from "./ui/Board.tsx";
import { Drive } from "./ui/Drive.tsx";
import { Ending, RoomList, TitleScreen } from "./ui/Screens.tsx";

const NOTE_SOUND: Record<Note, SoundName | null> = {
  idle: null,
  step: "step",
  turn: "turn",
  hop: "hop",
  push: "push",
  use: "use",
  wait: "wait",
  bonk: "bonk",
  fizzle: "fizzle",
  fall: "fall",
  caught: "caught",
};

function effects(prev: State, next: State, action: Action) {
  if (action.type === "program") playSound("slot", prev.muted);
  if (action.type === "power" && prev.powered !== next.powered) playSound("power", prev.muted);
  if (action.type === "mute") return;
  if (action.type !== "tick" && action.type !== "beat") return;
  if (next.world.tick === prev.world.tick) return;
  if (next.world.outcome === "won") {
    playSound("win", prev.muted);
    return;
  }
  const note = next.world.lastNote;
  if (!note) return;
  const sound = NOTE_SOUND[note];
  if (sound) playSound(sound, prev.muted);
}

export default function App() {
  const [state, setState] = useState(() => createState(loadSave()));
  const ref = useRef(state);
  const [paintedGen, setPaintedGen] = useState(state.generation);
  const snap = paintedGen !== state.generation;

  const dispatch = useCallback((action: Action) => {
    const prev = ref.current;
    const next = reduce(prev, action);
    if (next === prev) return;
    effects(prev, next, action);
    ref.current = next;
    setState(next);
  }, []);

  useEffect(() => {
    writeSave({ cleared: state.cleared, muted: state.muted });
  }, [state.cleared, state.muted]);

  useEffect(() => {
    if (paintedGen === state.generation) return;
    const id = requestAnimationFrame(() => setPaintedGen(state.generation));
    return () => cancelAnimationFrame(id);
  }, [paintedGen, state.generation]);

  useEffect(() => {
    if (state.world.outcome !== "reboot") return;
    const id = window.setTimeout(() => dispatch({ type: "respawn" }), 1100);
    return () => window.clearTimeout(id);
  }, [state.world.outcome, state.world.tick, dispatch]);

  useEffect(() => {
    if (!state.toast) return;
    const id = state.toast.id;
    const timer = window.setTimeout(() => dispatch({ type: "dismiss-toast", id }), 3400);
    return () => window.clearTimeout(timer);
  }, [state.toast, dispatch]);

  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    let acc = 0;
    const loop = (now: number) => {
      const dt = Math.min(48, now - last);
      last = now;
      const current = ref.current;
      const running =
        current.phase === "play" &&
        current.powered &&
        current.world.outcome === "play" &&
        !document.hidden;
      const ring = document.getElementById("beat-ring");
      if (running) {
        acc += dt;
        const interval = current.slow ? 1180 : 760;
        if (acc >= interval) {
          acc -= interval;
          dispatch({ type: "tick" });
        }
        ring?.style.setProperty("--p", String(Math.min(1, acc / interval)));
      } else {
        acc = 0;
        ring?.style.setProperty("--p", "0");
      }
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [dispatch]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return;
      const current = ref.current;
      if (current.phase !== "play") return;
      if (event.code === "Space") {
        event.preventDefault();
        dispatch({ type: "power" });
      } else if (event.code === "KeyB") {
        dispatch({ type: "beat" });
      } else if (event.code === "KeyR") {
        dispatch({ type: "reset" });
      } else if (event.code === "KeyH") {
        dispatch({ type: "hint" });
      } else if (event.code === "KeyM") {
        dispatch({ type: "mute" });
      } else if (event.code === "Escape") {
        if (current.powered) dispatch({ type: "power" });
      } else if (
        event.code === "ArrowUp" ||
        event.code === "ArrowDown" ||
        event.code === "ArrowLeft" ||
        event.code === "ArrowRight" ||
        event.code === "KeyW" ||
        event.code === "KeyA" ||
        event.code === "KeyS" ||
        event.code === "KeyD"
      ) {
        event.preventDefault();
        dispatch({
          type: "toast",
          text: "No joystick on this model. Pip only reads floppies.",
        });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dispatch]);

  if (state.phase === "title") {
    return (
      <div className="app" onPointerDown={unlockAudio}>
        <TitleScreen
          cleared={state.cleared}
          onStart={() => dispatch({ type: "continue" })}
          onRooms={() => dispatch({ type: "rooms" })}
        />
      </div>
    );
  }

  if (state.phase === "rooms") {
    return (
      <div className="app" onPointerDown={unlockAudio}>
        <RoomList
          cleared={state.cleared}
          onPlay={(index) => dispatch({ type: "play", index })}
          onBack={() => dispatch({ type: "title" })}
        />
      </div>
    );
  }

  if (state.phase === "ending") {
    return (
      <div className="app" onPointerDown={unlockAudio}>
        <Ending onTitle={() => dispatch({ type: "title" })} />
      </div>
    );
  }

  const level = LEVELS[state.levelIndex];
  const decision = decide(level, state.program, state.world);
  const abbr = decision.action ? abbrOf(decision.action) : "--";
  const room = String(state.levelIndex + 1).padStart(2, "0");

  return (
    <div className="app is-playing" onPointerDown={unlockAudio}>
      <header className="topbar">
        <button type="button" className="brand" onClick={() => dispatch({ type: "title" })}>
          Otherwise
        </button>
        <div className="room-title">
          <span className="room-kicker">Room {room}</span>
          <strong>{level.name}</strong>
        </div>
        <div className="top-actions">
          {state.falls > 0 && <span className="falls">{state.falls} reboot{state.falls === 1 ? "" : "s"}</span>}
          <button type="button" className="minor" onClick={() => dispatch({ type: "hint" })}>
            {state.hint === 0 ? "Hint" : state.hint === 1 ? "Explain" : "Hint"}
          </button>
          <button
            type="button"
            className="minor"
            aria-pressed={state.muted}
            onClick={() => dispatch({ type: "mute" })}
          >
            {state.muted ? "Muted" : "Sound"}
          </button>
          <button type="button" className="minor" onClick={() => dispatch({ type: "reset" })}>
            Reset
          </button>
          <button type="button" className="minor" onClick={() => dispatch({ type: "rooms" })}>
            Rooms
          </button>
        </div>
      </header>

      <div className="layout">
        <section className="stage-wrap">
          <Stage world={state.world} level={level} snap={snap} abbr={abbr} standby={!state.powered}>
            {state.world.outcome === "reboot" && (
              <div className="banner" role="status">
                {state.world.lastNote === "caught"
                  ? "The sweeper got there first. Rebooting."
                  : state.world.lastNote === "fall"
                    ? "The floor wasn't there. Rebooting."
                    : "Rebooting."}
              </div>
            )}
            {state.world.outcome === "won" && (
              <div className="overlay">
                <div className="card" role="dialog" aria-labelledby="clear-title">
                  <p className="kicker">Room {room}</p>
                  <h2 id="clear-title">{state.levelIndex === LEVELS.length - 1 ? "The dock" : "Room clear"}</h2>
                  <p>
                    {state.levelIndex === LEVELS.length - 1
                      ? "The bay door was already open."
                      : "Pip is through. The program can stay or be written again."}
                  </p>
                  <div className="screen-actions">
                    <button type="button" className="primary" onClick={() => dispatch({ type: "next" })}>
                      {state.levelIndex === LEVELS.length - 1 ? "Step outside" : "Next room"}
                    </button>
                    <button type="button" className="minor" onClick={() => dispatch({ type: "reset" })}>
                      Replay
                    </button>
                  </div>
                </div>
              </div>
            )}
          </Stage>
          <article className="log">
            <p className="kicker">Maintenance log · room {room}</p>
            <p>{level.log}</p>
          </article>
        </section>
        <Drive
          level={level}
          program={state.program}
          decision={decision}
          powered={state.powered}
          slow={state.slow}
          hint={state.hint}
          selected={state.selected}
          onProgram={(program) => dispatch({ type: "program", program })}
          onSelect={(disk) => dispatch({ type: "select", disk })}
          onPower={() => dispatch({ type: "power" })}
          onBeat={() => dispatch({ type: "beat" })}
          onSlow={() => dispatch({ type: "slow" })}
        />
      </div>

      {state.toast && (
        <div className="toast" role="status">
          {state.toast.text}
        </div>
      )}
    </div>
  );
}

function abbrOf(action: NonNullable<ReturnType<typeof decide>["action"]>): string {
  switch (action) {
    case "step":
      return "ST";
    case "left":
      return "TL";
    case "right":
      return "TR";
    case "hop":
      return "HP";
    case "push":
      return "PS";
    case "use":
      return "US";
    case "wait":
      return "WT";
  }
}
