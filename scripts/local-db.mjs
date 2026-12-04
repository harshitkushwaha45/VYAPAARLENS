import EmbeddedPostgres from 'embedded-postgres';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';

const port = Number(process.env.LOCAL_PG_PORT || 5433);
const password = process.env.LOCAL_PG_PASSWORD || 'vyapaarlens_dev';
const dbName = process.env.LOCAL_PG_DB || 'vyapaarlens';
const baseDir =
  process.env.LOCAL_PG_DIR ||
  path.join(process.env.LOCALAPPDATA || os.tmpdir(), 'vyapaarlens-pg');

fs.mkdirSync(baseDir, { recursive: true });

const pg = new EmbeddedPostgres({
  databaseDir: path.join(baseDir, 'data'),
  user: 'postgres',
  password,
  port,
  persistent: true,
  initdbFlags: ['--encoding=UTF8', '--locale=C'],
});

async function main() {
  const dataDir = path.join(baseDir, 'data');
  const isInit = fs.existsSync(path.join(dataDir, 'PG_VERSION'));
  if (!isInit) {
    console.log(`[local-db] Initializing PostgreSQL cluster in ${dataDir}...`);
    await pg.initialise();
  }

  const pidFile = path.join(dataDir, 'postmaster.pid');
  if (fs.existsSync(pidFile)) {
    const pidText = fs.readFileSync(pidFile, 'utf8').split(/\r?\n/)[0]?.trim();
    const oldPid = Number(pidText);
    let isAlive = false;
    if (oldPid && !Number.isNaN(oldPid)) {
      try {
        process.kill(oldPid, 0);
        isAlive = true;
      } catch {
        isAlive = false;
      }
    }
    if (!isAlive) {
      fs.rmSync(pidFile, { force: true });
      console.log('[local-db] Removed stale postmaster.pid from previous ungraceful shutdown.');
    }
  }

  console.log(`[local-db] Starting PostgreSQL on 127.0.0.1:${port}...`);
  await pg.start();

  try {
    await pg.createDatabase(dbName);
    console.log(`[local-db] Created database "${dbName}".`);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (!msg.toLowerCase().includes('already exists')) {
      console.log(`[local-db] Database "${dbName}" check: ${msg}`);
    }
  }

  console.log(
    `[local-db] Ready! Connection string: postgresql://postgres:${password}@127.0.0.1:${port}/${dbName}`
  );
  console.log('[local-db] Press Ctrl+C to stop PostgreSQL cleanly.');

  const shutdown = async () => {
    console.log('\n[local-db] Stopping PostgreSQL...');
    await pg.stop();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[local-db] Failed:', err);
  process.exit(1);
});
