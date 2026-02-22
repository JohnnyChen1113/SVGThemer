/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Allow SVG uploads to be served
  images: { unoptimized: true },
};

module.exports = nextConfig;
