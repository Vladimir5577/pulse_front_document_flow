import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: false,
  devIndicators: false,
  // for local backend
  async rewrites() {
    return [
      {
        source: '/spa/api/:path*',
        destination: `${'http://localhost:8080'}/spa/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
