import { useEffect, useState, useCallback, useRef } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';

export type VisualMode = 'edges' | 'orb';
export type OnyxSettings = { display_name: string | null; voice: string; visual_mode: VisualMode; proactive: boolean };
const defaults: OnyxSettings = { display_name: null, voice: 'marin', visual_mode: 'edges', proactive: true };

export function useSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, s) => { setSession(s); setReady(true); });
    void supabase.auth.getSession().then(({ data: d }) => { setSession(d.session); setReady(true); });
    return () => data.subscription.unsubscribe();
  }, []);
  return { session, ready };
}

export function useOnyxSettings(userId: string | undefined) {
  const [settings, setSettings] = useState<OnyxSettings>(defaults);
  const edits = useRef(0);
  useEffect(() => {
    if (!userId) return;
    const revision = edits.current;
    void supabase.from('profiles').select('display_name, voice, visual_mode, proactive').eq('id', userId).maybeSingle().then(({ data, error }) => {
      if (error) return;
      if (data && edits.current === revision) setSettings({ ...defaults, ...data, visual_mode: data.visual_mode === 'orb' ? 'orb' : 'edges' });
      else if (!data) void supabase.from('profiles').upsert({ id: userId }, { onConflict: 'id', ignoreDuplicates: true }).then(({ error: saveError }) => { if (saveError) console.error('Could not initialize ONYX settings', saveError.message); });
    });
  }, [userId]);
  const update = useCallback((patch: Partial<OnyxSettings>) => {
    edits.current++;
    setSettings(s => ({ ...s, ...patch }));
    if (userId) void supabase.from('profiles').upsert({ id: userId, ...patch, updated_at: new Date().toISOString() }, { onConflict: 'id' }).then(({ error }) => { if (error) console.error('Could not save ONYX settings', error.message); });
  }, [userId]);
  return { settings, update };
}
