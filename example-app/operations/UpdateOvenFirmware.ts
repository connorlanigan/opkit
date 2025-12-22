import z from 'zod/v4';
import { defineOperation } from '../../src/index.ts';
import { sleep } from '../utils/sleep.ts';
import { checkAuthentication } from '../utils/check-authentication.ts';

export const UpdateOvenFirmware = defineOperation({
  name: 'UpdateOvenFirmware',
  description:
    "Allows administrators to upload and install a new firmware update for the oven. Note: while the firmware is updating, the oven cannot be used. Completing the update takes about ten seconds.\n\nIn this demo API, the API key 'adminkey' needs to be used for this operation to succeed.",
  input: z.object({
    firmwareVersion: z.string().describe("The firmware's new version number."),
    firmwareFile: z.string().describe('The firmware in base64 format.'),
  }),
  output: z.object({
    updateStartTime: z.iso.datetime(),
    updateCompletionTime: z.iso.datetime(),
    status: z.enum(['Success', 'Failed']),
  }),
  requiresApiKey: true,
  timeoutSeconds: 300,
  badges: ['Downtime'],
  group: 'System',
  handler: async ({ firmwareVersion, firmwareFile }, metaParameter) => {
    checkAuthentication(metaParameter.apiKey, { requiresAdmin: true });

    // Simulate firmware update
    await sleep(10);

    return {
      updateStartTime: new Date().toISOString(),
      updateCompletionTime: new Date(
        new Date().getTime() + 5 * 60000
      ).toISOString(),
      status: 'Success' as const,
    };
  },
});
