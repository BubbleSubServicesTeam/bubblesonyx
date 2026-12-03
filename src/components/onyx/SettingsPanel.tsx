import { LogOut, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import type { OnyxSettings } from '@/hooks/use-onyx-account';

export const VOICES: { id: string; label: string }[] = [
  { id: 'marin', label: 'Marin — warm, natural' }, { id: 'cedar', label: 'Cedar — calm, deep' },
  { id: 'gleam', label: 'Gleam — bright, American' }, { id: 'meridian', label: 'Meridian — steady, American' },
  { id: 'vesper', label: 'Vesper — British' }, { id: 'quartz', label: 'Quartz — Australian' },
  { id: 'ripple', label: 'Ripple — Australian' }, { id: 'willow', label: 'Willow — Irish' },
  { id: 'stone', label: 'Stone — Irish' }, { id: 'delta', label: 'Delta — Southern' },
  { id: 'cinder', label: 'Cinder — Southern' }, { id: 'beacon', label: 'Beacon — Filipino' },
];

export function SettingsPanel({ settings, onChange, onClose, onSignOut, inCall }: { settings: OnyxSettings; onChange: (p: Partial<OnyxSettings>) => void; onClose: () => void; onSignOut: () => void; inCall: boolean }) {
  return <aside className="onyx-settings" aria-label="Settings">
    <header><h2>Settings</h2><Button size="icon" variant="ghost" aria-label="Close settings" onClick={onClose}><X /></Button></header>
    <div className="setting-group">
      <p className="setting-title">When ONYX talks, show</p>
      <div className="onyx-seg">
        <button aria-pressed={settings.visual_mode === 'edges'} onClick={() => onChange({ visual_mode: 'edges' })}>Glowing edges</button>
        <button aria-pressed={settings.visual_mode === 'orb'} onClick={() => onChange({ visual_mode: 'orb' })}>Black orb</button>
      </div>
    </div>
    <div className="setting-group">
      <p className="setting-title">Voice</p>
      <div className="voice-list">{VOICES.map(v => <button key={v.id} aria-pressed={settings.voice === v.id} onClick={() => onChange({ voice: v.id })}>{v.label}</button>)}</div>
      {inCall && <p className="setting-note">New voice is used on your next conversation.</p>}
    </div>
    <div className="setting-group setting-row">
      <Label htmlFor="proactive">Let ONYX speak up on its own</Label>
      <Switch id="proactive" checked={settings.proactive} onCheckedChange={v => onChange({ proactive: v })} />
    </div>
    <div className="setting-group gestures-help">
      <p className="setting-title">Hand moves</p>
      <ul>
        <li><b>Point a finger</b> and move it — resize the window you're pointing at</li>
        <li><b>Knuckle out</b> — draw on the screen</li>
        <li><b>Fist</b> — nothing happens (rest your hand)</li>
        <li><b>Pinch</b> — grab and move windows</li>
        <li><b>Wave</b> — clear the screen</li>
        <li><b>Both hands up and down</b> — 67</li>
      </ul>
    </div>
    <Button variant="outline" className="onyx-ghost mt-auto" onClick={onSignOut}><LogOut />Sign out</Button>
  </aside>;
}
