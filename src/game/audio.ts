let ctx: AudioContext | null = null;

function context(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function unlockAudio() {
  context();
}

export function playTone(kind: "tick" | "fault" | "win" | "click", muted: boolean) {
  if (muted) return;
  const audio = context();
  if (!audio) return;
  const now = audio.currentTime;
  const beep = (freq: number, at: number, dur: number, gain: number) => {
    const osc = audio.createOscillator();
    const amp = audio.createGain();
    osc.type = "square";
    osc.frequency.setValueAtTime(freq, now + at);
    amp.gain.setValueAtTime(gain, now + at);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + at + dur);
    osc.connect(amp);
    amp.connect(audio.destination);
    osc.start(now + at);
    osc.stop(now + at + dur + 0.02);
  };
  if (kind === "tick") beep(520, 0, 0.04, 0.02);
  if (kind === "click") beep(240, 0, 0.03, 0.02);
  if (kind === "fault") {
    beep(140, 0, 0.1, 0.03);
    beep(80, 0.08, 0.12, 0.03);
  }
  if (kind === "win") {
    beep(523, 0, 0.08, 0.03);
    beep(659, 0.09, 0.08, 0.03);
    beep(784, 0.18, 0.14, 0.03);
  }
}
