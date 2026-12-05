export type SoundName =
  | "slot"
  | "power"
  | "step"
  | "turn"
  | "bonk"
  | "hop"
  | "push"
  | "use"
  | "wait"
  | "fizzle"
  | "win"
  | "fall"
  | "caught";

let ctx: AudioContext | null = null;

export function unlockAudio() {
  const Ctx = window.AudioContext;
  if (!ctx) ctx = new Ctx();
  if (ctx.state === "suspended") void ctx.resume();
}

export function playSound(name: SoundName, muted: boolean) {
  if (muted) return;
  unlockAudio();
  if (!ctx) return;
  const context = ctx;
  const now = context.currentTime;

  const beep = (
    freq: number,
    at: number,
    dur: number,
    type: OscillatorType,
    gain: number,
  ) => {
    const osc = context.createOscillator();
    const amp = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + at);
    amp.gain.setValueAtTime(gain, now + at);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + at + dur);
    osc.connect(amp);
    amp.connect(context.destination);
    osc.start(now + at);
    osc.stop(now + at + dur + 0.02);
  };

  switch (name) {
    case "slot":
      beep(210, 0, 0.045, "square", 0.025);
      beep(420, 0.02, 0.04, "square", 0.015);
      break;
    case "power":
      beep(180, 0, 0.08, "sawtooth", 0.02);
      beep(360, 0.06, 0.12, "triangle", 0.03);
      break;
    case "step":
      beep(140, 0, 0.05, "triangle", 0.03);
      break;
    case "turn":
      beep(320, 0, 0.06, "square", 0.02);
      break;
    case "hop":
      beep(420, 0, 0.06, "triangle", 0.03);
      beep(640, 0.05, 0.08, "triangle", 0.025);
      break;
    case "push":
      beep(110, 0, 0.08, "sawtooth", 0.025);
      break;
    case "use":
      beep(520, 0, 0.07, "square", 0.02);
      beep(780, 0.06, 0.1, "triangle", 0.025);
      break;
    case "wait":
      beep(240, 0, 0.04, "sine", 0.02);
      break;
    case "bonk":
    case "fizzle":
      beep(90, 0, 0.09, "square", 0.03);
      break;
    case "fall":
      beep(300, 0, 0.12, "sawtooth", 0.03);
      beep(120, 0.08, 0.16, "triangle", 0.03);
      break;
    case "caught":
      beep(180, 0, 0.08, "square", 0.03);
      beep(90, 0.07, 0.14, "square", 0.03);
      break;
    case "win":
      beep(523, 0, 0.12, "triangle", 0.04);
      beep(659, 0.11, 0.12, "triangle", 0.04);
      beep(784, 0.22, 0.24, "triangle", 0.045);
      break;
  }
}
