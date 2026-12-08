import assert from 'node:assert/strict';

const base = new URL(process.env.SMOKE_URL || 'http://127.0.0.1:3000');
async function get(path, json = true) {
  const response = await fetch(new URL(path, base), { signal: AbortSignal.timeout(20000) });
  assert.equal(response.status, 200, `GET ${path}: ${response.status}`);
  console.log(`PASS GET ${path} · HTTP 200`);
  return json ? response.json() : response.text();
}
try {
  assert.deepEqual(await get('/api/health'), { ok: true });
  const projects = await get('/api/projects');
  assert.ok(projects.some(project => project.slug === 'plot-28'));
  const versions = [];
  for (const n of [1, 2]) {
    const record = await get(`/api/projects/plot-28/versions/${n}`);
    assert.ok(Array.isArray(record.scene.ops) && record.scene.ops.length > 0);
    versions.push(record);
  }
  const scene = structuredClone(versions[1].scene);
  const label = 'Smoke test';
  const response = await fetch(new URL('/api/projects/plot-28/versions', base), {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ label, scene }), signal: AbortSignal.timeout(20000),
  });
  assert.equal(response.status, 201, `POST version: ${response.status}`);
  const saved = await response.json();
  assert.equal(saved.label, label);
  assert.ok(saved.number > 2);
  assert.deepEqual(saved.scene, scene);
  assert.deepEqual(await get(`/api/projects/plot-28/versions/${saved.number}`), saved);
  console.log(`PASS POST/read-back · created version ${saved.number}`);
  for (let i = 0; i < versions.length; i++) {
    assert.deepEqual(await get(`/api/projects/plot-28/versions/${i + 1}`), versions[i]);
  }
  for (const path of ['/', '/project.html', '/viewer.html']) await get(path, false);
  console.log('PASS smoke · original versions unchanged');
} catch (error) {
  console.error(`FAIL smoke · ${error.message}`);
  process.exitCode = 1;
}
