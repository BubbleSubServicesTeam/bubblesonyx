import { cleanup, fireEvent, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSpaceTalk } from '@/hooks/use-space-talk';

afterEach(cleanup);
function setup(canStart = true, status = 'idle') {
  const start = vi.fn(), setMuted = vi.fn();
  renderHook(() => useSpaceTalk({ canStart, status, start, setMuted }));
  return { start, setMuted };
}
describe('hold Space to talk', () => {
  it('starts once on hold and mutes on release without ending the answer', () => {
    const { start, setMuted } = setup();
    fireEvent.keyDown(window, { code: 'Space' });
    fireEvent.keyDown(window, { code: 'Space', repeat: true });
    expect(start).toHaveBeenCalledTimes(1);
    expect(setMuted).toHaveBeenLastCalledWith(false);
    fireEvent.keyUp(window, { code: 'Space' });
    expect(setMuted).toHaveBeenLastCalledWith(true);
  });
  it('reuses the active conversation for subsequent holds', () => {
    const { start, setMuted } = setup(false, 'connected');
    fireEvent.keyDown(window, { code: 'Space' });
    fireEvent.keyUp(window, { code: 'Space' });
    fireEvent.keyDown(window, { code: 'Space' });
    expect(start).not.toHaveBeenCalled();
    expect(setMuted.mock.calls).toEqual([[false], [true], [false]]);
  });
  it('mutes even if released while connection is starting', () => {
    const { setMuted } = setup(false, 'connecting');
    fireEvent.keyDown(window, { code: 'Space' });
    fireEvent.keyUp(window, { code: 'Space' });
    expect(setMuted.mock.calls).toEqual([[false], [true]]);
  });
  it('mutes when window focus is lost', () => {
    const { setMuted } = setup();
    fireEvent.keyDown(window, { code: 'Space' });
    fireEvent.blur(window);
    expect(setMuted).toHaveBeenLastCalledWith(true);
  });
  it('does not intercept typing or focused buttons', () => {
    const { start, setMuted } = setup();
    const input = document.createElement('textarea'), button = document.createElement('button');
    document.body.append(input, button);
    fireEvent.keyDown(input, { code: 'Space' });
    fireEvent.keyDown(button, { code: 'Space' });
    expect(start).not.toHaveBeenCalled();
    expect(setMuted).not.toHaveBeenCalled();
    input.remove(); button.remove();
  });
  it('does not reopen a stopping call or start on unrelated keys', () => {
    const { start, setMuted } = setup(false, 'stopping');
    fireEvent.keyDown(window, { code: 'Space' });
    fireEvent.keyDown(window, { code: 'Enter' });
    expect(start).not.toHaveBeenCalled();
    expect(setMuted).not.toHaveBeenCalled();
  });
});