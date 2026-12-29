import { loadConfig } from '../src/infra/config.js';
import { testDatabaseUrl, testPhotosDir } from './test-database.js';

// Every test file talks to the test database, never the development one.
process.env.DATABASE_URL = testDatabaseUrl(loadConfig().DATABASE_URL);
// Uploaded photos go to a temporary folder, never to the real one.
process.env.PHOTOS_DIR = testPhotosDir;
