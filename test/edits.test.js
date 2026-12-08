import test from 'node:test';
import assert from 'node:assert/strict';
import { editFurniture } from '../web/engine/edits.js';

const items = [{ id: 'sofa', fn: 'sofa', args: [1, 2], order: 1 }, { id: 'plant', fn: 'plant', args: [3, 4], order: 2 }];

test('furniture nudges use half-foot plan increments and never mutate the opened version', () => {
  const snapshot = structuredClone(items);
  const half = editFurniture(items, 'sofa', 'ArrowRight');
  const whole = editFurniture(half, 'sofa', 'ArrowRight');
  assert.deepEqual(half[0].edit, { x: .5, z: 0, rotation: 0 });
  assert.deepEqual(whole[0].edit, { x: 1, z: 0, rotation: 0 });
  assert.equal(whole[1], items[1]);
  assert.deepEqual(items, snapshot);
  const north = editFurniture(whole, 'sofa', 'ArrowUp');
  assert.equal(north[0].edit.z, -.5);
  const back = editFurniture(editFurniture(north, 'sofa', 'ArrowDown'), 'sofa', 'ArrowLeft');
  assert.equal(back[0].edit.z, 0);
  assert.equal(back[0].edit.x, .5);
});

test('rotation is 90 degrees around its own centre; delete removes only the selected ID', () => {
  let rotated = items;
  for (let turn = 1; turn <= 4; turn++) {
    rotated = editFurniture(rotated, 'sofa', 'rotate');
    assert.equal(rotated[0].edit.rotation, turn % 4 * Math.PI / 2);
  }
  assert.deepEqual(editFurniture(rotated, 'plant', 'delete'), [rotated[0]]);
  assert.equal(items.length, 2);
  assert.equal(editFurniture(items, 'absent', 'delete'), items);
  assert.equal(editFurniture(items, 'sofa', 'constructor'), items);
});
