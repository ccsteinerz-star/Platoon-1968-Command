import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assemblePack } from '../src/core/pack.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'packs');
export function loadPack(id = 'vietnam-1968') {
  const dir = path.join(root, id), files = {};
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.json')) files[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  return assemblePack(files);
}
