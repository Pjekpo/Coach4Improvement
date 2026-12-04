import { describe, expect, it } from 'vitest';
import { resolveRedirect } from './authRedirect';

describe('resolveRedirect', () => {
  it('uses VITE_SUPABASE_REDIRECT_URL when it is set', () => {
    expect(resolveRedirect('https://staging.example.com/auth/callback', 'localhost')).toBe(
      'https://staging.example.com/auth/callback'
    );
  });

  it('sends local development back to the Vite dev server', () => {
    expect(resolveRedirect(undefined, 'localhost')).toBe('http://localhost:5173/auth/callback');
  });

  it('sends every other host to the live site', () => {
    expect(resolveRedirect(undefined, 'coach4improvement.co.uk')).toBe(
      'https://coach4improvement.co.uk/auth/callback'
    );
  });

  it('returns nothing outside a browser', () => {
    expect(resolveRedirect(undefined, undefined)).toBeUndefined();
  });
});
