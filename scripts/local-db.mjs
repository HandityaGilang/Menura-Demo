import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

const databaseDir = resolve('.menura/postgres');
const postgres = new EmbeddedPostgres({
  databaseDir,
  user: 'menura',
  password: 'menura_local',
  port: 55432,
  persistent: true,
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
  postgresFlags: ['-h', '127.0.0.1', '-c', 'timezone=Asia/Jakarta'],
  onLog: console.log,
  onError: console.error
});
const isNew = !existsSync(resolve(databaseDir, 'PG_VERSION'));
if (isNew) await postgres.initialise();
await postgres.start();
const client = postgres.getPgClient('postgres', '127.0.0.1');
await client.connect();
const { rowCount } = await client.query("SELECT 1 FROM pg_database WHERE datname = 'menura'");
if (!rowCount) await client.query("CREATE DATABASE menura WITH TEMPLATE template0 ENCODING 'UTF8' LC_COLLATE 'C' LC_CTYPE 'C'");
await client.end();
console.log('MENURA PostgreSQL is listening at 127.0.0.1:55432');
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => {
  await postgres.stop();
  process.exit(0);
});

