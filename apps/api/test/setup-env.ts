import { loadConfig } from '../src/infra/config.js';
import { testDatabaseUrl } from './test-database.js';

// Every test file talks to the test database, never the development one.
process.env.DATABASE_URL = testDatabaseUrl(loadConfig().DATABASE_URL);
