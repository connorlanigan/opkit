import z from 'zod/v4';
import { defineOperation } from '../../src/index.ts';
import { PublicError } from '../../src/errors.ts';
import { checkAuthentication } from '../utils/check-authentication.ts';

export const PreheatOven = defineOperation({
  name: 'PreheatOven',
  description: 'This operation starts preheating the pizza oven.',
  input: z.object({
    targetTemperature: z
      .number()
      .describe('The desired temperature at the end of preheating.'),
    unit: z.enum(['celsius', 'fahrenheit']),
  }),
  output: z.object({
    estimatedPreheatDoneTime: z.iso.datetime(),
  }),
  group: 'Baking',
  requiresApiKey: true,
  handler: async function ({ targetTemperature, unit }, metaParameter) {
    checkAuthentication(metaParameter.apiKey);

    if (targetTemperature > 350 || targetTemperature < 50) {
      throw new PublicError({
        type: 'client',
        errorCode: 'TemperatureOutOfRange',
        humanReadableTitle: 'Requested temperature outside of supported range',
        humanReadableDescription:
          'The requested temperature is outside of the temperature range supported by this oven. This oven supports temperatures between 50 and 350 degrees.',
        humanReadableRecommendation:
          'Try again with a temperature inside the supported range.',
      });
    }

    return {
      estimatedPreheatDoneTime: new Date('2025-11-12T01:23:45Z').toISOString(),
    };
  },
});
