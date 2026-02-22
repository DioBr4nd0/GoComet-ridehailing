import { Pool } from 'pg';

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432'),
  database: process.env.DB_NAME || 'ridehailing',
  user: process.env.DB_USER || 'ridehailing',
  password: process.env.DB_PASSWORD || 'ridehailing123',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

export const query = async <T>(text: string, params?: unknown[]): Promise<T[]> => {
  const start = Date.now();
  const result = await pool.query(text, params);
  const duration = Date.now() - start;
  if (duration > 100) {
    console.log(`Slow query (${duration}ms):`, text.substring(0, 100));
  }
  return result.rows;
};

export const transaction = async <T>(callback: (client: { query: <R = unknown>(text: string, params?: unknown[]) => Promise<{ rows: R[] }> }) => Promise<T>): Promise<T> => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback({
      query: async (text: string, params?: unknown[]) => {
        const res = await client.query(text, params);
        return { rows: res.rows };
      }
    });
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
};

export const closePool = async () => {
  await pool.end();
};

export default pool;
