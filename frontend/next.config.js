/** @type {import('next').NextConfig} */
const BACKEND_URL =
  process.env.NEXT_PUBLIC_BACKEND_URL ||
  "https://biorx-verify-backend.onrender.com";

const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${BACKEND_URL}/api/:path*`,
      },
    ];
  },
  images: {
    remotePatterns: [
      { protocol: "http",  hostname: "localhost" },
      { protocol: "http",  hostname: "192.168.1.16" },
      { protocol: "https", hostname: "*.onrender.com" },
      { protocol: "https", hostname: "*.vercel.app" },
    ],
  },
};

module.exports = nextConfig;
