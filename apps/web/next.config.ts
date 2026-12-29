import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const apiUrl = process.env.API_URL ?? 'http://127.0.0.1:3001';

// The browser only talks to the web app's address; /api is forwarded to the API.
const config: NextConfig = {
  // This repo keeps its own CLAUDE.md files, so Next.js should not write AGENTS.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
  poweredByHeader: false,
  // The development server prints requests; the nearby search carries a position, so it is left out.
  logging: { incomingRequests: { ignore: [/places\/nearby/] } },
  // Pages get a fuller Content-Security-Policy from proxy.ts, which replaces this one.
  async headers() {
    return [
      {
        source: '/((?!api/).*)',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(self)' },
        ],
      },
    ];
  },
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${apiUrl}/api/:path*` }];
  },
};

// next-intl looks for request.ts in src/i18n by default; ours is in src/shared.
export default createNextIntlPlugin('./src/shared/i18n/request.ts')(config);
