import { LEVELS } from "../game/levels.ts";
import { isUnlocked } from "../game/reduce.ts";
import { PipSprite } from "./Board.tsx";

export function TitleScreen({
  cleared,
  onStart,
  onRooms,
}: {
  cleared: string[];
  onStart: () => void;
  onRooms: () => void;
}) {
  const done = cleared.length;
  const finished = done >= LEVELS.length;
  return (
    <main className="screen title-screen">
      <p className="kicker">Night shift · archive sublevel</p>
      <h1>Otherwise</h1>
      <div className="diorama" aria-hidden="true">
        <div className="tile wall" />
        <div className="tile floor alt" />
        <div className="tile floor">
          <div className="actor robot demo">
            <PipSprite facing="E" abbr="--" fx="idle" tick={0} />
          </div>
        </div>
        <div className="tile floor alt" />
        <div className="tile exit">
          <span className="moon" />
        </div>
        <div className="tile wall" />
      </div>
      <p className="deck">
        Pip is a floor robot with an empty joystick port and a working floppy drive. You don't walk
        Pip. You slot a condition and an action, and the drive runs that program every beat.
      </p>
      <ol className="teach">
        <li>Drag a disk into a slot, or click it and then the slot.</li>
        <li>If the condition is true, Pip does the first action. Otherwise, Pip does the else.</li>
        <li>Switch the power off whenever you need to think. Nothing moves while it is off.</li>
      </ol>
      <div className="screen-actions">
        <button type="button" className="primary" onClick={onStart}>
          {finished ? "Run the shift again" : done > 0 ? "Continue the shift" : "Start the shift"}
        </button>
        <button type="button" className="minor" onClick={onRooms}>
          Room list
        </button>
      </div>
      {done > 0 && (
        <p className="progress-note">
          {finished ? "The dock is open." : `${done} of ${LEVELS.length} rooms cleared.`}
        </p>
      )}
      <p className="credit">
        An original top-down puzzle. The floppy-program idea is in honor of Else Walker.
      </p>
    </main>
  );
}

export function RoomList({
  cleared,
  onPlay,
  onBack,
}: {
  cleared: string[];
  onPlay: (index: number) => void;
  onBack: () => void;
}) {
  return (
    <main className="screen rooms-screen">
      <p className="kicker">Room list</p>
      <h1>The sublevel</h1>
      <p className="deck">Rooms open in order. A cleared room stays open.</p>
      <div className="room-grid">
        {LEVELS.map((level, index) => {
          const open = isUnlocked(cleared, index);
          const done = cleared.includes(level.id);
          return (
            <button
              key={level.id}
              type="button"
              className={`room-card ${done ? "is-done" : ""}`}
              disabled={!open}
              onClick={() => onPlay(index)}
            >
              <span className="room-num">{String(index + 1).padStart(2, "0")}</span>
              <span className="room-name">{level.name}</span>
              <span className="room-state">{!open ? "Sealed" : done ? "Clear" : "Open"}</span>
            </button>
          );
        })}
      </div>
      <button type="button" className="minor" onClick={onBack}>
        Back
      </button>
    </main>
  );
}

export function Ending({ onTitle }: { onTitle: () => void }) {
  return (
    <main className="screen ending-screen">
      <div className="sky" aria-hidden="true">
        <div className="moon-big" />
      </div>
      <div className="ending-copy">
        <p className="kicker">Loading dock</p>
        <h1>Outside</h1>
        <p>
          The dock door is up. Cold air comes in, and the moon is sitting on the lot like a coin.
        </p>
        <p>Pip's program has no next line.</p>
        <p>Outside does not need one.</p>
        <div className="ending-pip" aria-hidden="true">
          <PipSprite facing="N" abbr="--" fx="idle" tick={0} />
        </div>
        <button type="button" className="primary" onClick={onTitle}>
          Clock in again
        </button>
      </div>
    </main>
  );
}
