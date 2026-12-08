export function initHome({ document, fetch: request = globalThis.fetch }) {
  const list = document.querySelector('#projects');
  const status = document.querySelector('#projects-status');
  const retry = document.querySelector('#retry-projects');

  async function load() {
    if (retry.disabled) return;
    retry.disabled = true;
    retry.hidden = true;
    list.setAttribute('aria-busy', 'true');
    list.replaceChildren();
    status.textContent = 'Loading projects…';
    try {
      const response = await request('/api/projects', { signal: AbortSignal.timeout(10000) });
      if (!response.ok) throw new Error('Projects unavailable');
      const projects = await response.json();
      if (!Array.isArray(projects) || projects.some(project => !project
        || typeof project.slug !== 'string' || !project.slug.trim()
        || typeof project.name !== 'string')) throw new Error('Invalid projects');
      const cards = projects.map(project => {
        const item = document.createElement('li');
        const link = document.createElement('a');
        link.className = 'card project-card';
        link.href = `/project.html?p=${encodeURIComponent(project.slug)}`;
        const heading = document.createElement('h2');
        heading.textContent = project.name;
        const version = document.createElement('p');
        version.className = 'muted';
        const hasVersion = Number.isInteger(project.latest_version) && project.latest_version > 0;
        version.textContent = hasVersion
          ? `Version ${project.latest_version} · ${project.latest_label || 'Untitled version'}`
          : 'No versions yet';
        const action = document.createElement('span');
        action.className = 'card-action';
        action.textContent = 'Explore project →';
        link.append(heading, version, action);
        item.append(link);
        return item;
      });
      list.replaceChildren(...cards);
      status.textContent = projects.length
        ? `${projects.length} ${projects.length === 1 ? 'project' : 'projects'} ready to explore.`
        : 'No projects yet. Once a project is added, it will appear here.';
    } catch {
      status.textContent = 'We couldn’t load your projects. Check your connection and try again.';
      retry.hidden = false;
    } finally {
      list.setAttribute('aria-busy', 'false');
      retry.disabled = false;
    }
  }

  retry.addEventListener('click', load);
  return load();
}

if (typeof document !== 'undefined' && document.querySelector('#projects')) {
  void initHome({ document });
}
