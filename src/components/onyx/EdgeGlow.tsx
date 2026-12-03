/** Siri-style glow hugging the screen edges, in black and white. `level` 0–1 makes it thicker and brighter. */
export function EdgeGlow({ active, level = 0, listening = false }: { active: boolean; level?: number; listening?: boolean }) {
  const t = 4 + Math.min(1, level) * 26;
  return <div className={`edge-glow ${active ? 'on' : ''} ${listening ? 'listening' : ''}`} style={{ ['--t' as string]: `${t}px`, ['--b' as string]: `${12 + level * 40}px` }} aria-hidden="true">
    <div className="edge-ring blur"><div className="edge-spin" /></div>
    <div className="edge-ring"><div className="edge-spin" /></div>
  </div>;
}
