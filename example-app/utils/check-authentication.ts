import { PublicError } from '../../src/errors.ts';

export function checkAuthentication(
  apiKey: string | undefined,
  { requiresAdmin } = { requiresAdmin: false }
) {
  if (requiresAdmin && apiKey !== 'adminkey') {
    throw new PublicError({
      type: 'client',
      errorCode: 'Forbidden',
      humanReadableTitle: 'Insufficient Permissions',
      humanReadableDescription: 'Only admin users can perform this operation.',
      humanReadableRecommendation:
        'Provide an API key that has administrator permissions.',
    });
  }

  if (apiKey !== 'mykey' && apiKey !== 'adminkey') {
    throw new PublicError({
      type: 'client',
      errorCode: 'Unauthenticated',
      humanReadableTitle: 'Not authenticated',
      humanReadableDescription: 'Your login is not valid.',
      humanReadableRecommendation: 'Provide a valid API key.',
    });
  }
}
