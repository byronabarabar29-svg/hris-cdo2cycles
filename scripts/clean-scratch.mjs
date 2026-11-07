// Wipes the contents of both scratch folders, keeping .gitkeep so they survive.
//   npm run clean:scratch
import { mkdirSync, readdirSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const folders = [path.join(root, 'scratch'), path.join(root, 'client', 'scratch')];

for (const dir of folders) {
  mkdirSync(dir, { recursive: true });
  let removed = 0;
  for (const name of readdirSync(dir)) {
    if (name === '.gitkeep') continue;
    rmSync(path.join(dir, name), { recursive: true, force: true });
    removed++;
  }
  const keep = path.join(dir, '.gitkeep');
  if (!existsSync(keep)) writeFileSync(keep, '');
  console.log(`${path.relative(root, dir)}/: removed ${removed} item(s)`);
}
