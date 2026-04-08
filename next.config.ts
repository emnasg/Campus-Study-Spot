import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      allowedOrigins: ['localhost:3000', '127.0.0.1:3000', '*.github.dev', '*.app.github.dev'],
    },
  },
};

export default nextConfig;
