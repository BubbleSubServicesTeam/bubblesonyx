import { createFileRoute } from '@tanstack/react-router';
import { useEffect, useRef, useState, type PointerEvent, type FormEvent } from 'react';
import { Play, Settings, Eraser, ArrowUp } from 'lucide-react';
import { useServerFn } from '@tanstack/react-start';
import { askOnyx } from '@/lib/onyx-answer.functions';
import { Input } from '@/components/ui/input';
import { useNavigate } from '@tanstack/react-router';
import { supabase } from '@/integrations/supabase/client';
import { useSession, useOnyxSettings } from '@/hooks/use-onyx-account';
import { useAudioLevel } from '@/hooks/use-audio-level';
import { EdgeGlow } from '@/components/onyx/EdgeGlow';
import { SettingsPanel } from '@/components/onyx/SettingsPanel';
import { Button } from '@/components/ui/button';
import { Orb } from '@/components/workspace/Orb';
import { AnswerCube, type PlacedCube } from '@/components/workspace/AnswerCube';
import { PageViewer } from '@/components/workspace/PageViewer';
import { useLiveVoice, type LiveEvent } from '@/hooks/use-live-voice';
import { useSpaceTalk } from '@/hooks/use-space-talk';
import { useCameraGestures, type HandFrame } from '@/hooks/use-camera-gestures';
import { endPhrase, dwellClick, billableSeconds, cubeArguments, doublePress, grabbingHand, moveCube, pointResize, reactionFor, resizeCube, TOP_SAFE } from '@/lib/workspace-rules';

export const Route = createFileRoute('/')({
  ssr: false,
  head: () => ({ meta: [
    { title: 'ONYX — Your voice. A new dimension.' },
    { name: 'description', content: 'A natural AI voice workspace with a live camera, hand gestures, and expandable answer cubes.' },
    { property: 'og:title', content: 'ONYX — Your voice. A new dimension.' },
    { property: 'og:description', content: 'Explore ideas through natural conversation in a spatial AI workspace.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
  ] }), component: Workspace,
});

function Workspace() {
  const { session, ready } = useSession();
  const navigate = useNavigate();
  useEffect(() => { if (ready && !session) void navigate({ to: '/auth' }); }, [ready, session, navigate]);
  if (!ready || !session) return <main className="onyx-loading"><div className="onyx-wordmark">ONYX</div></main>;
  return <OnyxWorkspace userId={session.user.id} />;
}
type Drag = { id: string; x: number; y: number; original: PlacedCube; resize: boolean; source: 'pointer' | 'hand'; handId?: string; span?: number; moved: number };
function OnyxWorkspace({ userId }: { userId: string }) {
  const { settings, update } = useOnyxSettings(userId);
  const [showSettings, setShowSettings] = useState(false);
  const lastUserText = useRef('');
  const [question, setQuestion] = useState(''), [quiet, setQuiet] = useState(false);
  const ask = useServerFn(askOnyx);
  const displayed = useRef(new Set<string>());
  const pointDrag = useRef<{ id: string; x: number; y: number; width: number; height?: number | undefined } | null>(null);
  const draw = useRef<HTMLCanvasElement>(null), lastInk = useRef<{ x: number; y: number; at: number } | null>(null);
  const [sixSeven, setSixSeven] = useState(0);
  const stage = useRef<HTMLDivElement>(null), cursor = useRef<HTMLDivElement>(null), cursor2 = useRef<HTMLDivElement>(null);
  const [cubes, setCubes] = useState<PlacedCube[]>([]);
  const [page, setPage] = useState<PlacedCube | null>(null);
  const cubeRef = useRef(cubes); cubeRef.current = cubes;
  const drag = useRef<Drag | null>(null), lastPress = useRef({ id: '', at: 0 });
  
  const [armed, setArmed] = useState(true), overlay = true;
  const [handVisible, setHandVisible] = useState(false);
  const [pending, setPending] = useState(false), [answerError, setAnswerError] = useState('');
  const [caption, setCaption] = useState(''), [speaker, setSpeaker] = useState<'you' | 'synaps'>('synaps');
  const captionRef = useRef({ speaker: '', text: '', end: 0 });
  const [usage, setUsage] = useState<number | null>(null);
  const [created, setCreated] = useState(false);
  const [reaction, setReaction] = useState<{ emoji: string; key: number } | null>(null);
  const reactedRef = useRef('');
  useEffect(() => { if (!reaction) return; const t = setTimeout(() => setReaction(null), 2300); return () => clearTimeout(t); }, [reaction]);
  const [toast, setToast] = useState<{ text: string; key: number } | null>(null);
  function flash(text: string) { setToast({ text, key: Date.now() }); }
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 1800); return () => clearTimeout(t); }, [toast]);
  const orbRef = useRef<HTMLButtonElement>(null);
  const [orbCenter, setOrbCenter] = useState({ x: 0, y: 0 });
  useEffect(() => { const u = () => { const o = orbRef.current?.getBoundingClientRect(), b = stage.current?.getBoundingClientRect(); if (o && b) setOrbCenter({ x: o.left - b.left + o.width / 2, y: o.top - b.top + o.height / 2 }); }; u(); window.addEventListener('resize', u); return () => window.removeEventListener('resize', u); }, []);
  const [clock, setClock] = useState('');
  useEffect(() => { const update = () => setClock(new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })); update(); const timer = setInterval(update, 30000); return () => clearInterval(timer); }, []);

  function displayAnswers(input: unknown, key?: string) {
    const result = cubeArguments({ cubes: input });
    const signature = key ? `${key}:${JSON.stringify(result)}` : '';
    if (signature && displayed.current.has(signature)) return;
    if (signature) displayed.current.add(signature);
    const bounds = stage.current?.getBoundingClientRect();
    const w = bounds?.width ?? 900, width = Math.min(300, w - 24), columns = Math.max(1, Math.min(3, Math.floor((w - 24) / (width + 18))));
    setCubes(previous => {
      const retained = previous.filter(c => c.timerSeconds || c.sound);
      return [...retained, ...result.map((c, i) => ({ ...c, id: crypto.randomUUID(), x: 12 + (i + retained.length) % columns * (width + 18), y: TOP_SAFE + 4 + Math.floor((i + retained.length) / columns) * 290, width, expanded: false }))];
    });
  }
  async function submitQuestion(event: FormEvent) {
    event.preventDefault(); if (!question.trim() || pending) return;
    const text = question.trim(); setPending(true); setAnswerError('');
    try {
      const answer = await ask({ data: { text } });
      displayAnswers(answer.cubes); setCaption(answer.speech); setSpeaker('synaps'); setQuestion('');
    } catch (error) { setAnswerError(error instanceof Error ? error.message : 'The answer could not finish.'); }
    finally { setPending(false); }
  }
  function onEvent(event: LiveEvent) {
    if (event.type === 'app.quiet') {
      const isQuiet = event['quiet'] === true; setQuiet(isQuiet);
      if (voice.audioRef.current) voice.audioRef.current.muted = isQuiet;
    }
    if (event.type === 'gateway.session.created') { setCreated(true); setUsage(15); }
    if (event.type === 'session.usage.updated' || event.type === 'session.closed') {
      const seconds = event.usage?.seconds;
      if (typeof seconds === 'number' && Number.isFinite(seconds)) setUsage(billableSeconds(seconds));
    }
    if (event.type === 'app.delegation.pending') { setPending(true); setAnswerError(''); }
    if (event.type === 'app.answer.error') { setPending(false); setAnswerError(event.error?.message ?? 'The answer could not finish.'); }
    if (event.type === 'app.answer.cubes') {
      try {
        displayAnswers(event['cubes'], typeof event['delegation_id'] === 'string' ? event['delegation_id'] : undefined);
        setPending(false);
      } catch { setAnswerError('The answer points could not be displayed.'); setPending(false); }
    }
    if (event.type === 'session.input_transcript.delta' || event.type === 'session.output_transcript.delta') {
      const delta = event['delta']; if (typeof delta !== 'string') return;
      const who = event.type === 'session.input_transcript.delta' ? 'you' : 'synaps';
      const start = typeof event['start_ms'] === 'number' ? event['start_ms'] : 0;
      const end = typeof event['end_ms'] === 'number' ? event['end_ms'] : start;
      const previous = captionRef.current;
      const next = previous.speaker === who && start <= previous.end + 1800 ? previous.text + delta : delta;
      captionRef.current = { speaker: who, text: next, end: Math.max(previous.end, end) };
      setSpeaker(who); setCaption(next);
      if (who === 'you') lastUserText.current = next;
      if (who === 'you' && endPhrase(next)) { setTimeout(() => { if (callRef.current.status === 'connected' || callRef.current.status === 'connecting') { flash('Goodbye 👋'); callRef.current.stop(); } }, 1200); }
      if (who === 'you' && reactedRef.current !== next.slice(0, 20)) { const emoji = reactionFor(next); if (emoji) { reactedRef.current = next.slice(0, 20); setReaction({ emoji, key: Date.now() }); } }
    }
    if (['app.stopping', 'app.closed'].includes(event.type)) setPending(false);
  }
  const voice = useLiveVoice({ onEvent, url: `/api/live?voice=${encodeURIComponent(settings.voice)}&proactive=${settings.proactive}` });
  const level = useAudioLevel(voice.audioRef, voice.status === 'connected');
  const canStart = voice.status === 'idle' || voice.status === 'closed';
  const callRef = useRef({ canStart, status: voice.status, start: voice.start, stop: voice.stop });
  callRef.current = { canStart, status: voice.status, start: voice.start, stop: voice.stop };
  function startCall() { setQuiet(false); if (voice.audioRef.current) voice.audioRef.current.muted = false; setCaption(''); captionRef.current = { speaker: '', text: '', end: 0 }; setUsage(null); setCreated(false); setAnswerError(''); voice.start(); }
  useSpaceTalk({ canStart, status: voice.status, start: startCall, setMuted: voice.setMuted });
  function expand(id: string) { setCubes(list => list.map(c => c.id === id ? { ...c, expanded: !c.expanded } : c)); }
  function move(x: number, y: number, span?: number) {
    const current = drag.current, bounds = stage.current?.getBoundingClientRect();
    if (!current || !bounds) return;
    const dx = x - current.x, dy = y - current.y;
    current.moved = Math.max(current.moved, Math.hypot(dx, dy));
    setCubes(list => list.map(c => c.id !== current.id ? c : { ...c, ...(current.resize || (span && current.span) ? resizeCube(current.original, current.original.width + (span && current.span ? span - current.span : dx), bounds.width) : moveCube(current.original, dx, dy, bounds.width, bounds.height)) }));
  }
  function finishHand(released = true) {
    const current = drag.current;
    if (current?.source !== 'hand') return;
    if (released && current.moved < 20) {
      const now = performance.now();
      if (lastPress.current.id === current.id && doublePress(lastPress.current.at, now)) { expand(current.id); lastPress.current = { id: '', at: 0 }; }
      else lastPress.current = { id: current.id, at: now };
    }
    drag.current = null;
  }
  const startedAt = useRef(0);
  const dwell = useRef<{ el: Element | null; since: number; pinch: boolean }>({ el: null, since: 0, pinch: false });
  const [dwellEl, setDwellEl] = useState<HTMLElement | null>(null);
  function handButtons(frame: HandFrame, bounds: DOMRect) {
    const p = grabbingHand(frame.points) ?? frame.points[0]; const now = performance.now();
    const target = p ? document.elementFromPoint(bounds.left + p.x * bounds.width, bounds.top + p.y * bounds.height) : null;
    const btn = target?.closest('.cube-resize') ? null : target?.closest<HTMLElement>('button, a[href]') ?? null;
    const d = dwell.current, same = btn === d.el;
    if (!same) { d.el = btn; d.since = btn ? now : 0; setDwellEl(btn); }
    const pinchStart = !!p?.pinch && !d.pinch; d.pinch = !!p?.pinch;
    if (btn && (pinchStart || dwellClick(same, d.since, now))) { btn.click(); d.since = now + 1500; flash('Clicked'); return true; }
    return false;
  }
  useEffect(() => { document.querySelectorAll('.hand-dwell').forEach(e => e.classList.remove('hand-dwell')); dwellEl?.classList.add('hand-dwell'); }, [dwellEl]);
  function handFrame(frame: HandFrame) {
    const bounds = stage.current?.getBoundingClientRect();
    if (!bounds) return;
    setHandVisible(frame.hands.length > 0);
    [cursor, cursor2].forEach((ref, i) => { const p = frame.points[i], el = ref.current; if (!el) return; el.style.display = p ? '' : 'none'; if (p) { el.style.transform = `translate(${p.x * bounds.width}px, ${p.y * bounds.height}px)`; el.dataset['pinch'] = String(p.pinch); } });
    if (drag.current?.source === 'pointer') return;
    const lead = frame.points[0];
    if (lead?.intentional && drag.current?.source !== 'hand') {
      if (lead.pose === 'fist') { pointDrag.current = null; lastInk.current = null; return; }
      if (lead.pose === 'knuckle' && lead.kx !== undefined && lead.ky !== undefined) { pointDrag.current = null; ink(lead.kx * bounds.width, lead.ky * bounds.height); return; }
      if (lead.pose === 'point') { lastInk.current = null; pointResizeFrame(lead.x * bounds.width, lead.y * bounds.height, bounds); return; }
    }
    if (lead?.pose !== 'point') pointDrag.current = null;
    if (lead?.pose !== 'knuckle') lastInk.current = null;
    if (lead && (lead.pose === 'point' || lead.pose === 'knuckle' || lead.pose === 'fist')) return;
    if (drag.current?.source !== 'hand' && handButtons(frame, bounds)) return;
    const p = grabbingHand(frame.points, drag.current?.handId);
    if (!p) { finishHand(frame.points.some(point => point.id === drag.current?.handId)); return; }
    const x = p.x * bounds.width, y = p.y * bounds.height;
    const second = frame.points.find(point => point.id !== p.id && point.pinch);
    const span = second ? Math.hypot((p.x - second.x) * bounds.width, (p.y - second.y) * bounds.height) : undefined;
    if (drag.current?.source === 'hand') {
      if (span && !drag.current.span) { drag.current.span = span; drag.current.original = cubeRef.current.find(c => c.id === drag.current?.id) ?? drag.current.original; }
      if (!span && drag.current.span) { const current = drag.current; current.original = cubeRef.current.find(c => c.id === current.id) ?? current.original; current.x = x; current.y = y; delete current.span; }
      move(x, y, span); return;
    }
    const element = document.elementFromPoint(bounds.left + x, bounds.top + y);
    const article = element?.closest<HTMLElement>('[data-cube-id]');
    const id = article?.dataset['cubeId'];
    const cube = cubeRef.current.find(c => c.id === id);
    if (cube) drag.current = { id: cube.id, original: { ...cube }, x, y, resize: !!element?.closest('.cube-resize'), source: 'hand', handId: p.id, moved: 0, ...(span ? { span } : {}) };
  }
  function pointResizeFrame(x: number, y: number, bounds: DOMRect) {
    const pd = pointDrag.current;
    if (!pd) {
      const el = document.elementFromPoint(bounds.left + x, bounds.top + y)?.closest<HTMLElement>('[data-cube-id]');
      const cube = cubeRef.current.find(c => c.id === el?.dataset['cubeId']) ?? cubeRef.current[cubeRef.current.length - 1];
      if (!cube) return;
      const h = el?.getBoundingClientRect().height;
      pointDrag.current = { id: cube.id, x, y, width: cube.width, height: cube.height ?? h };
      flash('☝️ Resizing');
      return;
    }
    const size = pointResize({ width: pd.width, ...(pd.height ? { height: pd.height } : {}) }, x - pd.x, y - pd.y, bounds.width, bounds.height);
    setCubes(list => list.map(c => c.id === pd.id ? { ...c, ...size } : c));
  }
  function ink(x: number, y: number) {
    const c = draw.current; if (!c) return;
    const g = c.getContext('2d'); if (!g) return;
    const now = performance.now(), prev = lastInk.current;
    g.strokeStyle = '#fff'; g.lineWidth = 5; g.lineCap = 'round'; g.lineJoin = 'round'; g.shadowColor = 'rgba(255,255,255,.8)'; g.shadowBlur = 10;
    if (prev && now - prev.at < 250 && Math.hypot(x - prev.x, y - prev.y) < 160) { g.beginPath(); g.moveTo(prev.x, prev.y); g.lineTo(x, y); g.stroke(); }
    lastInk.current = { x, y, at: now };
  }
  function clearInk() { const c = draw.current; c?.getContext('2d')?.clearRect(0, 0, c.width, c.height); }
  useEffect(() => { const fit = () => { const c = draw.current, b = stage.current?.getBoundingClientRect(); if (c && b) { c.width = b.width; c.height = b.height; } }; fit(); window.addEventListener('resize', fit); return () => window.removeEventListener('resize', fit); }, []);
  useEffect(() => { if (!sixSeven) return; const t = setTimeout(() => setSixSeven(0), 2600); return () => clearTimeout(t); }, [sixSeven]);
  const camera = useCameraGestures(handFrame, () => {
    if (callRef.current.canStart) { startedAt.current = performance.now(); flash('Snap — listening. Say "stop" or "goodbye" to end'); setCaption(''); callRef.current.start(); }
  }, armed, clearScreen, canStart, () => setSixSeven(Date.now()));
  function clearScreen() { flash('👋 Cleared'); clearInk(); drag.current = null; setCubes([]); setPage(null); setCaption(''); setReaction(null); setAnswerError(''); }
  useEffect(() => { void camera.enable(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const moved = (event: globalThis.PointerEvent) => {
      if (drag.current?.source !== 'pointer') return;
      const rect = stage.current?.getBoundingClientRect(); if (rect) move(event.clientX - rect.left, event.clientY - rect.top);
    };
    const ended = () => { if (drag.current?.source === 'pointer') drag.current = null; };
    window.addEventListener('pointermove', moved); window.addEventListener('pointerup', ended); window.addEventListener('pointercancel', ended);
    return () => { window.removeEventListener('pointermove', moved); window.removeEventListener('pointerup', ended); window.removeEventListener('pointercancel', ended); };
  }, []);
  function pointer(event: PointerEvent, cube: PlacedCube, resize: boolean) {
    if (!resize && (event.target as HTMLElement).closest('button, a, input')) return;
    const rect = stage.current?.getBoundingClientRect(); if (!rect) return;
    event.preventDefault(); drag.current = { id: cube.id, x: event.clientX - rect.left, y: event.clientY - rect.top, original: { ...cube }, resize, source: 'pointer', moved: 0 };
  }
  const live = voice.status === 'connected' || voice.status === 'connecting';
  async function signOut() { if (!canStart) voice.stop(); await supabase.auth.signOut(); }
  const edges = settings.visual_mode === 'edges';
  function orbClick() {
    if (canStart) { if (!camera.enabled) void camera.enable(); startCall(); }
    else if (voice.status !== 'stopping') voice.stop();
  }
  return <main className="bare-stage" ref={stage}>
    <time className="onyx-clock">{clock}</time>
    {pending && <p className="onyx-progress" role="status">Working…</p>}
    <video ref={camera.videoRef} autoPlay playsInline muted className={`camera-layer ${camera.enabled && overlay ? 'visible' : ''}`} />
    <canvas ref={draw} className="ink-layer" aria-hidden="true" />
    <EdgeGlow active={edges && live} level={level} listening={voice.status === 'connected' && level < 0.05} />
    <svg className="cube-links" aria-hidden="true">{!edges && cubes.map(c => <line key={c.id} x1={orbCenter.x} y1={orbCenter.y} x2={c.x + c.width / 2} y2={c.y + 60} />)}</svg>
    <div className="onyx-results">{cubes.map((cube, i) => <AnswerCube key={cube.id} cube={cube} index={i} onPointer={(event, resize) => pointer(event, cube, resize)} onExpand={() => expand(cube.id)} onOpenPage={() => setPage(cube)} onRemove={() => setCubes(list => list.filter(c => c.id !== cube.id))} />)}</div>
    {page && <PageViewer key={page.id} cube={page} onClose={() => setPage(null)} />}
    {reaction && <div key={reaction.key} className="reaction-emoji" aria-hidden="true">{reaction.emoji}</div>}
    <div ref={cursor} className={`hand-cursor ${handVisible && camera.enabled ? 'visible' : ''}`}><div /></div>
    <div ref={cursor2} className={`hand-cursor hand-cursor-2 ${handVisible && camera.enabled ? 'visible' : ''}`}><div /></div>
    {(voice.error || camera.error || answerError) && <div className="workspace-error" role="alert">{voice.error || camera.error || answerError}</div>}
    {sixSeven > 0 && <div key={sixSeven} className="six-seven" aria-live="polite"><span>6</span><span>7</span></div>}
    <div className="onyx-corner">
      <Button size="icon" variant="ghost" className="liquid-glass" aria-label="Clear drawing" title="Clear drawing" onClick={clearInk}><Eraser /></Button>
      <Button size="icon" variant="ghost" className="liquid-glass" aria-label="Settings" title="Settings" onClick={() => setShowSettings(v => !v)}><Settings /></Button>
    </div>
    {showSettings && <SettingsPanel settings={settings} onChange={update} onClose={() => setShowSettings(false)} onSignOut={() => void signOut()} inCall={!canStart} />}
    <form className="onyx-composer" onSubmit={event => void submitQuestion(event)}>
      <Input aria-label="Ask ONYX" placeholder="Ask ONYX…" value={question} onChange={e => setQuestion(e.target.value)} />
      <Button type="submit" size="icon" aria-label="Send question" title="Send question" disabled={pending || !question.trim()}><ArrowUp /></Button>
    </form>
    {edges ? <Button ref={orbRef} type="button" className={`talk-pill ${live ? 'live' : ''}`} onClick={orbClick}>{canStart ? 'Talk to ONYX' : voice.status === 'connecting' ? 'Connecting…' : 'End conversation'}</Button> :
    <Button ref={orbRef} type="button" className={`side-orb ${live || pending ? 'live' : ''}`} aria-label={canStart ? 'Start talking' : 'Stop talking'} title={canStart ? 'Tap to talk' : 'Tap to stop'} onClick={orbClick}><Orb active={voice.status === 'connected' || pending} /></Button>}
    {voice.playbackBlocked && <Button className="liquid-glass absolute bottom-6 left-1/2 -translate-x-1/2 z-30" onClick={voice.resumePlayback}><Play />Play voice</Button>}
    {created && usage !== null && <div className="liquid-glass absolute bottom-5 left-5 z-30 px-3 py-2 text-xs text-muted-foreground" aria-live="polite">Voice usage · {usage}s</div>}
    <div className="liquid-glass status-pill">{voice.status === 'connected' ? (quiet ? 'Keeping quiet' : voice.muted ? 'Microphone paused' : 'Listening') : camera.tracking ? 'ONYX' : 'ONYX'}</div>
    {toast && <div key={toast.key} className="liquid-glass gesture-toast">{toast.text}</div>}
    <audio ref={voice.audioRef} autoPlay className="sr-only" />
  </main>;
}
