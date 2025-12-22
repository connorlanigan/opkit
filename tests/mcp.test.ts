import test, { describe } from 'node:test';
import assert from 'node:assert';
import { opkit } from '../src/opkit.ts';
import { defineOperation } from '../src/operations/operations.ts';
import { validateJsonRpc } from '../src/mcp/validate-jsonrpc.ts';
import z from 'zod/v4';

const greetOperation = defineOperation({
  name: 'greet',
  description: 'Greets a person by name',
  input: z.object({ name: z.string() }),
  output: z.object({ greeting: z.string() }),
  handler: async (input) => ({ greeting: `Hello, ${input.name}!` }),
});

const calculateOperation = defineOperation({
  name: 'calculate',
  description: 'Performs a calculation',
  input: z.object({
    x: z.number(),
    y: z.number(),
    op: z.enum(['add', 'multiply']),
  }),
  output: z.object({ result: z.number() }),
  handler: async (input) => {
    const result = input.op === 'add' ? input.x + input.y : input.x * input.y;
    return { result };
  },
});

const noInputOperation = defineOperation({
  name: 'ping',
  description: 'Simple ping operation',
  input: null,
  output: z.object({ pong: z.boolean() }),
  handler: async () => ({ pong: true }),
});

describe('validateJsonRpc function', () => {
  test('accepts valid JSON-RPC 2.0 request', () => {
    const request = {
      jsonrpc: '2.0',
      id: 1,
      method: 'test',
    };

    const result = validateJsonRpc(request);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.value.jsonrpc, '2.0');
    assert.strictEqual(result.value.method, 'test');
    assert.strictEqual(result.value.id, 1);
  });

  test('accepts request with string id', () => {
    const request = {
      jsonrpc: '2.0',
      id: 'test-id',
      method: 'test',
    };

    const result = validateJsonRpc(request);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.value.id, 'test-id');
  });

  test('accepts request with params', () => {
    const request = {
      jsonrpc: '2.0',
      id: 1,
      method: 'test',
      params: { key: 'value' },
    };

    const result = validateJsonRpc(request);
    assert.strictEqual(result.ok, true);
    assert.deepStrictEqual(result.value.params, { key: 'value' });
  });

  test('accepts request without id (notification)', () => {
    const request = {
      jsonrpc: '2.0',
      method: 'test',
    };

    const result = validateJsonRpc(request);
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.value.id, undefined);
  });

  test('rejects non-object request', () => {
    const result = validateJsonRpc('not an object');
    assert.strictEqual(result.ok, false);
    assert.ok(result.error.includes('JSON object'));
  });

  test('rejects array request', () => {
    const result = validateJsonRpc([{ jsonrpc: '2.0', method: 'test' }]);
    assert.strictEqual(result.ok, false);
    assert.ok(result.error.includes('JSON object'));
  });

  test('rejects null request', () => {
    const result = validateJsonRpc(null);
    assert.strictEqual(result.ok, false);
    assert.ok(result.error.includes('JSON object'));
  });

  test('rejects request without jsonrpc field', () => {
    const request = {
      id: 1,
      method: 'test',
    };

    const result = validateJsonRpc(request);
    assert.strictEqual(result.ok, false);
    assert.ok(result.error.includes('jsonrpc'));
  });

  test('rejects request with wrong jsonrpc version', () => {
    const request = {
      jsonrpc: '1.0',
      id: 1,
      method: 'test',
    };

    const result = validateJsonRpc(request);
    assert.strictEqual(result.ok, false);
    assert.ok(result.error.includes('2.0'));
  });

  test('rejects request without method', () => {
    const request = {
      jsonrpc: '2.0',
      id: 1,
    };

    const result = validateJsonRpc(request);
    assert.strictEqual(result.ok, false);
    assert.ok(result.error.includes('method'));
  });

  test('rejects request with non-string method', () => {
    const request = {
      jsonrpc: '2.0',
      id: 1,
      method: 123,
    };

    const result = validateJsonRpc(request);
    assert.strictEqual(result.ok, false);
    assert.ok(result.error.includes('method'));
  });

  test('rejects request with invalid id type', () => {
    const request = {
      jsonrpc: '2.0',
      id: { nested: 'object' },
      method: 'test',
    };

    const result = validateJsonRpc(request);
    assert.strictEqual(result.ok, false);
    assert.ok(result.error.includes('id'));
  });

  test('rejects request with array params', () => {
    const request = {
      jsonrpc: '2.0',
      id: 1,
      method: 'test',
      params: ['array', 'params'],
    };

    const result = validateJsonRpc(request);
    assert.strictEqual(result.ok, false);
    assert.ok(result.error.includes('params'));
  });

  test('rejects request with null params', () => {
    const request = {
      jsonrpc: '2.0',
      id: 1,
      method: 'test',
      params: null,
    };

    const result = validateJsonRpc(request);
    assert.strictEqual(result.ok, false);
    assert.ok(result.error.includes('params'));
  });
});

describe('MCP initialize request', () => {
  test('returns correct protocol version', async () => {
    const app = opkit([greetOperation]);

    const res = await app.request('/', {
      method: 'POST',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
      }),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.strictEqual(res.status, 200);
    const body = (await res.json()) as any;
    assert.strictEqual(body.jsonrpc, '2.0');
    assert.strictEqual(body.id, 1);
    assert.ok(body.result);
    assert.strictEqual(body.result.protocolVersion, '2025-03-26');
  });

  test('returns capabilities with tools support', async () => {
    const app = opkit([greetOperation]);

    const res = await app.request('/', {
      method: 'POST',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
      }),
      headers: { 'Content-Type': 'application/json' },
    });

    const body = (await res.json()) as any;
    assert.ok(body.result.capabilities);
    assert.ok(body.result.capabilities.tools);
  });

  test('returns server info', async () => {
    const app = opkit([greetOperation], {
      openApi: {
        info: {
          title: 'Test MCP Server',
          version: '1.2.3',
        },
      },
    });

    const res = await app.request('/', {
      method: 'POST',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
      }),
      headers: { 'Content-Type': 'application/json' },
    });

    const body = (await res.json()) as any;
    assert.ok(body.result.serverInfo);
    assert.strictEqual(body.result.serverInfo.name, 'Test MCP Server');
    assert.strictEqual(body.result.serverInfo.version, '1.2.3');
  });

  test('uses default server info when not configured', async () => {
    const app = opkit([greetOperation]);

    const res = await app.request('/', {
      method: 'POST',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
      }),
      headers: { 'Content-Type': 'application/json' },
    });

    const body = (await res.json()) as any;
    assert.ok(body.result.serverInfo);
    assert.strictEqual(body.result.serverInfo.name, 'MCP server');
    assert.strictEqual(body.result.serverInfo.version, '1');
  });
});

describe('MCP operations with no input', () => {
  test('handles operation with null input schema', async () => {
    const app = opkit([noInputOperation]);

    const res = await app.request('/', {
      method: 'POST',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'ping',
          arguments: {},
        },
      }),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.strictEqual(res.status, 200);
    const body = (await res.json()) as any;
    assert.strictEqual(body.jsonrpc, '2.0');
    assert.strictEqual(body.id, 1);
    assert.ok(body.result);
    assert.deepStrictEqual(body.result.content, [
      {
        type: 'text',
        text: JSON.stringify({ pong: true }),
      },
    ]);
  });
});

describe('MCP unknown tool error', () => {
  test('returns error for non-existent tool', async () => {
    const app = opkit([greetOperation]);

    const res = await app.request('/', {
      method: 'POST',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          name: 'nonExistentTool',
          arguments: {},
        },
      }),
      headers: { 'Content-Type': 'application/json' },
    });

    assert.strictEqual(res.status, 200);
    const body = (await res.json()) as any;
    assert.strictEqual(body.jsonrpc, '2.0');
    assert.strictEqual(body.id, 1);
    assert.ok(body.error);
    assert.strictEqual(body.error.code, -32601);
    assert.ok(body.error.message.includes('Unknown tool'));
  });

  test('error response has correct JSON-RPC format', async () => {
    const app = opkit([greetOperation, calculateOperation]);

    const res = await app.request('/', {
      method: 'POST',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 'test-id',
        method: 'tools/call',
        params: {
          name: 'unknownOperation',
          arguments: {},
        },
      }),
      headers: { 'Content-Type': 'application/json' },
    });

    const body = (await res.json()) as any;
    assert.strictEqual(body.jsonrpc, '2.0');
    assert.strictEqual(body.id, 'test-id');
    assert.ok(body.error);
    assert.strictEqual(typeof body.error.code, 'number');
    assert.strictEqual(typeof body.error.message, 'string');
    assert.strictEqual(body.result, undefined);
  });

  test('returns error when tool name is missing', async () => {
    const app = opkit([greetOperation]);

    const res = await app.request('/', {
      method: 'POST',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
        params: {
          arguments: { name: 'test' },
        },
      }),
      headers: { 'Content-Type': 'application/json' },
    });

    const body = (await res.json()) as any;
    assert.ok(body.error);
    assert.strictEqual(body.error.code, -32601);
  });

  test('returns error when params is missing for tools/call', async () => {
    const app = opkit([greetOperation]);

    const res = await app.request('/', {
      method: 'POST',
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'tools/call',
      }),
      headers: { 'Content-Type': 'application/json' },
    });

    const body = (await res.json()) as any;
    assert.ok(body.error);
    assert.strictEqual(body.error.code, -32602);
    assert.ok(body.error.message.includes('params'));
  });
});
