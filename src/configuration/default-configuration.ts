import type { OpkitConfiguration } from './configuration.ts';

export const defaultConfiguration: OpkitConfiguration = {
  printLogs: true,
  timeoutSeconds: 30,
  baseDomain: '',
  openApi: {},
  afterOperation: () => {
    /* empty */
  },
};

/**
 * The configuration to be used when library users invoke the provided test functions.
 */
export const testConfiguration: OpkitConfiguration = {
  ...defaultConfiguration,
  printLogs: false,
};
