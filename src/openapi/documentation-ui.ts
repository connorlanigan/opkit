import { Scalar } from '@scalar/hono-api-reference';
import type { OpkitConfiguration } from '../configuration/configuration.ts';

/**
 * This function exposes the Scalar UI, which can be used to inspect the generated OpenAPI document.
 */
export function documentationUi(
  configuration: Partial<Pick<OpkitConfiguration, 'openApi'>> = {}
) {
  return Scalar((c) => {
    const basePath = c.req.path.endsWith('/')
      ? c.req.path.slice(0, -1)
      : c.req.path;

    return {
      url: basePath + '/openapi.json',
      customCss: scalarCss,
      pageTitle: configuration.openApi?.info?.title ?? 'API documentation',
      showToolbar: 'never',
      hideClientButton: true,
      hideModels: true,
      defaultOpenAllTags: true,
      telemetry: false,
    };
  });
}

const scalarCss =
  [
    'sidebar-heading-link-method',
    'selected-content-type',
    'request-body-required',
    'request-section-content-cookies',
    'request-section-content-headers',
    'request-section-content-query',
    'request-response-header',
    'endpoint-method',
    'sidebar-heading-type--post',
  ]
    .map((c) => '.' + c)
    .join(',') + `{ display: none !important; }`;
