import test, { describe } from 'node:test';
import assert from 'node:assert';
import { opkit } from '../src/opkit.ts';
import { defineOperation } from '../src/operations/operations.ts';
import { PublicError } from '../src/errors.ts';
import z from 'zod/v4';

const echoOperation = defineOperation({
  name: 'echo',
  description: 'Echoes the input message',
  input: z.object({ message: z.string() }),
  output: z.object({ echo: z.string() }),
  handler: async (input) => ({ echo: input.message }),
});

const addOperation = defineOperation({
  name: 'add',
  description: 'Adds two numbers',
  input: z.object({ a: z.number(), b: z.number() }),
  output: z.object({ sum: z.number() }),
  handler: async (input) => ({ sum: input.a + input.b }),
});

const errorOperation = defineOperation({
  name: 'throwError',
  description: 'Throws a PublicError',
  input: null,
  output: null,
  handler: async () => {
    throw new PublicError({
      errorCode: 'TEST_ERROR',
      humanReadableTitle: 'Test Error',
      humanReadableDescription: 'This is a test error',
      humanReadableRecommendation: 'Please try again later.',
      type: 'server',
    });
  },
});

const validationOperation = defineOperation({
  name: 'validate',
  description: 'Validates email input',
  input: z.object({ email: z.email() }),
  output: z.object({ valid: z.boolean() }),
  handler: async () => ({ valid: true }),
});

describe('HTTP Server Setup and Routing', () => {
  test('creates routes for all operations', async () => {
    const app = opkit([echoOperation, addOperation]);

    const echoRes = await app.request('/echo', {
      method: 'POST',
      body: JSON.stringify({ message: 'test' }),
      headers: { 'Content-Type': 'application/json' },
    });

    const addRes = await app.request('/add', {
      method: 'POST',
      body: JSON.stringify({ a: 1, b: 2 }),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.strictEqual(echoRes.status, 200);
    assert.strictEqual(addRes.status, 200);
  });
});

describe('Successful HTTP Requests', () => {
  test('returns 200 status for valid POST request', async () => {
    const app = opkit([echoOperation]);

    const res = await app.request('/echo', {
      method: 'POST',
      body: JSON.stringify({ message: 'hello' }),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.strictEqual(res.status, 200);
  });

  test('returns correct response body for valid request', async () => {
    const app = opkit([addOperation]);

    const res = await app.request('/add', {
      method: 'POST',
      body: JSON.stringify({ a: 5, b: 3 }),
      headers: { 'Content-Type': 'application/json' },
    });

    const body = await res.json();
    assert.deepStrictEqual(body, { sum: 8 });
  });

  test('includes X-Request-ID header in response', async () => {
    const app = opkit([echoOperation]);

    const res = await app.request('/echo', {
      method: 'POST',
      body: JSON.stringify({ message: 'test' }),
      headers: { 'Content-Type': 'application/json' },
    });

    const requestId = res.headers.get('X-Request-ID');
    assert.ok(requestId);
    assert.strictEqual(requestId.length, 10);
  });

  test('handles multiple operations correctly', async () => {
    const app = opkit([echoOperation, addOperation]);

    const echoRes = await app.request('/echo', {
      method: 'POST',
      body: JSON.stringify({ message: 'world' }),
      headers: { 'Content-Type': 'application/json' },
    });

    const addRes = await app.request('/add', {
      method: 'POST',
      body: JSON.stringify({ a: 10, b: 20 }),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.strictEqual(echoRes.status, 200);
    assert.strictEqual(addRes.status, 200);

    const echoBody = await echoRes.json();
    const addBody = await addRes.json();

    assert.deepStrictEqual(echoBody, { echo: 'world' });
    assert.deepStrictEqual(addBody, { sum: 30 });
  });
});

describe('Invalid HTTP Requests', () => {
  test('returns 400 status for invalid input', async () => {
    const app = opkit([validationOperation]);

    const res = await app.request('/validate', {
      method: 'POST',
      body: JSON.stringify({ email: 'not-an-email' }),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.strictEqual(res.status, 400);
  });

  test('returns error response format for invalid input', async () => {
    const app = opkit([addOperation]);

    const res = await app.request('/add', {
      method: 'POST',
      body: JSON.stringify({ a: 'not-a-number', b: 5 }),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.strictEqual(res.status, 400);

    const body = (await res.json()) as any;
    assert.strictEqual(body.type, 'client');
    assert.strictEqual(body.errorCode, 'InputValidationError');
    assert.ok(body.humanReadableTitle);
    assert.ok(body.humanReadableDescription);
  });

  test('includes validation details in error response', async () => {
    const app = opkit([validationOperation]);

    const res = await app.request('/validate', {
      method: 'POST',
      body: JSON.stringify({ email: 'invalid' }),
      headers: { 'Content-Type': 'application/json' },
    });

    const body = (await res.json()) as any;
    assert.strictEqual(body.type, 'client');
    assert.ok(body.technicalDetails);
  });

  test('returns 400 for missing required fields', async () => {
    const app = opkit([addOperation]);

    const res = await app.request('/add', {
      method: 'POST',
      body: JSON.stringify({ a: 5 }),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.strictEqual(res.status, 400);

    const body = (await res.json()) as any;
    assert.strictEqual(body.type, 'client');
    assert.strictEqual(body.errorCode, 'InputValidationError');
  });
});

describe('Failed Operations', () => {
  test('returns 500 status for handler errors', async () => {
    const app = opkit([errorOperation]);

    const res = await app.request('/throwError', {
      method: 'POST',
      body: JSON.stringify({}),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.strictEqual(res.status, 500);
  });

  test('returns error information in response', async () => {
    const app = opkit([errorOperation]);

    const res = await app.request('/throwError', {
      method: 'POST',
      body: JSON.stringify({}),
      headers: { 'Content-Type': 'application/json' },
    });

    const body = (await res.json()) as any;
    assert.strictEqual(body.type, 'server');
    assert.strictEqual(body.errorCode, 'TEST_ERROR');
    assert.strictEqual(body.humanReadableTitle, 'Test Error');
    assert.strictEqual(body.humanReadableDescription, 'This is a test error');
    assert.strictEqual(
      body.humanReadableRecommendation,
      'Please try again later.'
    );
  });

  test('returns 500 for unexpected errors', async () => {
    const unexpectedErrorOp = defineOperation({
      name: 'unexpected',
      description: 'Throws unexpected error',
      input: null,
      output: null,
      handler: async () => {
        throw new Error('Unexpected internal error');
      },
    });

    const app = opkit([unexpectedErrorOp]);

    const res = await app.request('/unexpected', {
      method: 'POST',
      body: JSON.stringify({}),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.strictEqual(res.status, 500);

    const body = (await res.json()) as any;
    assert.strictEqual(body.type, 'server');
    assert.strictEqual(body.errorCode, 'InternalServerError');

    // Should not expose internal error message
    assert.ok(
      !JSON.stringify(body.humanReadableDescription).includes(
        'Unexpected internal error'
      )
    );
  });

  test('returns 400 for client errors from PublicError', async () => {
    const clientErrorOp = defineOperation({
      name: 'clientError',
      description: 'Throws client error',
      input: null,
      output: null,
      handler: async () => {
        throw new PublicError({
          errorCode: 'INVALID_REQUEST',
          humanReadableTitle: 'Invalid Request',
          humanReadableDescription: 'The request was invalid',
          humanReadableRecommendation: 'Please fix the request payload.',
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

    const body = (await res.json()) as any;
    assert.strictEqual(body.type, 'client');
    assert.strictEqual(body.errorCode, 'INVALID_REQUEST');
  });
});

describe('OpenAPI Spec Endpoint', () => {
  test('returns valid JSON from /openapi.json', async () => {
    const app = opkit([echoOperation, addOperation]);

    const res = await app.request('/openapi.json', {
      method: 'GET',
    });

    assert.strictEqual(res.status, 200);
    assert.strictEqual(res.headers.get('Content-Type'), 'application/json');

    const spec = (await res.json()) as any;
    assert.ok(spec);
    assert.ok(typeof spec === 'object');
  });

  test('spec has correct OpenAPI structure', async () => {
    const app = opkit([echoOperation]);

    const res = await app.request('/openapi.json', {
      method: 'GET',
    });

    const spec = (await res.json()) as any;
    assert.strictEqual(spec.openapi, '3.1.0');
    assert.ok(spec.info);
    assert.ok(spec.info.title);
    assert.ok(spec.info.version);
    assert.ok(spec.paths);
  });

  test('spec includes all operations', async () => {
    const app = opkit([echoOperation, addOperation, validationOperation]);

    const res = await app.request('/openapi.json', {
      method: 'GET',
    });

    const spec = (await res.json()) as any;
    assert.ok(spec.paths['/echo']);
    assert.ok(spec.paths['/add']);
    assert.ok(spec.paths['/validate']);
  });

  test('spec includes operation schemas', async () => {
    const app = opkit([addOperation]);

    const res = await app.request('/openapi.json', {
      method: 'GET',
    });

    const spec = (await res.json()) as any;
    const addPath = spec.paths['/add'];
    assert.ok(addPath.post);
    assert.ok(addPath.post.requestBody);
    assert.ok(addPath.post.responses);
  });

  test('spec includes servers configuration', async () => {
    const app = opkit([echoOperation]);

    const res = await app.request('/openapi.json', {
      method: 'GET',
    });

    const spec = (await res.json()) as any;
    assert.ok(spec.servers);
    assert.ok(Array.isArray(spec.servers));
    assert.ok(spec.servers.length > 0);
  });
});
