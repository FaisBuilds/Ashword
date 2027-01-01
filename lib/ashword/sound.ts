// Synthesizes a short, subtle double-knock using Web Audio API (no external audio assets).

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctor();
  }
  return sharedAudioCtx;
}

function scheduleTap(ctx: AudioContext, startTime: number, pitchHz: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  osc.type = "triangle";
  osc.frequency.setValueAtTime(pitchHz, startTime);
  osc.frequency.exponentialRampToValueAtTime(pitchHz * 0.42, startTime + 0.065);

  filter.type = "lowpass";
  filter.frequency.setValueAtTime(750, startTime);

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(0.22, startTime + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.085);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + 0.09);
}

export function playKnockSound(): void {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime + 0.01;
    scheduleTap(ctx, now, 175);
    scheduleTap(ctx, now + 0.145, 195);
  } catch {
    // Ignore audio playback errors in headless or locked-audio environments.
  }
}
