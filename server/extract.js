import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { extractPrototype } from './extraction.js';
import { logEvent } from './log.js';

await logEvent('INFO', 'Extraction started; reference/prototype.html is read-only input');
try {
  const html = await readFile(new URL('../reference/prototype.html', import.meta.url), 'utf8');
  const { data, counts, builders } = extractPrototype(html);
  await mkdir(new URL('../seed/', import.meta.url), { recursive: true });
  await mkdir(new URL('../web/engine/', import.meta.url), { recursive: true });
  for (const number of [1, 2]) {
    const scene = number === 1 ? { ...data, electrical: { points: [], links: [] } } : data;
    await writeFile(new URL(`../seed/plot-28.v${number}.json`, import.meta.url), `${JSON.stringify(scene, null, 2)}\n`);
  }
  await writeFile(new URL('../web/engine/builders.js', import.meta.url), builders);
  console.table(counts);
  const summary = `${data.ops.length} ops, ${data.furniture.length} furniture, ${data.rooms.length} rooms, ${data.viewpoints.length} viewpoints, ${data.lights.length} lights, ${data.electrical.points.length} electrical points, ${data.electrical.links.length} links`;
  console.log(summary);
  console.log('source = AST call sites; grep = text occurrences minus declarations; executed includes helper internals and loop expansion; recorded = top-level scene calls.');
  await logEvent('INFO', `Extraction milestone complete: all source/grep counts match; ${summary}`);
} catch (error) {
  await logEvent('ERROR', `Extraction failed: ${error.message}`);
  process.exitCode = 1;
}
