/** Sub-path the site is served from (GitHub Pages project sites live under /<repo>). Set at build time; empty at a domain root. */
export const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH ?? '').replace(/\/$/, '');
/** Absolute URL of an app page, including the sub-path and the trailing slash the static export uses. Browser only. */
export const appUrl = (path: string): string => `${location.origin}${BASE_PATH}${path.startsWith('/') ? path : `/${path}`}`.replace(/\/?$/, '/');

/** Google sign-in is shown only when the Supabase project actually has the Google provider enabled.
 *  Off by default so the live site never shows a button that fails; set NEXT_PUBLIC_GOOGLE_ENABLED=true at build time to show it. */
export const GOOGLE_ENABLED = process.env.NEXT_PUBLIC_GOOGLE_ENABLED === 'true';
