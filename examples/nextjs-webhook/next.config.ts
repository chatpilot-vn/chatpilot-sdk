import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@chatpilot/sdk"],
  // This example has its own lockfile. Without this, Next.js walks up to the SDK lockfile.
  outputFileTracingRoot: path.dirname(fileURLToPath(import.meta.url)),
  eslint: { ignoreDuringBuilds: true },
};

export default nextConfig;
