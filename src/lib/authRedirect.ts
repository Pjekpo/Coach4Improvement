/** Where Supabase sends users after they click the link in a confirmation email. */
export function resolveRedirect(
  envRedirect: string | undefined = import.meta.env.VITE_SUPABASE_REDIRECT_URL,
  hostname: string | undefined = typeof window === 'undefined' ? undefined : window.location.hostname
) {
  if (envRedirect) return envRedirect;
  if (hostname === undefined) return undefined;
  return hostname === 'localhost'
    ? 'http://localhost:5173/auth/callback'
    : 'https://coach4improvement.co.uk/auth/callback';
}
