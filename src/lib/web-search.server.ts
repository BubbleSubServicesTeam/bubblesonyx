import { safeUrl, type AnswerCube } from './workspace-rules';
export type WebSource = { title: string; url: string; description: string; text: string };
function record(value: unknown): Record<string, unknown> | null { return value !== null && typeof value === 'object' ? value as Record<string, unknown> : null; }
export function pageExcerpt(markdown: string) {
  const heading = /^#\s+(?!(?:follow|search|menu|navigation)\b)\S/im.exec(markdown);
  if (!heading && /Suggested Searches/i.test(markdown)) return '';
  return markdown.slice(heading?.index ?? 0).slice(0, 6000);
}
export function parseWebSources(body: unknown): WebSource[] {
  const root = record(body), data = record(root?.['data']);
  if (root?.['success'] === false) throw new Error('Web search was rejected');
  const rows = data?.['web'];
  if (!Array.isArray(rows)) throw new Error('Web search returned an invalid response');
  return rows.flatMap((row: unknown) => {
    const r = record(row), url = r?.['url'];
    if (typeof url !== 'string' || !safeUrl(url)) return [];
    return [{ url, title: typeof r?.['title'] === 'string' ? r['title'].slice(0, 100) : new URL(url).hostname, description: typeof r?.['description'] === 'string' ? r['description'].slice(0, 500) : 'Source page', text: typeof r?.['markdown'] === 'string' ? pageExcerpt(r['markdown']) : '' }];
  }).slice(0, 3);
}
export function parseTavilySources(body: unknown): WebSource[] {
  const rows = record(body)?.['results'];
  if (!Array.isArray(rows)) throw new Error('Tavily returned an invalid search response');
  return rows.flatMap((row: unknown) => {
    const r = record(row), url = r?.['url'];
    if (typeof url !== 'string' || !safeUrl(url)) return [];
    const content = typeof r?.['content'] === 'string' ? r['content'] : '';
    return [{ url, title: typeof r?.['title'] === 'string' ? r['title'].slice(0, 100) : new URL(url).hostname,
      description: content.slice(0, 500), text: pageExcerpt(typeof r?.['raw_content'] === 'string' ? r['raw_content'] : content) }];
  }).slice(0, 4);
}
export async function searchWeb(query: string, signal: AbortSignal): Promise<WebSource[]> {
  if (!query.trim() || query.length > 400) throw new Error('Invalid search query');
  const tavily = process.env['UDC_TAVILY_API_KEY'], token = process.env['LOVABLE_API_KEY'];
  if (tavily && token) {
    const response = await fetch('https://connector-gateway.lovable.dev/udc_tavily/search', {
      method: 'POST', signal, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, 'X-Connection-Api-Key': tavily },
      body: JSON.stringify({ query, search_depth: 'basic', max_results: 4, include_raw_content: 'markdown', include_answer: false }),
    });
    if (!response.ok) { const body = await response.text(); console.error(`ONYX Tavily [${response.status}]: ${body}`); throw new Error(`Tavily search failed [${response.status}]: ${body}`); }
    return parseTavilySources(await response.json());
  }
  const key = process.env['FIRECRAWL_API_KEY'], gatewayKey = process.env['LOVABLE_API_KEY'];
  if (!key || !gatewayKey) throw new Error('Live search is not connected');
  if (!query.trim() || query.length > 400) throw new Error('Invalid search query');
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${gatewayKey}`, 'X-Connection-Api-Key': key };
  const response = await fetch('https://connector-gateway.lovable.dev/firecrawl/v2/search', { method: 'POST', signal, headers, body: JSON.stringify({ query, limit: 3 }) });
  if (!response.ok) { const body = await response.text(); console.error(`ONYX web search [${response.status}]: ${body}`); throw new Error(`Web search failed [${response.status}]: ${body}`); }
  const sources = parseWebSources(await response.json()), first = sources[0];
  // Read only the top result, not every search hit. Other sources retain snippets
  // and can be opened as sandboxed pages without another paid lookup.
  if (first) {
    const read = await fetch('https://connector-gateway.lovable.dev/firecrawl/v2/scrape', { method: 'POST', signal, headers, body: JSON.stringify({ url: first.url, formats: ['markdown'], onlyMainContent: true }) });
    if (!read.ok) { const body = await read.text(); console.error(`ONYX web page [${read.status}]: ${body}`); }
    else { const body: unknown = await read.json(), data = record(record(body)?.['data']); if (typeof data?.['markdown'] === 'string') first.text = pageExcerpt(data['markdown']); }
  }
  return sources;
}
export function sourceCubes(sources: WebSource[]): AnswerCube[] {
  return sources.map(s => ({ title: s.title, summary: s.description || 'Source page', detail: s.text || s.description || 'Open the source to read this page.', link: { label: 'View page', url: s.url }, page: { url: s.url, text: s.text }, citations: [{ title: s.title, url: s.url }] }));
}