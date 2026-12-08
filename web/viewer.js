import { editFurniture } from './engine/edits.js';

const $ = selector => document.querySelector(selector);
const params = new URLSearchParams(location.search);
const project = params.get('p') || 'plot-28';
let version = params.get('v') || '2';
let viewer, request, hintTimer, libraryFailed = false, electricalMode = 'off';
let workingScene, details, dirty = false, busy = false, editing = false, selectedId = null;
const base = `/api/projects/${encodeURIComponent(project)}`;
const paletteNames = {
  wall: 'Warm off-white walls', terra: 'Terracotta accent walls', ceil: 'Cream ceilings',
  slat: 'Beige wood slats', rust: 'Rust velvet beds', walnut: 'Walnut furniture', trim: 'White trim',
  cream: 'Cream upholstery', fabric: 'Linen fabric', stone: 'Stone', quartz: 'Quartz worktops',
  steel: 'Steel', black: 'Dark details', green: 'Plant foliage', pot: 'Terracotta pots',
};
function pressed(button, value) {
  button.classList.toggle('on', value);
  button.setAttribute('aria-pressed', String(value));
}
function focusCanvas() { $('#house canvas')?.focus({ preventScroll: true }); }
function dismissStart() {
  $('#start').classList.add('hide');
  $('#viewer-ui').inert = false;
}
function status(message) {
  $('#app-status').textContent = message;
  $('#app-status').classList.toggle('hide', !message);
}
function setDirty(value) {
  dirty = value;
  $('#unsaved').hidden = !value;
  $('#save-version').disabled = !value || busy;
}
function canLeave() { return !dirty || confirm('Discard your unsaved changes? Save as a new version to keep them.'); }
function updateVersions() {
  $('#version-picker').replaceChildren(...[...details.versions].sort((a, b) => b.number - a.number)
    .map(item => new Option(`v${item.number} · ${item.label}`, item.number)));
  $('#version-picker').value = version;
}
function rememberVersion(record) {
  version = String(record.number);
  workingScene = structuredClone(record.scene);
  setDirty(false);
  $('#version-label').value = '';
  $('#title p').textContent = record.label;
  updateVersions();
  const url = new URL(location.href);
  url.search = new URLSearchParams({ p: project, v: version });
  history.replaceState(null, '', url);
  $('#share-url').hidden = true;
}
function setEditor(open) {
  editing = open;
  $('#editor').classList.toggle('hide', !open);
  $('#viewer-ui').classList.toggle('editing', open);
  $('#edit-toggle').setAttribute('aria-expanded', String(open));
  pressed($('#edit-toggle'), open);
  viewer.setEditMode(open && !$('#furniture').hidden);
  if (open) {
    $('#elec').classList.add('hide');
    $('#bElec').classList.remove('on');
    $('#bElec').setAttribute('aria-expanded', 'false');
    $('#viewer-ui').classList.remove('electrical-open');
    $('#editor [role=tab][aria-selected=true]').focus();
  } else $('#edit-toggle').focus();
}
function setTab(name) {
  for (const tab of ['colours', 'furniture']) {
    const selected = tab === name;
    $(`#${tab}`).hidden = !selected;
    $(`#${tab}-tab`).setAttribute('aria-selected', String(selected));
    $(`#${tab}-tab`).tabIndex = selected ? 0 : -1;
    pressed($(`#${tab}-tab`), selected);
  }
  viewer.setEditMode(editing && name === 'furniture');
}
function updateFurniture() {
  $('#furniture-picker').replaceChildren(new Option('Select furniture…', ''), ...workingScene.furniture.map(item =>
    new Option(item.name || `${item.fn[0].toUpperCase()}${item.fn.slice(1)} · ${item.id}`, item.id)));
  $('#furniture-picker').value = selectedId || '';
}
function changeFurniture(action) {
  if (!selectedId || busy) return;
  const entries = editFurniture(workingScene.furniture, selectedId, action);
  viewer.setFurniture(entries);
  workingScene = { ...workingScene, furniture: entries };
  updateFurniture();
  setDirty(true);
  $('#save-status').textContent = '';
}
function updatePalette(scene) {
  const list = $('#pal ul');
  list.replaceChildren();
  for (const [key, hex] of Object.entries(scene.palette)) {
    const li = document.createElement('li'), label = document.createElement('label');
    const input = document.createElement('input');
    input.type = 'color'; input.value = hex;
    input.setAttribute('aria-label', paletteNames[key] || key);
    input.addEventListener('input', () => {
      if (busy) return;
      viewer.setPalette(key, input.value);
      workingScene = { ...workingScene, palette: { ...workingScene.palette, [key]: input.value } };
      setDirty(true);
      $('#save-status').textContent = '';
    });
    label.append(input, document.createTextNode(paletteNames[key] || key));
    li.append(label); list.append(li);
  }
}
function updateSceneUI(scene) {
  $('#goto').replaceChildren(new Option('Go to a room…', ''));
  scene.viewpoints.forEach((point, index) => $('#goto').add(new Option(point.name, index)));
  $('#go').textContent = scene.viewpoints.length ? 'Start at the front door' : 'Explore the house';
  $('#bElec').hidden = !scene.electrical.points.length;
  if (!scene.electrical.points.length) {
    $('#elec').classList.add('hide');
    $('#bElec').classList.remove('on');
    $('#bElec').setAttribute('aria-expanded', 'false');
    $('#viewer-ui').classList.remove('electrical-open');
    electricalMode = 'off';
  }
  const count = type => scene.electrical.points.filter(point => point.type === type).length;
  $('#ecount').textContent = `${count('sw')} switch boards · ${count('so')} sockets · ${count('cl')} ceiling lights · ${count('wl')} wall lights · ${count('xl')} outdoor lights · ${count('fan')} fans · ${count('ac')} AC · ${count('ex')} exhaust fan · ${count('wh')} water heater`;
}
function showError() {
  viewer?.dispose(); viewer = undefined;
  $('#viewer-ui').classList.add('hide');
  $('#start').classList.add('hide');
  $('#load').classList.remove('hide');
  $('#loading-message').classList.add('hide');
  $('#load-error').classList.remove('hide');
  $('#retry').focus();
}
async function load() {
  if (libraryFailed) { location.reload(); return; }
  request?.abort();
  request = new AbortController();
  $('#retry').disabled = true;
  $('#load').classList.remove('hide');
  $('#loading-message').classList.remove('hide');
  $('#load-error').classList.add('hide');
  try {
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(20000)]);
    const responses = await Promise.all([fetch(`${base}/versions/${encodeURIComponent(version)}`, { signal }), fetch(base, { signal })]);
    if (responses.some(response => !response.ok)) throw new Error('House unavailable');
    const [record, projectDetails] = await Promise.all(responses.map(response => response.json()));
    details = projectDetails;
    rememberVersion(record);
    let createViewer;
    try { ({ createViewer } = await import('./engine/viewer.js')); }
    catch (error) { libraryFailed = true; throw error; }
    await document.fonts.ready;
    viewer?.dispose();
    viewer = createViewer($('#house'), record.scene);
    electricalMode = 'off';
    $('#tLab').checked = true;
    $('#tFur').checked = $('#tX').checked = false;
    $('#elec').classList.add('hide');
    $('#bElec').classList.remove('on');
    $('#bElec').setAttribute('aria-expanded', 'false');
    $('#viewer-ui').classList.remove('electrical-open');
    document.querySelectorAll('[data-m]').forEach(button => pressed(button, button.dataset.m === 'off'));
    document.querySelectorAll('[data-f]').forEach(button => pressed(button, button.dataset.f === '2'));
    pressed($('#bWalk'), true); pressed($('#bOver'), false); pressed($('#spin'), false);
    for (const id of ['#floors', '#room', '#pad', '#hint']) $(id).classList.add('hide');
    clearTimeout(hintTimer); hintTimer = undefined; $('#hint').style.opacity = '';
    $('#title h1').textContent = details.name;
    document.title = `${details.name} · House Walkthrough`;
    $('#project-link').href = `/project.html?p=${encodeURIComponent(project)}`;
    $('#title p').textContent = record.label;
    updateSceneUI(record.scene);
    updatePalette(record.scene);
    updateFurniture();
    $('#editor').classList.add('hide');
    $('#viewer-ui').classList.remove('editing');
    editing = false;
    $('#edit-toggle').setAttribute('aria-expanded', 'false');
    pressed($('#edit-toggle'), false);
    viewer.on('roomchange', ({ name, subtitle }) => {
      $('#room b').textContent = name;
      $('#room span').textContent = subtitle;
    });
    viewer.on('modechange', mode => {
      dismissStart();
      pressed($('#bWalk'), mode === 'walk');
      pressed($('#bOver'), mode === 'overview');
      $('#floors').classList.toggle('hide', mode === 'walk');
      for (const id of ['#room', '#pad', '#hint']) $(id).classList.toggle('hide', mode !== 'walk');
    });
    viewer.on('floorchange', floor => document.querySelectorAll('#floors button').forEach(button => pressed(button, Number(button.dataset.f) === floor)));
    viewer.on('electricalchange', mode => {
      electricalMode = mode;
      document.querySelectorAll('[data-m]').forEach(button => pressed(button, button.dataset.m === mode));
    });
    viewer.on('scenechange', updateSceneUI);
    viewer.on('selectionchange', selection => {
      selectedId = selection?.id || null;
      $('#selection-name').textContent = selection?.name || 'No furniture selected';
      $('#furniture-picker').value = selectedId || '';
      $('#furniture-actions').disabled = !selection;
    });
    viewer.on('furnituremove', changeFurniture);
    viewer.on('spinchange', spinning => pressed($('#spin'), spinning));
    viewer.on('error', showError);
    viewer.on('input', () => {
      if (!hintTimer) hintTimer = setTimeout(() => { $('#hint').style.opacity = '0'; }, 4000);
    });
    $('#viewer-ui').classList.remove('hide');
    $('#viewer-ui').inert = true;
    $('#load').classList.add('hide');
    $('#start').classList.remove('hide');
    $('#go').focus();
  } catch (error) {
    if (!request.signal.aborted) showError();
  } finally {
    $('#retry').disabled = false;
    if (!$('#load-error').classList.contains('hide')) $('#retry').focus();
  }
}
function setBusy(value) {
  busy = value;
  $('#version-picker').disabled = value;
  $('#edit-fields').disabled = value;
  $('#save-version').disabled = value || !dirty;
}
$('#version-picker').addEventListener('change', async event => {
  const next = event.target.value;
  if (busy || next === version) return;
  if (!canLeave()) { event.target.value = version; return; }
  setBusy(true);
  status('Loading version…');
  try {
    const response = await fetch(`${base}/versions/${encodeURIComponent(next)}`, { signal: AbortSignal.timeout(20000) });
    if (!response.ok) throw new Error('Version unavailable');
    const record = await response.json();
    viewer.setScene(record.scene);
    rememberVersion(record);
    updatePalette(workingScene);
    updateFurniture();
    $('#save-status').textContent = '';
    status('');
  } catch {
    event.target.value = version;
    status('This version couldn’t load. Your current house and edits are still here. Try choosing it again.');
  } finally { setBusy(false); }
});
$('#copy-link').addEventListener('click', async () => {
  const url = new URL('/viewer.html', location.origin);
  url.search = new URLSearchParams({ p: project, v: version });
  try {
    await navigator.clipboard.writeText(url.href);
    status(dirty ? 'Link copied for the saved version. Save your edits first to share them.' : 'Link copied. It opens this saved version in viewing mode.');
  } catch {
    const input = $('#share-url');
    input.value = url.href;
    input.hidden = false;
    input.focus(); input.select();
    status('Copy the address below to share this saved version.');
  }
});
$('#edit-toggle').addEventListener('click', () => setEditor(!editing));
$('#close-editor').addEventListener('click', () => setEditor(false));
for (const tab of ['colours', 'furniture']) {
  $(`#${tab}-tab`).addEventListener('click', () => setTab(tab));
  $(`#${tab}-tab`).addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault(); event.stopPropagation();
    const next = event.key === 'Home' ? 'colours' : event.key === 'End' ? 'furniture'
      : tab === 'colours' ? 'furniture' : 'colours';
    setTab(next); $(`#${next}-tab`).focus();
  });
}
$('#furniture-picker').addEventListener('change', event => viewer.selectFurniture(event.target.value));
document.querySelectorAll('[data-move]').forEach(button => button.addEventListener('click', () => changeFurniture(button.dataset.move)));
$('#rotate-furniture').addEventListener('click', () => changeFurniture('rotate'));
$('#delete-furniture').addEventListener('click', () => changeFurniture('delete'));
$('#save-form').addEventListener('submit', async event => {
  event.preventDefault();
  if (busy || !dirty) return;
  const label = $('#version-label').value.trim();
  if (!label) { $('#version-label').focus(); return; }
  setBusy(true);
  $('#save-status').textContent = 'Saving a new version…';
  try {
    const response = await fetch(`${base}/versions`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ label, scene: workingScene }), signal: AbortSignal.timeout(30000),
    });
    if (!response.ok) throw new Error('Save failed');
    const record = await response.json();
    details.versions.push({ number: record.number, label: record.label, created_at: record.created_at });
    viewer.setScene(record.scene);
    rememberVersion(record);
    updatePalette(workingScene);
    updateFurniture();
    $('#save-status').textContent = `Saved as version ${record.number} · ${record.label}`;
    status(`Version ${record.number} saved. Copy link to share it.`);
  } catch {
    $('#save-status').textContent = 'The save couldn’t be confirmed. Your edits are still here. Check the Project versions before retrying if your connection dropped.';
  } finally { setBusy(false); }
});
window.addEventListener('beforeunload', event => {
  if (dirty) { event.preventDefault(); event.returnValue = ''; }
});
document.addEventListener('click', event => {
  const link = event.target.closest('a[href]');
  if (link && !canLeave()) event.preventDefault();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && editing) setEditor(false);
});
$('#retry').addEventListener('click', () => { if (canLeave()) void load(); });
$('#go').addEventListener('click', () => { dismissStart(); viewer.goTo(0); viewer.setMode('walk'); focusCanvas(); });
$('#go').addEventListener('keydown', event => { if (event.key === 'Tab') event.preventDefault(); });
$('#bWalk').addEventListener('click', () => { viewer.setMode('walk'); focusCanvas(); });
$('#bOver').addEventListener('click', () => { viewer.setMode('overview'); focusCanvas(); });
document.querySelectorAll('[data-f]').forEach(button => button.addEventListener('click', () => viewer.setFloor(Number(button.dataset.f))));
$('#goto').addEventListener('change', event => {
  if (event.target.value === '') return;
  viewer.goTo(Number(event.target.value));
  event.target.value = '';
  focusCanvas();
});
$('#bElec').addEventListener('click', () => {
  if (editing) setEditor(false);
  const hidden = $('#elec').classList.toggle('hide');
  $('#bElec').classList.toggle('on', !hidden);
  $('#bElec').setAttribute('aria-expanded', String(!hidden));
  $('#viewer-ui').classList.toggle('electrical-open', !hidden);
  if (!hidden && electricalMode === 'off') viewer.setElectrical('wire');
});
document.querySelectorAll('[data-m]').forEach(button => button.addEventListener('click', () => viewer.setElectrical(button.dataset.m)));
$('#tLab').addEventListener('change', event => viewer.setLabelsVisible(event.target.checked));
$('#tFur').addEventListener('change', event => viewer.setFurnitureVisible(!event.target.checked));
$('#tX').addEventListener('change', event => viewer.setSeeThrough(event.target.checked));
document.querySelectorAll('[data-k]').forEach(button => {
  const key = button.dataset.k;
  const stop = () => { viewer?.setInput(key, false); pressed(button, false); };
  button.addEventListener('pointerdown', event => {
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    viewer.setInput(key, true);
    pressed(button, true);
  });
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) button.addEventListener(event, stop);
  button.addEventListener('keydown', event => {
    if (event.code === 'Space' || event.code === 'Enter') { event.preventDefault(); viewer.setInput(key, true); pressed(button, true); }
  });
  button.addEventListener('keyup', stop);
  button.addEventListener('contextmenu', event => event.preventDefault());
});
$('#spin').addEventListener('click', () => viewer.spin());
if (matchMedia('(pointer:coarse)').matches) {
  const hints = ['Drag on the right side of the screen to look around', 'Drag on the left side to walk, like a joystick',
    'Or use the arrow pad; 360° turns you all the way around', 'Use “Go to a room” to jump, or Overview to see each floor from above'];
  $('#howto').replaceChildren(...hints.map(text => { const li = document.createElement('li'); li.textContent = text; return li; }));
  $('#hint').textContent = 'Left side: walk · Right side: look';
}
window.addEventListener('pagehide', () => { request?.abort(); viewer?.dispose(); clearTimeout(hintTimer); });
void load();
