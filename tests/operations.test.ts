import test, { describe } from 'node:test';
import assert from 'node:assert';
import {
  defineOperation,
  type MetaParameter,
} from '../src/operations/operations.ts';
import { invokeOperation } from '../src/testing.ts';
import { PublicError, type ErrorInfo } from '../src/errors.ts';
import z from 'zod/v4';

describe('Operation Invocation - Success Cases', () => {
  test('invokes operation with valid input and schema validation', async () => {
    const operation = defineOperation({
      name: 'echoOp',
      description: 'Echoes input',
      input: z.object({ message: z.string() }),
      output: z.object({ echo: z.string() }),
      handler: async (input) => ({ echo: input.message }),
    });

    const result = await invokeOperation(operation, { message: 'hello' });

    assert.strictEqual(result.resultStatus, 'SUCCESS');

    assert.deepStrictEqual(result.result, { echo: 'hello' });

    assert.ok(result.requestId);
    assert.strictEqual(result.requestId.length, 10);
  });

  test('invokes operation without input schema', async () => {
    const operation = defineOperation({
      name: 'noInputOp',
      description: 'Operation without input schema',
      input: null,
      output: z.object({ value: z.number() }),
      handler: async () => ({ value: 42 }),
    });

    const result = await invokeOperation(operation, undefined);

    assert.strictEqual(result.resultStatus, 'SUCCESS');

    assert.deepStrictEqual(result.result, { value: 42 });
  });

  test('invokes operation without output schema', async () => {
    const operation = defineOperation({
      name: 'noOutputOp',
      description: 'Operation without output schema',
      input: z.object({ data: z.string() }),
      output: null,
      handler: async (input) => {
        // Handler can return anything, but result will be null
        return { processed: input.data };
      },
    });

    const result = await invokeOperation(operation, { data: 'test' });

    assert.strictEqual(result.resultStatus, 'SUCCESS');
    assert.strictEqual(result.result, null);
  });

  test('invokes operation without any schemas', async () => {
    const operation = defineOperation({
      name: 'noSchemaOp',
      description: 'Operation without schemas',
      input: null,
      output: null,
      handler: async () => ({ anything: 'goes' }),
    });

    const result = await invokeOperation(operation, undefined);

    assert.strictEqual(result.resultStatus, 'SUCCESS');
    assert.strictEqual(result.result, null);
  });

  test('passes metadata to handler', async () => {
    let capturedMeta: MetaParameter;

    const operation = defineOperation({
      name: 'metaOp',
      description: 'Captures metadata',
      input: null,
      output: null,
      handler: async (_input, meta) => {
        capturedMeta = meta;
        return null;
      },
    });

    const result = await invokeOperation(operation, undefined, 'test-api-key');

    assert.strictEqual(result.resultStatus, 'SUCCESS');
    assert.ok(capturedMeta!);
    assert.strictEqual(capturedMeta.apiKey, 'test-api-key');
    assert.ok(capturedMeta.requestId);
    assert.ok(capturedMeta.abortSignal instanceof AbortSignal);
  });
});

describe('Operation Invocation - Invalid Input Handling', () => {
  test('returns client error for invalid input', async () => {
    const operation = defineOperation({
      name: 'strictOp',
      description: 'Requires valid input',
      input: z.object({
        email: z.email(),
        age: z.number().min(0).max(120),
      }),
      output: z.object({ success: z.boolean() }),
      handler: async () => ({ success: true }),
    });

    const result = await invokeOperation(operation, {
      email: 'not-an-email',
      age: -5,
    });

    assert.strictEqual(result.resultStatus, 'ERROR');
    assert.strictEqual(result.result.type, 'client');
    assert.strictEqual(result.result.errorCode, 'InputValidationError');
    assert.strictEqual(result.result.humanReadableTitle, 'Validation error');
    assert.ok(result.result.humanReadableDescription);
    assert.ok(result.result.technicalDetails);
    assert.ok(result.requestId);
  });

  test('returns client error for missing required fields', async () => {
    const operation = defineOperation({
      name: 'requiredFieldsOp',
      description: 'Requires specific fields',
      input: z.object({
        name: z.string(),
        count: z.number(),
      }),
      output: z.object({ result: z.string() }),
      handler: async (input) => ({ result: `${input.name}: ${input.count}` }),
    });

    const result = await invokeOperation(operation, { name: 'test' } as any);

    assert.strictEqual(result.resultStatus, 'ERROR');
    assert.strictEqual(result.result.type, 'client');
    assert.strictEqual(result.result.errorCode, 'InputValidationError');
  });

  test('returns client error for wrong type', async () => {
    const operation = defineOperation({
      name: 'typeCheckOp',
      description: 'Type checking',
      input: z.object({ value: z.number() }),
      output: z.object({ doubled: z.number() }),
      handler: async (input) => ({ doubled: input.value * 2 }),
    });

    const result = await invokeOperation(operation, {
      value: 'not-a-number',
    } as any);

    assert.strictEqual(result.resultStatus, 'ERROR');
    assert.strictEqual(result.result.type, 'client');
    assert.strictEqual(result.result.errorCode, 'InputValidationError');
    assert.ok(result.result.technicalDetails);
  });

  test('handler is not invoked when input validation fails', async () => {
    let handlerCalled = false;

    const operation = defineOperation({
      name: 'noInvokeOp',
      description: 'Handler should not be called',
      input: z.object({ valid: z.literal(true) }),
      output: z.object({ result: z.string() }),
      handler: async () => {
        handlerCalled = true;
        return { result: 'should not happen' };
      },
    });

    const result = await invokeOperation(operation, { valid: false } as any);

    assert.strictEqual(result.resultStatus, 'ERROR');
    assert.strictEqual(handlerCalled, false);
  });
});

describe('Operation Invocation - PublicError Handling', () => {
  test('extracts PublicError info when thrown from handler', async () => {
    const errorInfo = {
      errorCode: 'CUSTOM_ERROR',
      humanReadableTitle: 'Custom Error',
      humanReadableDescription: 'Something went wrong',
      humanReadableRecommendation: 'Try again',
      technicalDetails: { detail: 'extra info' },
      type: 'client' as const,
    };

    const operation = defineOperation({
      name: 'publicErrorOp',
      description: 'Throws PublicError',
      input: null,
      output: null,
      handler: async () => {
        throw new PublicError(errorInfo);
      },
    });

    const result = await invokeOperation(operation, undefined);

    assert.strictEqual(result.resultStatus, 'ERROR');
    assert.deepStrictEqual(result.result, errorInfo);
    assert.ok(result.internalError instanceof PublicError);
    assert.ok(result.requestId);
  });

  test('handles PublicError with server error type', async () => {
    const errorInfo: ErrorInfo = {
      errorCode: 'DATABASE_ERROR',
      humanReadableTitle: 'Database Error',
      humanReadableDescription: 'Could not connect to database',
      humanReadableRecommendation: 'Try again later.',
      type: 'server' as const,
    };

    const operation = defineOperation({
      name: 'serverErrorOp',
      description: 'Throws server PublicError',
      input: null,
      output: null,
      handler: async () => {
        throw new PublicError(errorInfo);
      },
    });

    const result = await invokeOperation(operation, undefined);

    assert.strictEqual(result.resultStatus, 'ERROR');
    assert.strictEqual(result.result.type, 'server');
    assert.strictEqual(result.result.errorCode, 'DATABASE_ERROR');
    assert.deepStrictEqual(result.result, errorInfo);
  });

  test('preserves PublicError cause', async () => {
    const originalError = new Error('Original error');
    const errorInfo: ErrorInfo = {
      errorCode: 'WRAPPED_ERROR',
      humanReadableTitle: 'Wrapped Error',
      humanReadableDescription: 'An error occurred',
      humanReadableRecommendation: 'Try again later.',
      type: 'server' as const,
    };

    const operation = defineOperation({
      name: 'causeOp',
      description: 'Throws PublicError with cause',
      input: null,
      output: null,
      handler: async () => {
        throw new PublicError(errorInfo, originalError);
      },
    });

    const result = await invokeOperation(operation, undefined);

    assert.strictEqual(result.resultStatus, 'ERROR');
    assert.ok(result.internalError instanceof PublicError);
    if (result.internalError instanceof PublicError) {
      assert.strictEqual(result.internalError.cause, originalError);
    }
  });

  test('extracts all PublicError fields', async () => {
    const errorInfo = {
      errorCode: 'FULL_ERROR',
      humanReadableTitle: 'Full Error',
      humanReadableDescription: 'Complete error information',
      humanReadableRecommendation: 'Follow these steps',
      technicalDetails: {
        code: 500,
        details: 'Internal details',
        nested: { value: 42 },
      },
      type: 'client' as const,
    };

    const operation = defineOperation({
      name: 'fullErrorOp',
      description: 'Throws complete PublicError',
      input: null,
      output: null,
      handler: async () => {
        throw new PublicError(errorInfo);
      },
    });

    const result = await invokeOperation(operation, undefined);

    assert.strictEqual(result.resultStatus, 'ERROR');
    assert.strictEqual(result.result.errorCode, 'FULL_ERROR');
    assert.strictEqual(result.result.humanReadableTitle, 'Full Error');
    assert.strictEqual(
      result.result.humanReadableDescription,
      'Complete error information'
    );
    assert.strictEqual(
      result.result.humanReadableRecommendation,
      'Follow these steps'
    );
    assert.deepStrictEqual(
      result.result.technicalDetails,
      errorInfo.technicalDetails
    );
    assert.strictEqual(result.result.type, 'client');
  });
});

describe('Operation Invocation - Unexpected Error Handling', () => {
  test('sanitizes unexpected Error to generic server error', async () => {
    const operation = defineOperation({
      name: 'unexpectedErrorOp',
      description: 'Throws unexpected error',
      input: null,
      output: null,
      handler: async () => {
        throw new Error('Internal implementation detail');
      },
    });

    const result = await invokeOperation(operation, undefined);

    assert.strictEqual(result.resultStatus, 'ERROR');
    assert.strictEqual(result.result.type, 'server');
    assert.strictEqual(result.result.errorCode, 'InternalServerError');
    assert.strictEqual(
      result.result.humanReadableTitle,
      'Internal server error'
    );
    assert.ok(result.result.humanReadableDescription);
    assert.ok(result.result.humanReadableRecommendation);
    // Should not expose internal error message
    assert.ok(
      !Object.values(result.result).some(v => v.includes(
        'Internal implementation detail'
      ))
    );
    assert.ok(result.internalError instanceof Error);
  });

  test('sanitizes thrown string to generic server error', async () => {
    const operation = defineOperation({
      name: 'stringErrorOp',
      description: 'Throws string',
      input: null,
      output: null,
      handler: async () => {
        throw 'Something went wrong';
      },
    });

    const result = await invokeOperation(operation, undefined);

    assert.strictEqual(result.resultStatus, 'ERROR');
    assert.strictEqual(result.result.type, 'server');
    assert.strictEqual(result.result.errorCode, 'InternalServerError');
    // Should not expose the thrown string
    assert.ok(
       !Object.values(result.result).some(v => v.includes('Something went wrong'))
    );
    assert.strictEqual(result.internalError, 'Something went wrong');
  });

  test('sanitizes thrown object to generic server error', async () => {
    const operation = defineOperation({
      name: 'objectErrorOp',
      description: 'Throws object',
      input: null,
      output: null,
      handler: async () => {
        throw { code: 'CUSTOM', message: 'Secret details' };
      },
    });

    const result = await invokeOperation(operation, undefined);

    assert.strictEqual(result.resultStatus, 'ERROR');
    assert.strictEqual(result.result.type, 'server');
    assert.strictEqual(result.result.errorCode, 'InternalServerError');
    // Should not expose the thrown object details
    assert.ok(
       !Object.values(result.result).some(v => v.includes('Secret details'))
    );
    assert.deepStrictEqual(result.internalError, {
      code: 'CUSTOM',
      message: 'Secret details',
    });
  });

  test('preserves internal error for debugging', async () => {
    const internalError = new Error('Database connection failed');
    internalError.stack = 'Error: Database connection failed\n  at handler';

    const operation = defineOperation({
      name: 'debugOp',
      description: 'Preserves error for debugging',
      input: null,
      output: null,
      handler: async () => {
        throw internalError;
      },
    });

    const result = await invokeOperation(operation, undefined);

    assert.strictEqual(result.resultStatus, 'ERROR');
    assert.strictEqual(result.internalError, internalError);
    assert.ok(result.internalError instanceof Error);
    if (result.internalError instanceof Error) {
      assert.strictEqual(
        result.internalError.message,
        'Database connection failed'
      );
    }
  });

  test('handles output validation failure as server error', async () => {
    const operation = defineOperation({
      name: 'invalidOutputOp',
      description: 'Returns invalid output',
      input: null,
      output: z.object({ value: z.number() }),
      handler: async () => {
        // Handler intentionally returns wrong type
        return { value: 'not-a-number' } as any;
      },
    });

    const result = await invokeOperation(operation, undefined);

    assert.strictEqual(result.resultStatus, 'ERROR');
    assert.strictEqual(result.result.type, 'server');
    assert.strictEqual(result.result.errorCode, 'InternalServerError');
    assert.strictEqual(
      result.result.humanReadableTitle,
      'Internal server error'
    );
    // Output validation errors should not expose internal details
    assert.ok(!result.result.technicalDetails);
  });
});
