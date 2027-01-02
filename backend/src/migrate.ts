import { spawnSync } from 'node:child_process';
import { PrismaClient } from '@prisma/client';

/**
 * Applies database migrations before the server starts.
 *
 * Prisma guards migrations with a lock that belongs to one database connection.
 * Behind a connection pooler (a Neon address with "-pooler" in it), that
 * connection goes back to the pool still holding the lock, and the next deploy
 * waits for it and fails. So migrations use the direct address, and a lock left
 * behind by an earlier deploy is cleared first.
 */
const PRISMA_MIGRATE_LOCK = 72707369;
const ATTEMPTS = 3;

/** Neon's direct address is the pooled one without "-pooler". Others are unchanged. */
export function directUrl(url: string): string {
  const parsed = new URL(url);
  if (!parsed.hostname.endsWith('.neon.tech')) return url;
  parsed.hostname = parsed.hostname.replace(/-pooler(?=\.)/, '');
  parsed.searchParams.delete('pgbouncer');
  return parsed.toString();
}

/** Ends connections that hold the lock but have done nothing for 30 seconds. */
async function clearAbandonedLock(url: string): Promise<void> {
  const db = new PrismaClient({ datasourceUrl: url });
  try {
    const ended = await db.$queryRaw<{ pid: number }[]>`
      SELECT a.pid, pg_terminate_backend(a.pid) AS ended
      FROM pg_locks l JOIN pg_stat_activity a ON a.pid = l.pid
      WHERE l.locktype = 'advisory' AND l.granted AND l.classid = 0
        AND l.objid = ${PRISMA_MIGRATE_LOCK}::int::oid
        AND a.datname = current_database() AND a.usename = current_user
        AND a.pid <> pg_backend_pid()
        AND a.state = 'idle' AND a.state_change < now() - interval '30 seconds'`;
    if (ended.length > 0) console.log(`Cleared a migration lock left by an earlier deploy (${ended.length})`);
  } catch (err) {
    // Not fatal: the migration below reports the real problem, if there is one.
    console.warn('Could not check for an old migration lock:', err instanceof Error ? err.message : err);
  } finally {
    await db.$disconnect();
  }
}

export async function migrate(databaseUrl: string): Promise<number> {
  const url = directUrl(databaseUrl);
  for (let attempt = 1; ; attempt++) {
    await clearAbandonedLock(url);
    const { status } = spawnSync('npx', ['prisma', 'migrate', 'deploy'], {
      stdio: 'inherit',
      env: { ...process.env, DATABASE_URL: url },
    });
    if (status === 0 || attempt === ATTEMPTS) return status ?? 1;
    console.warn(`Migration attempt ${attempt} of ${ATTEMPTS} failed. Trying again in 5 seconds.`);
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
}

if (process.argv[1]?.endsWith('migrate.js')) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('DATABASE_URL is not set');
    process.exit(1);
  }
  process.exit(await migrate(url));
}
