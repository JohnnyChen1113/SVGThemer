/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  basePath: '/svgthemer',
  // Allow SVG uploads to be served
  images: { unoptimized: true },
};

module.exports = nextConfig;
