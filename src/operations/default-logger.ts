import { green, yellow, red, bold, italic } from 'kleur/colors';
import type {
  OperationResultStatus,
  AfterOperationInfo,
} from '../configuration/configuration.ts';
import { getErrorName } from '../utils/get-error-name.ts';

const resultLabelMapping: Record<OperationResultStatus, string> = {
  SUCCESS: green('[SUCCESS]     '),
  CLIENT_ERROR: yellow('[CLIENT ERROR]'),
  SERVER_ERROR: red('[SERVER ERROR]'),
};

export function defaultLogger(info: AfterOperationInfo) {
  const logger = info.resultStatus === 'SUCCESS' ? console.log : console.error;

  const errorName = info.errorCode ?? getErrorName(info.internalError);

  logger(
    ...[
      info.startTime,
      '-',
      info.requestId,
      resultLabelMapping[info.resultStatus],
      bold(info.operationName),
      '-',
      italic(`${info.durationMilliseconds.toFixed(0)}ms`),
      errorName
        ? info.resultStatus === 'CLIENT_ERROR'
          ? yellow(errorName)
          : red(errorName)
        : undefined,
    ].filter(Boolean)
  );
}
