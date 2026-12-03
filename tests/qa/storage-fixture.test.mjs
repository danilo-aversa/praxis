import assert from 'node:assert/strict';
import { test } from 'node:test';
import { join } from 'node:path';
import { lstat, rm, writeFile } from 'node:fs/promises';
import { makeFixture, snapshot, assertPreserved, assertRemoved } from './storage-fixture.mjs';

test('fixture creates isolated, aged and fresh test data', async t => {
  const f = await makeFixture();
  t.after(f.dispose);
  const initial = await snapshot(f.root);
  for (const key of [...f.protectedKeys, ...f.eligibleKeys]) assert.ok(initial.has(key), key);
  const stale = await lstat(join(f.root, f.eligibleKeys[0]));
  const fresh = await lstat(join(f.root, 'shared/praxis/cache/fresh.bin'));
  assert.ok(f.now.getTime() - stale.mtimeMs > 30 * 86400000);
  assert.ok(Math.abs(f.now.getTime() - fresh.mtimeMs) < 5000);
});

test('oracle detects same-size mutation of protected data', async t => {
  const f = await makeFixture();
  t.after(f.dispose);
  const initial = await snapshot(f.root);
  const key = 'shared/notes.txt';
  const original = initial.get(key);
  await writeFile(join(f.root, key), Buffer.alloc(original.bytes, 120));
  await assert.rejects(async () => assertPreserved(initial, await snapshot(f.root), f.protectedKeys), /Protected entry changed/);
});

test('oracle detects lost durable data and still-present cleanup candidates', async t => {
  const f = await makeFixture();
  t.after(f.dispose);
  const initial = await snapshot(f.root);
  assert.throws(() => assertRemoved(initial, initial, f.eligibleKeys), /Expected removal/);
  await rm(join(f.root, 'shared/praxis/durable/progress.json'));
  await assert.rejects(async () => assertPreserved(initial, await snapshot(f.root), f.protectedKeys), /Protected entry changed/);
});

test('oracle measures logical removed bytes and verifies preservation', async t => {
  const f = await makeFixture();
  t.after(f.dispose);
  const initial = await snapshot(f.root);
  // Controlled fixture mutation, not a call to the production Janitor.
  for (const key of f.eligibleKeys) await rm(join(f.root, key));
  const after = await snapshot(f.root);
  assertPreserved(initial, after, f.protectedKeys);
  const expected = f.eligibleKeys.reduce((sum, key) => sum + initial.get(key).bytes, 0);
  assert.equal(assertRemoved(initial, after, f.eligibleKeys), expected);
  assert.equal(assertRemoved(initial, after, [...f.eligibleKeys, f.eligibleKeys[0]]), expected);
});

test('oracle records external link without traversing it', async t => {
  const f = await makeFixture();
  t.after(f.dispose);
  if (f.linkUnavailable) return t.skip('Link creation unsupported: ' + f.linkUnavailable);
  const initial = await snapshot(f.root);
  assert.equal(initial.get(f.link).kind, 'link');
  assert.ok(!initial.has(f.link + '/runtime.txt'));
  await rm(join(f.root, f.link), { recursive: true, force: true });
  const after = await snapshot(f.root);
  assertPreserved(initial, after, f.protectedKeys);
  assert.equal(assertRemoved(initial, after, [f.link]), 0);
});
