import { test } from 'vitest';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
test('independent storage fixture self-tests', () => {
  const output = execFileSync(process.execPath, ['--test', fileURLToPath(new URL('./storage-fixture.node.mjs', import.meta.url))], { encoding: 'utf8' });
  console.log(output);
});
