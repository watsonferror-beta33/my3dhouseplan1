import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { logEvent } from './log.js';

export function createPool(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) throw new Error('DATABASE_URL is required.');

  let url;
  try {
    url = new URL(connectionString);
    if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error();
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL URL.');
  }

  const local = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(url.hostname);
  // pg URL SSL options otherwise override the explicit SSL configuration.
  for (const key of [...url.searchParams.keys()]) {
    if (key.toLowerCase().startsWith('ssl') || key.toLowerCase() === 'uselibpqcompat') {
      url.searchParams.delete(key);
    }
  }

  return new pg.Pool({
    connectionString: url.toString(),
    ssl: local ? false : { rejectUnauthorized: false },
  });
}

export async function initializeDatabase(pool) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(2828, 1)');
    const sql = await readFile(new URL('./sql/001.sql', import.meta.url), 'utf8');
    await client.query(sql);
    const { rows: [project] } = await client.query(
      `INSERT INTO projects (slug, name) VALUES ($1, $2)
       ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
       RETURNING id`,
      ['plot-28', 'Plot 28, Yafa Springs'],
    );

    for (const [number, label, file] of [
      [1, 'Approved concept', '../seed/plot-28.v1.json'],
      [2, 'Electrical layout 07.12.26', '../seed/plot-28.v2.json'],
    ]) {
      const existing = await client.query(
        'SELECT id FROM versions WHERE project_id = $1 AND number = $2',
        [project.id, number],
      );
      if (existing.rows.length) continue;
      const scene = JSON.parse(await readFile(new URL(file, import.meta.url), 'utf8'));
      await client.query(
        `INSERT INTO versions (project_id, number, label, scene)
         VALUES ($1, $2, $3, $4::jsonb)
         ON CONFLICT (project_id, number) DO NOTHING`,
        [project.id, number, label, JSON.stringify(scene)],
      );
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
  await logEvent('INFO', 'Database schema and seed initialized');
}
