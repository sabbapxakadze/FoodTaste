'use client';

import { createApiClient } from '@foodtaste/api-client';
import type { HealthResponse } from '@foodtaste/contracts';
import { useEffect, useState } from 'react';

const api = createApiClient();

export function HomePage() {
  const [health, setHealth] = useState<HealthResponse | 'unreachable'>();

  useEffect(() => {
    api.getHealth().then(setHealth, () => setHealth('unreachable'));
  }, []);

  return (
    <main>
      <h1>FoodTaste</h1>
      <p role="status">
        {health === undefined && 'Checking...'}
        {health === 'unreachable' && 'API: unreachable'}
        {typeof health === 'object' && `API: up. Database: ${health.database}.`}
      </p>
    </main>
  );
}
