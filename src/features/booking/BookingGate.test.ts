import { describe, expect, it } from 'vitest';
import { isEmailVerified } from './BookingGate';

describe('isEmailVerified', () => {
  it('is true once Supabase has stamped email_confirmed_at', () => {
    expect(isEmailVerified({ email_confirmed_at: '2026-12-01T10:00:00Z' })).toBe(true);
  });

  it.each([null, { email_confirmed_at: null }, {}])('is false for %j', (user) => {
    expect(isEmailVerified(user)).toBe(false);
  });
});
