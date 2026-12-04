import { describe, expect, it } from 'vitest';
import { friendlyAuthError } from './authErrors';

describe('friendlyAuthError', () => {
  it.each(['Email not confirmed', 'email NOT verified'])('turns "%s" into a confirm prompt', (message) => {
    expect(friendlyAuthError(new Error(message))).toBe('Confirm your email');
  });

  it('passes other Supabase messages through unchanged', () => {
    expect(friendlyAuthError(new Error('Invalid login credentials'))).toBe('Invalid login credentials');
  });

  it('falls back to a generic message for non-Error values', () => {
    expect(friendlyAuthError('boom')).toBe('Unable to process request');
  });
});
