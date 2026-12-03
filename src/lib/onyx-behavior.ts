export function quietAfterSpeech(text: string, previous: boolean): boolean {
  if (/\b(keep quiet|stay quiet|be quiet|stop talking|stop speaking|don't speak|do not speak|shut up)\b/i.test(text)) return true;
  if (/\b(you can (talk|speak)|start (talking|speaking)|resume (talking|speaking)|onyx[, ]+(?:answer|tell|what|how|can|please))\b/i.test(text)) return false;
  return previous;
}

/** Use a real deadline, never count render ticks as elapsed seconds. */
export function secondsRemaining(deadline: number, now: number): number {
  return Math.max(0, Math.ceil((deadline - now) / 1000));
}

export type AmbientSound = 'rain' | 'ocean' | 'wind';
export function soundFromSpeech(text: string): AmbientSound | null {
  if (!/\b(play|hear|listen|sound|noise)\b/i.test(text)) return null;
  if (/\brain\b/i.test(text)) return 'rain';
  if (/\b(ocean|waves|sea)\b/i.test(text)) return 'ocean';
  if (/\bwind\b/i.test(text)) return 'wind';
  return null;
}