import { describe, expect, it, vi, afterEach } from 'vitest';
import { answerQuestion, getLiveConfig } from '@/lib/live-relay.server';
import { freshEfficiency, SessionCache } from '@/lib/intelligence-router';
import { pageExcerpt, parseWebSources, parseTavilySources, searchWeb, type WebSource } from '@/lib/web-search.server';
const gateway = vi.hoisted(() => ({ streamResponse: vi.fn(), connectLive: vi.fn() }));
vi.mock('@lovable.dev/ai-gateway', () => ({ ...gateway, GatewayError: class extends Error {} }));
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.clearAllMocks(); });
const source: WebSource = { title: 'NASA', url: 'https://www.nasa.gov/', description: 'Explore NASA missions.', text: 'NASA mission information.' };
const correlation = { runID: 'r', sessionID: 's', delegationID: 'd' };
describe('web engine', () => {
  it('reads real Tavily results and keeps exact source URLs', async () => {
    vi.stubEnv('UDC_TAVILY_API_KEY', 'test'); vi.stubEnv('LOVABLE_API_KEY', 'test');
    const fetcher = vi.fn(async (_input: string) => Response.json({ results: [{ title: 'NASA', url: source.url, content: 'Missions', raw_content: '# NASA\nMission evidence' }] })); vi.stubGlobal('fetch', fetcher);
    expect(await searchWeb('NASA', new AbortController().signal)).toEqual([{ title: 'NASA', url: source.url, description: 'Missions', text: '# NASA\nMission evidence' }]);
    expect(fetcher.mock.calls[0]?.[0]).toBe('https://connector-gateway.lovable.dev/udc_tavily/search');
    expect(parseTavilySources({ results: [{ url: 'javascript:bad()' }] })).toEqual([]);
  });
  it('reuses search results privately without repeated search or reasoning calls', async () => {
    const search = vi.fn(async () => [source]), context = { search, cache: new SessionCache<WebSource[]>(), stats: freshEfficiency() };
    const plan = vi.fn();
    for (let i = 0; i < 2; i++) await answerQuestion([{ role: 'user', content: 'search the web for NASA' }], getLiveConfig(), correlation, new AbortController().signal, () => {}, plan, context);
    expect(search).toHaveBeenCalledTimes(1); expect(gateway.streamResponse).not.toHaveBeenCalled();
    expect(context.stats.cacheHits).toBe(1);
    expect(plan).toHaveBeenLastCalledWith([expect.objectContaining({ link: { label: 'View page', url: source.url }, page: { url: source.url, text: source.text } })]);
  });
  it('runs a single retrieval then final generation and retains source evidence', async () => {
    const search = vi.fn(async () => [source]);
    gateway.streamResponse.mockImplementationOnce(async () => (async function* () { yield { type: 'response.completed', response: { status: 'completed', output: [{ type: 'function_call', name: 'search_web', call_id: 'search', arguments: JSON.stringify({ query: 'NASA' }) }] } }; })());
    gateway.streamResponse.mockImplementationOnce(async () => (async function* () { yield { type: 'response.completed', response: { status: 'completed', usage: { input_tokens: 12, output_tokens: 34 }, output: [{ type: 'function_call', name: 'publish_answer_cubes', call_id: 'display', arguments: JSON.stringify({ spoken_answer: 'Here is NASA.', cubes: [{ title: 'NASA', summary: 'Missions', detail: 'Mission information.', link: { label: 'NASA', url: source.url } }] }) }] } }; })());
    const stats = freshEfficiency(), plan = vi.fn();
    expect(await answerQuestion([{ role: 'user', content: 'Find NASA’s newest missions' }], getLiveConfig(), correlation, new AbortController().signal, () => {}, plan, { search, cache: new SessionCache(), stats })).toBe('Here is NASA.');
    expect(search).toHaveBeenCalledTimes(1); expect(gateway.streamResponse).toHaveBeenCalledTimes(2);
    expect(stats.inputTokens).toBe(12); expect(stats.outputTokens).toBe(34);
    expect(plan).toHaveBeenLastCalledWith([expect.objectContaining({ page: { url: source.url, text: source.text }, citations: [{ title: 'NASA', url: source.url }] })]);
  });
  it('validates provider URLs and limits retrieved content', () => {
    expect(parseWebSources({ data: { web: [{ url: 'javascript:bad()' }, { ...source, markdown: 'x'.repeat(7000) }] } })).toEqual([{ ...source, text: 'x'.repeat(6000) }]);
  });
  it('retrieves the article section rather than preceding navigation', () => {
    expect(pageExcerpt('Navigation\n## Search\nMenu\n# Artemis\nMoon missions.')).toBe('# Artemis\nMoon missions.');
    expect(pageExcerpt('Search\n## Suggested Searches\nMenu\n# Follow\nFooter')).toBe('');
  });
  it('does not retry a failed external search', async () => {
    vi.stubEnv('UDC_TAVILY_API_KEY', '');
    vi.stubEnv('FIRECRAWL_API_KEY', 'test'); vi.stubEnv('LOVABLE_API_KEY', 'test');
    const fetcher = vi.fn(async () => new Response('Credit limit reached', { status: 403 })); vi.stubGlobal('fetch', fetcher);
    await expect(searchWeb('NASA', new AbortController().signal)).rejects.toThrow('403');
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
});