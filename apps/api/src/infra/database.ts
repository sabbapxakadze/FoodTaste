import { Global, Inject, Module, type OnModuleDestroy } from '@nestjs/common';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { CONFIG, loadConfig, type Config } from './config.js';

export const DATABASE = Symbol('DATABASE');
export type Database = NodePgDatabase;
/** The database itself or an open transaction. */
export type Executor = Database | Parameters<Parameters<Database['transaction']>[0]>[0];

const POOL = Symbol('POOL');

@Global()
@Module({
  providers: [
    { provide: CONFIG, useFactory: loadConfig },
    {
      provide: POOL,
      inject: [CONFIG],
      useFactory: (config: Config) => {
        const pool = new pg.Pool({
          connectionString: config.DATABASE_URL,
          connectionTimeoutMillis: 3000,
        });
        // Without a listener, a dropped idle connection would crash the process.
        pool.on('error', (error) => console.error('Database connection lost:', error.message));
        return pool;
      },
    },
    { provide: DATABASE, inject: [POOL], useFactory: (pool: pg.Pool) => drizzle(pool) },
  ],
  exports: [CONFIG, DATABASE],
})
export class DatabaseModule implements OnModuleDestroy {
  constructor(@Inject(POOL) private readonly pool: pg.Pool) {}

  async onModuleDestroy() {
    await this.pool.end();
  }
}
