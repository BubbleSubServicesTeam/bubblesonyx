import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { HandFrame } from '@/hooks/use-camera-gestures';
import type { LiveEvent } from '@/hooks/use-live-voice';

const callbacks = vi.hoisted(() => ({ frame: (_frame: HandFrame) => {}, event: (_event: LiveEvent) => {}, clear: () => {} }));
vi.mock('@/components/workspace/Orb', () => ({ Orb: () => null }));
vi.mock('@tanstack/react-start', () => ({ useServerFn: () => vi.fn() }));
vi.mock('@/lib/onyx-answer.functions', () => ({ askOnyx: vi.fn() }));
vi.mock('@/hooks/use-camera-gestures', async () => {
  const { useRef } = await import('react');
  return { useCameraGestures: (onFrame: (frame: HandFrame) => void, _snap: () => void, _armed: boolean, clear: () => void) => {
    callbacks.frame = onFrame;
    callbacks.clear = clear;
    return { videoRef: useRef(null), enabled: true, tracking: true, micReady: true, error: null, enable: vi.fn() };
  } };
});
vi.mock('@/hooks/use-live-voice', async () => {
  const { useRef } = await import('react');
  return { useLiveVoice: ({ onEvent }: { onEvent: (event: LiveEvent) => void }) => {
    callbacks.event = onEvent;
    return { status: 'idle', audioRef: useRef(null), start: vi.fn(), stop: vi.fn(), error: null, playbackBlocked: false };
  } };
});
vi.mock('@tanstack/react-router', async (orig) => ({ ...(await orig<typeof import('@tanstack/react-router')>()), useNavigate: () => vi.fn() }));
vi.mock('@/hooks/use-onyx-account', () => ({
  useSession: () => ({ ready: true, session: { user: { id: 'u1' } } }),
  useOnyxSettings: () => ({ settings: { display_name: null, voice: 'marin', visual_mode: 'orb', proactive: false }, update: vi.fn() }),
}));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { auth: { signOut: vi.fn() } } }));
import { Route } from '@/routes/index';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });
function setup() {
  const Component = Route.options.component;
  if (!Component) throw new Error('Workspace component missing');
  render(<Component />);
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ x: 0, y: 0, left: 0, top: 0, right: 900, bottom: 600, width: 900, height: 600, toJSON: () => ({}) });
  act(() => callbacks.event({ type: 'app.answer.cubes', cubes: [{ title: 'Gravity', summary: 'Mass attracts mass.', detail: 'Gravity bends spacetime.' }] }));
  const cube = screen.getByRole('article');
  Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: vi.fn(() => cube) });
  return cube;
}
function frame(points: HandFrame['points']) {
  act(() => callbacks.frame({ points, hands: points.map(() => []), x: points[0]?.x ?? 0.5, y: points[0]?.y ?? 0.5, pinch: points[0]?.pinch ?? false }));
}

describe('workspace finger grabbing', () => {
  it('moves with the second hand, survives reorder, then releases', () => {
    const cube = setup();
    const originalX = parseFloat(cube.style.left), originalY = parseFloat(cube.style.top);
    const left = { id: 'Left', x: 0.8, y: 0.5, pinch: false };
    frame([left, { id: 'Right', x: 0.1, y: 0.2, pinch: true }]);
    frame([{ id: 'Right', x: 0.2, y: 0.3, pinch: true }, left]);
    expect(parseFloat(cube.style.left)).toBe(originalX + 90); expect(parseFloat(cube.style.top)).toBe(originalY + 60);
    frame([{ id: 'Right', x: 0.2, y: 0.3, pinch: false }, left]);
    frame([{ id: 'Right', x: 0.4, y: 0.5, pinch: false }, left]);
    expect(parseFloat(cube.style.left)).toBe(originalX + 90);
  });
  it('grabs the resize handle instead of consuming its pinch as a button click', () => {
    const cube = setup();
    const originalWidth = parseFloat(cube.style.width);
    const handle = screen.getByRole('button', { name: 'Resize point' });
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: vi.fn(() => handle) });
    frame([{ id: 'Left', x: 0.3, y: 0.3, pinch: true }]);
    frame([{ id: 'Left', x: 0.4, y: 0.3, pinch: true }]);
    expect(parseFloat(cube.style.width)).toBe(originalWidth + 90);
  });
  it('opens a retrieved page with a pinch and clears it with a wave', () => {
    setup();
    act(() => callbacks.event({ type: 'app.answer.cubes', cubes: [{ title: 'NASA', summary: 'Artemis', detail: 'Moon missions', link: { label: 'NASA', url: 'https://www.nasa.gov/' }, page: { url: 'https://www.nasa.gov/', text: '# Artemis\nMoon missions' } }] }));
    const button = screen.getByRole('button', { name: 'View page' });
    Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: vi.fn(() => button) });
    frame([{ id: 'Right', x: 0.2, y: 0.2, pinch: true }]);
    expect(screen.getByRole('region', { name: 'Page: NASA' })).toBeTruthy();
    act(() => callbacks.clear());
    expect(screen.queryByRole('region', { name: 'Page: NASA' })).toBeNull();
    expect(screen.queryByRole('article')).toBeNull();
  });
});