import { useEffect, useRef, useState } from 'react';
import { CloudRain, Pause, Play, Volume2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { AmbientSound } from '@/lib/onyx-behavior';

/** Procedural soundscapes: no downloaded recordings or paid generation. */
export function AmbientPlayer({ sound }: { sound: AmbientSound }) {
  const [playing, setPlaying] = useState(false), [volume, setVolume] = useState(35);
  const [error, setError] = useState('');
  const audio = useRef<AudioContext | null>(null), gain = useRef<GainNode | null>(null);
  useEffect(() => () => { void audio.current?.close(); }, []);
  useEffect(() => { if (gain.current) gain.current.gain.value = volume / 100 * .3; }, [volume]);
  async function toggle() {
    try {
      if (audio.current) {
        if (playing) await audio.current.suspend(); else await audio.current.resume();
        setPlaying(!playing); return;
      }
      const ctx = new AudioContext(); audio.current = ctx;
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 8, ctx.sampleRate);
      const channel = buffer.getChannelData(0); let brown = 0;
      for (let i = 0; i < channel.length; i++) {
        const white = Math.random() * 2 - 1;
        brown = (brown + .02 * white) / 1.02;
        channel[i] = sound === 'rain' ? white : brown * 3.5;
      }
      const source = ctx.createBufferSource(); source.buffer = buffer; source.loop = true;
      const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = sound === 'rain' ? 4200 : 1000;
      const master = ctx.createGain(); master.gain.value = volume / 100 * .3; gain.current = master;
      source.connect(filter).connect(master).connect(ctx.destination);
      if (sound !== 'rain') {
        const wave = ctx.createOscillator(), modulation = ctx.createGain();
        wave.frequency.value = sound === 'ocean' ? .12 : .22; modulation.gain.value = .06;
        wave.connect(modulation).connect(master.gain); wave.start();
      }
      source.start(); await ctx.resume(); setPlaying(true);
    } catch { setError('Sound could not play. Try again.'); }
  }
  return <div className="ambient-player">
    <CloudRain aria-hidden="true" /><span>{sound[0]?.toUpperCase()}{sound.slice(1)}</span>
    <Button size="icon" variant="ghost" aria-label={playing ? 'Pause sound' : 'Play sound'} title={playing ? 'Pause sound' : 'Play sound'} onClick={() => void toggle()}>{playing ? <Pause /> : <Play />}</Button>
    <Volume2 aria-hidden="true" /><input aria-label="Sound volume" type="range" min="0" max="100" value={volume} onChange={e => setVolume(Number(e.target.value))} />
    {error && <p role="alert">{error}</p>}
  </div>;
}