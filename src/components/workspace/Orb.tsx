/** Pure black square ONYX core; a white sheen moves across it while active. */
export function Orb({ active }: { active: boolean }) {
  return <div className={`onyx-square ${active ? 'active' : ''}`} data-scene-ready="true"><i /><i /></div>;
}
