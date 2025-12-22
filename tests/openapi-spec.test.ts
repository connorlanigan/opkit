import test, { describe } from 'node:test';
import assert from 'node:assert';
import { buildOpenApiSpec } from '../src/openapi/openapi-spec.ts';
import { defineOperation } from '../src/operations/operations.ts';
import { defaultConfiguration } from '../src/configuration/default-configuration.ts';
import type {
  Operation,
  RequestBody,
  Response,
  SchemaObject,
  SecurityScheme,
} from '@fosfad/openapi-typescript-definitions/3.1.0.ts';
import z from 'zod/v4';

type OperationWithExtensions = Operation & {
  'x-badges'?: { name: string; position: string }[];
  'x-scalar-stability'?: string;
};

describe('OpenAPI Spec Generation', () => {
  test('generates valid OpenAPI 3.1 specification', async () => {
    const operation = defineOperation({
      name: 'testOp',
      description: 'Test operation',
      input: z.object({ value: z.string() }),
      output: z.object({ result: z.string() }),
      handler: async (input) => ({ result: input.value }),
    });

    const spec = await buildOpenApiSpec([operation], defaultConfiguration);

    assert.strictEqual(spec.openapi, '3.1.0');
    assert.ok(spec.info);
    assert.ok(spec.info.title);
    assert.ok(spec.info.version);
    assert.ok(spec.paths);
    assert.ok(spec.components);
  });

  test('includes all operations in paths', async () => {
    const op1 = defineOperation({
      name: 'operation1',
      description: 'First operation',
      input: null,
      output: null,
      handler: async () => null,
    });

    const op2 = defineOperation({
      name: 'operation2',
      description: 'Second operation',
      input: null,
      output: null,
      handler: async () => null,
    });

    const op3 = defineOperation({
      name: 'operation3',
      description: 'Third operation',
      input: null,
      output: null,
      handler: async () => null,
    });

    const spec = await buildOpenApiSpec([op1, op2, op3], defaultConfiguration);

    assert.ok(spec.paths['/operation1']);
    assert.ok(spec.paths['/operation2']);
    assert.ok(spec.paths['/operation3']);
  });

  test('includes operation metadata in spec', async () => {
    const operation = defineOperation({
      name: 'metadataOp',
      description: 'Operation with metadata',
      input: null,
      output: null,
      handler: async () => null,
    });

    const spec = await buildOpenApiSpec([operation], defaultConfiguration);

    const post = spec.paths['/metadataOp'].post!;
    assert.strictEqual(post.operationId, 'metadataOp');
    assert.strictEqual(post.description, 'Operation with metadata');
  });

  test('includes standard error responses', async () => {
    const operation = defineOperation({
      name: 'errorOp',
      description: 'Operation with errors',
      input: null,
      output: null,
      handler: async () => null,
    });

    const spec = await buildOpenApiSpec([operation], defaultConfiguration);

    const responses = spec.paths['/errorOp'].post!.responses;

    assert.ok(responses);
    assert.ok(responses['200']);
    assert.ok(responses['400']);
    assert.ok(responses['500']);
  });

  test('includes ErrorInfo schema in components', async () => {
    const operation = defineOperation({
      name: 'testOp',
      description: 'Test operation',
      input: null,
      output: null,
      handler: async () => null,
    });

    const spec = await buildOpenApiSpec([operation], defaultConfiguration);

    assert.ok(spec.components);
    assert.ok(spec.components.schemas);
    assert.ok(spec.components.schemas.ErrorInfo);
  });
});

describe('Input Schema Inclusion', () => {
  test('includes input schema in spec', async () => {
    const operation = defineOperation({
      name: 'withInput',
      description: 'Operation with input',
      input: z.object({
        name: z.string(),
        age: z.number(),
      }),
      output: null,
      handler: async () => null,
    });

    const spec = await buildOpenApiSpec([operation], defaultConfiguration);

    assert.ok(spec.components);
    assert.ok(spec.components.schemas);
    assert.ok(spec.components.schemas.withInputInput);
  });

  test('includes input schema in request body', async () => {
    const operation = defineOperation({
      name: 'inputOp',
      description: 'Operation with input',
      input: z.object({ value: z.string() }),
      output: null,
      handler: async () => null,
    });

    const spec = await buildOpenApiSpec([operation], defaultConfiguration);

    const requestBody = spec.paths['/inputOp'].post!.requestBody as RequestBody;
    assert.ok(requestBody);
    assert.strictEqual(requestBody.required, true);
    assert.ok(requestBody.content);
    assert.ok(requestBody.content['application/json']);
    assert.ok(requestBody.content['application/json'].schema);
  });

  test('references input schema correctly', async () => {
    const operation = defineOperation({
      name: 'refOp',
      description: 'Operation with schema reference',
      input: z.object({ data: z.string() }),
      output: null,
      handler: async () => null,
    });

    const spec = await buildOpenApiSpec([operation], defaultConfiguration);

    const requestBody = spec.paths['/refOp'].post!.requestBody as RequestBody;
    const schema = requestBody.content['application/json']
      .schema as SchemaObject;
    assert.ok(schema);
    assert.strictEqual(schema.$ref, '#/components/schemas/refOpInput');
  });

  test('handles complex input schemas', async () => {
    const operation = defineOperation({
      name: 'complexInput',
      description: 'Operation with complex input',
      input: z.object({
        user: z.object({
          name: z.string(),
          email: z.email(),
        }),
        tags: z.array(z.string()),
        count: z.number().min(0).max(100),
      }),
      output: null,
      handler: async () => null,
    });

    const spec = await buildOpenApiSpec([operation], defaultConfiguration);

    assert.ok(spec.components!.schemas!.complexInputInput);
  });

  test('does not include input schema when null', async () => {
    const operation = defineOperation({
      name: 'noInput',
      description: 'Operation without input',
      input: null,
      output: z.object({ result: z.string() }),
      handler: async () => ({ result: 'test' }),
    });

    const spec = await buildOpenApiSpec([operation], defaultConfiguration);

    const post = spec.paths['/noInput'].post!;
    assert.strictEqual(post.requestBody, undefined);
    assert.ok(!spec.components!.schemas!.noInputInput);
  });
});

describe('Output Schema Inclusion', () => {
  test('includes output schema in spec', async () => {
    const operation = defineOperation({
      name: 'withOutput',
      description: 'Operation with output',
      input: null,
      output: z.object({
        result: z.string(),
        count: z.number(),
      }),
      handler: async () => ({ result: 'test', count: 42 }),
    });

    const spec = await buildOpenApiSpec([operation], defaultConfiguration);

    assert.ok(spec.components);
    assert.ok(spec.components.schemas);
    assert.ok(spec.components.schemas.withOutputOutput);
  });

  test('includes output schema in success response', async () => {
    const operation = defineOperation({
      name: 'outputOp',
      description: 'Operation with output',
      input: null,
      output: z.object({ value: z.string() }),
      handler: async () => ({ value: 'test' }),
    });

    const spec = await buildOpenApiSpec([operation], defaultConfiguration);

    const response = spec.paths['/outputOp'].post!.responses![
      '200'
    ] as Response;
    assert.ok(response);
    assert.ok(response.content);
    assert.ok(response.content['application/json']);
    assert.ok(response.content['application/json'].schema);
  });

  test('references output schema correctly', async () => {
    const operation = defineOperation({
      name: 'outputRef',
      description: 'Operation with output reference',
      input: null,
      output: z.object({ data: z.string() }),
      handler: async () => ({ data: 'test' }),
    });

    const spec = await buildOpenApiSpec([operation], defaultConfiguration);

    const response = spec.paths['/outputRef'].post!.responses![
      '200'
    ] as Response;
    const schema = response.content!['application/json'].schema as SchemaObject;
    assert.ok(schema);
    assert.strictEqual(schema.$ref, '#/components/schemas/outputRefOutput');
  });

  test('handles complex output schemas', async () => {
    const operation = defineOperation({
      name: 'complexOutput',
      description: 'Operation with complex output',
      input: null,
      output: z.object({
        user: z.object({
          id: z.string(),
          name: z.string(),
        }),
        items: z.array(
          z.object({
            id: z.string(),
            value: z.number(),
          })
        ),
        total: z.number(),
      }),
      handler: async () => ({
        user: { id: '1', name: 'test' },
        items: [],
        total: 0,
      }),
    });

    const spec = await buildOpenApiSpec([operation], defaultConfiguration);

    assert.ok(spec.components!.schemas!.complexOutputOutput);
  });

  test('does not include output schema when null', async () => {
    const operation = defineOperation({
      name: 'noOutput',
      description: 'Operation without output',
      input: z.object({ value: z.string() }),
      output: null,
      handler: async () => null,
    });

    const spec = await buildOpenApiSpec([operation], defaultConfiguration);

    const response = spec.paths['/noOutput'].post!.responses![
      '200'
    ] as Response;
    assert.ok(response);
    assert.strictEqual(response.content, undefined);
    assert.ok(!spec.components?.schemas?.noOutputOutput);
  });
});

describe('API Key Security', () => {
  test('includes security schemes when operation requires API key', async () => {
    const operation = defineOperation({
      name: 'secureOp',
      description: 'Secure operation',
      input: null,
      output: null,
      handler: async () => null,
      requiresApiKey: true,
    });

    const spec = await buildOpenApiSpec([operation], defaultConfiguration);

    assert.ok(spec.components);
    assert.ok(spec.components.securitySchemes);
    assert.ok(spec.components.securitySchemes.apiKey);
    const apiKey = spec.components.securitySchemes.apiKey as SecurityScheme;
    assert.strictEqual(apiKey.type, 'http');
    assert.strictEqual(apiKey.scheme, 'bearer');
  });

  test('includes global security when all operations require API key', async () => {
    const op1 = defineOperation({
      name: 'secure1',
      description: 'First secure operation',
      input: null,
      output: null,
      handler: async () => null,
      requiresApiKey: true,
    });

    const op2 = defineOperation({
      name: 'secure2',
      description: 'Second secure operation',
      input: null,
      output: null,
      handler: async () => null,
      requiresApiKey: true,
    });

    const spec = await buildOpenApiSpec([op1, op2], defaultConfiguration);

    assert.ok(spec.security);
    assert.ok(Array.isArray(spec.security));
    assert.strictEqual(spec.security.length, 1);
    assert.deepStrictEqual(spec.security[0], { apiKey: [] });
  });

  test('includes per-operation security when some operations require API key', async () => {
    const secureOp = defineOperation({
      name: 'secure',
      description: 'Secure operation',
      input: null,
      output: null,
      handler: async () => null,
      requiresApiKey: true,
    });

    const publicOp = defineOperation({
      name: 'public',
      description: 'Public operation',
      input: null,
      output: null,
      handler: async () => null,
      requiresApiKey: false,
    });

    const spec = await buildOpenApiSpec(
      [secureOp, publicOp],
      defaultConfiguration
    );

    const securePath = spec.paths['/secure'].post!;
    const publicPath = spec.paths['/public'].post!;

    assert.ok(securePath.security);
    assert.deepStrictEqual(securePath.security, [{ apiKey: [] }]);
    assert.strictEqual(publicPath.security, undefined);
  });

  test('does not include security schemes when no operations require API key', async () => {
    const operation = defineOperation({
      name: 'publicOp',
      description: 'Public operation',
      input: null,
      output: null,
      handler: async () => null,
      requiresApiKey: false,
    });

    const spec = await buildOpenApiSpec([operation], defaultConfiguration);

    assert.strictEqual(spec.components!.securitySchemes, undefined);
    assert.strictEqual(spec.security, undefined);
  });

  test('handles mixed security requirements correctly', async () => {
    const op1 = defineOperation({
      name: 'secure1',
      description: 'Secure operation 1',
      input: null,
      output: null,
      handler: async () => null,
      requiresApiKey: true,
    });

    const op2 = defineOperation({
      name: 'public1',
      description: 'Public operation 1',
      input: null,
      output: null,
      handler: async () => null,
    });

    const op3 = defineOperation({
      name: 'secure2',
      description: 'Secure operation 2',
      input: null,
      output: null,
      handler: async () => null,
      requiresApiKey: true,
    });

    const spec = await buildOpenApiSpec([op1, op2, op3], defaultConfiguration);

    assert.ok(spec.components!.securitySchemes);
    assert.strictEqual(spec.security, undefined); // Not all operations require API key

    assert.ok(spec.paths['/secure1'].post!.security);
    assert.strictEqual(spec.paths['/public1'].post!.security, undefined);
    assert.ok(spec.paths['/secure2'].post!.security);
  });
});

describe('Metadata Inclusion', () => {
  test('includes group as tag', async () => {
    const operation = defineOperation({
      name: 'groupedOp',
      description: 'Operation with group',
      input: null,
      output: null,
      handler: async () => null,
      group: 'User management',
    });

    const spec = await buildOpenApiSpec([operation], defaultConfiguration);

    const post = spec.paths['/groupedOp'].post!;
    assert.ok(post.tags);
    assert.ok(Array.isArray(post.tags));
    assert.strictEqual(post.tags.length, 1);
    assert.strictEqual(post.tags[0], 'User management');
  });

  test('does not include tags when no group', async () => {
    const operation = defineOperation({
      name: 'ungroupedOp',
      description: 'Operation without group',
      input: null,
      output: null,
      handler: async () => null,
    });

    const spec = await buildOpenApiSpec([operation], defaultConfiguration);

    const post = spec.paths['/ungroupedOp'].post!;
    assert.strictEqual(post.tags, undefined);
  });

  test('includes badges in x-badges', async () => {
    const operation = defineOperation({
      name: 'badgedOp',
      description: 'Operation with badges',
      input: null,
      output: null,
      handler: async () => null,
      badges: ['beta', 'new'],
    });

    const spec = await buildOpenApiSpec([operation], defaultConfiguration);

    const post = spec.paths['/badgedOp'].post as OperationWithExtensions;

    assert.ok(post['x-badges']);
    assert.ok(Array.isArray(post['x-badges']));
    assert.strictEqual(post['x-badges'].length, 2);
    assert.deepStrictEqual(post['x-badges'][0], {
      name: 'beta',
      position: 'before',
    });
    assert.deepStrictEqual(post['x-badges'][1], {
      name: 'new',
      position: 'before',
    });
  });

  test('does not include x-badges when no badges', async () => {
    const operation = defineOperation({
      name: 'noBadgesOp',
      description: 'Operation without badges',
      input: null,
      output: null,
      handler: async () => null,
    });

    const spec = await buildOpenApiSpec([operation], defaultConfiguration);

    const post = spec.paths['/noBadgesOp'].post as OperationWithExtensions;

    assert.strictEqual(post['x-badges'], undefined);
  });

  test('includes stability in x-scalar-stability', async () => {
    const stableOp = defineOperation({
      name: 'stableOp',
      description: 'Stable operation',
      input: null,
      output: null,
      handler: async () => null,
      stability: 'stable',
    });

    const spec = await buildOpenApiSpec([stableOp], defaultConfiguration);

    const post = spec.paths['/stableOp'].post as OperationWithExtensions;

    assert.strictEqual(post['x-scalar-stability'], 'stable');
  });

  test('includes experimental stability', async () => {
    const experimentalOp = defineOperation({
      name: 'experimentalOp',
      description: 'Experimental operation',
      input: null,
      output: null,
      handler: async () => null,
      stability: 'experimental',
    });

    const spec = await buildOpenApiSpec([experimentalOp], defaultConfiguration);

    const post = spec.paths['/experimentalOp'].post as OperationWithExtensions;

    assert.strictEqual(post['x-scalar-stability'], 'experimental');
  });

  test('does not include x-scalar-stability when no stability', async () => {
    const operation = defineOperation({
      name: 'noStabilityOp',
      description: 'Operation without stability',
      input: null,
      output: null,
      handler: async () => null,
    });

    const spec = await buildOpenApiSpec([operation], defaultConfiguration);

    const post = spec.paths['/noStabilityOp'].post as OperationWithExtensions;
    assert.strictEqual(post['x-scalar-stability'], undefined);
  });

  test('includes deprecated flag', async () => {
    const deprecatedOp = defineOperation({
      name: 'deprecatedOp',
      description: 'Deprecated operation',
      input: null,
      output: null,
      handler: async () => null,
      deprecated: true,
    });

    const spec = await buildOpenApiSpec([deprecatedOp], defaultConfiguration);

    assert.strictEqual(spec.paths['/deprecatedOp'].post!.deprecated, true);
  });

  test('does not include deprecated when false', async () => {
    const operation = defineOperation({
      name: 'currentOp',
      description: 'Current operation',
      input: null,
      output: null,
      handler: async () => null,
      deprecated: false,
    });

    const spec = await buildOpenApiSpec([operation], defaultConfiguration);

    assert.strictEqual(spec.paths['/currentOp'].post!.deprecated, false);
  });

  test('includes all metadata together', async () => {
    const operation = defineOperation({
      name: 'fullMetadataOp',
      description: 'Operation with all metadata',
      input: null,
      output: null,
      handler: async () => null,
      group: 'Admin',
      badges: ['admin', 'dangerous'],
      stability: 'experimental',
      deprecated: true,
    });

    const spec = await buildOpenApiSpec([operation], defaultConfiguration);

    const post = spec.paths['/fullMetadataOp'].post as OperationWithExtensions;
    assert.deepStrictEqual(post.tags, ['Admin']);
    assert.ok(post['x-badges']);
    assert.strictEqual(post['x-badges'].length, 2);
    assert.strictEqual(post['x-scalar-stability'], 'experimental');
    assert.strictEqual(post.deprecated, true);
  });
});

describe('Configuration Integration', () => {
  test('uses custom info from configuration', async () => {
    const operation = defineOperation({
      name: 'testOp',
      description: 'Test operation',
      input: null,
      output: null,
      handler: async () => null,
    });

    const customConfig = {
      ...defaultConfiguration,
      openApi: {
        info: {
          title: 'Custom API',
          version: '2.0.0',
          description: 'Custom API description',
        },
      },
    };

    const spec = await buildOpenApiSpec([operation], customConfig);

    assert.strictEqual(spec.info.title, 'Custom API');
    assert.strictEqual(spec.info.version, '2.0.0');
    assert.strictEqual(spec.info.description, 'Custom API description');
  });

  test('uses custom externalDocs from configuration', async () => {
    const operation = defineOperation({
      name: 'testOp',
      description: 'Test operation',
      input: null,
      output: null,
      handler: async () => null,
    });

    const customConfig = {
      ...defaultConfiguration,
      openApi: {
        externalDocs: {
          url: 'https://example.com/docs',
          description: 'External documentation',
        },
      },
    };

    const spec = await buildOpenApiSpec([operation], customConfig);

    assert.ok(spec.externalDocs);
    assert.strictEqual(spec.externalDocs.url, 'https://example.com/docs');
    assert.strictEqual(spec.externalDocs.description, 'External documentation');
  });

  test('uses default info when not provided in configuration', async () => {
    const operation = defineOperation({
      name: 'testOp',
      description: 'Test operation',
      input: null,
      output: null,
      handler: async () => null,
    });

    const spec = await buildOpenApiSpec([operation], defaultConfiguration);

    assert.strictEqual(spec.info.title, 'API documentation');
    assert.strictEqual(spec.info.version, '1');
  });
});
