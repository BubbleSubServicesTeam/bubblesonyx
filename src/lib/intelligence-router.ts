import { directMath, formatNumber } from './local-math';
import { safeUrl, type AnswerCube } from './workspace-rules';
import type { ResponsesInputItem } from '@lovable.dev/ai-gateway';
import { timerSecondsFromSpeech } from './gestures';
import { soundFromSpeech } from './onyx-behavior';

export type Answer = { speech: string; cubes: AnswerCube[] };
export type RouteDecision = { kind: 'answer'; answer: Answer } | { kind: 'search'; query: string } | { kind: 'cloud'; effort: 'low' | 'medium' };
const point = (title: string, summary: string, detail = summary): Answer => ({ speech: summary, cubes: [{ title, summary, detail }] });

/** Only complete, unambiguous commands are handled without language-model inference. */
export function routeIntelligence(text: string, now = new Date()): RouteDecision {
  const clean = text.trim().replace(/[.!?]+$/, '');
  const sound = soundFromSpeech(clean);
  if (sound) return { kind: 'answer', answer: { speech: `Here are ${sound} sounds.`, cubes: [{ title: `${sound[0]?.toUpperCase()}${sound.slice(1)} sounds`, summary: 'Ready to play', detail: 'Ambient soundscape.', sound }] } };
  const math = directMath(clean);
  if (math !== null) return { kind: 'answer', answer: point('Calculation', math, `${clean} = ${math}`) };
  const conversion = /^(?:convert\s+)?(-?\d+(?:\.\d+)?)\s*(km|kilometers|miles|kg|kilograms|pounds|lbs|celsius|fahrenheit)\s+(?:to|in)\s+(km|kilometers|miles|kg|kilograms|pounds|lbs|celsius|fahrenheit)$/i.exec(clean);
  if (conversion) {
    const value = Number(conversion[1]), from = conversion[2]?.toLowerCase(), to = conversion[3]?.toLowerCase();
    const units: Record<string, { group: string; scale: number }> = { km: { group: 'length', scale: 1000 }, kilometers: { group: 'length', scale: 1000 }, miles: { group: 'length', scale: 1609.344 }, kg: { group: 'mass', scale: 1 }, kilograms: { group: 'mass', scale: 1 }, pounds: { group: 'mass', scale: 0.45359237 }, lbs: { group: 'mass', scale: 0.45359237 } };
    const a = from ? units[from] : undefined, b = to ? units[to] : undefined;
    const result = a && b && a.group === b.group ? value * a.scale / b.scale : from === 'celsius' && to === 'fahrenheit' ? value * 9 / 5 + 32 : from === 'fahrenheit' && to === 'celsius' ? (value - 32) * 5 / 9 : null;
    if (result !== null && Number.isFinite(result)) return { kind: 'answer', answer: point('Conversion', `${formatNumber(result)} ${to}`, `${value} ${from} = ${formatNumber(result)} ${to}`) };
  }
  if (/^(?:what is |what's |show )?(?:the )?(?:current )?(?:utc time|time in utc)$/i.test(clean)) return { kind: 'answer', answer: point('UTC time', `${now.toISOString().slice(11, 19)} UTC`) };
  if (/^(?:what is |what's |show )?(?:the )?(?:current )?(?:utc date|date in utc)$/i.test(clean)) return { kind: 'answer', answer: point('UTC date', now.toISOString().slice(0, 10)) };
  const seconds = timerSecondsFromSpeech(clean);
  if (seconds && /\b(set|start|make|remind)\b/i.test(clean)) return { kind: 'answer', answer: { speech: 'Your timer is starting on screen.', cubes: [{ title: /remind/i.test(clean) ? 'Reminder' : 'Timer', summary: clean, detail: 'Countdown uses elapsed time.', timerSeconds: seconds }] } };
  const url = /^(?:open|show|bring up)\s+(https:\/\/\S+)$/i.exec(clean)?.[1];
  if (url && safeUrl(url)) return { kind: 'answer', answer: { speech: 'Here’s the page.', cubes: [{ title: new URL(url).hostname, summary: url, detail: 'Website supplied in your request.', link: { label: 'View page', url }, page: { url, text: '' } }] } };
  const query = /^(?:search(?: the web)?(?: for)?|look up|find pages (?:about|for))\s+(.+)$/i.exec(clean)?.[1];
  if (query?.trim()) return { kind: 'search', query: query.trim().slice(0, 400) };
  return { kind: 'cloud', effort: /\b(prove|derive|analyze|analyse|tradeoffs|complex|debug)\b/i.test(clean) ? 'medium' : 'low' };
}

/** Private to one voice connection, never persisted or shared across users. */
export class SessionCache<T> {
  private entries = new Map<string, { value: T; expires: number }>();
  constructor(private maxEntries = 16) {}
  get(key: string, now = Date.now()): T | undefined {
    const hit = this.entries.get(key);
    if (!hit) return;
    if (hit.expires <= now) { this.entries.delete(key); return; }
    return structuredClone(hit.value);
  }
  put(key: string, value: T, ttl: number, now = Date.now()) {
    this.entries.delete(key);
    while (this.entries.size >= this.maxEntries) { const oldest = this.entries.keys().next().value; if (oldest === undefined) break; this.entries.delete(oldest); }
    this.entries.set(key, { value: structuredClone(value), expires: now + ttl });
  }
  clear() { this.entries.clear(); }
}

export type Efficiency = { requests: number; deterministic: number; cacheHits: number; cloudRequests: number; webRequests: number; inputTokens: number; outputTokens: number; measuredUsage: number; successes: number; failures: number; latencyMs: number };
export function freshEfficiency(): Efficiency { return { requests: 0, deterministic: 0, cacheHits: 0, cloudRequests: 0, webRequests: 0, inputTokens: 0, outputTokens: 0, measuredUsage: 0, successes: 0, failures: 0, latencyMs: 0 }; }
/** Drop whole older turns, never orphan a function output from its call. */
export function compactHistory(messages: ResponsesInputItem[]) {
  const starts = messages.flatMap((item, i) => 'role' in item && item.role === 'user' ? [i] : []);
  let start = starts[Math.max(0, starts.length - 4)] ?? 0;
  for (const next of starts.filter(i => i > start)) {
    if (JSON.stringify(messages.slice(start)).length <= 24_000) break;
    start = next;
  }
  if (start > 0) messages.splice(0, start);
}
export function efficiencyAnswer(s: Efficiency): Answer {
  return { speech: `${s.cloudRequests} reasoning requests and ${s.cacheHits} cache hits in this call. Live voice still uses credits.`, cubes: [{ title: 'This conversation', summary: `${s.requests} tasks · ${s.successes} completed · ${s.failures} failed`, detail: `Deterministic tasks: ${s.deterministic}\nReasoning requests: ${s.cloudRequests}\nWeb searches: ${s.webRequests}\nCache hits: ${s.cacheHits}\nCache hit rate: ${s.requests ? Math.round(s.cacheHits / s.requests * 100) : 0}%\nInput tokens: ${s.measuredUsage ? s.inputTokens : 'Not reported'}\nOutput tokens: ${s.measuredUsage ? s.outputTokens : 'Not reported'}\nAverage task latency: ${s.requests ? Math.round(s.latencyMs / s.requests) : 0} ms\nModel: openai/gpt-6-astra\nLive voice: openai/gpt-live-1.1 (billed separately)\nCosts and realized savings: not measured. No local language model is running.` }] };
}