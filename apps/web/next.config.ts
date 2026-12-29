import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const apiUrl = process.env.API_URL ?? 'http://localhost:3001';

// The browser only talks to the web app's address; /api is forwarded to the API.
const config: NextConfig = {
  // This repo keeps its own CLAUDE.md files, so Next.js should not write AGENTS.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }];
  },
};

// next-intl looks for request.ts in src/i18n by default; ours is in src/shared.
export default createNextIntlPlugin('./src/shared/i18n/request.ts')(config);
