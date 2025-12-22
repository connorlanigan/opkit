import z from 'zod/v4';
import { defineOperation } from '../../src/index.ts';
import { checkAuthentication } from '../utils/check-authentication.ts';

export const StartBakePizza = defineOperation({
  name: 'StartBakePizza',
  description:
    'Initiates the pizza baking process with the specified pizza size and crust type.',
  input: z.object({
    pizzaSize: z.enum(['small', 'medium', 'large']),
    crustType: z.enum(['thin', 'thick']),
  }),
  output: z.object({
    bakingStartTime: z.iso.datetime(),
    estimatedBakeTimeSeconds: z.number(),
    orderId: z.string(),
  }),
  requiresApiKey: true,
  group: 'Baking',
  handler: async ({ pizzaSize, crustType }, metaParameter) => {
    checkAuthentication(metaParameter.apiKey);

    const estimatedBakeTimeSeconds =
      pizzaSize === 'small' ? 30 : pizzaSize === 'medium' ? 45 : 60;

    return {
      bakingStartTime: new Date().toISOString(),
      estimatedBakeTimeSeconds,
      orderId: crypto.randomUUID(),
    };
  },
});
