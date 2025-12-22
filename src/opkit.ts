import type { OpenAPI } from '@fosfad/openapi-typescript-definitions/3.1.0.ts';
import { Hono, type Context } from 'hono';
import { cors } from 'hono/cors';
import { type OpkitConfiguration } from './configuration/configuration.ts';
import { buildOpenApiSpec } from './openapi/openapi-spec.ts';
import type { OpkitOperation } from './operations/operations.ts';
import { collect } from './utils/collect.ts';
import { documentationUi } from './openapi/documentation-ui.ts';
import { toMerged } from 'es-toolkit/object';
import { defaultConfiguration } from './configuration/default-configuration.ts';
import { invokeOperation } from './operations/invoke-operation.ts';
import type { BlankEnv, BlankInput } from 'hono/types';
import { attachMcpHandler } from './mcp/attach-mcp-handler.ts';

export function opkit(
  operations: OpkitOperation[],
  configuration: Partial<OpkitConfiguration> = {}
) {
  const effectiveConfig: OpkitConfiguration = toMerged(
    defaultConfiguration,
    configuration
  );

  const app = new Hono();

  app.use(
    cors({
      origin: '*',
      allowHeaders: ['Content-Type', 'Authorization'],
      allowMethods: ['POST'],
      maxAge: 86400, // One day
    })
  );

  const errors = collect(
    operations,
    (o) =>
      !/^[a-zA-Z0-9]+$/.exec(o.name) &&
      `Operation name contains invalid characters. Only English letters and digits are allowed. Operation name: "${o.name}"`
  );

  if (errors.length) {
    throw new Error(errors.join('\n'));
  }

  for (const operation of operations) {
    app.post(operation.name, async (c) => {
      const result = await invokeOperation(
        operation,
        await c.req.json(),
        getAuthorizationToken(c),
        effectiveConfig,
        'http'
      );

      c.header('X-Request-ID', result.requestId);

      if (result.resultStatus === 'SUCCESS') {
        c.status(200);
      } else {
        c.status(result.result.type === 'client' ? 400 : 500);
      }

      if (result.result) {
        return c.json(result.result);
      } else {
        return c.body(null, 204);
      }
    });
  }

  const filename = 'openapi.json';
  let specCache: string | undefined = undefined;
  app.get(filename, async (c) => {
    if (!specCache) {
      const spec: OpenAPI = {
        ...(await buildOpenApiSpec(operations, effectiveConfig)),
        servers: [
          {
            // This specifies the base path of the current Hono application as the base path of the API
            url:
              effectiveConfig.baseDomain +
              c.req.path.substring(0, c.req.path.length - filename.length),
          },
        ],
      };
      specCache = JSON.stringify(spec, null, 2);
    }

    c.header('Content-Type', 'application/json');
    return c.body(specCache);
  });

  app.get('/', documentationUi(effectiveConfig));

  attachMcpHandler(app, operations, effectiveConfig);

  return app;
}

export function getAuthorizationToken(
  c: Context<BlankEnv, string, BlankInput>
) {
  const authorizationHeader = c.req.header('Authorization');
  if (authorizationHeader?.startsWith('Bearer ')) {
    return authorizationHeader.substring('Bearer '.length).trim() || undefined;
  }
}
