import { describe, expect, it } from 'vitest';
import { mediaEmbed } from '@/lib/workspace-rules';
describe('mediaEmbed', () => {
  it('spotify track', () => expect(mediaEmbed('https://open.spotify.com/track/abc123?si=x')?.src).toBe('https://open.spotify.com/embed/track/abc123'));
  it('apple music', () => expect(mediaEmbed('https://music.apple.com/us/album/x/123')?.src).toBe('https://embed.music.apple.com/us/album/x/123'));
  it('tidal', () => expect(mediaEmbed('https://tidal.com/browse/track/777')?.src).toBe('https://embed.tidal.com/tracks/777'));
  it('youtube', () => expect(mediaEmbed('https://www.youtube.com/watch?v=dQw4w9WgXcQ')?.provider).toBe('youtube'));
  it('rejects others', () => expect(mediaEmbed('https://evil.com/track/1')).toBeNull());
});
