import type { NextConfig } from 'next';

const backendUrl = (process.env.NEXT_PUBLIC_BACKEND_URL?.trim() || 'http://localhost:8081').replace(
  /\/+$/,
  '',
);

const nextConfig: NextConfig = {
  reactStrictMode: false,
  devIndicators: false,
  // Иначе /excalidraw/editor/ теряет слэш, а сервер схем ставит его обратно — цикл редиректов.
  skipTrailingSlashRedirect: true,
  turbopack: {
    resolveAlias: {
      'react-aria': './node_modules/react-aria',
      'react-aria/*': './node_modules/react-aria/*',
      'react-aria-components': './node_modules/react-aria-components',
      'react-aria-components/*': './node_modules/react-aria-components/*',
      'react-stately': './node_modules/react-stately',
      'react-stately/*': './node_modules/react-stately/*',
    },
  },
  experimental: {
    optimizePackageImports: ['@gravity-ui/icons', '@heroui/react', '@heroui-pro/react'],
    proxyTimeout: 120_000,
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
      {
        source: '/excalidraw/editor/',
        destination: `${backendUrl}/excalidraw/editor/`,
      },
      {
        source: '/excalidraw/:path*',
        destination: `${backendUrl}/excalidraw/:path*`,
      },
      // npm run dev слушает :3001 и сам не знает про Document Server.
      // nginx на :8081 уже проксирует /onlyoffice/ в контейнер onlyoffice.
      {
        source: '/onlyoffice/:path*',
        destination: `${backendUrl}/onlyoffice/:path*`,
      },
    ];
  },
};

export default nextConfig;
