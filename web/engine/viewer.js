import * as THREE from 'three';
import { replayScene } from './replay.js';
import { EYE, stepWalk } from './walk.js';

export function createViewer(container, initialScene) {
  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const canvas = renderer.domElement;
  canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', 'Interactive house walkthrough. Drag to look; use WASD or arrow keys to walk.');
  container.prepend(canvas);
  const world = new THREE.Scene();
  world.background = new THREE.Color(0xDCE5EA);
  world.fog = new THREE.Fog(0xDCE5EA, 140, 420);
  world.add(new THREE.HemisphereLight(0xFFF4E6, 0x8A7560, 1.5));
  world.add(new THREE.AmbientLight(0xFFFFFF, .55));
  const sun = new THREE.DirectionalLight(0xFFF1DD, 1.7);
  sun.position.set(70, 90, 60);
  world.add(sun);
  const camera = new THREE.PerspectiveCamera(50, 1, .1, 700);
  camera.rotation.order = 'YXZ';
  const events = new Map();
  const controller = new AbortController();
  let data, model, root, disposed = false, animation;
  let mode = 'intro', electricalMode = 'off', furnitureVisible = true, seeThrough = false, labelsVisible = true;
  const P = { x: 0, z: 0, f: 0, vy: 0, yaw: Math.PI, pitch: -.05, eyeY: EYE, spin: 0 };
  const orbit = { th: -2.3, ph: .9, r: 80, target: new THREE.Vector3(26, 8, 20), floor: 2 };
  const keys = {};
  let joy = { x: 0, y: 0 }, joyId = null, joyOrigin, pinch = 0;
  let lastRoom = '', currentRoom = null, lastSpinning = false;
  const pointers = new Map();
  const raycaster = new THREE.Raycaster();
  const selection = new THREE.Box3Helper(new THREE.Box3(), 0xA8705A);
  selection.visible = false;
  selection.material.depthTest = false;
  selection.renderOrder = 100;
  world.add(selection);
  let editing = false, selectedId = null;
  const joystick = document.createElement('div');
  joystick.className = 'viewer-joystick';
  joystick.setAttribute('aria-hidden', 'true');
  const knob = document.createElement('i');
  joystick.append(knob);
  container.append(joystick);

  function emit(event, value) { events.get(event)?.forEach(fn => fn(value)); }
  function on(event, fn) {
    if (!events.has(event)) events.set(event, new Set());
    events.get(event).add(fn);
    return () => events.get(event)?.delete(fn);
  }
  function listen(target, event, fn, options = {}) {
    target.addEventListener(event, fn, { ...options, signal: controller.signal });
  }
  function free(group, kit) {
    const geometries = new Set(), materials = new Set(kit?.allMaterials() || []);
    const textures = new Set(Object.values(kit?.textures || {}));
    group?.traverse(object => {
      if (object.geometry) geometries.add(object.geometry);
      if (object.material) (Array.isArray(object.material) ? object.material : [object.material]).forEach(m => materials.add(m));
    });
    for (const material of materials) {
      for (const value of Object.values(material)) if (value?.isTexture) textures.add(value);
      material.dispose();
    }
    geometries.forEach(geometry => geometry.dispose());
    textures.forEach(texture => texture.dispose());
  }
  function showFloors() { model.G.forEach((group, i) => { group.visible = mode === 'overview' ? i <= orbit.floor : true; }); }
  function applyElectrical() {
    model.HA.visible = electricalMode !== 'off';
    model.WI.visible = electricalMode === 'wire';
    model.LB.visible = electricalMode !== 'off' && labelsVisible;
  }
  function applySeeThrough() {
    const colors = new Set([model.C.wall, model.C.terra, model.C.slat, 0xF6F3EE, 0xCDB696, 0xE7DFD2]);
    for (const material of model.allMaterials()) {
      if (!material.isMeshLambertMaterial || !colors.has(material.color.getHex())) continue;
      material.transparent = seeThrough;
      material.opacity = seeThrough ? .22 : 1;
      material.depthWrite = !seeThrough;
      material.needsUpdate = true;
    }
  }
  function setScene(next) {
    const nextRoot = new THREE.Group();
    let nextModel;
    try { nextModel = replayScene(THREE, nextRoot, next); }
    catch (error) { free(nextRoot, nextModel); throw error; }
    if (root) { world.remove(root); free(root, model); }
    data = next;
    model = nextModel;
    root = nextRoot;
    world.add(root);
    selectFurniture(null);
    if (!data.electrical.points.length) electricalMode = 'off';
    model.FG.forEach(group => { group.visible = furnitureVisible; });
    applyElectrical();
    applySeeThrough();
    showFloors();
    lastRoom = '';
    updateRoom();
    emit('scenechange', data);
  }
  function updateRoom() {
    const level = P.f < 8.6 ? 0 : P.f < 19 ? 1 : 2;
    currentRoom = data.rooms.find(room => {
      const [x0, z0, x1, z1] = room.rect;
      return room.level === level && P.x >= x0 && P.x <= x1 && P.z >= z0 && P.z <= z1;
    }) || null;
    const floor = ['Ground floor', 'First floor', 'Terrace'][level];
    const name = currentRoom?.name || 'Outside';
    const subtitle = currentRoom ? `${currentRoom.size} · ${floor}` : level ? floor : 'Plot 42\'-0" frontage';
    const key = name + subtitle;
    if (key !== lastRoom) {
      lastRoom = key;
      emit('roomchange', { name, subtitle, level, room: currentRoom });
    }
  }
  function clearInput() {
    for (const key in keys) keys[key] = false;
    pointers.clear();
    joy = { x: 0, y: 0 };
    joyId = null;
    pinch = 0;
    joystick.style.display = 'none';
    P.spin = 0;
  }
  function setMode(next) {
    if (!['walk', 'overview'].includes(next)) throw new Error('Unknown viewer mode.');
    clearInput();
    mode = next;
    if (mode === 'overview') orbit.target.y = [3, 13, 20][orbit.floor];
    showFloors();
    emit('modechange', mode);
    if (mode === 'walk') { lastRoom = ''; updateRoom(); }
  }
  function setFloor(number) {
    if (![0, 1, 2].includes(number)) throw new Error('Unknown floor.');
    orbit.floor = number;
    orbit.target.y = [3, 13, 20][number];
    showFloors();
    emit('floorchange', number);
  }
  function goTo(index) {
    if (!Number.isInteger(index) || !data.viewpoints[index]) return;
    const point = data.viewpoints[index];
    Object.assign(P, { x: point.x, z: point.z, f: point.y, yaw: point.yaw,
      pitch: index === 0 ? -.05 : -.08, eyeY: EYE, vy: 0 });
    setMode('walk');
  }
  function setElectrical(next) {
    if (!['off', 'pts', 'wire'].includes(next)) throw new Error('Unknown electrical mode.');
    electricalMode = data.electrical.points.length ? next : 'off';
    applyElectrical();
    emit('electricalchange', electricalMode);
  }
  function setFurnitureVisible(visible) {
    furnitureVisible = !!visible;
    model.FG.forEach(group => { group.visible = furnitureVisible; });
    updateSelection();
  }
  function updateSelection() {
    const record = model?.furniture.get(selectedId);
    selection.visible = !!record && editing && furnitureVisible && record.parent.visible
      && (mode !== 'overview' || record.entry.group <= orbit.floor);
    if (!selection.visible) return;
    selection.box.makeEmpty();
    record.objects.forEach(object => selection.box.expandByObject(object));
  }
  function selectFurniture(id) {
    selectedId = model?.furniture.has(id) ? id : null;
    updateSelection();
    const entry = model?.furniture.get(selectedId)?.entry;
    emit('selectionchange', entry ? { id: entry.id, name: entry.name || `${entry.fn[0].toUpperCase()}${entry.fn.slice(1)} · ${entry.id}` } : null);
  }
  function setEditMode(value) {
    editing = !!value;
    clearInput();
    if (!editing) selectFurniture(null);
  }
  function setFurniture(entries) {
    model.rebuildFurniture(entries);
    data = { ...data, furniture: entries };
    model.FG.forEach(group => { group.visible = furnitureVisible; });
    applySeeThrough();
    selectFurniture(selectedId);
    emit('furniturechange', entries);
  }
  function pickFurniture(x, y) {
    const bounds = canvas.getBoundingClientRect();
    raycaster.setFromCamera(new THREE.Vector2((x - bounds.left) / bounds.width * 2 - 1,
      -(y - bounds.top) / bounds.height * 2 + 1), camera);
    root.updateMatrixWorld(true);
    const visible = object => {
      for (let p = object; p; p = p.parent) if (!p.visible) return false;
      return true;
    };
    const hit = raycaster.intersectObject(root, true).find(item => visible(item.object));
    selectFurniture(hit?.object.userData.furnitureId || null);
  }
  function setSeeThrough(value) { seeThrough = !!value; applySeeThrough(); }
  function setPalette(key, hex) {
    if (!Object.hasOwn(data.palette, key) || !/^#[0-9a-f]{6}$/i.test(hex)) throw new Error('Invalid palette color.');
    setScene({ ...data, palette: { ...data.palette, [key]: hex } });
  }
  function setLabelsVisible(visible) { labelsVisible = !!visible; applyElectrical(); }
  function setInput(key, pressed) {
    if (['BtnF', 'BtnB', 'BtnL', 'BtnR'].includes(key)) keys[key] = !!pressed;
  }
  function spin() { P.spin = P.spin > 0 ? 0 : Math.PI * 2; }
  function resize() {
    const { width, height } = container.getBoundingClientRect();
    renderer.setSize(Math.max(1, width), Math.max(1, height), false);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
  }
  listen(window, 'keydown', event => {
    if (/^(SELECT|TEXTAREA)$/.test(event.target.tagName) || event.target.isContentEditable
      || (event.target.tagName === 'INPUT' && event.target.type !== 'checkbox')) return;
    if (editing && selectedId && event.code.startsWith('Arrow')) {
      event.preventDefault();
      emit('furnituremove', event.code);
      return;
    }
    keys[event.code] = true;
    if (event.code.startsWith('Arrow')) event.preventDefault();
    emit('input');
  });
  listen(window, 'keyup', event => { keys[event.code] = false; });
  listen(window, 'blur', clearInput);
  listen(document, 'visibilitychange', () => { if (document.hidden) clearInput(); });
  listen(canvas, 'contextmenu', event => event.preventDefault());
  listen(canvas, 'pointerdown', event => {
    canvas.focus({ preventScroll: true });
    P.spin = 0;
    canvas.setPointerCapture(event.pointerId);
    const bounds = canvas.getBoundingClientRect();
    const isJoy = !editing && mode === 'walk' && event.pointerType === 'touch'
      && event.clientX - bounds.left < bounds.width * .45 && joyId === null;
    pointers.forEach(pointer => { pointer.dragged = true; });
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, startX: event.clientX,
      startY: event.clientY, dragged: pointers.size > 0, joy: isJoy });
    if (isJoy) {
      joyId = event.pointerId;
      joyOrigin = { x: event.clientX, y: event.clientY };
      joystick.style.display = 'block';
      joystick.style.left = `${event.clientX}px`;
      joystick.style.top = `${event.clientY}px`;
      knob.style.transform = '';
    }
    emit('input');
  });
  listen(canvas, 'pointermove', event => {
    const pointer = pointers.get(event.pointerId);
    if (!pointer) return;
    const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y;
    if (Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) > 6) pointer.dragged = true;
    pointer.x = event.clientX; pointer.y = event.clientY;
    if (pointer.joy) {
      let x = event.clientX - joyOrigin.x, y = event.clientY - joyOrigin.y;
      const length = Math.hypot(x, y);
      if (length > 50) { x *= 50 / length; y *= 50 / length; }
      knob.style.transform = `translate(${x}px,${y}px)`;
      joy = { x: x / 50, y: -y / 50 };
      return;
    }
    if (mode === 'walk') {
      const sensitivity = event.pointerType === 'touch' ? .0055 : .0035;
      P.yaw -= dx * sensitivity;
      P.pitch = Math.max(-1.35, Math.min(1.35, P.pitch - dy * sensitivity));
    } else if (mode === 'overview') {
      const touches = [...pointers.values()].filter(p => !p.joy);
      if (touches.length >= 2) {
        const distance = Math.hypot(touches[0].x - touches[1].x, touches[0].y - touches[1].y);
        if (pinch && distance) orbit.r = Math.max(25, Math.min(160, orbit.r * pinch / distance));
        pinch = distance;
      } else {
        orbit.th -= dx * .006;
        orbit.ph = Math.max(.15, Math.min(1.5, orbit.ph - dy * .006));
      }
    }
  });
  function release(event) {
    const pointer = pointers.get(event.pointerId);
    pointers.delete(event.pointerId);
    if (event.type === 'pointerup' && editing && pointer && !pointer.dragged
      && Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) <= 6) {
      pickFurniture(event.clientX, event.clientY);
    }
    if (pointer?.joy) { joyId = null; joy = { x: 0, y: 0 }; joystick.style.display = 'none'; }
    if (pointers.size < 2) pinch = 0;
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) listen(canvas, event, release);
  listen(canvas, 'wheel', event => {
    if (mode !== 'overview') return;
    orbit.r = Math.max(25, Math.min(160, orbit.r * (1 + event.deltaY * .001)));
    event.preventDefault();
  }, { passive: false });
  listen(canvas, 'webglcontextlost', event => {
    event.preventDefault();
    if (!disposed) { clearInput(); emit('error', new Error('The 3D view was interrupted. Please retry.')); }
  });
  const observer = new ResizeObserver(resize);
  observer.observe(container);
  try { setScene(initialScene); }
  catch (error) { observer.disconnect(); controller.abort(); canvas.remove(); joystick.remove(); renderer.dispose(); throw error; }
  const first = data.viewpoints[0];
  if (first) Object.assign(P, { x: first.x, z: first.z, f: first.y, yaw: first.yaw });
  resize();
  const clock = new THREE.Clock();
  function frame() {
    if (disposed) return;
    const dt = Math.min(clock.getDelta(), .05);
    if (mode === 'walk') {
      stepWalk(P, dt, keys, joy, model.coll, model.surf, !furnitureVisible);
      camera.position.set(P.x, P.f + P.eyeY, P.z);
      camera.rotation.set(P.pitch, P.yaw, 0);
      updateRoom();
    } else {
      if (mode === 'intro') orbit.th += dt * .08;
      const sin = Math.sin(orbit.ph);
      camera.position.set(orbit.target.x + orbit.r * sin * Math.sin(orbit.th),
        orbit.target.y + orbit.r * Math.cos(orbit.ph), orbit.target.z + orbit.r * sin * Math.cos(orbit.th));
      camera.lookAt(orbit.target);
    }
    if ((P.spin > 0) !== lastSpinning) { lastSpinning = P.spin > 0; emit('spinchange', lastSpinning); }
    if (electricalMode !== 'off') {
      model.fans.forEach(fan => { fan.rotation.y += dt * 7; });
      model.halos.forEach(halo => {
        const size = halo.userData.s * (1 + .12 * Math.sin(clock.elapsedTime * 4));
        halo.scale.set(size, size, 1);
      });
      if (model.LB.visible) model.LB.children.forEach(label => {
        const distance = label.position.distanceTo(camera.position);
        const [x, z] = label.userData.at;
        const inside = rect => x >= rect[0] - 1.2 && x <= rect[2] + 1.2 && z >= rect[1] - 1.2 && z <= rect[3] + 1.2;
        const home = data.rooms.filter(room => room.level === 0 && inside(room.rect));
        label.visible = mode === 'walk' && P.f < 8.6 && distance > 2.2 && distance < 22
          && (currentRoom ? inside(currentRoom.rect) : !home.length || home.some(room => ['Car parking', 'Entrance steps'].includes(room.name)));
      });
    }
    updateSelection();
    renderer.render(world, camera);
    animation = requestAnimationFrame(frame);
  }
  frame();
  function dispose() {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(animation);
    controller.abort();
    observer.disconnect();
    clearInput();
    free(root, model);
    selection.geometry.dispose();
    selection.material.dispose();
    root.clear();
    model = root = data = undefined;
    world.clear();
    renderer.dispose();
    canvas.remove();
    joystick.remove();
    events.clear();
  }
  return { setScene, goTo, setMode, setFloor, setElectrical, setFurnitureVisible, setSeeThrough,
    setPalette, on, dispose, setLabelsVisible, setInput, spin, setEditMode, selectFurniture, setFurniture };
}
