// Reads a STEP file in the background and returns its parts, centred on the assembly.
importScripts('occt-import-js.js');
const ready = occtimportjs({ locateFile: f => new URL(f, self.location.href).href });


// Part number and source of each product, read from the STEP text:
// PRODUCT('<part number>','<name>','<description, or $>', ...)
function readProducts(bytes) {
  const txt = new TextDecoder('latin1').decode(bytes), map = {};
  const re = /PRODUCT\(\s*'((?:[^']|'')*)'\s*,\s*'((?:[^']|'')*)'\s*,\s*(?:\$|'((?:[^']|'')*)')/g;
  let m;
  while ((m = re.exec(txt))) {
    const un = s => (s || '').replace(/''/g, "'").replace(/\s+/g, ' ').trim();
    map[un(m[2])] = { pn: un(m[1]), src: un(m[3]) };
  }
  return map;
}

// Colours set on a part in the assembly (Inventor writes them as overrides that occt doesn't apply):
// CONTEXT_DEPENDENT_OVER_RIDING_STYLED_ITEM(style, shape representation, ...) → part name → colour.
function readOverrides(bytes) {
  const txt = new TextDecoder('latin1').decode(bytes), ents = new Map();
  const re = /#(\d+)\s*=\s*([\s\S]*?);\s*(?=#\d+\s*=|ENDSEC)/g;
  let m;
  while ((m = re.exec(txt))) ents.set(+m[1], m[2]);
  const refs = s => [...(s || '').matchAll(/#(\d+)/g)].map(x => +x[1]);
  const colour = (id, d = 0) => {
    const e = ents.get(id) || '';
    if (/^\s*COLOUR_RGB/.test(e)) return e.split(',').slice(1).map(parseFloat);
    if (d > 6) return null;
    for (const r of refs(e)) { const c = colour(r, d + 1); if (c) return c; }
    return null;
  };
  const sdr = new Map();
  for (const [, e] of ents) if (/^\s*SHAPE_DEFINITION_REPRESENTATION/.test(e)) { const [a, b] = refs(e); sdr.set(b, a); }
  const nameOf = rep => {
    try {
      const pd = refs(ents.get(sdr.get(rep)))[0], pdf = refs(ents.get(pd))[0], pr = refs(ents.get(pdf))[0];
      const mm = /PRODUCT\(\s*'(?:[^']|'')*'\s*,\s*'((?:[^']|'')*)'/.exec(ents.get(pr));
      return mm && mm[1].replace(/''/g, "'").replace(/\s+/g, ' ').trim();
    } catch { return null; }
  };
  const votes = {};
  for (const [, e] of ents) if (/^\s*CONTEXT_DEPENDENT_OVER_RIDING_STYLED_ITEM/.test(e)) {
    const r = refs(e), name = nameOf(r[1]), c = colour(r[0]);
    if (!name || !c || c.length !== 3 || c.some(isNaN)) continue;
    const k = c.join(','); (votes[name] ||= {})[k] = (votes[name][k] || 0) + 1;
  }
  const out = {};
  for (const [n, v] of Object.entries(votes)) out[n] = Object.entries(v).sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number);
  return out;
}

self.onmessage = async e => {
  try {
    const occt = await ready;
    postMessage({ stage: 'Reading geometry' });
    const bytes = new Uint8Array(e.data), products = readProducts(bytes), colours = readOverrides(bytes);
    const r = occt.ReadStepFile(bytes, {
      linearUnit: 'millimeter',
      linearDeflectionType: 'bounding_box_ratio',
      linearDeflection: 0.004,
      angularDeflection: 0.8
    });
    if (!r.success) throw new Error('This file could not be read as STEP.');
    postMessage({ stage: 'Building parts' });
    const parts = [];
    // sub = id of the subassembly a part sits in (null when it sits directly in the top assembly)
    const walk = (n, sub) => {
      if (n.meshes.length) parts.push({ name: n.name || r.meshes[n.meshes[0]].name || 'Part', sub, meshes: n.meshes });
      n.children.forEach(c => walk(c, sub));
    };
    let top = r.root;
    while (top.children.length === 1 && !top.meshes.length) top = top.children[0];
    if (top.meshes.length) parts.push({ name: top.name || 'Part', sub: null, meshes: top.meshes });
    top.children.forEach((c, k) => walk(c, c.children.length ? 's' + k : null));
    const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (const m of r.meshes) {
      const a = m.attributes.position.array;
      for (let k = 0; k < a.length; k++) { const j = k % 3; if (a[k] < mn[j]) mn[j] = a[k]; if (a[k] > mx[j]) mx[j] = a[k]; }
    }
    const c = [0, 1, 2].map(j => (mn[j] + mx[j]) / 2);
    const out = [], transfer = [];
    for (const p of parts) {
      const P = { name: p.name, sub: p.sub, pn: products[p.name]?.pn || '', src: products[p.name]?.src || '', meshes: [] };
      for (const mi of p.meshes) {
        const m = r.meshes[mi];
        const pos = Float32Array.from(m.attributes.position.array, (v, k) => v - c[k % 3]);
        const nrm = m.attributes.normal ? Float32Array.from(m.attributes.normal.array) : null;
        const idx = Uint32Array.from(m.index.array);
        P.meshes.push({ color: colours[p.name] || m.color || null, pos, nrm, idx });
        transfer.push(pos.buffer, idx.buffer);
        if (nrm) transfer.push(nrm.buffer);
      }
      out.push(P);
    }
    postMessage({ parts: out, top: top.name }, transfer);
  } catch (err) {
    postMessage({ error: String(err && err.message || err) });
  }
};
