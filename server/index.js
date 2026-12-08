import { createPool, initializeDatabase } from './db.js';
import { createApp } from './app.js';
import { logEvent } from './log.js';

let pool;
let app;
let stopping = false;

async function shutdown() {
  if (stopping) return;
  stopping = true;
  try {
    await app?.close();
  } catch {
    process.exitCode = 1;
    await logEvent('ERROR', 'Server shutdown failed').catch(() => {});
  } finally {
    try {
      await pool?.end();
    } catch {
      process.exitCode = 1;
      await logEvent('ERROR', 'Database shutdown failed').catch(() => {});
    }
  }
}

try {
  await logEvent('INFO', 'Server startup');
  pool = createPool();
  pool.on('error', () => {
    void logEvent('ERROR', 'Database connection failed').catch(() => {});
  });
  await initializeDatabase(pool);
  app = await createApp({ pool });
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
  await app.listen({ port: Number(process.env.PORT || 3000), host: '0.0.0.0' });
  await logEvent('INFO', 'Server ready');
} catch (error) {
  process.exitCode = 1;
  const detail = error.message.startsWith('DATABASE_URL ')
    ? error.message : 'check database and server configuration';
  await logEvent('ERROR', `Server startup failed: ${detail}`).catch(() => {});
  await shutdown();
}
