import pg from 'pg';

export interface Db {
  /** True when DATABASE_URL was provided. */
  readonly configured: boolean;
  /** True when a trivial query succeeds. Never throws. */
  ping(): Promise<boolean>;
  close(): Promise<void>;
}

/** The pool is created on first use, so the API starts without a database. */
export function createDb(databaseUrl?: string): Db {
  let pool: InstanceType<typeof pg.Pool> | undefined;

  const getPool = () => {
    if (!pool) {
      pool = new pg.Pool({ connectionString: databaseUrl, max: 5, connectionTimeoutMillis: 2000 });
      // Idle client errors must not crash the process.
      pool.on('error', () => {});
    }
    return pool;
  };

  return {
    configured: !!databaseUrl,
    async ping() {
      if (!databaseUrl) return false;
      try {
        await getPool().query('select 1');
        return true;
      } catch {
        return false;
      }
    },
    async close() {
      if (pool) {
        const p = pool;
        pool = undefined;
        await p.end();
      }
    },
  };
}
