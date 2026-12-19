import pg from 'pg';
import { ApiError } from './errors';

/** The minimal query surface repositories need. A pg Pool satisfies it; tests pass a fake. */
export interface Queryable {
  query<R extends object = Record<string, unknown>>(
    text: string,
    params?: unknown[],
  ): Promise<{ rows: R[]; rowCount?: number | null }>;
}

export interface Db extends Queryable {
  /** True when DATABASE_URL was provided. */
  readonly configured: boolean;
  /** True when a trivial query succeeds. Never throws. */
  ping(): Promise<boolean>;
  close(): Promise<void>;
  /** Runs fn on one connection inside BEGIN/COMMIT. Rolls back and rethrows on error. */
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
}

/** Runs fn in a transaction. Falls back to the db itself when it has no transaction support (fakes). */
export function withTransaction<T>(db: Queryable & Partial<Pick<Db, 'transaction'>>, fn: (tx: Queryable) => Promise<T>): Promise<T> {
  return db.transaction ? db.transaction(fn) : fn(db);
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
    async query<R extends object = Record<string, unknown>>(text: string, params?: unknown[]) {
      if (!databaseUrl) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured');
      try {
        const res = await getPool().query(text, params);
        return { rows: res.rows as R[], rowCount: res.rowCount };
      } catch (err) {
        // Connection-level failures (no SQLSTATE) mean the database is down; SQL errors stay 500.
        if (!(err as { code?: unknown }).code || /^(ECONN|ETIMEDOUT|ENOTFOUND)/.test(String((err as { code?: unknown }).code))) {
          throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is unreachable');
        }
        throw err;
      }
    },
    async transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T> {
      if (!databaseUrl) throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is not configured');
      let client;
      try {
        client = await getPool().connect();
      } catch {
        throw new ApiError(503, 'DB_UNAVAILABLE', 'Database is unreachable');
      }
      const tx: Queryable = {
        async query<R extends object = Record<string, unknown>>(text: string, params?: unknown[]) {
          const res = await client.query(text, params);
          return { rows: res.rows as R[], rowCount: res.rowCount };
        },
      };
      try {
        await client.query('BEGIN');
        const out = await fn(tx);
        await client.query('COMMIT');
        return out;
      } catch (err) {
        try {
          await client.query('ROLLBACK');
        } catch {
          // connection already broken
        }
        throw err;
      } finally {
        client.release();
      }
    },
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
