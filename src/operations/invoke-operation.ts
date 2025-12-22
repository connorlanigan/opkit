import {
  type AfterOperationInfo,
  type OpkitConfiguration,
} from '../configuration/configuration.ts';
import type { MetaParameter, OpkitOperation } from './operations.ts';
import { customAlphabet } from 'nanoid';
import { PublicError, type ErrorInfo } from '../errors.ts';
import { withAbortSignal } from '../utils/with-abort-signal.ts';
import { defaultLogger } from './default-logger.ts';

const requestIdGenerator = customAlphabet(
  '0123456789abcdefghijklmnopqrstuvwxyz'
);

export type OperationResult<Output> = SuccessResult<Output> | ErrorResult;

interface BaseResult {
  requestId: string;
}

interface SuccessResult<Output> extends BaseResult {
  resultStatus: 'SUCCESS';
  result: Output;
}

interface ErrorResult extends BaseResult {
  resultStatus: 'ERROR';
  result: ErrorInfo;
  internalError?: unknown;
}

/**
 * This function invokes an operation. It also calls the `afterOperation` hook.
 * It does not perform any HTTP interactions.
 */
export async function invokeOperation<Input, Output>(
  operation: OpkitOperation<Input, Output>,
  payload: NoInfer<Input>,
  apiKey: string | undefined,
  configuration: OpkitConfiguration,
  requestType: AfterOperationInfo['requestType']
): Promise<OperationResult<NoInfer<Output>>> {
  const requestStart = new Date();

  const before = performance.now();

  const result = await doInvoke(operation, payload, apiKey, configuration);

  const after = performance.now();

  const resultStatus: AfterOperationInfo['resultStatus'] =
    result.resultStatus === 'ERROR'
      ? result.result.type === 'client'
        ? 'CLIENT_ERROR'
        : 'SERVER_ERROR'
      : 'SUCCESS';

  const afterOperationInfo: AfterOperationInfo = {
    durationMilliseconds: after - before,
    operationName: operation.name,
    requestId: result.requestId,
    resultStatus,
    startTime: requestStart,
    ...(result.resultStatus !== 'SUCCESS'
      ? {
          errorCode:
            result.internalError instanceof PublicError
              ? result.internalError.info.errorCode
              : undefined,
          internalError: result.internalError,
        }
      : undefined),
    requestType,
  };

  if (configuration.printLogs) {
    defaultLogger(afterOperationInfo);
  }

  configuration.afterOperation(afterOperationInfo);

  return result;
}

/**
 * This function turns an operation and payload into the operation's result.
 */
async function doInvoke<Input, Output>(
  operation: OpkitOperation<Input, Output>,
  payload: NoInfer<Input>,
  apiKey: string | undefined,
  configuration: Pick<OpkitConfiguration, 'timeoutSeconds' | 'afterOperation'>
): Promise<OperationResult<NoInfer<Output>>> {
  const requestId = requestIdGenerator(10);

  try {
    const inputSchema = operation.input?.['~standard'];
    const outputSchema = operation.output?.['~standard'];

    let parameters: Input | undefined = undefined;

    if (inputSchema) {
      const input = await inputSchema.validate(payload);

      if (input.issues) {
        return {
          resultStatus: 'ERROR',
          result: {
            errorCode: 'InputValidationError',
            humanReadableTitle: 'Validation error',
            humanReadableDescription:
              'The request to the server could not be completed because the request has an invalid format.',
            humanReadableRecommendation:
              "Contact the application's developer for help.",
            technicalDetails: input.issues,
            type: 'client',
          },
          requestId,
        };
      }
      parameters = input.value;
    }

    const metaParameter: MetaParameter = {
      apiKey,
      requestId,
      abortSignal: AbortSignal.timeout(
        (operation.timeoutSeconds ?? configuration.timeoutSeconds) * 1000
      ),
    };

    const result = await withAbortSignal(
      metaParameter.abortSignal,
      async () => await operation.handler(parameters as Input, metaParameter)
    );

    if (outputSchema) {
      const output = await outputSchema.validate(result);

      if (output.issues) {
        return {
          resultStatus: 'ERROR',
          result: {
            errorCode: 'InternalServerError',
            humanReadableTitle: 'Internal server error',
            humanReadableDescription:
              'The request to the server could not be completed because the server encountered an internal error.',
            humanReadableRecommendation: 'Try again later.',
            type: 'server',
          },
          requestId,
        };
      }

      return {
        resultStatus: 'SUCCESS',
        result: output.value,
        requestId,
      };
    } else {
      return {
        resultStatus: 'SUCCESS',
        result: null as Output,
        requestId,
      };
    }
  } catch (e) {
    if (e instanceof PublicError) {
      return {
        resultStatus: 'ERROR',
        result: e.info,
        requestId,
        internalError: e,
      };
    }

    return {
      resultStatus: 'ERROR',
      result: {
        errorCode: 'InternalServerError',
        humanReadableTitle: 'Internal server error',
        humanReadableDescription:
          'The request to the server could not be completed because the server encountered an internal error.',
        humanReadableRecommendation: 'Try again later.',
        type: 'server',
      },
      requestId,
      internalError: e,
    };
  }
}
