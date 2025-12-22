import type { Hono } from 'hono';
import type { OpkitOperation } from '../operations/operations.ts';
import { validateJsonRpc } from './validate-jsonrpc.ts';
import { toJsonSchema } from '@standard-community/standard-json';
import { invokeOperation } from '../operations/invoke-operation.ts';
import type { OpkitConfiguration } from '../configuration/configuration.ts';
import { getAuthorizationToken } from '../opkit.ts';

interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: Awaited<ReturnType<typeof toJsonSchema>>;
}

export function attachMcpHandler(
  app: Hono,
  operations: OpkitOperation[],
  config: OpkitConfiguration
) {
  let tools: ToolDefinition[] | undefined = undefined;

  app.post('/', async (c) => {
    const rawJson = (await c.req.json()) as unknown;
    const id =
      typeof rawJson === 'object' &&
      rawJson &&
      'id' in rawJson &&
      (typeof rawJson.id === 'string' || typeof rawJson.id === 'number')
        ? rawJson.id
        : undefined;

    try {
      const parsed = validateJsonRpc(rawJson);

      if (!parsed.ok) {
        return c.json({
          jsonrpc: '2.0',
          id,
          error: {
            code: -32600, // Invalid Request
            message: 'Invalid Request',
            data: parsed.error,
          },
        });
      }

      tools ??= await Promise.all(
        operations.map(async (o) => ({
          name: o.name,
          description: o.description,
          inputSchema: o.input
            ? await toJsonSchema(o.input, { target: 'draft-7' })
            : { type: 'object', properties: {}, additionalProperties: false },
        }))
      );

      const { method, params } = parsed.value;

      switch (method) {
        case 'initialize':
          return c.json({
            jsonrpc: '2.0',
            id,
            result: {
              protocolVersion: '2025-03-26',
              capabilities: { tools: {} },
              serverInfo: {
                version: config.openApi.info?.version ?? '1',
                name: config.openApi.info?.title ?? 'MCP server',
              },
            },
          });

        case 'tools/list':
          return c.json({
            jsonrpc: '2.0',
            id,
            result: {
              tools,
            },
          });

        case 'tools/call': {
          if (!params) {
            return c.json({
              jsonrpc: '2.0',
              id,
              error: {
                code: -32602,
                message: '`params` is required for tools/call',
              },
            });
          }

          const tool = operations.find((o) => params.name === o.name);
          if (!tool) {
            return c.json({
              jsonrpc: '2.0',
              id,
              error: { code: -32601, message: `Unknown tool` },
            });
          }

          const result = await invokeOperation(
            tool,
            params.arguments,
            getAuthorizationToken(c),
            config,
            'mcp'
          );

          return c.json({
            jsonrpc: '2.0',
            id,
            result: {
              content: [
                {
                  type: 'text',
                  text: JSON.stringify(result.result),
                },
              ],
              isError: result.resultStatus === 'ERROR',
            },
          });
        }

        default:
          return c.json({
            jsonrpc: '2.0',
            id,
            error: { code: -32601, message: 'RPC method not found' },
          });
      }
    } catch (e) {
      console.error('Failure in MCP handler:', e);

      return c.json({
        jsonrpc: '2.0',
        id,
        error: { code: -32603, message: 'Internal server error' },
      });
    }
  });
}
