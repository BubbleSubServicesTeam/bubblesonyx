import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { answerQuestion, getLiveConfig } from './live-relay.server';
import type { AnswerCube } from './workspace-rules';

export const askOnyx = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ text: z.string().trim().min(1).max(2000) }))
  .handler(async ({ data }) => {
    const id = crypto.randomUUID(); let cubes: AnswerCube[] = [];
    const speech = await answerQuestion([{ role: 'user', content: data.text }], getLiveConfig(),
      { runID: id, sessionID: 'typed', delegationID: id }, new AbortController().signal,
      () => {}, plan => { cubes = plan; });
    return { speech, cubes };
  });