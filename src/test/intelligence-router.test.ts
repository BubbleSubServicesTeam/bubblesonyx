import { describe, expect, it } from 'vitest';
import { routeIntelligence, SessionCache, compactHistory } from '@/lib/intelligence-router';
import type { ResponsesInputItem } from '@lovable.dev/ai-gateway';

describe('hybrid intelligence routing', () => {
  it('computes exact arithmetic without a reasoning request', () => {
    expect(routeIntelligence('calculate 347*29')).toMatchObject({ kind: 'answer', answer: { speech: '10063' } });
  });
  it('converts units deterministically and leaves ambiguous units for reasoning', () => {
    expect(routeIntelligence('convert 100 celsius to fahrenheit')).toMatchObject({ kind: 'answer', answer: { speech: '212 fahrenheit' } });
    expect(routeIntelligence('convert 10 kilograms to miles').kind).toBe('cloud');
  });
  it('reads the requested date in UTC rather than inventing it', () => {
    expect(routeIntelligence('what is the UTC date', new Date('2026-12-02T00:54:00Z'))).toMatchObject({ kind: 'answer', answer: { speech: '2026-12-02' } });
  });
  it('routes explicit searches without a language-model classification call', () => {
    expect(routeIntelligence('search the web for NASA Artemis')).toEqual({ kind: 'search', query: 'NASA Artemis' });
    expect(routeIntelligence('explain gravity').kind).toBe('cloud');
  });
  it('never automatically starts a timer or executes a page action', () => {
    expect(routeIntelligence('set a 5 minute timer')).toMatchObject({ kind: 'answer', answer: { cubes: [{ timerSeconds: 300 }] } });
    expect(routeIntelligence('open javascript:alert(1)').kind).toBe('cloud');
  });
  it('expires cached results, isolates connections and bounds stored entries', () => {
    const a = new SessionCache<string>(2), b = new SessionCache<string>(2);
    a.put('one', 'private', 60_000, 0);
    expect(b.get('one', 1)).toBeUndefined();
    expect(a.get('one', 59_999)).toBe('private');
    expect(a.get('one', 60_000)).toBeUndefined();
    a.put('one', '1', 60_000, 0); a.put('two', '2', 60_000, 0); a.put('three', '3', 60_000, 0);
    expect(a.get('one', 1)).toBeUndefined();
    a.clear(); expect(a.get('three', 1)).toBeUndefined();
  });
  it('retains recent context and complete tool call pairs instead of all history', () => {
    const messages: ResponsesInputItem[] = Array.from({ length: 6 }, (_, i) => ({ role: 'user', content: `Question ${i}` }));
    messages.push({ type: 'function_call', name: 'search_web', call_id: 'last', arguments: '{}' }, { type: 'function_call_output', call_id: 'last', output: 'result' });
    compactHistory(messages);
    expect(messages).toHaveLength(6);
    expect(messages[0]).toEqual({ role: 'user', content: 'Question 2' });
    expect(messages.slice(-2)).toMatchObject([{ call_id: 'last' }, { call_id: 'last' }]);
  });
});