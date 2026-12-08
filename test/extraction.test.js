import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { parse } from 'acorn';
import { extractPrototype, prototypeScript } from '../server/extraction.js';
import { createStubs } from '../server/vm-stubs.js';

const html = await readFile(new URL('../reference/prototype.html', import.meta.url), 'utf8');
const script = prototypeScript(html);
const result = extractPrototype(html);
const plain = value => JSON.parse(JSON.stringify(value));

function moduleModel() {
  const sandbox = createStubs();
  vm.runInNewContext(`${result.builders.replaceAll('export function', 'function')}\nglobalThis.model=buildHouse(THREE,new THREE.Scene());`, sandbox);
  return { model: sandbox.model, THREE: sandbox.THREE };
}

function functions(source, module = false) {
  const result = new Map();
  function visit(node) {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'FunctionDeclaration') result.set(node.id.name, source.slice(node.start, node.end));
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) value.forEach(visit);
      else if (value && typeof value === 'object') visit(value);
    }
  }
  visit(parse(source, { ecmaVersion: 'latest', sourceType: module ? 'module' : 'script' }));
  return result;
}

test('all source-call counts match text counts, and seeds are deterministic', async () => {
  assert.equal(result.counts.length, 27);
  for (const row of result.counts) assert.equal(row.source, row.grep, row.builder);
  assert.equal(result.data.ops.length, 140);
  assert.equal(result.data.furniture.length, 119);
  assert.equal(result.data.rooms.length, 23);
  assert.equal(result.data.viewpoints.length, 11);
  assert.equal(result.data.lights.length, 7);
  assert.equal(result.data.electrical.points.length, 55);
  assert.equal(result.data.electrical.links.length, 17);
  assert.deepEqual(result.data, extractPrototype(html).data);
  const v1 = JSON.parse(await readFile(new URL('../seed/plot-28.v1.json', import.meta.url)));
  const v2 = JSON.parse(await readFile(new URL('../seed/plot-28.v2.json', import.meta.url)));
  assert.deepEqual(v2, result.data);
  assert.deepEqual(v1, { ...v2, electrical: { points: [], links: [] } });
  assert.equal(await readFile(new URL('../web/engine/builders.js', import.meta.url), 'utf8'), result.builders);
});

test('every original model helper is copied byte-for-byte', () => {
  const original = functions(script);
  const generated = functions(result.builders, true);
  for (const [name, source] of generated) {
    if (!['buildHouse', 'createBuilders', 'buildElectrical'].includes(name)) assert.equal(source, original.get(name), name);
  }
  assert.equal(generated.get('label'), original.get('label'));
  assert.ok(result.builders.includes(script.slice(script.indexOf('/* ---------- materials & textures'), script.indexOf('/* ---------- geometry helpers'))));
});

test('generated buildHouse reproduces original model, collision and surface arrays', () => {
  const sandbox = createStubs();
  vm.runInNewContext(script.replace('/* ---------- player ---------- */',
    'globalThis.model={G,SITE,coll,surf};\n/* ---------- player ---------- */'), sandbox);
  const { model } = moduleModel();
  assert.deepEqual(plain(model.G), plain(sandbox.model.G));
  assert.deepEqual(plain(model.SITE), plain(sandbox.model.SITE));
  assert.deepEqual(plain(model.coll), plain(sandbox.model.coll));
  assert.deepEqual(plain(model.surf), plain(sandbox.model.surf));
  assert.deepEqual(plain({ coll: model.coll, surf: model.surf }), result.metadata);
});

test('seed ops and furniture reconstruct the original scene, including direct mesh edits', () => {
  const { model, THREE } = moduleModel();
  const expected = plain({ G: model.G, SITE: model.SITE, coll: model.coll, surf: model.surf });
  model.G.forEach((group, i) => { group.children = [model.FG[i]]; model.FG[i].children = []; });
  model.SITE.children = [];
  model.coll.length = 0;
  model.surf.length = 0;
  function decode(value) {
    if (typeof value === 'string' && value.startsWith('@')) return Number(`0x${result.data.palette[value.slice(1)].slice(1)}`);
    if (value === null || typeof value !== 'object') return value;
    if (value.$texture) return model.textures[value.$texture];
    if (value.$vector) return new THREE.Vector3(...value.$vector);
    if (value.$material) {
      const { type, ...options } = value.$material;
      const material = Object.fromEntries(Object.entries(options).map(([key, item]) => [key,
        key === 'color' && typeof item === 'string' && item.startsWith('#') ? Number(`0x${item.slice(1)}`) : decode(item)]));
      return new THREE[type](material);
    }
    if (value.points) {
      const shape = new THREE.Shape();
      value.points.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y));
      return shape;
    }
    if (Array.isArray(value)) return value.map(decode);
    return value;
  }
  function replay(fn, entry, furniture = false) {
    const parent = entry.group === 'site' ? model.SITE : (furniture ? model.FG : model.G)[entry.group];
    let object;
    const before = model.coll.length;
    if (fn === 'surface') model.surf.push(...entry.args);
    else if (fn === 'solid') model.builders.solid(...entry.args);
    else if (fn === 'mesh') {
      const geometry = new THREE[entry.geometry.type](...entry.geometry.args.map(decode));
      geometry.rotateX(entry.geometry.rotationX);
      object = new THREE.Mesh(geometry, decode(entry.material));
      parent.add(object);
    } else object = model.builders[fn](parent, ...entry.args.map(decode));
    for (let i = before; i < model.coll.length; i++) model.coll[i].fur = furniture || !!entry.furniture;
    if (object && entry.transform) {
      object.position.set(...entry.transform.position);
      object.rotation.set(...entry.transform.rotation);
      object.material = decode(entry.material);
    }
  }
  let next = 0;
  for (let order = 0; order <= result.data.ops.length; order++) {
    while (result.data.furniture[next]?.order === order) {
      const entry = result.data.furniture[next++]; replay(entry.fn, entry, true);
    }
    if (order < result.data.ops.length) replay(...result.data.ops[order]);
  }
  assert.equal(next, result.data.furniture.length);
  model.G[0].add(model.EL);
  assert.deepEqual(plain({ G: model.G, SITE: model.SITE, coll: model.coll, surf: model.surf }), expected);
});

test('palette tags, furniture IDs, electrical links and CDN version are preserved', () => {
  const { data } = result;
  assert.equal(Object.keys(data.palette).length, 15);
  for (const color of Object.values(data.palette)) assert.match(color, /^#[0-9a-f]{6}$/);
  assert.ok(JSON.stringify(data.ops).includes('@wall'));
  assert.ok(JSON.stringify(data.furniture).includes('@walnut'));
  assert.equal(new Set(data.furniture.map(item => item.id)).size, 119);
  assert.equal(data.furniture[0].id, 'f001');
  const ids = new Set(data.electrical.points.map(point => point.id));
  for (const link of data.electrical.links) {
    assert.ok(ids.has(link.from));
    for (const target of link.to) assert.ok(ids.has(target));
  }
  assert.equal(data.lights[0].y, 8);
  assert.match(html, /https:\/\/cdn.jsdelivr.net\/npm\/three@0.160.0\/build\/three.min.js/);
});
