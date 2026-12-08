import vm from 'node:vm';
import { parse } from 'acorn';
import { createStubs } from './vm-stubs.js';

export const builderNames = [
  'box', 'cyl', 'sph', 'rod', 'plane', 'wall', 'slab', 'paint', 'slats', 'louvres',
  'grp', 'bed', 'nightstand', 'sofa', 'chair', 'wc', 'vanity', 'mirror', 'counter',
  'wardrobe', 'plant', 'pendant', 'car', 'stairs', 'solid', 'tex', 'label',
];
const textureNames = ['oakT', 'tileT', 'paverT', 'roofT', 'rugT', 'rug2T'];
const siteMarker = '/* ================= SITE';
const playerMarker = '/* ---------- player ---------- */';

export function prototypeScript(html) {
  const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)];
  const script = scripts.find(match => match[1].includes('function wall('))?.[1];
  if (!script) throw new Error('Prototype house script not found');
  return script;
}

export function builderModule(script) {
  const start = script.indexOf('const G=');
  const end = script.indexOf("$('#goto').insertAdjacentHTML");
  const lightStart = script.indexOf('scene.background=');
  const lightEnd = script.indexOf('const cam=');
  const sunStart = script.indexOf('scene.add(new THREE.HemisphereLight');
  const body = script.slice(start, end).replace(
    'const G=[new THREE.Group(),new THREE.Group(),new THREE.Group()],SITE=new THREE.Group();',
    'const G=groups || [new THREE.Group(),new THREE.Group(),new THREE.Group()],SITE=new THREE.Group();',
  );
  const helpers = script.slice(start, script.indexOf(siteMarker)).replace(
    /const C=\{[^;]+;/,
    "const C=Object.fromEntries(Object.entries(data.palette).map(([key,hex])=>[key,Number.parseInt(hex.slice(1),16)]));",
  );
  const electricalStart = script.indexOf('const EL=');
  const pointsStart = script.indexOf('/* [id, type');
  const renderingStart = script.indexOf('const P2=');
  const renderingEnd = script.indexOf('/* ---------- lights inside');
  const kit = `\nexport function createBuilders(THREE, scene, data) {\n${helpers}\nconst {L0,L1,L2,H}=data.levels;\nfunction buildElectrical() {\n${script.slice(electricalStart, pointsStart)}\nconst PTS=data.electrical.points.map(p=>[p.id,p.type,p.x,p.z,p.height,p.face,p.label]);\nconst LINKS=data.electrical.links.map(l=>[l.from,l.to,l.circuit]);\n${script.slice(renderingStart, renderingEnd)}\nreturn {EL,WI,LB,HA,fans,halos,ECOUNT};\n}\nreturn {G,SITE,FG,coll,surf,C,buildElectrical,\n  builders: { ${builderNames.filter(name => !['label', 'tex'].includes(name)).join(', ')} },\n  textures: { ${textureNames.join(', ')} }, materials: {M,MW,glassM,glowM},\n  allMaterials:()=>Object.values(mc)};\n}\n`;
  return `export function buildHouse(THREE, scene, groups) {\n${script.slice(lightStart, lightEnd)}${script.slice(sunStart, start)}${body}\nreturn { G, SITE, FG, coll, surf, C, ROOMS, GOTO, PTS, LINKS, EL, WI, LB, HA, fans, halos,\n  builders: { ${builderNames.join(', ')} },\n  textures: { ${textureNames.join(', ')} }, materials: { M, MW, glassM, glowM } };\n}\n${kit}`;
}

export function extractPrototype(html) {
  const script = prototypeScript(html);
  const tree = parse(script, { ecmaVersion: 'latest' });
  const edits = [];
  const callSites = Object.fromEntries(builderNames.map(name => [name, new Set()]));
  function visit(node) {
    if (!node || typeof node !== 'object') return;
    if (node.type === 'CallExpression' && node.callee.type === 'Identifier' && builderNames.includes(node.callee.name)) {
      const name = node.callee.name;
      callSites[name].add(node.start);
      edits.push([node.start, script.indexOf('(', node.callee.end) + 1,
        `__invoke(${JSON.stringify(name)},${node.start},${name},FM,G,SITE,`]);
    }
    if (node.type === 'CallExpression' && node.callee.type === 'MemberExpression'
      && node.callee.object.name === 'surf' && node.callee.property.name === 'push') {
      edits.push([node.start, script.indexOf('(', node.callee.end) + 1, '__surface(surf,FM,']);
    }
    if (node.type === 'MemberExpression' && node.object.name === 'C' && !node.computed) {
      edits.push([node.start, node.end, JSON.stringify(`@${node.property.name}`)]);
    }
    for (const value of Object.values(node)) {
      if (Array.isArray(value)) value.forEach(visit);
      else if (value && typeof value === 'object') visit(value);
    }
  }
  visit(tree);
  edits.push([script.indexOf(siteMarker), script.indexOf(siteMarker),
    `__resources({C,${textureNames.join(',')}},G,SITE,scene);\n`]);
  edits.push([script.indexOf(playerMarker), script.indexOf(playerMarker),
    '__finish({C,L0,L1,L2,H,ROOMS,GOTO,PTS,LINKS,coll,surf});\n']);
  let instrumented = script;
  for (const [start, end, value] of edits.sort((a, b) => b[0] - a[0])) {
    instrumented = instrumented.slice(0, start) + value + instrumented.slice(end);
  }

  let depth = 0;
  let resources;
  let metadata;
  let site;
  let scene;
  let furnitureNumber = 0;
  const entries = [];
  const executed = Object.fromEntries(builderNames.map(name => [name, 0]));
  const recorded = Object.fromEntries(builderNames.map(name => [name, 0]));
  const stubs = createStubs((parent, objects) => {
    if (parent === site && depth === 0) {
      for (const object of objects) entries.push({ fn: 'mesh', group: 'site', args: [], object });
    }
  });
  const textures = new Map();
  const hex = value => typeof value === 'number' ? `#${value.toString(16).padStart(6, '0')}` : value;
  function serialize(value) {
    if (value === undefined) return null;
    if (value === null || typeof value !== 'object') return value;
    if (textures.has(value)) return { $texture: textures.get(value) };
    if (value instanceof stubs.THREE.Vector3) return { $vector: [value.x, value.y, value.z] };
    if (value.options) {
      return { $material: { type: value.type, ...Object.fromEntries(Object.entries(value.options)
        .map(([key, item]) => [key, key === 'color' ? hex(item) : serialize(item)])) } };
    }
    if (value.points) return { points: value.points.map(point => [...point]) };
    if (Array.isArray(value)) return Array.from(value, serialize);
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, serialize(item)]));
  }
  const sandbox = {
    ...stubs,
    __resources(values, groups, siteGroup, sceneObject) {
      resources = values; site = siteGroup; scene = sceneObject;
      for (const name of textureNames) textures.set(values[name], name);
    },
    __surface(array, fm, ...values) {
      if (depth === 0) for (const value of values) entries.push({ fn: 'surface', group: 0, args: [serialize(value)], furniture: fm });
      return array.push(...values);
    },
    __invoke(name, offset, fn, fm, groups, siteGroup, ...args) {
      executed[name]++;
      const root = args[0] === siteGroup ? 'site' : groups.indexOf(args[0]);
      const capture = depth === 0 && (root !== -1 || name === 'solid');
      let entry;
      if (capture) {
        recorded[name]++;
        entry = { fn: name, group: root === -1 ? null : root,
          args: serialize(name === 'solid' ? args : args.slice(1)), furniture: fm, offset };
        if (fm && name !== 'solid') entry.id = `f${String(++furnitureNumber).padStart(3, '0')}`;
        entries.push(entry);
      }
      depth++;
      try {
        const result = fn(...args);
        if (entry && result instanceof stubs.THREE.Mesh) entry.object = result;
        return result;
      } finally { depth--; }
    },
    __finish(values) { metadata = values; },
  };
  vm.runInNewContext(instrumented, sandbox, { filename: 'prototype.vm.js', timeout: 10000 });
  if (!metadata || !resources) throw new Error('Prototype metadata capture failed');
  const ops = [];
  const furniture = [];
  for (const entry of entries) {
    const { fn, group, args, object } = entry;
    const data = { group, args };
    if (object) {
      data.transform = { position: [object.position.x, object.position.y, object.position.z],
        rotation: [object.rotation.x, object.rotation.y, object.rotation.z] };
      data.material = serialize(object.material);
      if (fn === 'mesh') data.geometry = { type: object.geometry.type,
        args: serialize(object.geometry.args), rotationX: object.geometry.rotationX };
    }
    if (entry.id) {
      data.order = ops.length;
      furniture.push({ id: entry.id, fn, ...data });
    } else if (entry.furniture && fn === 'solid') {
      ops.push([fn, { ...data, furniture: true }]);
    } else ops.push([fn, data]);
  }
  const counts = builderNames.map(name => {
    const matches = [...script.matchAll(new RegExp(`\\b${name}\\(`, 'g'))].length;
    const declarations = [...script.matchAll(new RegExp(`function\\s+${name}\\s*\\(`, 'g'))].length;
    const grep = matches - declarations;
    if (grep !== callSites[name].size) throw new Error(`Source count mismatch: ${name}: ${callSites[name].size} vs ${grep}`);
    return { builder: name, source: callSites[name].size, grep, executed: executed[name], recorded: recorded[name] };
  });
  const data = {
    schema: 'ops-v1', units: 'ft',
    levels: Object.fromEntries(['L0', 'L1', 'L2', 'H'].map(key => [key, metadata[key]])),
    palette: Object.fromEntries(Object.entries(metadata.C).map(([key, value]) => [key, hex(value)])),
    ops, furniture,
    rooms: Array.from(metadata.ROOMS, ([level, name, size, rect]) => ({ level, name, size, rect: [...rect] })),
    viewpoints: Array.from(metadata.GOTO, ([name, x, z, y, yaw]) => ({ name, x, z, y, yaw })),
    lights: scene.children.filter(child => child.type === 'PointLight').map(light => ({
      x: light.position.x, y: light.position.y, z: light.position.z,
      color: hex(light.color), intensity: light.intensity, distance: light.distance, decay: light.decay,
    })),
    electrical: {
      points: Array.from(metadata.PTS, ([id, type, x, z, height, face, label]) => ({ id, type, x, z, height, face, label })),
      links: Array.from(metadata.LINKS, ([from, to, circuit]) => ({ from, to: [...to], circuit })),
    },
  };
  return { data, counts, builders: builderModule(script), metadata: serialize({ coll: metadata.coll, surf: metadata.surf }) };
}
