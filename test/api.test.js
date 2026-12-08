import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createPool, initializeDatabase } from '../server/db.js';
import { createApp } from '../server/app.js';

function errorResponse(response, code) {
  assert.equal(response.statusCode, code, response.body.slice(0, 200));
  assert.deepEqual(Object.keys(response.json()), ['error']);
}

test('Home and Project navigation assets are served without database access', async () => {
  const app = await createApp({ pool: { query: async () => assert.fail('Static pages must not query the database') } });
  try {
    const home = await app.inject('/');
    assert.equal(home.statusCode, 200);
    assert.match(home.headers['content-type'], /text\/html/);
    assert.match(home.body, /id="projects"/);
    assert.match(home.body, /src="\/main.js"/);
    assert.doesNotMatch(home.body, /importmap|import 'three'/);
    const project = await app.inject('/project.html?p=plot-28');
    assert.equal(project.statusCode, 200);
    assert.match(project.headers['content-type'], /text\/html/);
    assert.match(project.body, /id="versions"/);
    assert.match(project.body, /Walk through latest/);
    assert.match(project.body, /src="\/project.js"/);
    for (const path of ['/main.js', '/project.js', '/app.css']) {
      const response = await app.inject(path);
      assert.equal(response.statusCode, 200);
      assert.match(response.headers['content-type'], path.endsWith('.css') ? /text\/css/ : /javascript/);
    }
  } finally { await app.close(); }
});

test('database URL is required; only remote database connections force TLS', async () => {
  assert.throws(() => createPool(''), /DATABASE_URL is required/);
  assert.throws(() => createPool('not-a-url'), /valid PostgreSQL URL/);
  for (const host of ['localhost', '127.0.0.1', '[::1]']) {
    const pool = createPool(`postgresql://app@${host}/house`);
    assert.equal(pool.options.ssl, false);
    await pool.end();
  }
  const pool = createPool('postgresql://app@example.invalid/house?sslmode=require&sslcert=ignore');
  assert.deepEqual(pool.options.ssl, { rejectUnauthorized: false });
  assert.ok(!pool.options.connectionString.includes('sslmode'));
  await pool.end();
});

test('JSON errors do not expose database errors', async () => {
  const pool = { query: async () => { throw new Error('private database details'); } };
  const app = await createApp({ pool });
  try {
    const response = await app.inject('/api/health');
    errorResponse(response, 500);
    assert.equal(response.json().error, 'Internal server error');
    assert.ok(!response.body.includes('private'));
  } finally { await app.close(); }
});

test('PostgreSQL startup, seed preservation, API, validation and concurrent saves', {
  skip: process.env.TEST_DATABASE_URL ? false : 'Set TEST_DATABASE_URL to a fresh throwaway PostgreSQL database',
}, async t => {
  const pool = createPool(process.env.TEST_DATABASE_URL);
  let app;
  try {
    await initializeDatabase(pool);
    const before = (await pool.query('SELECT * FROM versions ORDER BY number')).rows;
    await Promise.all([initializeDatabase(pool), initializeDatabase(pool)]);
    assert.deepEqual((await pool.query('SELECT * FROM versions ORDER BY number')).rows, before);
    assert.equal(before.length, 2);
    app = await createApp({ pool });

    await t.test('health and all read endpoints', async () => {
      const health = await app.inject('/api/health');
      assert.equal(health.statusCode, 200);
      assert.deepEqual(health.json(), { ok: true });
      const list = await app.inject('/api/projects');
      assert.deepEqual(list.json(), [{ slug: 'plot-28', name: 'Plot 28, Yafa Springs',
        latest_version: 2, latest_label: 'Electrical layout 07.12.26' }]);
      const detail = (await app.inject('/api/projects/plot-28')).json();
      assert.equal(detail.slug, 'plot-28');
      assert.deepEqual(detail.versions.map(v => v.number), [1, 2]);
      assert.ok(detail.versions.every(v => v.created_at && !('scene' in v)));
      assert.ok(!JSON.stringify(detail).includes('"ops"'));
      const version = await app.inject('/api/projects/plot-28/versions/2');
      assert.equal(version.statusCode, 200);
      const expected = JSON.parse(await readFile(new URL('../seed/plot-28.v2.json', import.meta.url)));
      assert.deepEqual(version.json().scene, expected);
      const v1 = (await app.inject('/api/projects/plot-28/versions/1')).json();
      assert.deepEqual(v1.scene.electrical, { points: [], links: [] });
      const home = await app.inject('/');
      assert.equal(home.statusCode, 200);
      assert.match(home.headers['content-type'], /text\/html/);
      assert.match(home.body, /\/main.js/);
      assert.match(home.body, /id="projects"/);
      assert.ok(!home.headers['x-frame-options']);
      const js = await app.inject('/main.js');
      assert.equal(js.statusCode, 200);
      assert.match(js.body, /\/api\/projects/);
      assert.equal((await app.inject('/engine/builders.js')).statusCode, 200);
    });

    await t.test('404s, invalid numbers, input validation, JSON parsing, body size and static containment', async () => {
      for (const path of ['/api/missing', '/api/projects/missing', '/api/projects/plot-28/versions/999',
        '/api/projects/missing/versions/1', '/reference/prototype.html', '/seed/plot-28.v2.json', '/server/db.js']) {
        errorResponse(await app.inject(path), 404);
      }
      for (const n of ['0', '-1', '1.2', 'abc', '2147483648']) {
        errorResponse(await app.inject(`/api/projects/plot-28/versions/${n}`), 400);
      }
      for (const payload of [{}, { label: 'Test' }, { label: 'Test', scene: {} },
        { label: 'Test', scene: { ops: {} } }, { label: ' ', scene: { ops: [] } },
        { label: 5, scene: { ops: [] } }, null]) {
        errorResponse(await app.inject({ method: 'POST', url: '/api/projects/plot-28/versions', payload,
          headers: { 'content-type': 'application/json' } }), 400);
      }
      errorResponse(await app.inject({ method: 'POST', url: '/api/projects/plot-28/versions',
        headers: { 'content-type': 'application/json' }, payload: '{bad json' }), 400);
      errorResponse(await app.inject({ method: 'POST', url: '/api/projects/plot-28/versions',
        payload: { label: 'too large', scene: { ops: [], extra: 'x'.repeat(2 * 1024 * 1024) } } }), 413);
      errorResponse(await app.inject({ method: 'POST', url: '/api/projects/missing/versions',
        payload: { label: 'Missing', scene: { ops: [] } } }), 404);
      errorResponse(await app.inject('/api/projects/%27%20OR%201%3D1--'), 404);
    });

    await t.test('concurrent saves allocate distinct consecutive versions and persist exactly', async () => {
      const slug = `test-${randomUUID()}`;
      const { rows: [project] } = await pool.query(
        'INSERT INTO projects(slug,name) VALUES($1,$2) RETURNING id', [slug, 'Test fixture']);
      const scene = { ops: [['wall', { group: 0, args: [1, 2] }]], furniture: [] };
      try {
        const responses = await Promise.all(Array.from({ length: 8 }, (_, i) => app.inject({
          method: 'POST', url: `/api/projects/${slug}/versions`, payload: { label: `Edit ${i}`, scene },
        })));
        for (const response of responses) {
          assert.equal(response.statusCode, 201, response.body);
          assert.deepEqual(response.json().scene, scene);
          const saved = await app.inject(`/api/projects/${slug}/versions/${response.json().number}`);
          assert.deepEqual(saved.json(), response.json());
        }
        assert.deepEqual(responses.map(r => r.json().number).sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8]);
        const list = (await app.inject('/api/projects')).json();
        assert.equal(list.find(p => p.slug === slug).latest_version, 8);
      } finally {
        await pool.query('DELETE FROM projects WHERE id = $1', [project.id]);
      }
    });
  } finally {
    await app?.close();
    await pool.end();
  }
});
