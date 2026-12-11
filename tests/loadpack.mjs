import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assemblePack } from '../src/core/pack.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'packs');
export function loadPack(id = 'vietnam-1968') {
  const dir = path.join(root, id), files = {};
  for (const f of fs.readdirSync(dir)) if (f.endsWith('.json')) files[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  // balance experiments: PACK_TWEAK='{"doctrine.wounds.ltFactor":0.4}' sets a value by dotted path without touching the data files
  if (process.env.PACK_TWEAK) for (const [k, v] of Object.entries(JSON.parse(process.env.PACK_TWEAK))) { const ks = k.split('.'); let o = files; for (const q of ks.slice(0, -1)) o = o[q]; o[ks[ks.length - 1]] = v; }
  return assemblePack(files);
}
