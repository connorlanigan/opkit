/**
 * This function runs an asynchronous function together with an AbortSignal.
 *
 * If the AbortSignal is aborted before the function finishes, this function throws.
 * Otherwise, it returns the asynchronous function result.
 */
export async function withAbortSignal<T>(
  signal: AbortSignal,
  f: () => Promise<T>
): Promise<T> {
  return await Promise.race([f(), asPromise(signal)]);
}

const asPromise = (signal: AbortSignal) =>
  new Promise<never>((_, reject) =>
    signal.addEventListener('abort', () => reject(signal.reason as Error))
  );
