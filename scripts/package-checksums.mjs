import { readdir,writeFile } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
const names=(await readdir('release')).filter(n=>n.endsWith('.AppImage')||n.endsWith('-setup-x64.exe')||n.endsWith('.praxis-course')).sort();
if(!names.length)throw Error('No distributable package.');
const rows=[];
for(const name of names){const hash=createHash('sha256');for await(const chunk of createReadStream(join('release',name)))hash.update(chunk);rows.push(hash.digest('hex')+'  '+name);}
await writeFile('release/SHA256SUMS.txt',rows.join('\n')+'\n');
console.log(rows.join('\n'));
