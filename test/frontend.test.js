import test from 'node:test';
import assert from 'node:assert/strict';
import { initHome } from '../web/main.js';
import { initProject } from '../web/project.js';

// Only the DOM operations the pages use; HTML insertion deliberately fails.
class Element {
  constructor(tagName = 'div') {
    this.tagName = tagName;
    this.children = [];
    this.attributes = {};
    this.textContent = '';
    this.hidden = false;
    this.disabled = false;
  }
  set innerHTML(value) { throw new Error(`Unexpected HTML insertion: ${value}`); }
  setAttribute(name, value) { this.attributes[name] = value; }
  removeAttribute(name) { delete this.attributes[name]; delete this[name]; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  addEventListener(type, callback) { this[type] = callback; }
}

function page(kind) {
  const ids = kind === 'home' ? ['projects', 'projects-status', 'retry-projects']
    : ['project-name', 'versions', 'project-status', 'retry-project', 'walk-latest'];
  const elements = Object.fromEntries(ids.map(id => [id, new Element()]));
  const document = {
    title: '',
    querySelector: selector => elements[selector.slice(1)],
    createElement: tagName => new Element(tagName),
  };
  return { document, elements };
}
const json = data => ({ ok: true, status: 200, json: async () => data });
const project = {
  name: 'Plot 28, Yafa Springs',
  versions: [
    { number: 2, label: 'Electrical', created_at: '2026-12-07T00:00:00Z' },
    { number: 10, label: 'Latest plan', created_at: '2027-01-03T00:00:00Z' },
    { number: 1, label: 'Concept', created_at: '2026-08-17T00:00:00Z' },
  ],
};

test('Home loads API projects as safe cards with encoded project navigation', async () => {
  const { document, elements: e } = page('home');
  const name = '<img src=x onerror=alert(1)>';
  const label = '<script>bad()</script>';
  await initHome({ document, fetch: async (path, options) => {
    assert.equal(path, '/api/projects');
    assert.ok(options.signal instanceof AbortSignal);
    return json([
      { slug: 'plot &/?', name, latest_version: 2, latest_label: label },
      { slug: 'empty', name: 'New project', latest_version: null, latest_label: null },
    ]);
  } });
  const [first, second] = e.projects.children.map(item => item.children[0]);
  assert.equal(first.tagName, 'a');
  assert.equal(first.href, '/project.html?p=plot%20%26%2F%3F');
  assert.equal(first.children[0].textContent, name);
  assert.equal(first.children[1].textContent, `Version 2 · ${label}`);
  assert.equal(second.children[1].textContent, 'No versions yet');
  assert.equal(e['projects-status'].textContent, '2 projects ready to explore.');
  assert.equal(e.projects.attributes['aria-busy'], 'false');
  assert.equal(e['retry-projects'].hidden, true);
});

test('Home loading disables duplicate requests and exposes busy status', async () => {
  const { document, elements: e } = page('home');
  let complete;
  let calls = 0;
  const loading = initHome({ document, fetch: () => {
    calls++;
    return new Promise(resolve => { complete = resolve; });
  } });
  assert.equal(e.projects.attributes['aria-busy'], 'true');
  assert.equal(e['projects-status'].textContent, 'Loading projects…');
  assert.equal(e['retry-projects'].disabled, true);
  await e['retry-projects'].click();
  assert.equal(calls, 1);
  complete(json([]));
  await loading;
  assert.match(e['projects-status'].textContent, /No projects yet/);
  assert.equal(e.projects.children.length, 0);
  assert.equal(e['retry-projects'].disabled, false);
});

for (const [kind, init, statusId, retryId, listId] of [
  ['home', initHome, 'projects-status', 'retry-projects', 'projects'],
  ['project', initProject, 'project-status', 'retry-project', 'versions'],
]) {
  for (const failure of ['http', 'network', 'json', 'shape', 'entry']) {
    test(`${kind} handles ${failure} failure and Retry recovers`, async () => {
      const { document, elements: e } = page(kind);
      let failed = true;
      const fetch = async () => {
        if (!failed) return json(kind === 'home' ? [{ slug: 'plot', name: 'Plot' }] : project);
        if (failure === 'network') throw new Error('private failure');
        if (failure === 'http') return { ok: false, status: 500 };
        if (failure === 'json') return { ok: true, json: async () => { throw new Error('bad JSON'); } };
        if (failure === 'entry') return json(kind === 'home' ? [null] : { name: 'Plot', versions: [null] });
        return json({ unexpected: 'payload' });
      };
      await init({ document, search: '?p=plot', fetch });
      assert.match(e[statusId].textContent, /couldn’t load/);
      assert.ok(!e[statusId].textContent.includes('private'));
      assert.equal(e[retryId].hidden, false);
      assert.equal(e[retryId].disabled, false);
      assert.equal(e[listId].attributes['aria-busy'], 'false');
      assert.equal(e[listId].children.length, 0);
      failed = false;
      await e[retryId].click();
      assert.equal(e[retryId].hidden, true);
      assert.ok(e[listId].children.length > 0);
      assert.ok(!e[statusId].textContent.includes('couldn’t'));
    });
  }
}

test('Project shows name, numbered/labeled/dated versions and correct viewer links', async () => {
  const { document, elements: e } = page('project');
  await initProject({ document, search: '?p=plot%20%26%2F%3F', fetch: async (path, options) => {
    assert.equal(path, '/api/projects/plot%20%26%2F%3F');
    assert.ok(options.signal instanceof AbortSignal);
    return json(project);
  } });
  assert.equal(e['project-name'].textContent, project.name);
  assert.equal(document.title, `${project.name} · House walkthroughs`);
  assert.equal(e['walk-latest'].href, '/viewer.html?p=plot%20%26%2F%3F&v=10');
  assert.equal(e['walk-latest'].hidden, false);
  assert.equal(e.versions.children.length, 3);
  const [details, open] = e.versions.children[0].children;
  assert.equal(details.children[0].textContent, 'Version 10');
  assert.equal(details.children[1].textContent, 'Latest plan');
  assert.equal(details.children[2].textContent, 'Jan 3, 2027');
  assert.equal(details.children[2].dateTime, '2027-01-03T00:00:00.000Z');
  assert.equal(open.textContent, 'Open');
  assert.equal(open.href, e['walk-latest'].href);
  assert.equal(open.attributes['aria-label'], 'Open version 10: Latest plan');
  assert.deepEqual(e.versions.children.map(row => row.children[1].href.split('&v=')[1]), ['10', '2', '1']);
  assert.deepEqual(project.versions.map(version => version.number), [2, 10, 1]);
});

test('Project loading hides latest action, ignores duplicate requests, then shows empty state', async () => {
  const { document, elements: e } = page('project');
  let complete;
  let calls = 0;
  const loading = initProject({ document, search: '?p=empty', fetch: () => {
    calls++;
    return new Promise(resolve => { complete = resolve; });
  } });
  assert.equal(e['walk-latest'].hidden, true);
  assert.equal(e['walk-latest'].href, undefined);
  assert.equal(e['project-status'].textContent, 'Loading project…');
  assert.equal(e.versions.attributes['aria-busy'], 'true');
  assert.equal(e['retry-project'].disabled, true);
  await e['retry-project'].click();
  assert.equal(calls, 1);
  complete(json({ name: 'New project', versions: [] }));
  await loading;
  assert.equal(e['project-name'].textContent, 'New project');
  assert.match(e['project-status'].textContent, /No versions yet/);
  assert.equal(e['walk-latest'].hidden, true);
  assert.equal(e.versions.attributes['aria-busy'], 'false');
});

test('Project missing parameter never fetches and provides a way home', async () => {
  for (const search of ['', '?p=', '?p=%20']) {
    const { document, elements: e } = page('project');
    await initProject({ document, search, fetch: () => assert.fail('No request expected') });
    assert.match(e['project-status'].textContent, /Choose a project first.*All projects/);
    assert.equal(e['retry-project'].hidden, true);
    assert.equal(e['walk-latest'].hidden, true);
    assert.equal(e.versions.attributes['aria-busy'], 'false');
  }
});

test('Project not found has friendly navigation guidance, not a broken viewer link', async () => {
  const { document, elements: e } = page('project');
  await initProject({ document, search: '?p=missing', fetch: async () => ({ ok: false, status: 404 }) });
  assert.match(e['project-status'].textContent, /couldn’t find this project.*All projects/);
  assert.equal(e['retry-project'].hidden, true);
  assert.equal(e['walk-latest'].hidden, true);
  assert.equal(e.versions.children.length, 0);
});

test('Project uses literal text for API names and labels and tolerates absent dates', async () => {
  const { document, elements: e } = page('project');
  const unsafe = '<script>alert(1)</script>';
  await initProject({ document, search: '?p=plot', fetch: async () => json({ name: unsafe, versions: [
    { number: 2, label: unsafe, created_at: 'invalid' },
    { number: 1, label: '', created_at: null },
  ] }) });
  assert.equal(e['project-name'].textContent, unsafe);
  const details = e.versions.children[0].children[0];
  assert.equal(details.children[1].textContent, unsafe);
  assert.equal(details.children[2].textContent, 'Date unavailable');
  assert.equal(details.children[2].dateTime, undefined);
  assert.equal(e.versions.children[1].children[0].children[1].textContent, 'Untitled version');
  assert.equal(e.versions.children[1].children[0].children[2].textContent, 'Date unavailable');
});
