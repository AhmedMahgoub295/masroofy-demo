const exporting = process.env.EXPORT === '1';
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || '';
/** @type {import('next').NextConfig} */
export default {
  reactStrictMode: true, poweredByHeader: false,
  ...(exporting ? { output: 'export', trailingSlash: true, images: { unoptimized: true } } : {}),
  basePath, assetPrefix: basePath || undefined,
};
