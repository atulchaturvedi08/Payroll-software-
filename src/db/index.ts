import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
}

export const createPool = () => {
  if (!global._postgresPool) {
    const poolMaxRaw = Number(process.env['SQL_POOL_MAX'] || 20);
    const poolMax = Number.isFinite(poolMaxRaw) ? Math.max(5, Math.min(50, Math.floor(poolMaxRaw))) : 20;

    global._postgresPool = new Pool({
      host: process.env['SQL_HOST'],
      user: process.env['SQL_USER'],
      password: process.env['SQL_PASSWORD'],
      database: process.env['SQL_DB_NAME'],
      max: poolMax,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 15000,
      statement_timeout: 10000,
      query_timeout: 15000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
      allowExitOnIdle: true,
    });

    global._postgresPool.on('error', (err: Error & { code?: string }) => {
      const msg = err?.message || '';
      const code = err?.code || '';
      // Cloud SQL scale-to-zero or proxy may drop idle TCP sockets; pg.Pool replaces them automatically on next query.
      if (
        msg.includes('Connection terminated unexpectedly') ||
        code === 'ECONNRESET' ||
        code === '57P01' ||
        code === '57P02' ||
        code === '57P03'
      ) {
        return;
      }
      console.error('SQL pool error:', msg || err);
    });
  }
  return global._postgresPool;
};

const pool = createPool();
export const db = drizzle(pool, { schema });
