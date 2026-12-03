import { act, renderHook, waitFor } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ execute: vi.fn(), upsert: vi.fn() }));
vi.mock('@/integrations/supabase/client', () => ({ supabase: { from: () => ({
  select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { voice: 'marin', visual_mode: 'edges', proactive: true, display_name: null }, error: null }) }) }),
  upsert: mocks.upsert,
}) } }));
import { useOnyxSettings } from '@/hooks/use-onyx-account';
it('actually executes the save request for the Southern male voice', async () => {
  mocks.upsert.mockReturnValue({ then: mocks.execute.mockImplementation((fn: (value: { error: null }) => void) => { fn({ error: null }); return Promise.resolve(); }) });
  const { result } = renderHook(() => useOnyxSettings('test-user'));
  await waitFor(() => expect(result.current.settings.voice).toBe('marin'));
  act(() => result.current.update({ voice: 'cinder' }));
  expect(mocks.upsert).toHaveBeenCalledWith(expect.objectContaining({ id: 'test-user', voice: 'cinder' }), { onConflict: 'id' });
  expect(mocks.execute).toHaveBeenCalledTimes(1);
  expect(result.current.settings.voice).toBe('cinder');
});