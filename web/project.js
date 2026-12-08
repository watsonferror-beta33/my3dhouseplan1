export function initProject({ document, search = '', fetch: request = globalThis.fetch }) {
  const heading = document.querySelector('#project-name');
  const list = document.querySelector('#versions');
  const status = document.querySelector('#project-status');
  const retry = document.querySelector('#retry-project');
  const latest = document.querySelector('#walk-latest');
  const slug = new URLSearchParams(search).get('p');

  async function load() {
    if (retry.disabled) return;
    retry.disabled = true;
    retry.hidden = true;
    latest.hidden = true;
    latest.removeAttribute('href');
    list.replaceChildren();
    list.setAttribute('aria-busy', 'true');
    status.textContent = 'Loading project…';
    try {
      if (!slug || !slug.trim()) {
        status.textContent = 'Choose a project first. Go back to All projects to find a walkthrough.';
        return;
      }
      const response = await request(`/api/projects/${encodeURIComponent(slug)}`, {
        signal: AbortSignal.timeout(10000),
      });
      if (response.status === 404) {
        status.textContent = 'We couldn’t find this project. Go back to All projects to choose another.';
        return;
      }
      if (!response.ok) throw new Error('Project unavailable');
      const project = await response.json();
      if (!project || typeof project.name !== 'string' || !Array.isArray(project.versions)
        || project.versions.some(version => !version || !Number.isInteger(version.number)
          || version.number < 1 || typeof version.label !== 'string')) {
        throw new Error('Invalid project');
      }
      const versions = [...project.versions].sort((a, b) => b.number - a.number);
      const viewerUrl = number => `/viewer.html?p=${encodeURIComponent(slug)}&v=${number}`;
      const rows = versions.map(version => {
        const item = document.createElement('li');
        item.className = 'card version-card';
        const details = document.createElement('div');
        const number = document.createElement('p');
        number.className = 'eyebrow';
        number.textContent = `Version ${version.number}`;
        const label = document.createElement('h3');
        label.textContent = version.label || 'Untitled version';
        const date = document.createElement('time');
        date.className = 'muted';
        const created = typeof version.created_at === 'string' ? new Date(version.created_at) : new Date(NaN);
        if (Number.isNaN(created.getTime())) {
          date.textContent = 'Date unavailable';
        } else {
          date.dateTime = created.toISOString();
          date.textContent = new Intl.DateTimeFormat('en', {
            year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC',
          }).format(created);
        }
        details.append(number, label, date);
        const open = document.createElement('a');
        open.className = 'button';
        open.href = viewerUrl(version.number);
        open.textContent = 'Open';
        open.setAttribute('aria-label', `Open version ${version.number}: ${version.label || 'Untitled version'}`);
        item.append(details, open);
        return item;
      });
      heading.textContent = project.name;
      document.title = `${project.name} · House walkthroughs`;
      list.replaceChildren(...rows);
      if (versions.length) {
        latest.href = viewerUrl(versions[0].number);
        latest.hidden = false;
      }
      status.textContent = versions.length
        ? `${versions.length} ${versions.length === 1 ? 'version' : 'versions'} available. Choose one to walk through.`
        : 'No versions yet. A walkthrough will be available once the first version is added.';
    } catch {
      status.textContent = 'We couldn’t load this project. Check your connection and try again.';
      retry.hidden = false;
    } finally {
      list.setAttribute('aria-busy', 'false');
      retry.disabled = false;
    }
  }

  retry.addEventListener('click', load);
  return load();
}

if (typeof document !== 'undefined' && document.querySelector('#versions')) {
  void initProject({ document, search: window.location.search });
}
