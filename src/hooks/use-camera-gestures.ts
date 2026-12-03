import { useCallback, useEffect, useRef, useState } from 'react';
import type { HandLandmarker } from '@mediapipe/tasks-vision';
import visionWasm from '@/assets/tracking/vision-wasm.asset.json';
import visionModuleWasm from '@/assets/tracking/vision-module-wasm.asset.json';
import { handPose, IntentTracker, palmSize, sixSevenDetected } from '@/lib/gestures';
import { cameraPoint, distance, isPinched, snapWakeDetected, waveDetected, type HandPoint, type Landmark } from '@/lib/workspace-rules';
export type HandFrame = { hands: Landmark[][]; pinch: boolean; x: number; y: number; points: HandPoint[] };
export function useCameraGestures(onFrame: (frame: HandFrame) => void, onSnap: () => void, armed: boolean, onWave: () => void = () => {}, micAllowed = true, onSixSeven: () => void = () => {}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const trackerRef = useRef<HandLandmarker | null>(null);
  const callbacks = useRef({ onFrame, onSnap, onWave, onSixSeven });
  const soundAt = useRef(0);
  const [enabled, setEnabled] = useState(false);
  const [tracking, setTracking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [micReady, setMicReady] = useState(false);
  const requestVersion = useRef(0);
  useEffect(() => { callbacks.current = { onFrame, onSnap, onWave, onSixSeven }; });
  const disable = useCallback(() => {
    requestVersion.current++;
    streamRef.current?.getTracks().forEach(t => t.stop()); streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setEnabled(false); setTracking(false);
  }, []);
  const enable = useCallback(async () => {
    const version = ++requestVersion.current;
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 960, height: 720 }, audio: false });
      if (version !== requestVersion.current) { stream.getTracks().forEach(t => t.stop()); return; }
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) { disable(); return; }
      video.srcObject = stream; await video.play(); setEnabled(true);
      if (!trackerRef.current) {
        const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
        const vision = await FilesetResolver.forVisionTasks('/tracking/wasm');
        vision.wasmBinaryPath = vision.wasmBinaryPath.includes('module') ? visionModuleWasm.url : visionWasm.url;
        const tracker = await HandLandmarker.createFromOptions(vision, { baseOptions: { modelAssetPath: '/tracking/hand_landmarker.task', delegate: 'CPU' }, runningMode: 'VIDEO', numHands: 2, minHandDetectionConfidence: 0.6, minTrackingConfidence: 0.6 });
        if (version !== requestVersion.current) { tracker.close(); return; }
        trackerRef.current = tracker;
      }
      if (version === requestVersion.current) setTracking(true);
    } catch (e) { setError(e instanceof Error ? e.message : 'Camera could not start'); }
  }, [disable]);
  useEffect(() => {
    if (!enabled || !tracking) return;
    let raf = 0, lastTime = -1, lastFrame = 0, middleAt = 0, lastSnap = 0, lastWave = 0, lastGap = 1, touchFrames = 0;
    const trail: { t: number; x: number }[][] = [[], []];
    const pinches = new Map<string, boolean>();
    const intents = new Map<string, IntentTracker>();
    const bounce: { t: number; v: number }[] = []; let last67 = 0;
    const tick = (now: number) => {
      const video = videoRef.current, tracker = trackerRef.current;
      if (video && tracker && video.readyState >= 2 && video.currentTime !== lastTime && now - lastFrame > 30) {
        lastTime = video.currentTime; lastFrame = now;
        try {
          const result = tracker.detectForVideo(video, now);
          const hands = result.landmarks;
          const bounds = video.getBoundingClientRect();
          const points = hands.map((h, i) => {
            const id = result.handedness[i]?.[0]?.categoryName ?? String(i);
            const pinch = isPinched(h, pinches.get(id) ?? false);
            pinches.set(id, pinch);
            const tracker = intents.get(id) ?? new IntentTracker(); intents.set(id, tracker);
            const intent = tracker.update(pinch ? 'other' : handPose(h), palmSize(h));
            const k = cameraPoint(h[6]?.x ?? 0.5, h[6]?.y ?? 0.5, video.videoWidth, video.videoHeight, bounds.width, bounds.height);
            return { id, ...cameraPoint(h[8]?.x ?? 0.5, h[8]?.y ?? 0.5, video.videoWidth, video.videoHeight, bounds.width, bounds.height), pinch, pose: intent.pose, intentional: intent.intentional, kx: k.x, ky: k.y };
          });
          for (const id of pinches.keys()) if (!points.some(p => p.id === id)) { pinches.delete(id); intents.delete(id); }
          if (hands.length === 2 && hands[0]?.[0] && hands[1]?.[0] && points.every(p => p.pose === 'open' || p.pose === 'other')) bounce.push({ t: now, v: hands[0][0].y - hands[1][0].y }); else bounce.length = 0;
          while (bounce[0] && now - bounce[0].t > 1600) bounce.shift();
          if (now - last67 > 3000 && sixSevenDetected(bounce.map(b => b.v))) { last67 = now; bounce.length = 0; callbacks.current.onSixSeven(); }
          const first = points[0];
          callbacks.current.onFrame({ hands, pinch: first?.pinch ?? false, x: first?.x ?? 0.5, y: first?.y ?? 0.5, points });
          for (let i = 0; i < 2; i++) {
            const h = hands[i], list = trail[i];
            if (!list) continue;
            const open = h && !points.some(p => p.pinch);
            if (open && h[0]) list.push({ t: now, x: h[0].x }); else list.length = 0;
            while (list[0] && now - list[0].t > 1500) list.shift();
            if (now - lastWave > 1500 && waveDetected(list.map(p => p.x))) { lastWave = now; trail.forEach(l => (l.length = 0)); callbacks.current.onWave(); }
          }
          const gap = Math.min(...hands.map(h => distance(h[4], h[12])), 1);
          if (gap < 0.08) { middleAt = now; touchFrames++; }
          else if (middleAt && touchFrames >= 1 && now - middleAt < 350 && now - lastSnap > 1800 && (gap - lastGap > 0.06 || snapWakeDetected(armed, middleAt, soundAt.current, lastSnap, now))) {
            middleAt = 0; touchFrames = 0; lastSnap = now; if (armed) callbacks.current.onSnap();
          } else if (now - middleAt > 350) { middleAt = 0; touchFrames = 0; }
          lastGap = gap;
        } catch { setTracking(false); setError('Finger tracking stopped. Turn the camera off and on to retry.'); }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [enabled, tracking, armed]);
  useEffect(() => {
    if (!armed || !enabled || !micAllowed) { setMicReady(false); return; }
    let stream: MediaStream | undefined, context: AudioContext | undefined, raf = 0, disposed = false;
    void (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
        if (disposed) { stream.getTracks().forEach(t => t.stop()); return; }
        context = new AudioContext(); await context.resume();
        const analyser = context.createAnalyser(); analyser.fftSize = 512;
        context.createMediaStreamSource(stream).connect(analyser);
        const values = new Uint8Array(analyser.frequencyBinCount); let baseline = 0;
        setMicReady(true);
        const tick = () => {
          analyser.getByteFrequencyData(values);
          const high = values.slice(60).reduce((a, b) => a + b, 0) / (values.length - 60);
          if (high > 16 && high > baseline * 1.8) soundAt.current = performance.now();
          baseline = baseline * 0.92 + high * 0.08; raf = requestAnimationFrame(tick);
        }; tick();
      } catch { setError('Microphone permission is needed for snap wake.'); }
    })();
    return () => { disposed = true; cancelAnimationFrame(raf); stream?.getTracks().forEach(t => t.stop()); void context?.close(); setMicReady(false); };
  }, [armed, enabled, micAllowed]);
  useEffect(() => () => { requestVersion.current++; streamRef.current?.getTracks().forEach(t => t.stop()); trackerRef.current?.close(); }, []);
  return { videoRef, enabled, tracking, micReady, error, enable, disable };
}
