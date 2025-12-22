import { PublicError } from '../errors.ts';

/**
 * This function attempts to extract a useful error name from an error object.
 * If no useful name is found, it returns `undefined`.
 */
export function getErrorName(e: unknown): string | undefined {
  if (typeof e !== 'object' || !e) {
    return undefined;
  }

  const errorCode = e instanceof PublicError ? e.info.errorCode : undefined;

  if (isUsefulName(errorCode)) {
    return errorCode;
  }

  const errorName =
    'name' in e && typeof e.name === 'string' ? e.name : undefined;

  if (isUsefulName(errorName)) {
    return errorName;
  }

  const constructorName = e.constructor.name;
  if (isUsefulName(constructorName)) {
    return constructorName;
  }
}

const isUsefulName = (name: string | undefined) =>
  name?.trim() && name.trim() !== 'Error';
