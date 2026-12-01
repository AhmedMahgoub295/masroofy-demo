/** Sub-path the site is served from (GitHub Pages project sites live under /<repo>). Set at build time; empty at a domain root. */
export const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH ?? '').replace(/\/$/, '');
/** Absolute URL of an app page, including the sub-path and the trailing slash the static export uses. Browser only. */
export const appUrl = (path: string): string => `${location.origin}${BASE_PATH}${path.startsWith('/') ? path : `/${path}`}`.replace(/\/?$/, '/');
