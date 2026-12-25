/* Small synthesized sounds, so there is nothing to download. Silent until the first tap, as browsers require. */
type Note = [frequency: number, start: number, length: number, type?: OscillatorType, volume?: number];
const SOUNDS = {
  tap: [[520, 0, 0.05, 'triangle', 0.10]], open: [[330, 0, 0.07, 'triangle', 0.1], [494, 0.05, 0.09, 'triangle', 0.1]],
  buy: [[523, 0, 0.08, 'triangle', 0.13], [659, 0.07, 0.08, 'triangle', 0.13], [784, 0.14, 0.16, 'triangle', 0.13]], undo: [[392, 0, 0.08, 'triangle', 0.09], [294, 0.07, 0.1, 'triangle', 0.09]],
  ring: [[880, 0, 0.05, 'square', 0.025], [988, 0.06, 0.05, 'square', 0.025], [880, 0.12, 0.05, 'square', 0.025]],
  job: [[988, 0, 0.05, 'sine', 0.07], [1319, 0.05, 0.14, 'sine', 0.07]], missed: [[233, 0, 0.12, 'sawtooth', 0.035], [175, 0.1, 0.18, 'sawtooth', 0.035]], rival: [[440, 0, 0.08, 'triangle', 0.05], [349, 0.08, 0.12, 'triangle', 0.05]],
  win: [[523, 0, 0.12, 'triangle', 0.13], [659, 0.12, 0.12, 'triangle', 0.13], [784, 0.24, 0.12, 'triangle', 0.13], [1047, 0.36, 0.4, 'triangle', 0.14]], star: [[1175, 0, 0.18, 'sine', 0.1], [1568, 0.06, 0.25, 'sine', 0.08]],
} satisfies Record<string, Note[]>;
let context: AudioContext | undefined; export const sound = { on: true, last: 0 };
export function play(name: keyof typeof SOUNDS) {
  if (!sound.on || typeof AudioContext === 'undefined') return;
  try {
    context ??= new AudioContext(); if (context.state === 'suspended') void context.resume();
    const now = context.currentTime; if (now - sound.last < 0.03) return; sound.last = now;
    for (const [frequency, start, length, type = 'sine', volume = 0.1] of SOUNDS[name] as Note[]) {
      const tone = context.createOscillator(), level = context.createGain(); tone.type = type; tone.frequency.value = frequency;
      level.gain.setValueAtTime(0, now + start); level.gain.linearRampToValueAtTime(volume, now + start + 0.008); level.gain.exponentialRampToValueAtTime(0.0001, now + start + length);
      tone.connect(level).connect(context.destination); tone.start(now + start); tone.stop(now + start + length + 0.02);
    }
  } catch { /* A browser without sound still plays the year. */ }
}
