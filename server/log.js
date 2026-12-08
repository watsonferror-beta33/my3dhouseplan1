import { appendFile } from 'node:fs/promises';

const logFile = new URL('../work.log', import.meta.url);

export async function logEvent(level, message) {
  const severity = level === 'ERROR' ? 'ERROR' : 'INFO';
  const statement = String(message).replace(/[\r\n]+/g, ' ');
  const line = `${new Date().toISOString()} | ${severity} | ${statement}`;
  if (severity === 'ERROR') console.error(line);
  else console.log(line);
  await appendFile(logFile, `${line}\n`, 'utf8');
}
