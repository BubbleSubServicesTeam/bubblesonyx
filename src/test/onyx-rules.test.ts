import { describe, expect, it } from 'vitest';
import { handPose, IntentTracker, sixSevenDetected, timerSecondsFromSpeech } from '@/lib/gestures';
import type { Landmark } from '@/lib/workspace-rules';

// Build a hand: wrist at (0.5,0.9); each finger's pip/tip y given.
function hand(f: Record<'i' | 'm' | 'r' | 'p', [number, number]>): Landmark[] {
  const h: Landmark[] = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.9, z: 0 }));
  h[9] = { x: 0.5, y: 0.7, z: 0 };
  const set = (pip: number, tip: number, [py, ty]: [number, number]) => { h[pip] = { x: 0.5, y: py, z: 0 }; h[tip] = { x: 0.5, y: ty, z: 0 }; };
  set(6, 8, f.i); set(10, 12, f.m); set(14, 16, f.r); set(18, 20, f.p);
  return h;
}
const curled: [number, number] = [0.65, 0.78];
describe('hand poses', () => {
  it('pointing index finger', () => expect(handPose(hand({ i: [0.65, 0.45], m: curled, r: curled, p: curled }))).toBe('point'));
  it('closed fist does nothing', () => expect(handPose(hand({ i: curled, m: curled, r: curled, p: curled }))).toBe('fist'));
  it('knuckle pointed out', () => expect(handPose(hand({ i: [0.58, 0.76], m: curled, r: curled, p: curled }))).toBe('knuckle'));
  it('open hand', () => expect(handPose(hand({ i: [0.65, 0.4], m: [0.65, 0.4], r: [0.65, 0.4], p: [0.65, 0.4] }))).toBe('open'));
});
describe('intent', () => {
  it('needs a steady pose', () => {
    const t = new IntentTracker(3);
    expect(t.update('point', 0.2).intentional).toBe(false);
    t.update('point', 0.2);
    expect(t.update('point', 0.2).intentional).toBe(true);
  });
  it('ignores far-away hands', () => expect(new IntentTracker(1).update('point', 0.01).intentional).toBe(false));
});
describe('67', () => {
  it('detects alternating hands', () => expect(sixSevenDetected([0.1, -0.1, 0.1, -0.1])).toBe(true));
  it('ignores still hands', () => expect(sixSevenDetected([0.1, 0.1, 0.02, -0.01])).toBe(false));
});
describe('timer from speech', () => {
  it('ten minute timer is 600 seconds', () => expect(timerSecondsFromSpeech('start a ten minute timer')).toBe(600));
  it('20 minute timer', () => expect(timerSecondsFromSpeech('set a 20-minute timer')).toBe(1200));
  it('1 hour 30 minutes', () => expect(timerSecondsFromSpeech('timer for 1 hour and 30 minutes')).toBe(5400));
  it('no timer asked', () => expect(timerSecondsFromSpeech('what is ten minutes from now')).toBeNull());
});
