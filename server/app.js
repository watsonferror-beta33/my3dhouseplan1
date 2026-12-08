import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import { fileURLToPath } from 'node:url';
import { logEvent } from './log.js';

export async function createApp({ pool, logger = false }) {
  const app = Fastify({ logger, bodyLimit: 2 * 1024 * 1024 });

  app.setErrorHandler(async (error, request, reply) => {
    const status = Number.isInteger(error.statusCode) && error.statusCode >= 400 && error.statusCode < 600
      ? error.statusCode : 500;
    const messages = {
      400: 'Invalid request',
      404: 'Not found',
      413: 'Request body exceeds 2 MiB',
      415: 'Unsupported media type',
    };
    if (status >= 500) {
      await logEvent('ERROR', 'API request failed').catch(() => {});
    }
    return reply.code(status).send({ error: messages[status] || (status >= 500 ? 'Internal server error' : 'Request rejected') });
  });
  app.setNotFoundHandler((request, reply) => reply.code(404).send({ error: 'Not found' }));

  app.get('/api/health', async () => {
    await pool.query('SELECT 1');
    return { ok: true };
  });

  app.get('/api/projects', async () => {
    const { rows } = await pool.query(
      `SELECT p.slug, p.name, v.number AS latest_version, v.label AS latest_label
       FROM projects p
       LEFT JOIN LATERAL (
         SELECT number, label FROM versions WHERE project_id = p.id
         ORDER BY number DESC LIMIT 1
       ) v ON true
       ORDER BY p.slug`,
    );
    return rows;
  });

  app.get('/api/projects/:slug', async (request, reply) => {
    const { rows: [project] } = await pool.query(
      'SELECT id, slug, name, created_at FROM projects WHERE slug = $1',
      [request.params.slug],
    );
    if (!project) return reply.code(404).send({ error: 'Project not found' });
    const { rows: versions } = await pool.query(
      'SELECT number, label, created_at FROM versions WHERE project_id = $1 ORDER BY number',
      [project.id],
    );
    return { ...project, versions };
  });

  app.get('/api/projects/:slug/versions/:n', async (request, reply) => {
    const { slug, n } = request.params;
    const number = Number(n);
    if (!/^\d+$/.test(n) || !Number.isInteger(number) || number < 1 || number > 2147483647) {
      return reply.code(400).send({ error: 'Version number must be a positive PostgreSQL integer' });
    }
    const { rows: [version] } = await pool.query(
      `SELECT v.* FROM versions v JOIN projects p ON p.id = v.project_id
       WHERE p.slug = $1 AND v.number = $2`,
      [slug, number],
    );
    if (!version) return reply.code(404).send({ error: 'Version not found' });
    return version;
  });

  app.post('/api/projects/:slug/versions', async (request, reply) => {
    const { label, scene } = request.body || {};
    if (typeof label !== 'string' || !label.trim() || !scene || typeof scene !== 'object'
      || Array.isArray(scene) || !Array.isArray(scene.ops)) {
      return reply.code(400).send({ error: 'A nonempty label and a scene object with an ops array are required' });
    }

    const client = await pool.connect();
    let version;
    try {
      await client.query('BEGIN');
      const { rows: [project] } = await client.query(
        'SELECT id FROM projects WHERE slug = $1 FOR UPDATE',
        [request.params.slug],
      );
      if (!project) {
        await client.query('ROLLBACK');
        return reply.code(404).send({ error: 'Project not found' });
      }
      const { rows: [next] } = await client.query(
        'SELECT COALESCE(MAX(number), 0) + 1 AS number FROM versions WHERE project_id = $1',
        [project.id],
      );
      ({ rows: [version] } = await client.query(
        `INSERT INTO versions (project_id, number, label, scene)
         VALUES ($1, $2, $3, $4::jsonb) RETURNING *`,
        [project.id, next.number, label.trim(), JSON.stringify(scene)],
      ));
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      client.release();
    }
    await logEvent('INFO', `Version created: ${version.number}`).catch(() => {});
    return reply.code(201).send(version);
  });

  await app.register(fastifyStatic, {
    root: fileURLToPath(new URL('../web/', import.meta.url)),
  });
  return app;
}
