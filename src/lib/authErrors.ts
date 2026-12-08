/** Turns a Supabase auth error into the message shown in the toast. */
export function friendlyAuthError(error: unknown): string {
  const rawMsg = error instanceof Error ? error.message : 'Unable to process request';
  const normalized = rawMsg.toLowerCase();
  return normalized.includes('email not confirmed') || normalized.includes('email not verified')
    ? 'Confirm your email'
    : rawMsg;
}
