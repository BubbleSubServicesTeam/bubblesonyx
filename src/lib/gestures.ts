import type { Landmark } from './workspace-rules';

export type Pose = 'point' | 'knuckle' | 'fist' | 'open' | 'other';
const d = (a?: Landmark, b?: Landmark) => (a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0);

/** Classify one hand from MediaPipe landmarks (0 wrist, 5-8 index, 9-12 middle, 13-16 ring, 17-20 pinky). */
export function handPose(h: Landmark[]): Pose {
  if (h.length < 21) return 'other';
  const w = h[0], palm = d(w, h[9]);
  if (palm < 0.02) return 'other';
  const extended = (tip: number, pip: number) => d(w, h[tip]) > d(w, h[pip]) * 1.12;
  const curled = (tip: number, pip: number) => d(w, h[tip]) < d(w, h[pip]) * 1.02;
  const index = extended(8, 6), middle = extended(12, 10), ring = extended(16, 14), pinky = extended(20, 18);
  const others = [curled(12, 10), curled(16, 14), curled(20, 18)];
  if (index && middle && ring && pinky) return 'open';
  if (index && others.every(Boolean)) return 'point';
  if (curled(8, 6) && others.every(Boolean)) {
    // Knuckle out: index middle joint sticks out past the middle finger's joint.
    return d(w, h[6]) > d(w, h[10]) * 1.08 ? 'knuckle' : 'fist';
  }
  return 'other';
}

/** A gesture counts as intentional only when it is held steadily on a hand close enough to the camera. */
export class IntentTracker {
  private pose: Pose = 'other';
  private frames = 0;
  constructor(private readonly need = 5, private readonly minPalm = 0.06) {}
  update(pose: Pose, palmSize: number): { pose: Pose; intentional: boolean } {
    if (palmSize < this.minPalm) { this.pose = 'other'; this.frames = 0; return { pose, intentional: false }; }
    if (pose === this.pose) this.frames++; else { this.pose = pose; this.frames = 1; }
    return { pose, intentional: this.frames >= this.need };
  }
}
export function palmSize(h: Landmark[]) { return d(h[0], h[9]); }

/** "6 7": two hands bouncing up and down in opposite directions, at least 3 swaps of which is higher. */
export function sixSevenDetected(diffs: number[]) {
  let sign = 0, swaps = 0;
  for (const v of diffs) {
    if (Math.abs(v) < 0.05) continue;
    const s = Math.sign(v);
    if (sign && s !== sign) swaps++;
    sign = s;
  }
  return swaps >= 3;
}

const numberWords: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, 'forty-five': 45, fifty: 50, sixty: 60, ninety: 90, half: 0.5 };
/** Read a timer length from what the user said, e.g. "start a ten minute timer" → 600. */
export function timerSecondsFromSpeech(text: string): number | null {
  const t = text.toLowerCase().replace(/(\d)\s*-\s*/g, '$1 ');
  if (!/timer|countdown|count down|remind|alarm/.test(t)) return null;
  const re = /(\d+(?:\.\d+)?|a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty-five|forty|fifty|sixty|ninety|half)[\s-]*(?:an?\s+)?(hours?|hrs?|minutes?|mins?|seconds?|secs?)\b/g;
  let total = 0, found = false;
  for (const m of t.matchAll(re)) {
    const raw = m[1] ?? '', unit = m[2] ?? '';
    const n = /^\d/.test(raw) ? parseFloat(raw) : numberWords[raw] ?? NaN;
    if (!Number.isFinite(n)) continue;
    found = true;
    total += n * (unit.startsWith('h') ? 3600 : unit.startsWith('m') ? 60 : 1);
  }
  if (/half an hour/.test(t)) { found = true; total = Math.max(total, 1800); }
  return found && total > 0 && total <= 86400 ? Math.round(total) : null;
}
