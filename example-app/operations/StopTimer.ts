import { defineOperation } from '../../src/index.ts';

export const StopTimer = defineOperation({
  name: 'StopTimer',
  description: 'Stops a currently running timer.',
  input: null,
  output: null,
  group: 'Timer',
  stability: 'experimental',
  handler: async () => {},
});
