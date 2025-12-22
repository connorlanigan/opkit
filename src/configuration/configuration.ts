import type { OpenAPI } from '@fosfad/openapi-typescript-definitions/3.1.0.ts';

export interface OpkitConfiguration {
  printLogs: boolean;
  timeoutSeconds: number;
  baseDomain: string;
  openApi: Partial<Pick<OpenAPI, 'info' | 'externalDocs'>>;
  afterOperation: (info: AfterOperationInfo) => void;
}

export interface AfterOperationInfo {
  requestId: string;
  operationName: string;
  startTime: Date;
  durationMilliseconds: number;
  resultStatus: OperationResultStatus;
  errorCode?: string | undefined;
  internalError?: unknown;
  requestType: 'http' | 'mcp';
}

export type OperationResultStatus = 'SUCCESS' | 'CLIENT_ERROR' | 'SERVER_ERROR';
