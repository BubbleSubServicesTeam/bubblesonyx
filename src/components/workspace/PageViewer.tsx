import { useState } from 'react';
import { ArrowUpRight, BookOpen, Globe, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { safeUrl, type AnswerCube } from '@/lib/workspace-rules';
import ReactMarkdown from 'react-markdown';
export function PageViewer({ cube, onClose }: { cube: AnswerCube; onClose: () => void }) {
  const [mode, setMode] = useState<'reader' | 'website'>(cube.page?.text ? 'reader' : 'website');
  const url = cube.page?.url ?? cube.link?.url;
  if (!url) return null;
  return <section className="page-viewer" aria-label={`Page: ${cube.title}`}>
    <header><div className="page-address"><Globe /><span>{new URL(url).hostname}</span></div><div className="flex gap-2">
      {cube.page?.text && <Button variant="ghost" size="icon" className="liquid-glass" aria-label="Read page" title="Read page" aria-pressed={mode === 'reader'} onClick={() => setMode('reader')}><BookOpen /></Button>}
      <Button variant="ghost" size="icon" className="liquid-glass" aria-label="Show website" title="Show website" aria-pressed={mode === 'website'} onClick={() => setMode('website')}><Globe /></Button>
      <Button asChild variant="ghost" size="icon" className="liquid-glass"><a href={url} target="_blank" rel="noopener noreferrer" aria-label="Open original page" title="Open original page"><ArrowUpRight /></a></Button>
      <Button variant="ghost" size="icon" className="liquid-glass" aria-label="Close page" title="Close page" onClick={onClose}><X /></Button>
    </div></header>
    {mode === 'reader' ? <div className="page-reader"><h1>{cube.title}</h1><ReactMarkdown urlTransform={href => { try { const resolved = new URL(href, url).href; return safeUrl(resolved) ? resolved : ''; } catch { return ''; } }} components={{ img: () => null, a: ({ children, href }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> }}>{cube.page?.text ?? ''}</ReactMarkdown><a href={url} target="_blank" rel="noopener noreferrer">Read original ↗</a></div> : <div className="page-embed"><p>Some websites block embedded viewing. <a href={url} target="_blank" rel="noopener noreferrer">Open original ↗</a></p><iframe key={url} src={url} title={cube.title} sandbox="allow-scripts allow-forms allow-popups" referrerPolicy="no-referrer" /></div>}
  </section>;
}