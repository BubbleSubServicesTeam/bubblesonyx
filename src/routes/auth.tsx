import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { useEffect, useState, type FormEvent } from 'react';
import { LovableMark } from '@lovable.dev/cloud-auth-js/react';
import { lovable } from '@/integrations/lovable/index';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export const Route = createFileRoute('/auth')({
  head: () => ({ meta: [{ title: 'Sign in — ONYX' }, { name: 'description', content: 'Sign in or create your ONYX account.' }, { property: 'og:title', content: 'Sign in — ONYX' }, { property: 'og:description', content: 'Your ONYX account, voice preferences, and personal workspace.' }, { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' }] }),
  component: AuthPage,
});

function GoogleLogo() {
  return <svg aria-hidden="true" width="18" height="18" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>;
}

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState(''), [password, setPassword] = useState(''), [name, setName] = useState('');
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, s) => { if (s) void navigate({ to: '/' }); });
    void supabase.auth.getSession().then(({ data: d }) => { if (d.session) void navigate({ to: '/' }); });
    return () => data.subscription.unsubscribe();
  }, [navigate]);
  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setMsg(null);
    if (mode === 'in') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMsg({ text: error.message, error: true });
    } else {
      const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin, data: { display_name: name || undefined } } });
      if (error) setMsg({ text: error.message, error: true });
      else if (!data.session) setMsg({ text: 'Check your email to confirm your account, then come back and sign in.' });
    }
    setBusy(false);
  }
  async function social(provider: 'google' | 'lovable') {
    setMsg(null);
    const r = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
    if (r.error) setMsg({ text: r.error.message ?? 'Sign-in failed', error: true });
  }
  async function bubble() {
    setMsg(null); setBusy(true);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'custom:app-oidc',
        options: { redirectTo: `${window.location.origin}/auth` },
      });
      if (error) setMsg({ text: 'Bubble sign-in could not start. Its secure sign-in setup may not be ready yet.', error: true });
    } catch {
      setMsg({ text: 'Bubble sign-in could not start. Please try again later.', error: true });
    } finally { setBusy(false); }
  }
  return <main className="onyx-auth">
    <section className="onyx-auth-card">
      <h1 className="onyx-wordmark">ONYX</h1>
      <div className="onyx-tabs" role="tablist">
        <Button variant="ghost" role="tab" aria-selected={mode === 'in'} onClick={() => { setMode('in'); setMsg(null); }}>Sign in</Button>
        <Button variant="ghost" role="tab" aria-selected={mode === 'up'} onClick={() => { setMode('up'); setMsg(null); }}>Create account</Button>
      </div>
      <form onSubmit={submit} className="grid gap-3">
        {mode === 'up' && <div className="grid gap-1.5"><Label htmlFor="name">Name</Label><Input id="name" value={name} onChange={e => setName(e.target.value)} placeholder="What should ONYX call you?" /></div>}
        <div className="grid gap-1.5"><Label htmlFor="email">Email</Label><Input id="email" type="email" required value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" /></div>
        <div className="grid gap-1.5"><Label htmlFor="password">Password</Label><Input id="password" type="password" required minLength={6} value={password} onChange={e => setPassword(e.target.value)} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} /></div>
        <Button type="submit" disabled={busy} className="onyx-primary">{busy ? 'One moment…' : mode === 'in' ? 'Sign in' : 'Create account'}</Button>
      </form>
      {msg && <p role="status" className={`onyx-msg ${msg.error ? 'error' : ''}`}>{msg.text}</p>}
      <div className="onyx-or"><span>or</span></div>
      <div className="grid gap-2">
        <Button type="button" className="onyx-google" onClick={() => void social('google')}><GoogleLogo />Continue with Google</Button>
        <Button type="button" variant="outline" className="onyx-ghost" onClick={() => void social('lovable')}><LovableMark />Continue with Lovable</Button>
        <Button type="button" variant="outline" className="onyx-ghost" disabled={busy} onClick={() => void bubble()}>Continue with Bubble</Button>
      </div>
    </section>
  </main>;
}
