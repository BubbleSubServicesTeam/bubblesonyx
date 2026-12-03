import { useEffect, useRef } from 'react';

type SpaceTalkOptions = {
  canStart: boolean;
  status: string;
  start: () => void;
  setMuted: (muted: boolean) => void;
};

// Releasing Space silences input, not playback or the current answer.
export function useSpaceTalk(options: SpaceTalkOptions) {
  const latest = useRef(options);
  latest.current = options;
  useEffect(() => {
    let held = false;
    function release() {
      if (!held) return;
      held = false;
      latest.current.setMuted(true);
    }
    function down(event: KeyboardEvent) {
      if (event.code !== 'Space' || event.repeat || held || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const target = event.target;
      if (target instanceof Element && target.closest('input, textarea, select, button, a[href], [contenteditable]:not([contenteditable="false"]), [role="textbox"]')) return;
      const voice = latest.current;
      if (!voice.canStart && voice.status !== 'connected' && voice.status !== 'connecting') return;
      event.preventDefault();
      held = true;
      if (voice.canStart) voice.start();
      voice.setMuted(false);
    }
    function up(event: KeyboardEvent) {
      if (event.code !== 'Space' || !held) return;
      event.preventDefault();
      release();
    }
    function visibility() { if (document.hidden) release(); }
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', release);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      release();
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', release);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, []);
}