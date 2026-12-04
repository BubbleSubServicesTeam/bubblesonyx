import { ArrowUpRight, Grip, Maximize2, Minimize2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { AnswerCube as Cube, CubePosition } from '@/lib/workspace-rules';
import { useEffect, useState, type PointerEvent } from 'react';
import { AmbientPlayer } from '@/components/onyx/AmbientPlayer';
import { secondsRemaining } from '@/lib/onyx-behavior';
function Timer({ seconds }: { seconds: number }) {
  const [left, setLeft] = useState(seconds), [run, setRun] = useState(true);
  const [deadline, setDeadline] = useState(() => Date.now() + seconds * 1000);
  useEffect(() => { setLeft(seconds); setRun(true); setDeadline(Date.now() + seconds * 1000); }, [seconds]);
  useEffect(() => { if (left !== 0 || !run) return; try { const a = new AudioContext(); [0, .35, .7].forEach(t => { const o = a.createOscillator(), g = a.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(.2, a.currentTime + t); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + t + .3); o.connect(g).connect(a.destination); o.start(a.currentTime + t); o.stop(a.currentTime + t + .3); }); } catch { /* no audio */ } }, [left, run]);
  useEffect(() => {
    if (!run) return;
    const tick = () => setLeft(secondsRemaining(deadline, Date.now()));
    tick(); const t = setInterval(tick, 200);
    return () => clearInterval(t);
  }, [run, deadline]);
  const h = Math.floor(left / 3600), m = Math.floor((left % 3600) / 60), s = left % 60;
  return <div className="cube-timer"><div className="timer-bar"><i style={{ width: `${(left / seconds) * 100}%` }} /></div><span role="timer">{left <= 0 ? 'Done!' : (h ? `${h}:${String(m).padStart(2, '0')}` : `${m}`) + `:${String(s).padStart(2, '0')}`}</span><Button size="sm" variant="ghost" className="liquid-glass" onClick={() => { if (left <= 0) { setLeft(seconds); setDeadline(Date.now() + seconds * 1000); setRun(true); } else if (run) { setLeft(secondsRemaining(deadline, Date.now())); setRun(false); } else { setDeadline(Date.now() + left * 1000); setRun(true); } }}>{run && left > 0 ? 'Pause' : 'Start'}</Button></div>;
}
export type PlacedCube = Cube & CubePosition & { id: string; expanded: boolean; height?: number };
export function AnswerCube({ cube, index, onPointer, onExpand, onRemove, onOpenPage }: { cube: PlacedCube; index: number; onPointer: (event: PointerEvent, resize: boolean) => void; onExpand: () => void; onRemove: () => void; onOpenPage: () => void }) {
  return <article data-cube-id={cube.id} className={`answer-cube cube-tone-${index % 3} ${cube.expanded ? 'expanded' : ''}`} style={{ left: cube.x, top: cube.y, width: cube.width, ...(cube.height ? { height: cube.height } : {}) }} onDoubleClick={onExpand}>
    <header onPointerDown={e => onPointer(e, false)}><span className="cube-number">0{index + 1}</span><Grip className="h-3.5 w-3.5 text-muted-foreground" /><div className="ml-auto flex gap-1"><Button size="icon" variant="ghost" className="liquid-glass h-6 w-6" aria-label={cube.expanded ? 'Collapse point' : 'Expand point'} title={cube.expanded ? 'Collapse point' : 'Expand point'} onClick={onExpand}>{cube.expanded ? <Minimize2 /> : <ArrowUpRight />}</Button><Button size="icon" variant="ghost" className="liquid-glass h-6 w-6" aria-label="Remove point" title="Remove point" onClick={onRemove}><X /></Button></div></header>
    <div className="cube-content" onPointerDown={e => onPointer(e, false)}>{cube.emoji && <div className="cube-emoji">{cube.emoji}</div>}<h2>{cube.title}</h2>{cube.stat && <div className="cube-stat"><strong>{cube.stat.value}</strong><span>{cube.stat.label}</span></div>}<p>{cube.summary}</p>{cube.bullets && <ul className="cube-bullets">{cube.bullets.map((b, i) => <li key={i}>{b}</li>)}</ul>}{cube.timerSeconds && <Timer seconds={cube.timerSeconds} />}{cube.sound && <AmbientPlayer sound={cube.sound} />}{cube.media && !cube.story && <iframe className={`cube-media media-${cube.media.provider}`} src={cube.media.src} title={`${cube.title} player`} allow="autoplay; encrypted-media; fullscreen; clipboard-write; picture-in-picture" loading="lazy" />}{cube.media && cube.story && <div className="story-screen"><iframe src={cube.media.src} title={`${cube.title} story`} allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen /><Button variant="ghost" className="liquid-glass story-close" aria-label="Close story" onClick={onRemove}><X />Close story</Button></div>}{cube.link && <Button variant="ghost" size="sm" className="liquid-glass cube-link" onClick={onOpenPage}>View page <ArrowUpRight /></Button>}{cube.citations && <ol className="cube-citations">{cube.citations.map((source, i) => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer">[{i + 1}] {source.title}<ArrowUpRight /></a></li>)}</ol>}{cube.expanded && <div className="cube-detail">{cube.detail}</div>}</div>
    <Button className="cube-resize liquid-glass" variant="ghost" size="icon" aria-label="Resize point" title="Resize point" onPointerDown={e => onPointer(e, true)}><Maximize2 /></Button>
  </article>;
}
