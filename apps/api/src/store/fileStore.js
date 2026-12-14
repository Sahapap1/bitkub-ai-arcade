import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Dev store: one JSON document per player in apps/api/data/players.
const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data/players');
const file = (id) => path.join(DIR, `${id.replace(/[^a-zA-Z0-9_-]/g, '')}.json`);

export function createFileStore() {
  return {
    kind: 'file',
    async load(id) {
      try {
        return JSON.parse(await readFile(file(id), 'utf8'));
      } catch (err) {
        if (err.code === 'ENOENT') return null;
        throw err;
      }
    },
    async save(player) {
      await mkdir(DIR, { recursive: true });
      const tmp = `${file(player.id)}.tmp`;
      await writeFile(tmp, JSON.stringify(player));
      await rename(tmp, file(player.id)); // atomic replace
    },
  };
}
