import { useEffect, useState, type RefObject } from 'react';
/** Smoothed loudness (0–1) of whatever the audio element is playing, used to pulse the edge glow. */
export function useAudioLevel(audioRef: RefObject<HTMLAudioElement | null>, active: boolean) {
  const [level, setLevel] = useState(0);
  useEffect(() => {
    if (!active) { setLevel(0); return; }
    let ctx: AudioContext | undefined, raf = 0, stream: MediaStream | null = null, analyser: AnalyserNode | undefined, smooth = 0, lastSet = 0;
    const data = new Uint8Array(256);
    const tick = (now: number) => {
      const s = audioRef.current?.srcObject;
      if (s instanceof MediaStream && s !== stream && s.getAudioTracks().length) {
        stream = s;
        try { ctx ??= new AudioContext(); analyser = ctx.createAnalyser(); analyser.fftSize = 512; ctx.createMediaStreamSource(s).connect(analyser); void ctx.resume(); } catch { analyser = undefined; }
      }
      if (analyser) {
        analyser.getByteTimeDomainData(data);
        let sum = 0; for (const v of data) { const x = (v - 128) / 128; sum += x * x; }
        const rms = Math.min(1, Math.sqrt(sum / data.length) * 4);
        smooth = smooth * 0.8 + rms * 0.2;
        if (now - lastSet > 50) { lastSet = now; setLevel(smooth); }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); void ctx?.close(); };
  }, [audioRef, active]);
  return level;
}
