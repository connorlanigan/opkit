interface JsonRpcRequest {
  jsonrpc: '2.0';
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export function validateJsonRpc(
  body: unknown
): { ok: true; value: JsonRpcRequest } | { ok: false; error: string } {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return { ok: false, error: 'Request must be a JSON object' };
  }

  if (!('jsonrpc' in body) || body.jsonrpc !== '2.0') {
    return { ok: false, error: `"jsonrpc" must be "2.0"` };
  }

  if (!('method' in body) || typeof body.method !== 'string') {
    return { ok: false, error: `"method" must be a string` };
  }

  const sanitized: JsonRpcRequest = {
    jsonrpc: '2.0',
    method: body.method,
  };
  if ('id' in body) {
    const id = body.id;

    if (!(typeof id === 'string' || typeof id === 'number')) {
      return { ok: false, error: `"id" must be string, number, or null` };
    }
    sanitized.id = id;
  }

  if ('params' in body) {
    if (
      typeof body.params !== 'object' ||
      body.params === null ||
      Array.isArray(body.params)
    ) {
      return { ok: false, error: `"params" must be an object if provided` };
    }

    if ('params' in body)
      sanitized.params = body.params as Record<string, unknown>;
  }

  return { ok: true, value: sanitized };
}
