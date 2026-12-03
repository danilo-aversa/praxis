import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { lstat, mkdir, mkdtemp, readFile, readdir, readlink, rm, symlink, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, relative, sep } from 'node:path';

// Independent filesystem oracle: never follow links or rely on production cleanup code.
export async function snapshot(root) {
  const entries = new Map();
  async function visit(path) {
    const stat = await lstat(path);
    const key = relative(root, path).split(sep).join('/');
    if (stat.isSymbolicLink()) {
      entries.set(key, { kind: 'link', target: await readlink(path) });
    } else if (stat.isDirectory()) {
      for (const name of (await readdir(path)).sort()) await visit(join(path, name));
    } else if (stat.isFile()) {
      const bytes = await readFile(path);
      entries.set(key, { kind: 'file', bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') });
    } else {
      throw new Error('Unsupported fixture entry: ' + path);
    }
  }
  await visit(root);
  return entries;
}

export function assertPreserved(before, after, keys) {
  for (const key of keys) {
    assert.ok(before.has(key), 'Missing initial fixture: ' + key);
    assert.deepEqual(after.get(key), before.get(key), 'Protected entry changed: ' + key);
  }
}

export function assertRemoved(before, after, keys) {
  let bytes = 0;
  for (const key of new Set(keys)) {
    const entry = before.get(key);
    assert.ok(entry, 'Missing initial fixture: ' + key);
    assert.ok(!after.has(key), 'Expected removal: ' + key);
    if (entry.kind === 'file') bytes += entry.bytes;
  }
  return bytes; // Logical file bytes, not filesystem allocation or free space.
}

// Labels describe scenarios; a production adapter must register real ownership and leases.
export async function makeFixture() {
  const root = await mkdtemp(join(tmpdir(), 'praxis-qa-'));
  const now = new Date();
  const old = new Date(now.getTime() - 45 * 24 * 60 * 60 * 1000);
  const files = [
    ['shared/notes.txt', 'unrelated owner', old],
    ['shared/praxis/durable/course.json', '{"id":"lesson-1"}', old],
    ['shared/praxis/durable/progress.json', '{"completed":1}', old],
    ['shared/praxis/backups/pinned.db', 'backup sentinel, not SQLite', old],
    ['shared/praxis/staging/abandoned.bin', 'abandoned staging', old],
    ['shared/praxis/staging/active.bin', 'active operation', old],
    ['shared/praxis/cache/stale.bin', 'stale cache', old],
    ['shared/praxis/cache/fresh.bin', 'fresh cache', now],
    ['shared/praxis/cache/referenced.bin', 'referenced cache', old],
    ['shared/praxis/logs/old.log', 'old log', old],
    ['shared/praxis/staging/unknown.bin', 'unknown ownership', old],
    ['external/runtime.txt', 'external runtime', old],
  ];
  try {
    for (const [key, content, date] of files) {
      const parts = key.split('/');
      const path = join(root, ...parts);
      await mkdir(join(root, ...parts.slice(0, -1)), { recursive: true });
      await writeFile(path, content);
      await utimes(path, date, date);
    }
    const link = 'shared/praxis/staging/external-link';
    let linkUnavailable = null;
    try {
      await symlink(join(root, 'external'), join(root, link), process.platform === 'win32' ? 'junction' : 'dir');
    } catch (error) {
      if (!['EPERM', 'EACCES', 'ENOSYS', 'ENOTSUP', 'EOPNOTSUPP'].includes(error.code)) throw error;
      linkUnavailable = error.code;
    }
    return {
      root,
      now,
      managedRoot: join(root, 'shared', 'praxis'),
      externalRoot: join(root, 'external'),
      protectedKeys: files.map(([key]) => key).filter(key => !/(abandoned\.bin|stale\.bin|old\.log)$/.test(key)),
      eligibleKeys: ['shared/praxis/staging/abandoned.bin', 'shared/praxis/cache/stale.bin', 'shared/praxis/logs/old.log'],
      link,
      linkUnavailable,
      dispose: () => rm(root, { recursive: true, force: true }),
    };
  } catch (error) {
    await rm(root, { recursive: true, force: true });
    throw error;
  }
}
