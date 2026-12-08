import pg from 'pg';

const client = new pg.Client({ host: '/var/run/postgresql', user: 'postgres', database: 'postgres' });
await client.connect();
try {
  if (!(await client.query("SELECT 1 FROM pg_roles WHERE rolname = 'root'")).rowCount) {
    await client.query('CREATE ROLE root LOGIN');
  }
  if (!(await client.query("SELECT 1 FROM pg_database WHERE datname = 'house_app_preview'")).rowCount) {
    await client.query('CREATE DATABASE house_app_preview OWNER root');
  }
} finally {
  await client.end();
}
