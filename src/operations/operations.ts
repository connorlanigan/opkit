import type { StandardSchemaV1 } from '@standard-schema/spec';

export function defineOperation<Input, Output>(
  params: OpkitOperation<Input, Output>
): OpkitOperation<Input, Output> {
  return params;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export interface OpkitOperation<Input = any, Output = any> {
  name: string;
  description: string;
  input: StandardSchemaV1<Input> | null;
  output: StandardSchemaV1<Output> | null;
  handler: (
    parameters: NoInfer<Input>,
    meta: MetaParameter
  ) => Promise<NoInfer<Output>>;
  timeoutSeconds?: number;
  requiresApiKey?: boolean;
  deprecated?: boolean;
  group?: string;
  badges?: string[];
  stability?: 'stable' | 'experimental';
}

export interface MetaParameter {
  apiKey: string | undefined;
  requestId: string;
  abortSignal: AbortSignal;
}
