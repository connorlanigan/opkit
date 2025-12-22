import z from 'zod/v4';
import { defineOperation } from '../../src/index.ts';

export const GetOvenStatus = defineOperation({
  name: 'GetOvenStatus',
  description:
    'Fetches the current status of the oven (whether it’s preheating, baking, etc.).',
  input: null,
  output: z.object({
    ovenStatus: z.enum(['Idle', 'Preheating', 'Baking', 'Error']),
    currentTemperature: z.number(),
  }),
  requiresApiKey: false,
  group: 'Status',
  badges: ['Stable'],
  handler: async () => {
    return {
      ovenStatus: 'Baking' as const,
      currentTemperature: 375,
    };
  },
});
