import test, { describe } from 'node:test';
import assert from 'node:assert';
import { PublicError, type ErrorInfo } from '../src/errors.ts';
import { opkit } from '../src/opkit.ts';
import { defineOperation } from '../src/operations/operations.ts';
import z from 'zod/v4';

describe('PublicError Construction', () => {
  test('creates PublicError with error info', () => {
    const errorInfo: ErrorInfo = {
      errorCode: 'TEST_ERROR',
      humanReadableTitle: 'Test Error',
      humanReadableDescription: 'This is a test error',
      humanReadableRecommendation: 'Try again',
      type: 'client',
    };

    const error = new PublicError(errorInfo);

    assert.ok(error instanceof PublicError);
    assert.ok(error instanceof Error);
    assert.deepStrictEqual(error.info, errorInfo);
    assert.strictEqual(error.cause, undefined);
  });

  test('creates PublicError with error info and cause', () => {
    const originalError = new Error('Original error');
    const errorInfo: ErrorInfo = {
      errorCode: 'WRAPPED_ERROR',
      humanReadableTitle: 'Wrapped Error',
      humanReadableDescription: 'An error occurred',
      humanReadableRecommendation: 'Check the logs',
      type: 'server',
    };

    const error = new PublicError(errorInfo, originalError);

    assert.ok(error instanceof PublicError);
    assert.deepStrictEqual(error.info, errorInfo);
    assert.strictEqual(error.cause, originalError);
  });

  test('stores all error info fields correctly', () => {
    const errorInfo: ErrorInfo = {
      errorCode: 'FULL_ERROR',
      humanReadableTitle: 'Full Error',
      humanReadableDescription: 'Complete error information',
      humanReadableRecommendation: 'Follow these steps',
      technicalDetails: {
        code: 500,
        details: 'Internal details',
        nested: { value: 42 },
      },
      type: 'server',
    };

    const error = new PublicError(errorInfo);

    assert.strictEqual(error.info.errorCode, 'FULL_ERROR');
    assert.strictEqual(error.info.humanReadableTitle, 'Full Error');
    assert.strictEqual(
      error.info.humanReadableDescription,
      'Complete error information'
    );
    assert.strictEqual(
      error.info.humanReadableRecommendation,
      'Follow these steps'
    );
    assert.deepStrictEqual(error.info.technicalDetails, {
      code: 500,
      details: 'Internal details',
      nested: { value: 42 },
    });
    assert.strictEqual(error.info.type, 'server');
  });

  test('creates PublicError with client error type', () => {
    const errorInfo: ErrorInfo = {
      errorCode: 'CLIENT_ERROR',
      humanReadableTitle: 'Client Error',
      humanReadableDescription: 'Invalid request',
      humanReadableRecommendation: 'Fix the request',
      type: 'client',
    };

    const error = new PublicError(errorInfo);

    assert.strictEqual(error.info.type, 'client');
  });

  test('creates PublicError with server error type', () => {
    const errorInfo: ErrorInfo = {
      errorCode: 'SERVER_ERROR',
      humanReadableTitle: 'Server Error',
      humanReadableDescription: 'Internal error',
      humanReadableRecommendation: 'Try again later',
      type: 'server',
    };

    const error = new PublicError(errorInfo);

    assert.strictEqual(error.info.type, 'server');
  });

  test('creates PublicError without technical details', () => {
    const errorInfo: ErrorInfo = {
      errorCode: 'SIMPLE_ERROR',
      humanReadableTitle: 'Simple Error',
      humanReadableDescription: 'A simple error',
      humanReadableRecommendation: 'Try again',
      type: 'client',
    };

    const error = new PublicError(errorInfo);

    assert.strictEqual(error.info.technicalDetails, undefined);
  });

  test('preserves cause as any type', () => {
    const stringCause = 'String error';
    const errorInfo: ErrorInfo = {
      errorCode: 'STRING_CAUSE',
      humanReadableTitle: 'String Cause',
      humanReadableDescription: 'Error with string cause',
      humanReadableRecommendation: 'Try again',
      type: 'server',
    };

    const error = new PublicError(errorInfo, stringCause);

    assert.strictEqual(error.cause, stringCause);
  });

  test('preserves cause as object', () => {
    const objectCause = { code: 'CUSTOM', message: 'Custom error' };
    const errorInfo: ErrorInfo = {
      errorCode: 'OBJECT_CAUSE',
      humanReadableTitle: 'Object Cause',
      humanReadableDescription: 'Error with object cause',
      humanReadableRecommendation: 'Try again',
      type: 'server',
    };

    const error = new PublicError(errorInfo, objectCause);

    assert.deepStrictEqual(error.cause, objectCause);
  });
});

describe('HTTP Status Codes', () => {
  test('client error returns 400 status code', async () => {

    const clientErrorOp = defineOperation({
      name: 'clientError',
      description: 'Throws client error',
      input: null,
      output: null,
      handler: async () => {
        throw new PublicError({
          errorCode: 'CLIENT_ERROR',
          humanReadableTitle: 'Client Error',
          humanReadableDescription: 'Invalid request',
          humanReadableRecommendation: 'Fix the request',
          type: 'client',
        });
      },
    });

    const app = opkit([clientErrorOp]);

    const res = await app.request('/clientError', {
      method: 'POST',
      body: JSON.stringify({}),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.strictEqual(res.status, 400);

    const body = (await res.json()) as ErrorInfo;
    assert.strictEqual(body.type, 'client');
    assert.strictEqual(body.errorCode, 'CLIENT_ERROR');
  });

  test('server error returns 500 status code', async () => {
    const serverErrorOp = defineOperation({
      name: 'serverError',
      description: 'Throws server error',
      input: null,
      output: null,
      handler: async () => {
        throw new PublicError({
          errorCode: 'SERVER_ERROR',
          humanReadableTitle: 'Server Error',
          humanReadableDescription: 'Internal error',
          humanReadableRecommendation: 'Try again later',
          type: 'server',
        });
      },
    });

    const app = opkit([serverErrorOp]);

    const res = await app.request('/serverError', {
      method: 'POST',
      body: JSON.stringify({}),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.strictEqual(res.status, 500);

    const body = (await res.json()) as ErrorInfo;
    assert.strictEqual(body.type, 'server');
    assert.strictEqual(body.errorCode, 'SERVER_ERROR');
  });

  test('validation error returns 400 status code', async () => {

    const validationOp = defineOperation({
      name: 'validate',
      description: 'Validates input',
      input: z.object({ email: z.email() }),
      output: z.object({ valid: z.boolean() }),
      handler: async () => ({ valid: true }),
    });

    const app = opkit([validationOp]);

    const res = await app.request('/validate', {
      method: 'POST',
      body: JSON.stringify({ email: 'not-an-email' }),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.strictEqual(res.status, 400);

    const body = (await res.json()) as ErrorInfo;
    assert.strictEqual(body.type, 'client');
    assert.strictEqual(body.errorCode, 'InputValidationError');
  });

  test('unexpected error returns 500 status code', async () => {

    const unexpectedErrorOp = defineOperation({
      name: 'unexpected',
      description: 'Throws unexpected error',
      input: null,
      output: null,
      handler: async () => {
        throw new Error('Unexpected error');
      },
    });

    const app = opkit([unexpectedErrorOp]);

    const res = await app.request('/unexpected', {
      method: 'POST',
      body: JSON.stringify({}),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.strictEqual(res.status, 500);

    const body = (await res.json()) as ErrorInfo;
    assert.strictEqual(body.type, 'server');
    assert.strictEqual(body.errorCode, 'InternalServerError');
  });

  test('multiple client errors all return 400', async () => {

    const error1Op = defineOperation({
      name: 'error1',
      description: 'First client error',
      input: null,
      output: null,
      handler: async () => {
        throw new PublicError({
          errorCode: 'ERROR_1',
          humanReadableTitle: 'Error 1',
          humanReadableDescription: 'First error',
          humanReadableRecommendation: 'Fix it',
          type: 'client',
        });
      },
    });

    const error2Op = defineOperation({
      name: 'error2',
      description: 'Second client error',
      input: null,
      output: null,
      handler: async () => {
        throw new PublicError({
          errorCode: 'ERROR_2',
          humanReadableTitle: 'Error 2',
          humanReadableDescription: 'Second error',
          humanReadableRecommendation: 'Fix it',
          type: 'client',
        });
      },
    });

    const app = opkit([error1Op, error2Op]);

    const res1 = await app.request('/error1', {
      method: 'POST',
      body: JSON.stringify({}),
      headers: { 'Content-Type': 'application/json' },
    });

    const res2 = await app.request('/error2', {
      method: 'POST',
      body: JSON.stringify({}),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.strictEqual(res1.status, 400);
    assert.strictEqual(res2.status, 400);
  });

  test('multiple server errors all return 500', async () => {

    const error1Op = defineOperation({
      name: 'serverError1',
      description: 'First server error',
      input: null,
      output: null,
      handler: async () => {
        throw new PublicError({
          errorCode: 'SERVER_ERROR_1',
          humanReadableTitle: 'Server Error 1',
          humanReadableDescription: 'First server error',
          humanReadableRecommendation: 'Try again',
          type: 'server',
        });
      },
    });

    const error2Op = defineOperation({
      name: 'serverError2',
      description: 'Second server error',
      input: null,
      output: null,
      handler: async () => {
        throw new PublicError({
          errorCode: 'SERVER_ERROR_2',
          humanReadableTitle: 'Server Error 2',
          humanReadableDescription: 'Second server error',
          humanReadableRecommendation: 'Try again',
          type: 'server',
        });
      },
    });

    const app = opkit([error1Op, error2Op]);

    const res1 = await app.request('/serverError1', {
      method: 'POST',
      body: JSON.stringify({}),
      headers: { 'Content-Type': 'application/json' },
    });

    const res2 = await app.request('/serverError2', {
      method: 'POST',
      body: JSON.stringify({}),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.strictEqual(res1.status, 500);
    assert.strictEqual(res2.status, 500);
  });
});
