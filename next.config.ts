import type { NextConfig } from 'next';

const backendUrl = (process.env.NEXT_PUBLIC_BACKEND_URL?.trim() || 'http://localhost:8081').replace(
  /\/+$/,
  '',
);

const nextConfig: NextConfig = {
  reactStrictMode: false,
  devIndicators: false,
  experimental: {
    optimizePackageImports: ['@gravity-ui/icons', '@heroui/react', '@heroui-pro/react'],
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
        // local mercury with dev server
        source: '/.well-known/:path*',
        destination: 'http://31.133.49.124:8077/.well-known/:path*'
      },
    ];
  },
};

export default nextConfig;
