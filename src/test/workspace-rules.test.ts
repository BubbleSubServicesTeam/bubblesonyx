import { describe, expect, it } from 'vitest';
import { billableSeconds, cubeArguments, doublePress, isPinched, moveCube, resizeCube, snapWakeDetected } from '@/lib/workspace-rules';
import { waveDetected, dwellClick, endPhrase, cameraPoint, grabbingHand } from '@/lib/workspace-rules';
describe('Spatial voice rules', () => {
  it('snap wake needs opt-in, a finger release and a recent sharp sound', () => { expect(snapWakeDetected(true, 2900, 2950, 0, 3000)).toBe(true); expect(snapWakeDetected(false, 2900, 2950, 0, 3000)).toBe(false); expect(snapWakeDetected(true, 2900, 2400, 0, 3000)).toBe(false); expect(snapWakeDetected(true, 2200, 2950, 0, 3000)).toBe(false); });
  it('double pressing expands only within the double-press window', () => { expect(doublePress(1000, 1300)).toBe(true); expect(doublePress(1000, 1700)).toBe(false); expect(doublePress(0, 300)).toBe(false); });
  it('finger pinch requires thumb and index proximity', () => { const hand = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 })); hand[8] = { x: .03, y: 0, z: 0 }; expect(isPinched(hand)).toBe(true); hand[8] = { x: .3, y: 0, z: 0 }; expect(isPinched(hand)).toBe(false); });
  it('dragging places cubes in new spaces without leaving the stage', () => { const p = { x: 20, y: 20, width: 240 }; expect(moveCube(p, 100, 70, 900, 600)).toEqual({ x: 120, y: 96, width: 240 }); expect(moveCube(p, 1000, 1000, 900, 600)).toEqual({ x: 652, y: 460, width: 240 }); });
  it('dragging to enlarge increases width and respects the viewport', () => { expect(resizeCube({ x: 20, y: 20, width: 240 }, 400, 900).width).toBe(400); expect(resizeCube({ x: 20, y: 20, width: 240 }, 900, 390).width).toBe(374); });
  it('answer cubes preserve the main point and expanded information', () => { expect(cubeArguments({ cubes: [{ title: 'Gravity', summary: 'Mass attracts mass.', detail: 'Gravity bends spacetime.' }] })).toEqual([{ title: 'Gravity', summary: 'Mass attracts mass.', detail: 'Gravity bends spacetime.' }]); expect(() => cubeArguments({ cubes: [{ title: 'Fake', summary: '', detail: '' }] })).toThrow(); });
  it('usage snapshots include the 15 second minimum but are not added together', () => { expect(billableSeconds(10)).toBe(15); expect(billableSeconds(90)).toBe(90); });
});

import { reactionFor } from '@/lib/workspace-rules';
import { describe as d2, expect as e2, it as i2 } from 'vitest';
d2('reactionFor', () => {
  i2('waves when the user says hi', () => { e2(reactionFor('Hi there')).toBe('👋'); });
  i2('shows nothing for unrelated speech', () => { e2(reactionFor('what is the capital of France')).toBeNull(); });
});

describe('waveDetected', () => {
  it('sees a side-to-side wave', () => { expect(waveDetected([0.5, 0.6, 0.5, 0.6, 0.5])).toBe(true); });
  it('ignores a single swipe or jitter', () => { expect(waveDetected([0.3, 0.4, 0.5, 0.6, 0.55])).toBe(false); expect(waveDetected([0.5, 0.51, 0.5, 0.51, 0.5])).toBe(false); });
});

describe('rich cubes', () => {
  it('keeps https links and timers, drops unsafe links', () => {
    const [a] = cubeArguments({ cubes: [{ title: 't', summary: 's', detail: 'd', link: { label: 'x', url: 'https://example.com' }, timer_seconds: 60, emoji: null, bullets: null, stat: null }] });
    expect(a?.link?.url).toBe('https://example.com'); expect(a?.timerSeconds).toBe(60);
    const [b] = cubeArguments({ cubes: [{ title: 't', summary: 's', detail: 'd', link: { label: 'x', url: 'javascript:alert(1)' } }] });
    expect(b?.link).toBeUndefined();
  });
  it('clicks after hovering long enough on the same button', () => { expect(dwellClick(true, 1000, 1950)).toBe(true); expect(dwellClick(true, 1000, 1500)).toBe(false); expect(dwellClick(false, 1000, 3000)).toBe(false); });
});

describe('endPhrase', () => { it('ends on stop or goodbye', () => { expect(endPhrase('Okay, goodbye.')).toBe(true); expect(endPhrase('stop')).toBe(true); expect(endPhrase('how do I stop smoking')).toBe(false); }); });

describe('finger grab regressions', () => {
  it('aligns the cursor with the mirrored cropped camera', () => {
    expect(cameraPoint(0.25, 0.5, 960, 720, 890, 735)).toEqual({ x: (735 / 720 * 720 - 45) / 890, y: 0.5 });
    expect(cameraPoint(0.5, 0.25, 960, 720, 1200, 600)).toEqual({ x: 0.5, y: 0.125 });
  });
  it('lets the second hand grab when the first is open', () => {
    expect(grabbingHand([{ id: 'Left', x: 0.1, y: 0.2, pinch: false }, { id: 'Right', x: 0.7, y: 0.3, pinch: true }])?.id).toBe('Right');
  });
  it('keeps ownership across hand reordering and releases without transferring', () => {
    const points = [{ id: 'Right', x: 0.7, y: 0.3, pinch: true }, { id: 'Left', x: 0.1, y: 0.2, pinch: true }];
    expect(grabbingHand(points, 'Left')?.x).toBe(0.1);
    expect(grabbingHand(points.slice(0, 1), 'Left')).toBeUndefined();
  });
  it('holds a pinch through small jitter and scales with hand distance', () => {
    const hand = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }));
    hand[9] = { x: 0.2, y: 0, z: 0 }; hand[8] = { x: 0.09, y: 0, z: 0 };
    expect(isPinched(hand)).toBe(false); expect(isPinched(hand, true)).toBe(true);
    hand[8] = { x: 0.12, y: 0, z: 0 }; expect(isPinched(hand, true)).toBe(false);
    hand[9] = { x: 0.08, y: 0, z: 0 }; hand[8] = { x: 0.04, y: 0, z: 0 }; expect(isPinched(hand)).toBe(false);
  });
});
