import type { NextConfig } from 'next';

const backendUrl = (process.env.NEXT_PUBLIC_BACKEND_URL?.trim() || 'http://localhost:8081').replace(
  /\/+$/,
  '',
);

// go_weighing_service: в dev — напрямую, в Docker — через nginx (location /spa/api/weighing).
const weighingServiceUrl = (process.env.WEIGHING_SERVICE_URL?.trim() || 'http://localhost:8089').replace(
  /\/+$/,
  '',
);

const nextConfig: NextConfig = {
  reactStrictMode: false,
  devIndicators: false,
  experimental: {
    optimizePackageImports: ['@gravity-ui/icons', '@heroui/react', '@heroui-pro/react'],
  },
  async headers() {
    const securityHeaders = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'X-DNS-Prefetch-Control', value: 'off' },
      {
        key: 'Permissions-Policy',
        value: 'camera=(self), microphone=(self), geolocation=(), payment=()',
      },
    ];
    if (process.env.NODE_ENV === 'production') {
      securityHeaders.push({
        key: 'Strict-Transport-Security',
        value: 'max-age=31536000; includeSubDomains',
      });
    }
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  async rewrites() {
    return [
      {
        source: '/spa/api/weighing/:path*',
        destination: `${weighingServiceUrl}/spa/api/weighing/:path*`,
      },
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
