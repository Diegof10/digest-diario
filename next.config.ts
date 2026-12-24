import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["@modelcontextprotocol/sdk"],
  outputFileTracingIncludes: {
    "/api/mi-campana/[id]/exportar-pdf": ["./src/lib/mi-campana/fonts/**/*"],
  },
};

export default nextConfig;
