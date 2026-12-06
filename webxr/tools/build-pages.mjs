import {copyFile, mkdir, mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve, join, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {publicFiles} from './public-files.mjs';

const source = fileURLToPath(new URL('../',import.meta.url));
const argument = process.argv[2];
const out = argument ? resolve(argument) : await mkdtemp(join(tmpdir(),'ovva-pages-'));
if (argument) await mkdir(out); // Must be new. Never merge stale files into a deployment.
for (const name of publicFiles) {
  const target = join(out,name);
  await mkdir(dirname(target),{recursive:true});
  await copyFile(join(source,name),target);
}
console.log('Built '+publicFiles.length+' public files in '+out);
