import { toJsonSchema } from '@standard-community/standard-json';
import type {
  Response,
  OpenAPI,
  RequestBody,
  Schema,
} from '@fosfad/openapi-typescript-definitions/3.1.0.ts';
import type { OpkitOperation } from '../operations/operations.ts';
import type { OpkitConfiguration } from '../configuration/configuration.ts';
import { errorInfoJsonSchema } from '../errors.ts';

/**
 * This function builds an OpenAPI specification document from the given operations.
 */
export async function buildOpenApiSpec(
  operations: OpkitOperation[],
  configuration: OpkitConfiguration
): Promise<OpenAPI> {
  const anyOperationRequiresApiKey = operations.some((o) => o.requiresApiKey);
  const allOperationsRequireApiKey = operations.every((o) => o.requiresApiKey);

  const spec: OpenAPI = {
    info: {
      title: 'API documentation',
      version: '1',
      ...configuration.openApi.info,
    },
    externalDocs: configuration.openApi.externalDocs,
    openapi: '3.1.0',
    paths: {},
    components: {
      securitySchemes: anyOperationRequiresApiKey
        ? {
            apiKey: {
              type: 'http',
              scheme: 'bearer',
            },
          }
        : undefined,
      schemas: {
        ErrorInfo: errorInfoJsonSchema,
      },
      responses: {
        ErrorResponse: {
          description: 'Error response',
          content: {
            'application/json': {
              schema: {
                $ref: '#/components/schemas/ErrorInfo',
              },
            },
          },
        },
      },
    },
    ...(anyOperationRequiresApiKey && allOperationsRequireApiKey
      ? { security: [{ apiKey: [] }] }
      : {}),
  };

  for (const operation of operations) {
    let requestBody: RequestBody | undefined = undefined;
    let successResponse: Response['content'] | undefined = undefined;

    if (operation.input) {
      const inputSchemaName = operation.name + 'Input';

      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      spec.components!.schemas![inputSchemaName] = (await toJsonSchema(
        operation.input
      )) as Schema;

      requestBody = {
        required: true,
        content: {
          'application/json': {
            schema: {
              $ref: `#/components/schemas/${inputSchemaName}`,
            },
          },
        },
      };
    }

    if (operation.output) {
      const outputSchemaName = operation.name + 'Output';

      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
      spec.components!.schemas![outputSchemaName] = (await toJsonSchema(
        operation.output
      )) as Schema;

      successResponse = {
        'application/json': {
          schema: {
            $ref: `#/components/schemas/${outputSchemaName}`,
          },
        },
      };
    }

    spec.paths['/' + operation.name] = {
      post: {
        operationId: operation.name,
        description: operation.description,
        requestBody,
        responses: {
          '200': {
            description: 'Successful response',
            content: successResponse,
          },
          '400': {
            $ref: '#/components/responses/ErrorResponse',
          },
          '500': {
            $ref: '#/components/responses/ErrorResponse',
          },
        },
        deprecated: operation.deprecated,
        tags: operation.group ? [operation.group] : undefined,
        security:
          !allOperationsRequireApiKey && operation.requiresApiKey
            ? [{ apiKey: [] }]
            : undefined,

        // Non-standard extra configuration. Used by the Scalar UI.
        ...{
          'x-badges': operation.badges
            ? operation.badges.map((b) => ({
                name: b,
                position: 'before',
              }))
            : undefined,
          'x-scalar-stability': operation.stability,
        },
      },
    };
  }

  return spec;
}
