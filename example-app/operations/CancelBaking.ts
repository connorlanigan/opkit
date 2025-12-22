import z from 'zod/v4';
import { defineOperation } from '../../src/index.ts';

export const CancelBaking = defineOperation({
  name: 'CancelBaking',
  description: 'Cancels an ongoing pizza baking process.',
  input: z.object({
    orderId: z
      .string()
      .describe('The ID previously returned by a call to StartBakePizza.'),
  }),
  output: z.object({
    cancelTime: z.iso.datetime(),
    cancellationStatus: z.enum(['Success', 'Failed']),
  }),
  deprecated: true,
  group: 'Baking',
  handler: async ({ orderId }) => {
    return {
      cancelTime: new Date().toISOString(),
      cancellationStatus: 'Success' as const,
    };
  },
});
