import { healthResponseSchema, type HealthResponse } from '@foodtaste/contracts';

/** `baseUrl` is empty on the web (same address) and the API's address on phones. */
export function createApiClient(baseUrl = '') {
  return {
    async getHealth(): Promise<HealthResponse> {
      // 503 also carries a health body, so the status is not checked before parsing.
      const response = await fetch(`${baseUrl}/api/v1/health`, { cache: 'no-store' });
      return healthResponseSchema.parse(await response.json());
    },
  };
}
