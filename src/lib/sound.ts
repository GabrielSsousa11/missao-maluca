const KEY = 'lq.sound';
let ctx: AudioContext | null = null;

export function soundEnabled() {
  return localStorage.getItem(KEY) !== 'off';
}
export function setSoundEnabled(on: boolean) {
  localStorage.setItem(KEY, on ? 'on' : 'off');
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = 'square', vol = 0.06) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, ctx.currentTime + start);
  g.gain.linearRampToValueAtTime(vol, ctx.currentTime + start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + dur);
  o.connect(g).connect(ctx.destination);
  o.start(ctx.currentTime + start);
  o.stop(ctx.currentTime + start + dur + 0.02);
}

export type Sfx = 'tap' | 'success' | 'notify' | 'error' | 'levelup';

export function play(sfx: Sfx) {
  if (!soundEnabled()) return;
  try {
    ctx ??= new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    switch (sfx) {
      case 'tap':
        tone(880, 0, 0.05, 'triangle', 0.04);
        break;
      case 'notify':
        tone(988, 0, 0.09, 'triangle');
        tone(1319, 0.1, 0.14, 'triangle');
        break;
      case 'error':
        tone(220, 0, 0.12, 'sawtooth', 0.05);
        tone(165, 0.12, 0.18, 'sawtooth', 0.05);
        break;
      case 'success':
        [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.18));
        break;
      case 'levelup':
        [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.08, 0.22, 'square', 0.05));
        break;
    }
  } catch {
    /* áudio indisponível */
  }
}
