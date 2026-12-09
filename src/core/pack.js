// A "pack" is the era/theatre data the engine runs on. This turns the list of JSON files
// named in pack.json into one object. File reading lives elsewhere (Node: tests/loadpack.mjs,
// browser: the bundler embeds the files into globalThis.__PACKS__).
export function assemblePack(files) {
  const meta = files['pack'];
  const pack = { meta };
  for (const name of meta.files) {
    if (!files[name]) throw new Error(`pack ${meta.id}: missing file ${name}.json`);
    pack[name] = files[name];
  }
  // a data file may carry named profiles (tour.json: beta 60-day, full 365-day); the chosen one is merged over the top level
  const t = pack.tour;
  if (t && t.profile && t.profiles && t.profiles[t.profile]) pack.tour = { ...t, ...t.profiles[t.profile] };
  return pack;
}
