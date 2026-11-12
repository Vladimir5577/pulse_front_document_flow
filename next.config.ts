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
