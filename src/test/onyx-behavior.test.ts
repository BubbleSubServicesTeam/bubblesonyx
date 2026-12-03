import { describe, expect, it } from 'vitest';
import { quietAfterSpeech, secondsRemaining, soundFromSpeech } from '@/lib/onyx-behavior';
import { routeIntelligence } from '@/lib/intelligence-router';
import { ONYX_VOICES } from '@/lib/onyx-voices';
describe('ONYX requested behavior', () => {
  it('keeps quiet when asked and stays quiet through unrelated speech', () => {
    expect(quietAfterSpeech('please keep quiet', false)).toBe(true);
    expect(quietAfterSpeech('I am talking to someone else', true)).toBe(true);
    expect(quietAfterSpeech('you can speak now', true)).toBe(false);
  });
  it('counts ten minutes using elapsed seconds, not repeated updates', () => {
    expect(secondsRemaining(600_000, 0)).toBe(600);
    expect(secondsRemaining(600_000, 1000)).toBe(599);
    expect(secondsRemaining(600_000, 1000)).toBe(599);
    expect(secondsRemaining(600_000, 60_000)).toBe(540);
    expect(secondsRemaining(600_000, 650_000)).toBe(0);
  });
  it('shows a ten-minute timer from spoken number words', () => {
    expect(routeIntelligence('start a ten minute timer')).toMatchObject({ kind: 'answer', answer: { cubes: [{ timerSeconds: 600 }] } });
  });
  it('makes rain playable rather than pretending to play audio', () => {
    expect(soundFromSpeech('let me hear rain')).toBe('rain');
    expect(routeIntelligence('play rain sounds')).toMatchObject({ kind: 'answer', answer: { cubes: [{ sound: 'rain' }] } });
    expect(soundFromSpeech('will it rain tomorrow')).toBeNull();
  });
  it('includes the Southern male voice and additional voices', () => {
    expect(ONYX_VOICES.find(v => v.id === 'cinder')?.label).toBe('Cinder — Southern U.S., male');
    expect(ONYX_VOICES.some(v => v.id === 'ash')).toBe(true);
  });
});