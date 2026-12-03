import { useCallback, useEffect, useState } from "react";
import { currentModel, detectHardware, loadModel, type Hardware } from "@/lib/engine";
import { DEFAULT_MODEL, findModel } from "@/lib/models";

const KEY = "synaps.model";
export function useModel() {
  const [hw, setHw] = useState<Hardware | null>(null);
  const [selected, setSelected] = useState<string>(DEFAULT_MODEL);
  const [loaded, setLoaded] = useState<string | null>(currentModel());
  const [progress, setProgress] = useState<{ progress: number; text: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void detectHardware().then(setHw);
    const s = localStorage.getItem(KEY);
    if (s && findModel(s)) setSelected(s);
  }, []);

  const load = useCallback(async (id: string) => {
    setSelected(id); localStorage.setItem(KEY, id); setError(null);
    setProgress({ progress: 0, text: "Starting…" });
    try { await loadModel(id, setProgress); setLoaded(id); }
    catch (e) { setError(e instanceof Error ? e.message : String(e)); }
    finally { setProgress(null); }
  }, []);

  return { hw, selected, setSelected, loaded, progress, error, load };
}
