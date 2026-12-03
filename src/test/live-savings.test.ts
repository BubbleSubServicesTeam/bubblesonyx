import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ResponsesInputItem } from '@lovable.dev/ai-gateway';
import { answerQuestion, bindLiveConnection, getLiveConfig, type LiveSocket } from '@/lib/live-relay.server';

const gateway = vi.hoisted(() => ({ streamResponse: vi.fn(), connectLive: vi.fn() }));
vi.mock('@lovable.dev/ai-gateway', () => ({ ...gateway, GatewayError: class extends Error {} }));
const cube = { title: 'Gravity', summary: 'Mass attracts mass.', detail: 'Gravity describes attraction between masses.', timer_seconds: null };
const result = { status: 'completed', output: [{ type: 'function_call', name: 'publish_answer_cubes', call_id: 'cube-1', arguments: JSON.stringify({ cubes: [cube], spoken_answer: 'Mass attracts mass.' }) }] };
function stream(response = result, incomplete = false) {
  return (async function* () {
    if (incomplete) yield { type: 'response.incomplete' };
    yield { type: 'response.completed', response };
  })();
}
beforeEach(() => { vi.clearAllMocks(); gateway.streamResponse.mockImplementation(() => stream()); });
afterEach(() => vi.useRealTimers());

describe('Automatic voice savings', () => {
  it('generates speech and validated cubes in exactly one paid request and keeps tool history', async () => {
    const history: ResponsesInputItem[] = [{ role: 'user', content: 'What is gravity?' }];
    const plan = vi.fn();
    expect(await answerQuestion(history, getLiveConfig(), { runID: 'run', sessionID: 'session', delegationID: 'task' }, new AbortController().signal, () => {}, plan)).toBe('Mass attracts mass.');
    expect(gateway.streamResponse).toHaveBeenCalledTimes(1);
    expect(history.at(-1)).toMatchObject({ type: 'function_call_output', call_id: 'cube-1' });
    expect(plan).toHaveBeenCalledWith([{ title: cube.title, summary: cube.summary, detail: cube.detail }]);
  });
  it('never publishes or caches incomplete generation', async () => {
    gateway.streamResponse.mockImplementation(() => stream(result, true));
    const plan = vi.fn();
    await expect(answerQuestion([], getLiveConfig(), { runID: 'r', sessionID: 's', delegationID: 'd' }, new AbortController().signal, () => {}, plan)).rejects.toThrow('did not complete');
    expect(plan).not.toHaveBeenCalled();
  });
  it('rejects missing speech without paying for a replacement request', async () => {
    gateway.streamResponse.mockImplementation(() => stream({ ...result, output: [{ ...result.output[0], type: 'function_call', name: 'publish_answer_cubes', call_id: 'cube-1', arguments: JSON.stringify({ cubes: [cube] }) }] }));
    await expect(answerQuestion([], getLiveConfig(), { runID: 'r', sessionID: 's', delegationID: 'd' }, new AbortController().signal, () => {}, () => {})).rejects.toThrow('Missing spoken answer');
    expect(gateway.streamResponse).toHaveBeenCalledTimes(1);
  });
  it('explicit Stop never starts a generation', async () => {
    const controller = new AbortController(); controller.abort();
    await expect(answerQuestion([], getLiveConfig(), { runID: 'r', sessionID: 's', delegationID: 'd' }, controller.signal, () => {}, () => {})).rejects.toThrow();
    expect(gateway.streamResponse).not.toHaveBeenCalled();
  });
  it('reuses completed results for unchanged handoffs but regenerates for a correction', async () => {
    vi.useFakeTimers();
    let receive: (event: object) => void = () => {};
    let clientMessage: (data: unknown) => void = () => {};
    let clientClose: () => void = () => {};
    const send = vi.fn();
    const session = {
      send: vi.fn(async () => {}),
      close: vi.fn(async () => { receive({ type: 'session.closed', usage: { seconds: 15 } }); }),
      async *[Symbol.asyncIterator]() {
        while (true) {
          const event = await new Promise<object>(resolve => { receive = resolve; });
          yield event;
          if ('type' in event && event.type === 'session.closed') return;
        }
      },
    };
    gateway.connectLive.mockResolvedValue(session);
    const socket: LiveSocket = { readyState: 1, send, close: vi.fn(), onMessage: fn => { clientMessage = fn; }, onClose: fn => { clientClose = fn; }, onError: () => {} };
    bindLiveConnection(socket, getLiveConfig(), { waitUntil: promise => { void promise.catch(() => {}); } });
    clientMessage(JSON.stringify({ type: 'app.start', sdp: 'offer' }));
    await vi.advanceTimersByTimeAsync(0);
    async function event(data: object) { receive(data); await vi.advanceTimersByTimeAsync(0); }
    await event({ type: 'gateway.session.created', session: { id: 'session' } });
    clientMessage(JSON.stringify({ type: 'app.ready' }));
    const commandsBefore = session.send.mock.calls.length;
    clientMessage(JSON.stringify({ type: 'app.nudge' }));
    await vi.advanceTimersByTimeAsync(60_000);
    expect(session.send.mock.calls.length).toBe(commandsBefore);
    await event({ type: 'session.input_transcript.delta', delta: 'What is gravity?', start_ms: 0, end_ms: 100 });
    await event({ type: 'session.delegation.created', delegation: { id: 'one', target: 'client' }, offset_ms: 100 });
    await vi.advanceTimersByTimeAsync(300);
    expect(gateway.streamResponse).toHaveBeenCalledTimes(1);
    await event({ type: 'session.delegation.created', delegation: { id: 'two', target: 'client' }, offset_ms: 100 });
    await vi.advanceTimersByTimeAsync(300);
    expect(gateway.streamResponse).toHaveBeenCalledTimes(1);
    expect(send.mock.calls.filter(([data]) => JSON.parse(String(data)).type === 'app.answer.cubes')).toHaveLength(2);
    await event({ type: 'session.input_transcript.delta', delta: 'Actually explain magnetism.', start_ms: 500, end_ms: 900 });
    await event({ type: 'session.delegation.created', delegation: { id: 'three', target: 'client' }, offset_ms: 900 });
    await vi.advanceTimersByTimeAsync(300);
    expect(gateway.streamResponse).toHaveBeenCalledTimes(2);
    clientClose(); await vi.advanceTimersByTimeAsync(0);
    expect(session.close).toHaveBeenCalled();
  });
});