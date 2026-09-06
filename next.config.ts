import type { NextConfig } from 'next';

const backendUrl = (process.env.NEXT_PUBLIC_BACKEND_URL?.trim() || 'http://localhost:8081').replace(
  /\/+$/,
  '',
);

/**
 * Базовые security-заголовки (FE-34). CSP здесь нет намеренно: Next инлайнит
 * бутстрап-скрипты, и статическая политика без nonce либо ломает приложение,
 * либо (с 'unsafe-inline') ничего не защищает — это отдельная работа через
 * middleware с nonce. На проде эти же заголовки дублирует nginx.
 */
const SECURITY_HEADERS = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
];

const nextConfig: NextConfig = {
  reactStrictMode: false,
  devIndicators: false,
  experimental: {
    optimizePackageImports: ['@gravity-ui/icons', '@heroui/react', '@heroui-pro/react'],
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: SECURITY_HEADERS,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/spa/api/:path*',
        destination: `${backendUrl}/spa/api/:path*`,
      },
      {
        source: '/media/:path*',
        destination: `${backendUrl}/media/:path*`,
      },
      {
        source: '/uploads/:path*',
        destination: `${backendUrl}/uploads/:path*`,
      },
    ];
  },
};

export default nextConfig;
