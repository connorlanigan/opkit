import type { OpkitConfiguration } from './configuration/configuration.ts';
import type { OpkitOperation } from './operations/operations.ts';
import { toMerged } from 'es-toolkit/object';
import { testConfiguration } from './configuration/default-configuration.ts';
import {
  invokeOperation as internalInvokeOperation,
  type OperationResult,
} from './operations/invoke-operation.ts';

/**
 * Invokes an Opkit operation. The operation is run the same way as it would
 * be run by Opkit in production, except that Opkit will not produce console logs.
 *
 * @param operation The operation to invoke
 * @param payload The client's payload to pass into the operation
 * @param apiKey The client's API key
 * @param userConfiguration The Opkit configuration
 * @returns the result of the operation
 */
export async function invokeOperation<Input, Output>(
  operation: OpkitOperation<Input, Output>,
  payload: NoInfer<Input>,
  apiKey: string | undefined,
  configuration: Partial<OpkitConfiguration> = {}
): Promise<OperationResult<Output>> {
  return internalInvokeOperation(
    operation,
    payload,
    apiKey,
    toMerged(testConfiguration, configuration),
    'http'
  );
}
