import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createStubs } from '../server/vm-stubs.js';
import { buildHouse, createBuilders } from '../web/engine/builders.js';
import { replayScene } from '../web/engine/replay.js';
import { EYE, groundAt, stepWalk } from '../web/engine/walk.js';

const data = JSON.parse(await readFile(new URL('../seed/plot-28.v2.json', import.meta.url)));
const plain = value => JSON.parse(JSON.stringify(value));
function withModel(fn) {
  const stubs = createStubs();
  const previous = globalThis.document;
  globalThis.document = stubs.document;
  try { return fn(stubs.THREE); }
  finally { globalThis.document = previous; }
}
function removeTags(object) {
  if (object?.userData) delete object.userData.furnitureId;
  object?.children?.forEach(removeTags);
}
function player(x = 25.5, z = 21.8, floor = 1.5) {
  return { x, z, f: floor, yaw: Math.PI / 2, pitch: -.08, vy: 0, eyeY: EYE, spin: 0 };
}
function walkTo(P, x, z, model) {
  const start = [P.x, P.z];
  const frames = Math.ceil(Math.hypot(P.x - x, P.z - z) / 7 * 120) + 180;
  for (let i = 0; i < frames; i++) {
    const dx = x - P.x, dz = z - P.z;
    if (Math.hypot(dx, dz) < .07) return;
    P.yaw = Math.atan2(-dx, -dz);
    stepWalk(P, 1 / 120, { KeyW: true }, { x: 0, y: 0 }, model.coll, model.surf, false);
  }
  assert.fail(`Blocked walking from ${start} to ${x},${z}: stopped at ${P.x},${P.z}, floor ${P.f}`);
}

test('empty builder toolkit never assembles a fallback house', () => withModel(THREE => {
  const kit = createBuilders(THREE, new THREE.Scene(), data);
  assert.equal(kit.SITE.children.length, 0);
  assert.equal(kit.coll.length, 0);
  assert.equal(kit.surf.length, 0);
  assert.ok(kit.FG.every(group => group.children.length === 0));
  assert.ok(kit.G.every(group => group.children.length === 1));
}));

test('production replay matches original prototype, and every furniture mesh has its data ID', () => withModel(THREE => {
  const original = buildHouse(THREE, new THREE.Scene());
  const scene = structuredClone(data);
  const before = plain(scene);
  const actual = replayScene(THREE, new THREE.Scene(), scene);
  const ids = new Set(scene.furniture.map(item => item.id));
  const found = new Set();
  function check(object) {
    if (object.type === 'Mesh') {
      assert.ok(ids.has(object.userData.furnitureId));
      found.add(object.userData.furnitureId);
    }
    object.children.forEach(check);
  }
  actual.FG.forEach(check);
  assert.equal(found.size, 119);
  const groups = plain(actual.G);
  groups.forEach(removeTags);
  assert.deepEqual(groups, plain(original.G));
  assert.deepEqual(plain(actual.SITE), plain(original.SITE));
  assert.deepEqual(plain(actual.coll), plain(original.coll));
  assert.deepEqual(plain(actual.surf), plain(original.surf));
  assert.deepEqual(scene, before);
}));

test('scene data alone controls palette, furniture, lights and electrical geometry', () => withModel(THREE => {
  const changed = structuredClone(data);
  changed.palette.wall = '#ff0000';
  changed.ops = [];
  changed.furniture = [];
  changed.lights = [];
  changed.electrical = { points: [], links: [] };
  const root = new THREE.Scene();
  const model = replayScene(THREE, root, changed);
  assert.equal(model.C.wall, 0xff0000);
  assert.equal(model.SITE.children.length, 0);
  assert.equal(model.EL.children.length, 3);
  assert.equal(model.LB.children.length, 0);
  assert.equal(model.WI.children.length, 0);
  assert.equal(model.fans.length, 0);
  assert.equal(model.coll.length, 0);
  assert.equal(root.children.filter(child => child.type === 'PointLight').length, 0);
  const originalRoot = new THREE.Scene();
  replayScene(THREE, originalRoot, data);
  assert.equal(originalRoot.children.filter(child => child.type === 'PointLight').length, 7);
}));

test('furniture-only refresh preserves house, electrical, lights and stair resources', () => withModel(THREE => {
  const root = new THREE.Scene();
  const model = replayScene(THREE, root, data);
  const houseObjects = model.G.map(group => group.children.filter(child => !model.FG.includes(child)));
  const wiring = model.WI;
  const surfaces = plain(model.surf);
  const wallCollisions = model.coll.filter(collision => !collision.fur);
  const sofa = data.furniture.find(item => item.fn === 'sofa');
  const plant = data.furniture.find(item => item.fn === 'plant');
  const originalSofaCollision = plain(model.furniture.get(sofa.id).collisions);
  const next = data.furniture.filter(item => item.id !== plant.id);
  model.rebuildFurniture(next);
  assert.equal(model.furniture.size, 118);
  assert.ok(!model.furniture.has(plant.id));
  assert.deepEqual(model.G.map(group => group.children.filter(child => !model.FG.includes(child))), houseObjects);
  assert.equal(model.WI, wiring);
  assert.deepEqual(plain(model.surf), surfaces);
  assert.deepEqual(model.coll.filter(collision => !collision.fur), wallCollisions);
  assert.deepEqual(plain(model.furniture.get(sofa.id).collisions), originalSofaCollision);
  model.rebuildFurniture(next);
  assert.deepEqual(plain(model.furniture.get(sofa.id).collisions), originalSofaCollision);
  assert.equal(data.furniture.length, 119);
}));

test('invalid scene operations and constructors fail rather than execute arbitrary properties', () => withModel(THREE => {
  assert.throws(() => replayScene(THREE, new THREE.Scene(), {}), /not supported/);
  for (const name of ['constructor', '__proto__', 'madeUp']) {
    assert.throws(() => replayScene(THREE, new THREE.Scene(), { ...data, furniture: [], ops: [[name, { group: 0, args: [] }]] }), /Unknown model operation/);
  }
  assert.throws(() => replayScene(THREE, new THREE.Scene(), { ...data, furniture: [],
    ops: [['box', { group: 0, args: [0, 0, 0, 1, 1, 1, { $material: { type: 'WebGLRenderer' } }] }]] }), /Unknown model material/);
}));

test('walk both dog-leg staircases continuously with actual replayed collisions and surfaces', () => withModel(THREE => {
  const model = replayScene(THREE, new THREE.Scene(), data);
  const P = player();
  for (const targetFloor of [11.5, 21.5]) {
    walkTo(P, 14.6, 21.8, model);
    assert.ok(P.f >= targetFloor - 5.01 && P.f <= targetFloor - 4.99, `Landing floor ${P.f}`);
    walkTo(P, 14.6, 18.4, model);
    walkTo(P, 25.4, 18.4, model);
    assert.equal(P.f, targetFloor);
    if (targetFloor === 11.5) walkTo(P, 25.4, 21.8, model);
  }
  walkTo(P, 29.3, 18.4, model);
  walkTo(P, 32, 10, model);
  assert.equal(P.f, 21.5);
}));

test('movement preserves run speed, diagonal normalization, gravity and furniture collision rules', () => {
  const surface = [{ x0: -100, x1: 100, z0: -100, z1: 100, top: 1.5 }];
  const P = player(0, 0), run = player(0, 0), diagonal = player(0, 0);
  for (let i = 0; i < 120; i++) {
    stepWalk(P, 1 / 120, { KeyW: true }, { x: 0, y: 0 }, [], surface, false);
    stepWalk(run, 1 / 120, { KeyW: true, ShiftLeft: true }, { x: 0, y: 0 }, [], surface, false);
    stepWalk(diagonal, 1 / 120, { KeyW: true, KeyD: true }, { x: 0, y: 0 }, [], surface, false);
  }
  assert.ok(Math.abs(Math.hypot(P.x, P.z) - 7) < 1e-9);
  assert.ok(Math.abs(Math.hypot(run.x, run.z) - 13) < 1e-9);
  assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.z) - 7) < 1e-9);
  const box = { x0: -2, x1: -1, z0: -2, z1: 2, y0: 1.5, y1: 5, fur: true };
  const blocked = player(0, 0), hidden = player(0, 0);
  for (let i = 0; i < 60; i++) {
    stepWalk(blocked, 1 / 120, { KeyW: true }, { x: 0, y: 0 }, [box], surface, false);
    stepWalk(hidden, 1 / 120, { KeyW: true }, { x: 0, y: 0 }, [box], surface, true);
  }
  assert.ok(blocked.x >= -.201);
  assert.ok(hidden.x < -3);
  const falling = player(0, 0, 10);
  for (let i = 0; i < 120; i++) stepWalk(falling, 1 / 120, {}, { x: 0, y: 0 }, [], [], false);
  assert.equal(falling.f, 0);
  assert.equal(groundAt(surface, 0, 0, 0), 0);
});
