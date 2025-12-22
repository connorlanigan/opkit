import type { Schema } from '@fosfad/openapi-typescript-definitions/3.1.0.js';

export interface ErrorInfo {
  errorCode: string;
  humanReadableTitle: string;
  humanReadableDescription: string;
  humanReadableRecommendation: string;
  type: 'client' | 'server';
  technicalDetails?: unknown;
}

export const errorInfoJsonSchema = {
  $schema: 'https://json-schema.org/draft/2020-12/schema',
  type: 'object',
  properties: {
    errorCode: {
      description: 'A unique identifier for the type of error',
      type: 'string',
    },
    humanReadableTitle: {
      description: 'A brief, human-readable title for the error',
      type: 'string',
    },
    humanReadableDescription: {
      description: 'A detailed description of what went wrong',
      type: 'string',
    },
    humanReadableRecommendation: {
      description: 'Suggested actions to resolve the error',
      type: 'string',
    },
    technicalDetails: {
      description: 'Additional technical information about the error',
      type: 'object',
    },
    type: {
      description: 'Whether the error was caused by the client or the server.',
      type: 'string',
      enum: ['client', 'server'],
    },
  },
  required: [
    'errorCode',
    'humanReadableTitle',
    'humanReadableDescription',
    'humanReadableRecommendation',
    'type',
  ],
  additionalProperties: false,
} satisfies Schema;

/**
 * Represents an error that is publicly exposed to the HTTP client.
 * The client will see all details provided in the `info` parameter.
 */
export class PublicError extends Error {
  info: ErrorInfo;
  cause?: unknown;

  constructor(info: ErrorInfo, cause?: unknown) {
    super();
    this.info = info;
    this.cause = cause;
  }
}
