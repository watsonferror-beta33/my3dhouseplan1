import { createBuilders } from './builders.js';

export function replayScene(THREE, root, data) {
  if (data?.schema !== 'ops-v1' || !Array.isArray(data.ops) || !Array.isArray(data.furniture)
    || !data.palette || !data.levels || !Array.isArray(data.rooms) || !Array.isArray(data.viewpoints)
    || !Array.isArray(data.lights) || !Array.isArray(data.electrical?.points) || !Array.isArray(data.electrical.links)) {
    throw new Error('This house model is not supported.');
  }
  const kit = createBuilders(THREE, root, data);
  const materials = new Set();
  const materialTypes = { MeshLambertMaterial: THREE.MeshLambertMaterial, MeshBasicMaterial: THREE.MeshBasicMaterial };
  const geometries = { ShapeGeometry: THREE.ShapeGeometry };
  function decode(value) {
    if (typeof value === 'string' && value.startsWith('@')) {
      const hex = data.palette[value.slice(1)];
      if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error('Invalid model palette.');
      return Number.parseInt(hex.slice(1), 16);
    }
    if (value === null || typeof value !== 'object') return value;
    if (Array.isArray(value)) return value.map(decode);
    if (value.$texture) {
      if (!Object.hasOwn(kit.textures, value.$texture)) throw new Error('Unknown model texture.');
      return kit.textures[value.$texture];
    }
    if (value.$vector) return new THREE.Vector3(...value.$vector);
    if (value.$material) {
      const { type, ...options } = value.$material;
      if (!Object.hasOwn(materialTypes, type)) throw new Error('Unknown model material.');
      const resolved = {};
      for (const [key, item] of Object.entries(options)) {
        if (!['color', 'map', 'side', 'transparent', 'opacity', 'depthWrite', 'depthTest'].includes(key)) {
          throw new Error('Unknown material property.');
        }
        resolved[key] = key === 'color' && typeof item === 'string' && item.startsWith('#')
          ? Number.parseInt(item.slice(1), 16) : decode(item);
      }
      const material = type === 'MeshLambertMaterial'
        ? kit.materials.M(resolved.color, Object.fromEntries(Object.entries(resolved).filter(([key]) => key !== 'color')))
        : new materialTypes[type](resolved);
      materials.add(material);
      return material;
    }
    if (value.points) {
      const shape = new THREE.Shape();
      value.points.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y));
      return shape;
    }
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, decode(item)]));
  }
  function tag(object, id) {
    if (object.type === 'Mesh') object.userData.furnitureId = id;
    object.children.forEach(child => tag(child, id));
  }
  const furniture = new Map();
  const collisionOwners = new Map();
  data.ops.forEach(([name, op], index) => {
    if (name !== 'solid' || !op.furniture) return;
    const [x0, z0, x1, z1, y0, y1] = op.args;
    const candidates = data.furniture.filter(item => item.fn === 'box' && item.order === index
      && [item.args[0] - x0, item.args[2] - z0, item.args[3] - x1, item.args[5] - z1].every(n => Math.abs(n) < .11));
    candidates.sort((a, b) => Math.abs(a.args[1] - y0) + Math.abs(a.args[4] - y1)
      - Math.abs(b.args[1] - y0) - Math.abs(b.args[4] - y1));
    if (candidates.length) collisionOwners.set(index, candidates[0].id);
  });
  function replay(name, entry, isFurniture = false) {
    const parent = entry.group === 'site' ? kit.SITE : (isFurniture ? kit.FG : kit.G)[entry.group];
    const before = parent?.children.length;
    const collisions = kit.coll.length;
    let object;
    if (name === 'surface') kit.surf.push(...entry.args.map(value => ({ ...value })));
    else if (name === 'solid') kit.builders.solid(...entry.args);
    else if (name === 'mesh') {
      if (!Object.hasOwn(geometries, entry.geometry.type)) throw new Error('Unknown model geometry.');
      const geometry = new geometries[entry.geometry.type](...entry.geometry.args.map(decode));
      geometry.rotateX(entry.geometry.rotationX);
      object = new THREE.Mesh(geometry, decode(entry.material));
      parent.add(object);
    } else {
      if (!Object.hasOwn(kit.builders, name)) throw new Error('Unknown model operation.');
      object = kit.builders[name](parent, ...entry.args.map(decode));
    }
    for (let i = collisions; i < kit.coll.length; i++) kit.coll[i].fur = isFurniture || !!entry.furniture;
    if (object && entry.transform) {
      object.position.set(...entry.transform.position);
      object.rotation.set(...entry.transform.rotation);
      object.material = decode(entry.material);
    }
    if (isFurniture) {
      const objects = parent.children.slice(before);
      objects.forEach(child => tag(child, entry.id));
      furniture.set(entry.id, { entry, parent, objects, collisions: kit.coll.slice(collisions) });
    }
  }
  function replayOp(index) {
    const [name, entry] = data.ops[index];
    if (name === 'solid' && entry.furniture) {
      const owner = furniture.get(collisionOwners.get(index));
      if (!owner) return;
      const before = kit.coll.length;
      replay(name, entry);
      owner.collisions.push(...kit.coll.slice(before));
    } else replay(name, entry);
  }
  let next = 0;
  for (let order = 0; order <= data.ops.length; order++) {
    while (data.furniture[next]?.order === order) {
      const entry = data.furniture[next++];
      replay(entry.fn, entry, true);
    }
    if (order < data.ops.length) replayOp(order);
  }
  if (next !== data.furniture.length) throw new Error('Invalid furniture order.');
  function placeFurniture() {
    for (const record of furniture.values()) {
      const { x = 0, z = 0, rotation = 0 } = record.entry.edit || {};
      if (![x, z, rotation].every(Number.isFinite)) throw new Error('Invalid furniture placement.');
      if (!x && !z && !rotation) continue;
      const bounds = new THREE.Box3();
      record.objects.forEach(object => bounds.expandByObject(object));
      const center = bounds.getCenter(new THREE.Vector3());
      const wrapper = new THREE.Group();
      wrapper.position.set(center.x + x, 0, center.z + z);
      wrapper.rotation.y = rotation;
      record.objects.forEach(object => {
        record.parent.remove(object);
        object.position.x -= center.x;
        object.position.z -= center.z;
        wrapper.add(object);
      });
      record.parent.add(wrapper);
      record.objects = [wrapper];
      const cos = Math.cos(rotation), sin = Math.sin(rotation);
      for (const collision of record.collisions) {
        const corners = [[collision.x0, collision.z0], [collision.x0, collision.z1],
          [collision.x1, collision.z0], [collision.x1, collision.z1]].map(([cx, cz]) => [
          center.x + x + (cx - center.x) * cos + (cz - center.z) * sin,
          center.z + z - (cx - center.x) * sin + (cz - center.z) * cos,
        ]);
        collision.x0 = Math.min(...corners.map(p => p[0]));
        collision.x1 = Math.max(...corners.map(p => p[0]));
        collision.z0 = Math.min(...corners.map(p => p[1]));
        collision.z1 = Math.max(...corners.map(p => p[1]));
      }
    }
  }
  placeFurniture();
  function rebuildFurniture(entries) {
    const removedMaterials = new Set();
    for (const record of furniture.values()) for (const object of record.objects) {
      record.parent.remove(object);
      object.traverse(child => {
        child.geometry?.dispose();
        if (child.material) removedMaterials.add(child.material);
      });
    }
    furniture.clear();
    kit.coll.splice(0, kit.coll.length, ...kit.coll.filter(collision => !collision.fur));
    for (const entry of entries) replay(entry.fn, entry, true);
    data.ops.forEach(([name, op], index) => { if (name === 'solid' && op.furniture) replayOp(index); });
    placeFurniture();
    const retainedMaterials = new Set(kit.allMaterials());
    root.traverse(object => { if (object.material) retainedMaterials.add(object.material); });
    for (const material of removedMaterials) if (!retainedMaterials.has(material)) {
      material.dispose();
      materials.delete(material);
    }
  }
  const electrical = kit.buildElectrical();
  for (const { x, y, z, color, intensity, distance, decay } of data.lights) {
    const light = new THREE.PointLight(color, intensity, distance, decay);
    light.position.set(x, y, z);
    root.add(light);
  }
  return { ...kit, ...electrical, furniture, rebuildFurniture,
    allMaterials: () => [...kit.allMaterials(), ...materials] };
}
