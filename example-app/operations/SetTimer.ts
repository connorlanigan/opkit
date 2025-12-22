import z from 'zod/v4';
import { defineOperation } from '../../src/index.ts';

export const SetTimer = defineOperation({
  name: 'SetTimer',
  description:
    'Sets a countdown timer for the pizza to be baked at a specific duration.',
  input: z.object({
    timerDurationSeconds: z.number().min(1).max(60),
  }),
  output: z.object({
    timerSetTime: z.iso.datetime(),
    timerEndTime: z.iso.datetime(),
  }),
  group: 'Timer',
  stability: 'experimental',
  handler: async ({ timerDurationSeconds }) => {
    const now = new Date();
    const timerEndTime = new Date(now.getTime() + timerDurationSeconds * 1000);

    return {
      timerSetTime: now.toISOString(),
      timerEndTime: timerEndTime.toISOString(),
    };
  },
});
