import type { NextConfig } from "next";
import { NOINDEX, SECURITY_HEADERS } from "./src/config/security-headers";
import { stateBoardConfig } from "./src/config/state-board";

export { NOINDEX, SECURITY_HEADERS };

const nextConfig: NextConfig = {
  // The root CLAUDE.md stays the single source of agent instructions.
  agentRules: false,
  poweredByHeader: false,
  // The trailing-slash redirect is src/proxy.ts's: the router's went out without the headers below.
  skipTrailingSlashRedirect: true,
  // Workspace packages are TypeScript sources, without build (21 §4 J1-E; arbitration PL-07).
  transpilePackages: [
    "@influx/contracts",
    "@influx/ui",
    "@influx/web-platform",
  ],
  // Every response (03 §6.5, §7.1); the pages get their CSP with a nonce from src/proxy.ts.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [...SECURITY_HEADERS],
      },
    ];
  },
  // The component state board (RUC-01, D88): a page extension, present only in development with the
  // flag on, absent otherwise (src/config/state-board.ts).
  ...stateBoardConfig(process.env),
};

export default nextConfig;
