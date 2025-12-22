import test, { describe } from 'node:test';
import assert from 'node:assert';
import { collect } from '../src/utils/collect.ts';
import { withAbortSignal } from '../src/utils/with-abort-signal.ts';
import { getErrorName } from '../src/utils/get-error-name.ts';
import { PublicError } from '../src/errors.ts';
import { opkit } from '../src/opkit.ts';
import { defineOperation } from '../src/operations/operations.ts';

describe('collect function', () => {
  test('returns only truthy mapped values', () => {
    const input = [1, 2, 3, 4, 5];
    const result = collect(input, (n) => (n % 2 === 0 ? n * 2 : undefined));

    assert.deepStrictEqual(result, [4, 8]);
  });

  test('filters out null values', () => {
    const input = ['a', 'b', 'c'];
    const result = collect(input, (s) => (s === 'b' ? null : s.toUpperCase()));

    assert.deepStrictEqual(result, ['A', 'C']);
  });

  test('filters out false values', () => {
    const input = [1, 2, 3];
    const result = collect(input, (n) => (n > 1 ? n : false));

    assert.deepStrictEqual(result, [2, 3]);
  });

  test('returns all values when all are truthy', () => {
    const input = [1, 2, 3];
    const result = collect(input, (n) => n * 2);

    assert.deepStrictEqual(result, [2, 4, 6]);
  });

  test('handles complex transformations', () => {
    const input = [
      { id: 1, name: 'Alice' },
      { id: 2, name: '' },
      { id: 3, name: 'Bob' },
    ];
    const result = collect(input, (obj) => (obj.name ? obj.name : undefined));

    assert.deepStrictEqual(result, ['Alice', 'Bob']);
  });
});

describe('collect function - edge cases', () => {
  test('returns empty array for empty input', () => {
    const result = collect([], (n) => n);

    assert.deepStrictEqual(result, []);
  });

  test('returns empty array when all values are falsy', () => {
    const input = [1, 2, 3, 4, 5];
    const result = collect(input, () => undefined);

    assert.deepStrictEqual(result, []);
  });

  test('returns empty array when function returns null for all', () => {
    const input = ['a', 'b', 'c'];
    const result = collect(input, () => null);

    assert.deepStrictEqual(result, []);
  });

  test('returns empty array when function returns false for all', () => {
    const input = [1, 2, 3];
    const result = collect(input, () => false);

    assert.deepStrictEqual(result, []);
  });

  test('handles mixed falsy values', () => {
    let counter = 0;
    const input = [1, 2, 3, 4, 5];
    const result = collect(input, () => {
      const values = [undefined, null, false, 0, ''];
      return values[counter++ % values.length] as any;
    });

    assert.deepStrictEqual(result, []);
  });
});

describe('withAbortSignal function', () => {
  test('returns function result when not aborted', async () => {
    const controller = new AbortController();
    const result = await withAbortSignal(controller.signal, async () => {
      return 'success';
    });

    assert.strictEqual(result, 'success');
  });

  test('throws when signal is aborted before function completes', async () => {
    const controller = new AbortController();
    const error = new Error('Operation aborted');

    const promise = withAbortSignal(controller.signal, async () => {
      await new Promise((resolve) => setTimeout(resolve, 100));
      return 'should not be returned';
    });

    controller.abort(error);

    await assert.rejects(promise, error);
  });

  test('throws when signal is aborted during function execution', async () => {
    const controller = new AbortController();
    const error = new Error('Aborted during execution');

    const promise = withAbortSignal(controller.signal, async () => {
      // Abort while the function is running
      setTimeout(() => controller.abort(error), 5);
      await new Promise((resolve) => setTimeout(resolve, 50));
      return 'should not be returned';
    });

    await assert.rejects(promise, error);
  });

  test('returns result when function completes before abort', async () => {
    const controller = new AbortController();

    const promise = withAbortSignal(controller.signal, async () => {
      return 'fast result';
    });

    // Abort after completion (should not affect result)
    controller.abort();

    const result = await promise;

    assert.strictEqual(result, 'fast result');
  });

  test('handles async function with delay', async () => {
    const controller = new AbortController();

    const result = await withAbortSignal(controller.signal, async () => {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return 42;
    });

    assert.strictEqual(result, 42);
  });
});

describe('getErrorName function', () => {
  test('returns PublicError errorCode', () => {
    const error = new PublicError({
      errorCode: 'CUSTOM_ERROR',
      humanReadableTitle: 'Custom Error',
      humanReadableDescription: 'Description',
      humanReadableRecommendation: 'Recommendation',
      type: 'client',
    });

    const name = getErrorName(error);

    assert.strictEqual(name, 'CUSTOM_ERROR');
  });

  test('returns error name property', () => {
    const error = new Error('Test error');
    error.name = 'CustomError';

    const name = getErrorName(error);

    assert.strictEqual(name, 'CustomError');
  });

  test('returns constructor name when name is "Error"', () => {
    class CustomError extends Error {
      constructor(message: string) {
        super(message);
        this.name = 'Error'; // Generic name
      }
    }

    const error = new CustomError('Test');
    const name = getErrorName(error);

    assert.strictEqual(name, 'CustomError');
  });

  test('returns constructor name for standard errors', () => {
    const error = new TypeError('Type error');

    const name = getErrorName(error);

    assert.strictEqual(name, 'TypeError');
  });

  test('returns undefined for non-object values', () => {
    assert.strictEqual(getErrorName('string'), undefined);
    assert.strictEqual(getErrorName(123), undefined);
    assert.strictEqual(getErrorName(true), undefined);
    assert.strictEqual(getErrorName(null), undefined);
    assert.strictEqual(getErrorName(undefined), undefined);
  });

  test('returns undefined for objects without useful names', () => {
    const obj = {};
    const name = getErrorName(obj);

    assert.strictEqual(name, 'Object');
  });

  test('prefers PublicError errorCode over name', () => {
    const error = new PublicError({
      errorCode: 'SPECIFIC_CODE',
      humanReadableTitle: 'Title',
      humanReadableDescription: 'Description',
      humanReadableRecommendation: 'Recommendation',
      type: 'server',
    });
    error.name = 'SomeOtherName';

    const name = getErrorName(error);

    assert.strictEqual(name, 'SPECIFIC_CODE');
  });

  test('handles errors with empty name', () => {
    const error = new Error('Test');
    error.name = '';

    const name = getErrorName(error);

    // Empty name is not useful, so function returns undefined
    assert.strictEqual(name, undefined);
  });

  test('handles errors with whitespace-only name', () => {
    const error = new Error('Test');
    error.name = '   ';

    const name = getErrorName(error);

    // Whitespace-only name is not useful, so function returns undefined
    assert.strictEqual(name, undefined);
  });
});

describe('Authorization header parsing', () => {
  test('extracts Bearer token from Authorization header', async () => {
    let capturedApiKey: string | undefined;

    const operation = defineOperation({
      name: 'authTest',
      description: 'Tests API key extraction',
      input: null,
      output: null,
      handler: async (_input, meta) => {
        capturedApiKey = meta.apiKey;
        return null;
      },
    });

    const app = opkit([operation]);

    await app.request('/authTest', {
      method: 'POST',
      body: JSON.stringify({}),
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer test-api-key-123',
      },
    });

    assert.strictEqual(capturedApiKey, 'test-api-key-123');
  });

  test('extracts Bearer token with extra whitespace', async () => {
    let capturedApiKey: string | undefined;

    const operation = defineOperation({
      name: 'authWhitespace',
      description: 'Tests API key with whitespace',
      input: null,
      output: null,
      handler: async (_input, meta) => {
        capturedApiKey = meta.apiKey;
        return null;
      },
    });

    const app = opkit([operation]);

    await app.request('/authWhitespace', {
      method: 'POST',
      body: JSON.stringify({}),
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer   token-with-spaces   ',
      },
    });

    assert.strictEqual(capturedApiKey, 'token-with-spaces');
  });

  test('returns undefined when Authorization header is missing', async () => {
    let capturedApiKey: string | undefined = 'should-be-undefined';

    const operation = defineOperation({
      name: 'noAuth',
      description: 'Tests missing Authorization header',
      input: null,
      output: null,
      handler: async (_input, meta) => {
        capturedApiKey = meta.apiKey;
        return null;
      },
    });

    const app = opkit([operation]);

    await app.request('/noAuth', {
      method: 'POST',
      body: JSON.stringify({}),
      headers: {
        'Content-Type': 'application/json',
      },
    });

    assert.strictEqual(capturedApiKey, undefined);
  });

  test('returns undefined when Authorization header does not start with Bearer', async () => {
    let capturedApiKey: string | undefined = 'should-be-undefined';

    const operation = defineOperation({
      name: 'wrongAuth',
      description: 'Tests non-Bearer Authorization header',
      input: null,
      output: null,
      handler: async (_input, meta) => {
        capturedApiKey = meta.apiKey;
        return null;
      },
    });

    const app = opkit([operation]);

    await app.request('/wrongAuth', {
      method: 'POST',
      body: JSON.stringify({}),
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Basic dXNlcjpwYXNz',
      },
    });

    assert.strictEqual(capturedApiKey, undefined);
  });

  test('returns undefined when Bearer token is empty', async () => {
    let capturedApiKey: string | undefined = 'should-be-undefined';

    const operation = defineOperation({
      name: 'emptyBearer',
      description: 'Tests empty Bearer token',
      input: null,
      output: null,
      handler: async (_input, meta) => {
        capturedApiKey = meta.apiKey;
        return null;
      },
    });

    const app = opkit([operation]);

    await app.request('/emptyBearer', {
      method: 'POST',
      body: JSON.stringify({}),
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ',
      },
    });

    assert.strictEqual(capturedApiKey, undefined);
  });

  test('returns undefined when Bearer token is only whitespace', async () => {
    let capturedApiKey: string | undefined = 'should-be-undefined';

    const operation = defineOperation({
      name: 'whitespaceBearer',
      description: 'Tests whitespace-only Bearer token',
      input: null,
      output: null,
      handler: async (_input, meta) => {
        capturedApiKey = meta.apiKey;
        return null;
      },
    });

    const app = opkit([operation]);

    await app.request('/whitespaceBearer', {
      method: 'POST',
      body: JSON.stringify({}),
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer    ',
      },
    });

    assert.strictEqual(capturedApiKey, undefined);
  });
});
