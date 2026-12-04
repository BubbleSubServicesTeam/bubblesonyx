export type AnswerCube = { title: string; summary: string; detail: string; emoji?: string; bullets?: string[]; stat?: { value: string; label: string }; link?: { label: string; url: string }; page?: { url: string; text: string }; timerSeconds?: number; sound?: import('./onyx-behavior').AmbientSound; citations?: { title: string; url: string }[]; media?: { provider: 'spotify' | 'apple' | 'tidal' | 'youtube'; src: string }; story?: boolean };
export type CubePosition = { x: number; y: number; width: number };
export type Landmark = { x: number; y: number; z: number };
export function cubeArguments(input: unknown): AnswerCube[] {
  if (!input || typeof input !== 'object' || !('cubes' in input) || !Array.isArray(input.cubes) || input.cubes.length < 1 || input.cubes.length > 4) throw new Error('Invalid answer cubes');
  return input.cubes.map((cube: unknown) => {
    if (!cube || typeof cube !== 'object' || !('title' in cube) || !('summary' in cube) || !('detail' in cube) || typeof cube.title !== 'string' || typeof cube.summary !== 'string' || typeof cube.detail !== 'string' || !cube.title.trim() || !cube.summary.trim() || !cube.detail.trim()) throw new Error('Invalid answer cube');
    const c = cube as Record<string, unknown>, out: AnswerCube = { title: cube.title.slice(0, 100), summary: cube.summary.slice(0, 500), detail: cube.detail.slice(0, 5000) };
    if (typeof c['emoji'] === 'string' && c['emoji'].trim()) out.emoji = c['emoji'].slice(0, 8);
    if (Array.isArray(c['bullets'])) { const b = c['bullets'].filter((x): x is string => typeof x === 'string' && !!x.trim()).slice(0, 5).map(x => x.slice(0, 140)); if (b.length) out.bullets = b; }
    const st = c['stat'] as Record<string, unknown> | null; if (st && typeof st['value'] === 'string' && typeof st['label'] === 'string') out.stat = { value: st['value'].slice(0, 24), label: st['label'].slice(0, 80) };
    const ln = c['link'] as Record<string, unknown> | null; if (ln && typeof ln['label'] === 'string' && typeof ln['url'] === 'string' && safeUrl(ln['url'])) out.link = { label: ln['label'].slice(0, 60), url: ln['url'] };
    const pg = c['page'] as Record<string, unknown> | null; if (pg && typeof pg['url'] === 'string' && safeUrl(pg['url']) && typeof pg['text'] === 'string') out.page = { url: pg['url'], text: pg['text'].slice(0, 6000) };
    const t = c['timer_seconds'] ?? c['timerSeconds']; if (typeof t === 'number' && Number.isInteger(t) && t > 0 && t <= 86400) out.timerSeconds = t;
    const mu = c['media_url'] ?? c['mediaUrl']; if (typeof mu === 'string') { const m = mediaEmbed(mu); if (m) { out.media = m; if (c['story'] === true && m.provider === 'youtube') out.story = true; } }
    if (c['sound'] === 'rain' || c['sound'] === 'ocean' || c['sound'] === 'wind') out.sound = c['sound'];
    if (Array.isArray(c['citations'])) out.citations = c['citations'].flatMap((value: unknown) => {
      if (!value || typeof value !== 'object' || !('title' in value) || !('url' in value) || typeof value.title !== 'string' || typeof value.url !== 'string' || !safeUrl(value.url)) return [];
      return [{ title: value.title.slice(0, 100), url: value.url }];
    }).slice(0, 4);
    return out;
  });
}
export function distance(a: Landmark | undefined, b: Landmark | undefined) { return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 1; }
export function isPinched(hand: Landmark[], previous = false) {
  if (!hand[4] || !hand[8]) return false;
  const palm = distance(hand[0], hand[9]);
  const threshold = palm > 0.01 ? palm * (previous ? 0.55 : 0.4) : (previous ? 0.075 : 0.055);
  return distance(hand[4], hand[8]) < threshold;
}
export type HandPoint = { id: string; x: number; y: number; pinch: boolean; pose?: import('./gestures').Pose; intentional?: boolean; kx?: number; ky?: number };
/** Match the mirrored camera's centered object-fit:cover crop, not the uncropped frame. */
export function cameraPoint(x: number, y: number, videoWidth: number, videoHeight: number, width: number, height: number) {
  if (videoWidth <= 0 || videoHeight <= 0 || width <= 0 || height <= 0) return { x: 1 - x, y };
  const scale = Math.max(width / videoWidth, height / videoHeight);
  return { x: ((1 - x) * videoWidth * scale - (videoWidth * scale - width) / 2) / width, y: (y * videoHeight * scale - (videoHeight * scale - height) / 2) / height };
}
/** A grab stays with its initiating hand even when detection order changes. */
export function grabbingHand(points: HandPoint[], owner?: string) {
  return owner === undefined ? points.find(p => p.pinch) : points.find(p => p.id === owner && p.pinch);
}
export function doublePress(previous: number, now: number) { return previous > 0 && now - previous > 80 && now - previous < 450; }
export function moveCube(position: CubePosition, dx: number, dy: number, width: number, height: number): CubePosition {
  return { ...position, x: Math.max(8, Math.min(width - Math.min(position.width, width - 16) - 8, position.x + dx)), y: Math.max(TOP_SAFE, Math.min(height - 140, position.y + dy)) };
}
export function resizeCube(position: CubePosition, next: number, stageWidth: number): CubePosition {
  const width = Math.min(Math.max(180, next), Math.max(180, Math.min(560, stageWidth - 16)));
  return { ...position, width, x: Math.max(8, Math.min(position.x, stageWidth - width - 8)) };
}
export function billableSeconds(seconds: number) { return Math.max(15, seconds); }
export function snapWakeDetected(armed: boolean, middleAt: number, soundAt: number, lastSnap: number, now: number) {
  return armed && middleAt > 0 && now - middleAt < 300 && now - soundAt < 250 && now - lastSnap > 1800;
}
const reactions: [RegExp, string][] = [
  [/\b(hi|hello|hey|hiya|good (morning|afternoon|evening))\b/i, '👋'],
  [/\b(thanks|thank you|thx)\b/i, '🙏'],
  [/\b(bye|goodbye|see you|good night)\b/i, '👋'],
  [/\b(love|awesome|amazing)\b/i, '❤️'],
  [/\b(haha|lol|funny|joke)\b/i, '😂'],
  [/\b(weather|sunny|sun)\b/i, '☀️'],
  [/\b(rain|raining|storm)\b/i, '🌧️'],
  [/\b(music|song)\b/i, '🎵'],
  [/\b(food|hungry|pizza|eat)\b/i, '🍕'],
  [/\b(congrats|congratulations|birthday|party)\b/i, '🎉'],
  [/\b(idea|think|thinking)\b/i, '💡'],
];
export function reactionFor(text: string): string | null {
  for (const [pattern, emoji] of reactions) if (pattern.test(text)) return emoji;
  return null;
}
/** Wave = open hand swinging side to side: 2+ direction reversals, each over 0.04 width, within the samples given. */
export function waveDetected(xs: number[]) {
  let dir = 0, reversals = 0, anchor = xs[0] ?? 0;
  for (const x of xs) {
    const d = x - anchor;
    if (Math.abs(d) < 0.035) continue;
    const nd = Math.sign(d);
    if (dir && nd !== dir) reversals++;
    dir = nd; anchor = x;
  }
  return reversals >= 2;
}
export function safeUrl(url: string) { try { return new URL(url).protocol === 'https:'; } catch { return false; } }
/** Hovering a button with the hand cursor this long clicks it. */
export const DWELL_MS = 900;
export function dwellClick(sameTarget: boolean, since: number, now: number) { return sameTarget && since > 0 && now - since >= DWELL_MS; }
/** Saying stop or goodbye ends the call. */
export function endPhrase(text: string) { return /\b(stop|goodbye|good bye|bye bye)\b[.!?\s]*$/i.test(text.trim()); }

/** Space kept clear at the top so windows never slide under the status bar. */
export const TOP_SAFE = 96;
/** Pointing a finger and moving it resizes a window: right/down grows, left/up shrinks. */
export function pointResize(original: { width: number; height?: number }, dx: number, dy: number, stageW: number, stageH: number, baseHeight = 260) {
  const width = Math.round(Math.min(Math.max(180, original.width + dx), Math.max(180, stageW - 16)));
  const height = Math.round(Math.min(Math.max(140, (original.height ?? baseHeight) + dy), Math.max(140, stageH - TOP_SAFE - 16)));
  return { width, height };
}
/** Turns a Spotify, Apple Music, Tidal or YouTube link into a player address that can sit inside the page. */
export function mediaEmbed(raw: string): { provider: 'spotify' | 'apple' | 'tidal' | 'youtube'; src: string } | null {
  let u: URL; try { u = new URL(raw); } catch { return null; }
  if (u.protocol !== 'https:') return null;
  const h = u.hostname.replace(/^www\.|^m\.|^music\./, '');
  const parts = u.pathname.split('/').filter(Boolean);
  if (h === 'open.spotify.com' || u.hostname === 'open.spotify.com') {
    const i = parts.findIndex(p => ['track', 'album', 'playlist', 'artist', 'episode', 'show'].includes(p));
    if (i < 0 || !parts[i + 1]) return null;
    return { provider: 'spotify', src: `https://open.spotify.com/embed/${parts[i]}/${parts[i + 1]}` };
  }
  if (u.hostname === 'music.apple.com') return { provider: 'apple', src: `https://embed.music.apple.com${u.pathname}${u.search}` };
  if (h === 'tidal.com' || h === 'listen.tidal.com') {
    const i = parts.findIndex(p => ['track', 'album', 'playlist', 'video'].includes(p));
    if (i < 0 || !parts[i + 1]) return null;
    return { provider: 'tidal', src: `https://embed.tidal.com/${parts[i]}s/${parts[i + 1]}` };
  }
  let id: string | null = null, list = u.searchParams.get('list');
  if (h === 'youtube.com') id = u.pathname === '/watch' ? u.searchParams.get('v') : parts[0] === 'shorts' || parts[0] === 'embed' ? parts[1] ?? null : null;
  if (u.hostname === 'youtu.be') id = parts[0] ?? null;
  if (id && /^[\w-]{6,20}$/.test(id)) return { provider: 'youtube', src: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1${list ? `&list=${encodeURIComponent(list)}` : ''}` };
  if (list && h === 'youtube.com') return { provider: 'youtube', src: `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(list)}&autoplay=1` };
  return null;
}
