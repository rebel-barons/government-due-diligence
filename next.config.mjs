/** @type {import('next').NextConfig} */
// GitHub Pages serves the site under /<repo>/; set NEXT_PUBLIC_BASE_PATH there.
// Leave it empty for local dev or a root-domain host (e.g. Vercel).
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig = {
  output: "export",
  basePath,
  trailingSlash: true,
  images: { unoptimized: true },
};
export default nextConfig;
