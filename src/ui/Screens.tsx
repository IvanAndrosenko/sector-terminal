import { LEVELS } from "../game/levels.ts";

export function TitleScreen({
  cleared,
  onStart,
  onIndex,
}: {
  cleared: string[];
  onStart: () => void;
  onIndex: () => void;
}) {
  const done = cleared.length;
  return (
    <main className="screen">
      <p className="kicker">Remote systems operator</p>
      <h1>Sector Terminal</h1>
      <p className="lede">
        The unit does not take a joystick. You load finite command loops onto DISK A and DISK B,
        then compile. Each turn runs one socket and advances the pointer. Step back rewinds the
        chamber, because every tick is deterministic.
      </p>
      <ol>
        <li>Fill the sockets. Empty sockets wait.</li>
        <li>Compile & run, or step one turn at a time.</li>
        <li>A condition on a socket can hand that turn to the other disk.</li>
      </ol>
      <div className="row">
        <button type="button" className="run" onClick={onStart}>
          {done > 0 ? "Continue" : "Open chamber 01"}
        </button>
        <button type="button" onClick={onIndex}>
          Chamber index
        </button>
      </div>
      {done > 0 && (
        <p className="quiet">
          {done} of {LEVELS.length} chambers clear.
        </p>
      )}
    </main>
  );
}

export function ChamberIndex({
  cleared,
  onPlay,
  onBack,
}: {
  cleared: string[];
  onPlay: (index: number) => void;
  onBack: () => void;
}) {
  const sectors = [1, 2, 3, 4, 5] as const;
  return (
    <main className="screen">
      <p className="kicker">Chamber index</p>
      <h1>Sectors</h1>
      {sectors.map((sector) => {
        const rooms = LEVELS.map((level, index) => ({ level, index })).filter(
          (entry) => entry.level.sector === sector,
        );
        if (rooms.length === 0) return null;
        return (
          <section key={sector} className="sector-block">
            <h2>
              0{sector} {rooms[0]?.level.sectorName}
            </h2>
            <div className="index-grid">
              {rooms.map(({ level, index }) => {
                const open = index === 0 || cleared.includes(LEVELS[index - 1]?.id ?? "");
                const clear = cleared.includes(level.id);
                return (
                  <button
                    key={level.id}
                    type="button"
                    disabled={!open}
                    className={clear ? "is-clear" : ""}
                    onClick={() => onPlay(index)}
                  >
                    <span>{String(index + 1).padStart(2, "0")}</span>
                    <strong>{level.name}</strong>
                    <em>{!open ? "Sealed" : clear ? "Clear" : "Open"}</em>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
      <button type="button" onClick={onBack}>
        Back
      </button>
    </main>
  );
}
