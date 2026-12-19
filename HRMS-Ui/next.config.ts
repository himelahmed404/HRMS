import type { NextConfig } from "next";
import { loadEnvConfig } from "@next/env";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const uiRoot = dirname(fileURLToPath(import.meta.url));
const projectRoot = resolve(uiRoot, "..");
const isDevelopment = process.env.NODE_ENV !== "production";

const rootEnv = loadEnvConfig(projectRoot, isDevelopment, console, true).parsedEnv ?? {};
loadEnvConfig(uiRoot, isDevelopment, console, true);
for (const [key, value] of Object.entries(rootEnv)) {
  if (process.env[key] === undefined) {
    process.env[key] = value;
  }
}

const nextConfig: NextConfig = {
  /* config options here */
  output: "standalone",
  experimental: {
    agentUpgrade: "security",
  },
  cacheComponents: true,
  partialPrefetching: true,
  reactCompiler: true,
  allowedDevOrigins: ["192.168.1.10", "localhost", "127.0.0.1"],
  async redirects() {
    return [
      {
        source: "/time-off",
        destination: "/leave-request",
        permanent: false,
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
