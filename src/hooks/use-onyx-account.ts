import { useEffect, useState, useCallback } from 'react';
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
  useEffect(() => {
    if (!userId) return;
    void supabase.from('profiles').select('display_name, voice, visual_mode, proactive').eq('id', userId).maybeSingle().then(({ data }) => {
      if (data) setSettings({ ...defaults, ...data, visual_mode: data.visual_mode === 'orb' ? 'orb' : 'edges' });
      else void supabase.from('profiles').insert({ id: userId });
    });
  }, [userId]);
  const update = useCallback((patch: Partial<OnyxSettings>) => {
    setSettings(s => ({ ...s, ...patch }));
    if (userId) void supabase.from('profiles').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', userId);
  }, [userId]);
  return { settings, update };
}
