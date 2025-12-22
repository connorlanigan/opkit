import test, { describe } from 'node:test';
import assert from 'node:assert';
import { opkit } from '../src/opkit.ts';
import { defineOperation } from '../src/operations/operations.ts';
import { defaultConfiguration } from '../src/configuration/default-configuration.ts';
import type { AfterOperationInfo } from '../src/configuration/configuration.ts';
import z from 'zod/v4';

const testOperation = defineOperation({
  name: 'configTest',
  description: 'Test operation for configuration',
  input: z.object({ value: z.string() }),
  output: z.object({ result: z.string() }),
  handler: async (input) => ({ result: input.value }),
});

describe('Default Configuration', () => {
  test('uses default configuration when no config provided', async () => {
    const app = opkit([testOperation]);

    const res = await app.request('/configTest', {
      method: 'POST',
      body: JSON.stringify({ value: 'test' }),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.deepStrictEqual(body, { result: 'test' });
  });

  test('default configuration has expected values', () => {
    assert.strictEqual(defaultConfiguration.printLogs, true);
    assert.strictEqual(defaultConfiguration.timeoutSeconds, 30);
    assert.strictEqual(defaultConfiguration.baseDomain, '');
    assert.deepStrictEqual(defaultConfiguration.openApi, {});
    assert.strictEqual(typeof defaultConfiguration.afterOperation, 'function');
  });
});

describe('Configuration Merging', () => {
  test('merges partial configuration with defaults', async () => {
    const customConfig = {
      printLogs: false,
      timeoutSeconds: 60,
    };

    const app = opkit([testOperation], customConfig);

    const res = await app.request('/configTest', {
      method: 'POST',
      body: JSON.stringify({ value: 'merged' }),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.strictEqual(res.status, 200);
    const body = await res.json();
    assert.deepStrictEqual(body, { result: 'merged' });
  });

  test('custom baseDomain is used in OpenAPI spec', async () => {
    const app = opkit([testOperation], {
      baseDomain: 'https://api.example.com',
    });

    const res = await app.request('/openapi.json', {
      method: 'GET',
    });

    const spec = (await res.json()) as any;
    assert.ok(spec.servers);
    assert.ok(spec.servers[0].url.startsWith('https://api.example.com'));
  });

  test('custom openApi info is included in spec', async () => {
    const app = opkit([testOperation], {
      openApi: {
        info: {
          title: 'Custom API',
          version: '2.0.0',
          description: 'Custom description',
        },
      },
    });

    const res = await app.request('/openapi.json', {
      method: 'GET',
    });

    const spec = (await res.json()) as any;
    assert.strictEqual(spec.info.title, 'Custom API');
    assert.strictEqual(spec.info.version, '2.0.0');
    assert.strictEqual(spec.info.description, 'Custom description');
  });

  test('custom externalDocs is included in spec', async () => {
    const app = opkit([testOperation], {
      openApi: {
        externalDocs: {
          url: 'https://docs.example.com',
          description: 'External documentation',
        },
      },
    });

    const res = await app.request('/openapi.json', {
      method: 'GET',
    });

    const spec = (await res.json()) as any;
    assert.ok(spec.externalDocs);
    assert.strictEqual(spec.externalDocs.url, 'https://docs.example.com');
    assert.strictEqual(spec.externalDocs.description, 'External documentation');
  });
});

describe('AfterOperation Hook', () => {
  test('afterOperation hook is invoked after successful operation', async () => {
    let hookCalled = false;
    let capturedInfo: AfterOperationInfo | undefined;

    const app = opkit([testOperation], {
      afterOperation: (info) => {
        hookCalled = true;
        capturedInfo = info;
      },
    });

    await app.request('/configTest', {
      method: 'POST',
      body: JSON.stringify({ value: 'hook-test' }),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.strictEqual(hookCalled, true);
    assert.ok(capturedInfo);
    assert.strictEqual(capturedInfo.operationName, 'configTest');
    assert.strictEqual(capturedInfo.resultStatus, 'SUCCESS');
    assert.ok(capturedInfo.requestId);
    assert.ok(capturedInfo.startTime instanceof Date);
    assert.ok(typeof capturedInfo.durationMilliseconds === 'number');
    assert.ok(capturedInfo.durationMilliseconds >= 0);
  });

  test('afterOperation hook receives error information on failure', async () => {
    const errorOp = defineOperation({
      name: 'errorOp',
      description: 'Throws error',
      input: null,
      output: null,
      handler: async () => {
        throw new Error('Test error');
      },
    });

    let capturedInfo: AfterOperationInfo | undefined;

    const app = opkit([errorOp], {
      afterOperation: (info) => {
        capturedInfo = info;
      },
    });

    await app.request('/errorOp', {
      method: 'POST',
      body: JSON.stringify({}),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.ok(capturedInfo);
    assert.strictEqual(capturedInfo.operationName, 'errorOp');
    assert.strictEqual(capturedInfo.resultStatus, 'SERVER_ERROR');
    assert.ok(capturedInfo.internalError);
    assert.ok(capturedInfo.internalError instanceof Error);
  });

  test('afterOperation hook receives client error information', async () => {
    const validationOp = defineOperation({
      name: 'validationOp',
      description: 'Validates input',
      input: z.object({ email: z.email() }),
      output: z.object({ valid: z.boolean() }),
      handler: async () => ({ valid: true }),
    });

    let capturedInfo: AfterOperationInfo | undefined;

    const app = opkit([validationOp], {
      afterOperation: (info) => {
        capturedInfo = info;
      },
    });

    await app.request('/validationOp', {
      method: 'POST',
      body: JSON.stringify({ email: 'invalid-email' }),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.ok(capturedInfo);
    assert.strictEqual(capturedInfo.operationName, 'validationOp');
    assert.strictEqual(capturedInfo.resultStatus, 'CLIENT_ERROR');
    assert.strictEqual(capturedInfo.errorCode, undefined);
    assert.strictEqual(capturedInfo.internalError, undefined);
  });

  test('afterOperation hook is called for each operation invocation', async () => {
    let callCount = 0;
    const requestIds: string[] = [];

    const app = opkit([testOperation], {
      afterOperation: (info) => {
        callCount++;
        requestIds.push(info.requestId);
      },
    });

    await app.request('/configTest', {
      method: 'POST',
      body: JSON.stringify({ value: 'first' }),
      headers: { 'Content-Type': 'application/json' },
    });

    await app.request('/configTest', {
      method: 'POST',
      body: JSON.stringify({ value: 'second' }),
      headers: { 'Content-Type': 'application/json' },
    });

    await app.request('/configTest', {
      method: 'POST',
      body: JSON.stringify({ value: 'third' }),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.strictEqual(callCount, 3);
    assert.strictEqual(requestIds.length, 3);
    // Verify all request IDs are unique
    assert.strictEqual(new Set(requestIds).size, 3);
  });
});

describe('PrintLogs Configuration', () => {
  test('console logging occurs when printLogs is enabled', async () => {
    const originalLog = console.log;
    const logCalls: any[][] = [];
    console.log = (...args: any[]) => {
      logCalls.push(args);
    };

    try {
      const app = opkit([testOperation], {
        printLogs: true,
      });

      await app.request('/configTest', {
        method: 'POST',
        body: JSON.stringify({ value: 'log-test' }),
        headers: { 'Content-Type': 'application/json' },
      });

      assert.ok(logCalls.length > 0);

      const logArgs = logCalls[0];
      assert.ok(logArgs.some((arg) => arg instanceof Date)); // startTime
      assert.ok(
        logArgs.some((arg) => typeof arg === 'string' && arg.length === 10)
      ); // requestId
      assert.ok(
        logArgs.some(
          (arg) => typeof arg === 'string' && arg.includes('SUCCESS')
        )
      ); // status
      assert.ok(
        logArgs.some(
          (arg) => typeof arg === 'string' && arg.includes('configTest')
        )
      ); // operation name
    } finally {
      console.log = originalLog;
    }
  });

  test('console logging does not occur when printLogs is disabled', async () => {
    const originalLog = console.log;
    const logCalls: any[][] = [];
    console.log = (...args: any[]) => {
      logCalls.push(args);
    };

    try {
      const app = opkit([testOperation], {
        printLogs: false,
      });

      await app.request('/configTest', {
        method: 'POST',
        body: JSON.stringify({ value: 'no-log-test' }),
        headers: { 'Content-Type': 'application/json' },
      });

      assert.strictEqual(logCalls.length, 0);
    } finally {
      console.log = originalLog;
    }
  });

  test('console.error is used for error logging when printLogs is enabled', async () => {
    const errorOp = defineOperation({
      name: 'errorLogOp',
      description: 'Throws error for logging test',
      input: null,
      output: null,
      handler: async () => {
        throw new Error('Test error for logging');
      },
    });

    const originalError = console.error;
    const errorCalls: any[][] = [];
    console.error = (...args: any[]) => {
      errorCalls.push(args);
    };

    try {
      const app = opkit([errorOp], {
        printLogs: true,
      });

      await app.request('/errorLogOp', {
        method: 'POST',
        body: JSON.stringify({}),
        headers: { 'Content-Type': 'application/json' },
      });

      assert.ok(errorCalls.length > 0);

      const errorArgs = errorCalls[0];
      assert.ok(
        errorArgs.some(
          (arg) => typeof arg === 'string' && arg.includes('ERROR')
        )
      ); // error status
      assert.ok(
        errorArgs.some(
          (arg) => typeof arg === 'string' && arg.includes('errorLogOp')
        )
      ); // operation name
    } finally {
      console.error = originalError;
    }
  });
});
