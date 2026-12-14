/* Hash Table Diagram Builder
 * Separate chaining hash table with step-by-step insert, lookup and delete,
 * drawn as SVG and exportable as PNG or SVG.
 */

// ---------------------------------------------------------------- hashing

function isPrime(p) {
  if (!Number.isInteger(p) || p < 2) return false;
  for (let i = 2; i * i <= p; i++) if (p % i === 0) return false;
  return true;
}

function divLine(v, m) {
  const q = Math.floor(v / m);
  const r = v - q * m;
  return { r, text: `${v} = ${q} · ${m} + ${r}` };
}

function formulaText(fn) {
  const { type, a, b, p, n } = fn;
  switch (type) {
    case "mod": return `h(x) = x mod ${n}`;
    case "linear": return `h(x) = (${a}x + ${b}) mod ${n}`;
    case "universal": return `h(x) = ((${a}x + ${b}) mod ${p}) mod ${n}`;
    case "first": return n === 10 ? "h(x) = first digit of x" : `h(x) = (first digit of x) mod ${n}`;
    case "last": return n === 10 ? "h(x) = last digit of x" : `h(x) = (last digit of x) mod ${n}`;
  }
  return "";
}

// Returns { bucket, lines: [...working], inter? }
function hashSteps(fn, x, skipPrime = false) {
  const { type, a, b, p, n } = fn;
  const lines = [];
  if (type === "mod") {
    const d = divLine(x, n);
    lines.push(`h(${x}) = ${x} mod ${n}`, `${d.text}  →  remainder ${d.r}`);
    return { bucket: d.r, lines };
  }
  if (type === "linear") {
    const v = a * x + b;
    const d = divLine(v, n);
    lines.push(`h(${x}) = (${a} · ${x} + ${b}) mod ${n}`, `${a} · ${x} + ${b} = ${v}`,
      `${d.text}  →  remainder ${d.r}`);
    return { bucket: d.r, lines };
  }
  if (type === "universal") {
    const v = a * x + b;
    if (skipPrime) {
      const d = divLine(v, n);
      lines.push(`Skipping mod ${p}:  (${a} · ${x} + ${b}) mod ${n}`, `${a} · ${x} + ${b} = ${v}`,
        `${d.text}  →  bucket ${d.r}`);
      return { bucket: d.r, lines };
    }
    const d1 = divLine(v, p);
    const d2 = divLine(d1.r, n);
    lines.push(`h(${x}) = ((${a} · ${x} + ${b}) mod ${p}) mod ${n}`,
      `${a} · ${x} + ${b} = ${v}`,
      `mod ${p}:  ${d1.text}  →  intermediate ${d1.r}`,
      `mod ${n}:  ${d2.text}  →  bucket ${d2.r}`);
    return { bucket: d2.r, lines, inter: d1.r };
  }
  const s = String(Math.abs(x));
  const digit = Number(type === "first" ? s[0] : s[s.length - 1]);
  const which = type === "first" ? "first (most significant)" : "last (least significant)";
  lines.push(`${which} digit of ${x} is ${digit}`);
  if (n !== 10) {
    const d = divLine(digit, n);
    lines.push(`${d.text}  →  bucket ${d.r}`);
    return { bucket: d.r, lines };
  }
  return { bucket: digit, lines };
}

function fnWarnings(fn) {
  const w = [];
  if (!Number.isInteger(fn.n) || fn.n < 1) w.push("n must be a positive whole number.");
  if (fn.type === "universal") {
    if (!isPrime(fn.p)) w.push(`p = ${fn.p} is not prime.`);
    if (fn.a < 1 || fn.a > fn.p - 1) w.push(`a should be in 1 to p − 1 (1 to ${fn.p - 1}).`);
    if (fn.b < 0 || fn.b > fn.p - 1) w.push(`b should be in 0 to p − 1 (0 to ${fn.p - 1}).`);
  }
  return w;
}

// ---------------------------------------------------------------- drawing

const C = {
  navy: "#1f3a5f", bucket: "#dde6f0", node: "#fdf1c7", nodeLine: "#a08a3c",
  fresh: "#c8ecd2", freshLine: "#2d6a4f", hit: "#f9c9c9", hitLine: "#b03030",
  red: "#b03030", grey: "#777777",
};
const L = { bw: 46, bh: 30, gap: 28, row: 44, nilw: 30, pad: 14, top: 14, font: "Segoe UI, Arial, sans-serif" };

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function nodeWidth(k) { return Math.max(40, 14 + String(k).length * 9); }

function ordinal(i) {
  const s = ["th", "st", "nd", "rd"], v = i % 100;
  return i + (s[(v - 20) % 10] || s[v] || s[0]);
}

/* view = {
 *   buckets: [[keys]], title, sel (bucket idx), fresh (key),
 *   inspected: [{key, label}], del: {bucket, prev (key|null), removed, next (key|null), label}
 * }
 */
function renderSVG(view) {
  const n = view.buckets.length;
  const titleH = view.title ? 30 : 0;
  const top = L.top + titleH + (view.inspected && view.inspected.length ? 14 : 0);
  let maxX = 0;
  const pos = []; // pos[b] = {nodes: [{key, x, w}], nilX}
  for (let b = 0; b < n; b++) {
    let x = L.pad + L.bw;
    const nodes = [];
    for (const k of view.buckets[b]) {
      x += L.gap;
      const w = nodeWidth(k);
      nodes.push({ key: k, x, w });
      x += w;
    }
    const nilX = x + L.gap;
    pos.push({ nodes, nilX, end: x });
    maxX = Math.max(maxX, nilX + L.nilw + 6);
  }
  const delExtra = view.del ? 34 : 0;
  const rowY = (b) => top + b * L.row + (view.del && b > view.del.bucket ? delExtra : 0);
  const width = Math.max(maxX + L.pad, view.title ? 16 + view.title.length * 7.6 : 0, 240);
  const height = top + n * L.row + L.pad + delExtra;
  const out = [];
  out.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${Math.ceil(width)}" height="${Math.ceil(height)}" viewBox="0 0 ${Math.ceil(width)} ${Math.ceil(height)}" font-family="${L.font}">`);
  out.push(`<defs><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.navy}"/></marker>` +
    `<marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="${C.red}"/></marker></defs>`);
  out.push(`<rect width="100%" height="100%" fill="white"/>`);
  if (view.title) out.push(`<text x="${L.pad}" y="${L.top + 16}" font-size="15" font-weight="700" fill="#1c2430">${esc(view.title)}</text>`);
  const insp = {};
  (view.inspected || []).forEach((it) => { insp[it.key] = it.label; });

  for (let b = 0; b < n; b++) {
    const y = rowY(b);
    const cy = y + L.bh / 2;
    const sel = view.sel === b;
    out.push(`<rect x="${L.pad}" y="${y}" width="${L.bw}" height="${L.bh}" rx="5" fill="${sel ? C.navy : C.bucket}" stroke="${C.navy}"/>`);
    out.push(`<text x="${L.pad + L.bw / 2}" y="${cy + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="${sel ? "white" : "#1c2430"}">B${b}</text>`);
    let fromX = L.pad + L.bw;
    for (const nd of pos[b].nodes) {
      out.push(`<line x1="${fromX}" y1="${cy}" x2="${nd.x - 1}" y2="${cy}" stroke="${C.navy}" stroke-width="1.3" marker-end="url(#ar)"/>`);
      let fill = C.node, line = C.nodeLine;
      const isIns = sel && insp[nd.key] !== undefined;
      const isDel = view.del && view.del.bucket === b && view.del.removed === nd.key;
      if (view.fresh === nd.key && sel) { fill = C.fresh; line = C.freshLine; }
      if (isIns || isDel) { fill = C.hit; line = C.hitLine; }
      out.push(`<rect x="${nd.x}" y="${y}" width="${nd.w}" height="${L.bh}" rx="5" fill="${fill}" stroke="${line}"/>`);
      out.push(`<text x="${nd.x + nd.w / 2}" y="${cy + 5}" text-anchor="middle" font-size="14" fill="#1c2430">${esc(nd.key)}</text>`);
      if (isIns) out.push(`<text x="${nd.x + nd.w / 2}" y="${y - 5}" text-anchor="middle" font-size="11" font-weight="700" fill="${C.red}">${esc(insp[nd.key])}</text>`);
      fromX = nd.x + nd.w;
    }
    out.push(`<line x1="${fromX}" y1="${cy}" x2="${pos[b].nilX - 3}" y2="${cy}" stroke="${C.navy}" stroke-width="1.3" marker-end="url(#ar)"/>`);
    out.push(`<text x="${pos[b].nilX}" y="${cy + 4}" font-size="11" fill="${C.grey}">NIL</text>`);
  }

  if (view.del) {
    const d = view.del;
    const y = rowY(d.bucket);
    const nodes = pos[d.bucket].nodes;
    const find = (k) => nodes.find((q) => q.key === k);
    const x1 = d.prev === null ? L.pad + L.bw / 2 : find(d.prev).x + find(d.prev).w / 2;
    const x2 = d.next === null ? pos[d.bucket].nilX + 10 : find(d.next).x + find(d.next).w / 2;
    const yb = y + L.bh;
    const dip = yb + 24;
    out.push(`<path d="M ${x1} ${yb + 2} C ${x1} ${dip}, ${x2} ${dip}, ${x2} ${yb + 3}" fill="none" stroke="${C.red}" stroke-width="2" stroke-dasharray="5 4" marker-end="url(#arr)"/>`);
    out.push(`<rect x="${(x1 + x2) / 2 - d.label.length * 3.4 - 4}" y="${dip - 4}" width="${d.label.length * 6.8 + 8}" height="16" fill="white" opacity="0.9"/>`);
    out.push(`<text x="${(x1 + x2) / 2}" y="${dip + 8}" text-anchor="middle" font-size="11" font-weight="700" fill="${C.red}">${esc(d.label)}</text>`);
  }
  out.push("</svg>");
  return out.join("");
}

// All n equally likely outcomes of the "one random bucket" counterexample, side by side.
function renderOutcomesSVG(n, showTitles = true) {
  const m = n;
  const label = m === 1 ? "k1" : `k1..k${m}`;
  const parts = [];
  let x = 0, h = 0;
  for (let c = 0; c < n; c++) {
    const buckets = Array.from({ length: n }, (_, b) => (b === c ? [label] : []));
    const svg = renderSVG({ buckets, sel: c, title: showTitles ? `Chosen B${c}, prob 1/${n}` : null });
    const w = +svg.match(/width="(\d+)"/)[1];
    const hh = +svg.match(/height="(\d+)"/)[1];
    const inner = svg.replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "").replace(/<rect width="100%" height="100%" fill="white"\/>/, "");
    parts.push(`<g transform="translate(${x},0)">${inner}</g>`);
    x += w;
    h = Math.max(h, hh);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${x}" height="${h}" viewBox="0 0 ${x} ${h}" font-family="${L.font}"><rect width="100%" height="100%" fill="white"/>${parts.join("")}</svg>`;
}

function outcomesStep(n) {
  return {
    svgFn: (t) => renderOutcomesSVG(n, t),
    title: `One random bucket, n = ${n}`,
    lines: [
      `Counterexample: n = ${n} buckets, n = ${n} keys (k1..k${n}).`,
      `Pick one bucket uniformly at random (probability 1/${n}) and put all ${n} keys in it.`,
      ``,
      `Expected occupancy of a fixed bucket (B0):`,
      `E[keys in B0] = ${n} · (1/${n}) + 0 · (1 − 1/${n}) = 1`,
      ``,
      `Chain length when searching a stored key (k1):`,
      `k1 is always in the chosen bucket with all ${n} keys → chain length ${n} in every outcome, so E = ${n}.`,
    ],
  };
}

// ---------------------------------------------------------------- table operations (pure)

function newTable(n) { return Array.from({ length: n }, () => []); }
function cloneTable(t) { return t.map((c) => c.slice()); }

function opInsert(fn, table, key, mode) {
  const h = hashSteps(fn, key);
  const chain = table[h.bucket];
  const lines = [`Insert(${key})`, ...h.lines];
  const t = cloneTable(table);
  if (chain.includes(key)) {
    lines.push(`B${h.bucket} already contains ${key}: not inserted again.`);
    return { table: t, view: { buckets: t, sel: h.bucket, inspected: [{ key, label: "dup" }] }, lines, title: `Insert ${key}: already stored` };
  }
  if (chain.length) {
    lines.push(`B${h.bucket} already holds ${chain.join(", ")} → collision. ${key} is not in the chain, so it is ${mode === "head" ? "inserted at the head" : "appended to the end"}.`);
  } else {
    lines.push(`B${h.bucket} is empty → ${key} becomes the first node.`);
  }
  if (mode === "head") t[h.bucket].unshift(key); else t[h.bucket].push(key);
  lines.push(`B${h.bucket}: ${t[h.bucket].join(" → ")} → NIL`);
  return { table: t, view: { buckets: t, sel: h.bucket, fresh: key }, lines, title: `Insert ${key} → B${h.bucket}` };
}

function opLookup(fn, table, key) {
  const h = hashSteps(fn, key);
  const chain = table[h.bucket];
  const lines = [`Lookup(${key})`, ...h.lines, `Search B${h.bucket} only.`];
  const inspected = [];
  let found = false;
  for (let i = 0; i < chain.length; i++) {
    inspected.push({ key: chain[i], label: ordinal(i + 1) });
    if (chain[i] === key) { lines.push(`Inspection ${i + 1}: ${chain[i]} = ${key} → found`); found = true; break; }
    lines.push(`Inspection ${i + 1}: ${chain[i]} ≠ ${key}`);
  }
  if (!found) lines.push(chain.length ? `Reached NIL → ${key} is not stored.` : `B${h.bucket} is empty → ${key} is not stored.`);
  lines.push(`Key inspections: ${inspected.length}`);
  return { view: { buckets: cloneTable(table), sel: h.bucket, inspected }, lines,
    title: `Lookup(${key}): h(${key}) = ${h.bucket}, ${found ? "found" : "not found"} after ${inspected.length} inspection${inspected.length === 1 ? "" : "s"}` };
}

function opDelete(fn, table, key) {
  const h = hashSteps(fn, key);
  const chain = table[h.bucket];
  const lines = [`Delete(${key})`, ...h.lines, `Search B${h.bucket}, keeping track of the previous node.`];
  const inspected = [];
  let idx = -1;
  for (let i = 0; i < chain.length; i++) {
    inspected.push({ key: chain[i], label: ordinal(i + 1) });
    if (chain[i] === key) { idx = i; lines.push(`Inspection ${i + 1}: ${chain[i]} = ${key} → found`); break; }
    lines.push(`Inspection ${i + 1}: ${chain[i]} ≠ ${key}`);
  }
  if (idx < 0) {
    lines.push(`${key} is not stored. Nothing to delete.`);
    return { steps: [{ view: { buckets: cloneTable(table), sel: h.bucket, inspected }, lines, title: `Delete(${key}): not found` }], table };
  }
  const prev = idx > 0 ? chain[idx - 1] : null;
  const next = idx < chain.length - 1 ? chain[idx + 1] : null;
  const from = prev === null ? `B${h.bucket}.head` : `${prev}.next`;
  const to = next === null ? "NIL" : String(next);
  const label = `${from}: ${key} → ${to}`;
  lines.push(`Pointer change: ${from} = ${key}.next = ${to}`);
  lines.push(`Before: B${h.bucket}: ${chain.join(" → ")} → NIL`);
  const t = cloneTable(table);
  t[h.bucket].splice(idx, 1);
  lines.push(`After:  B${h.bucket}: ${t[h.bucket].length ? t[h.bucket].join(" → ") + " → " : ""}NIL`);
  const before = { view: { buckets: cloneTable(table), sel: h.bucket, inspected, del: { bucket: h.bucket, prev, removed: key, next, label } },
    lines, title: `Delete(${key}): before, unlink node ${key}` };
  const after = { view: { buckets: t, sel: h.bucket }, lines: [`After Delete(${key})`, `B${h.bucket}: ${t[h.bucket].length ? t[h.bucket].join(" → ") + " → " : ""}NIL`], title: `After Delete(${key})` };
  return { steps: [before, after], table: t };
}

function tableStats(table) {
  const n = table.length;
  const m = table.reduce((s, c) => s + c.length, 0);
  const longest = Math.max(0, ...table.map((c) => c.length));
  const pairs = [];
  table.forEach((c) => {
    for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) pairs.push(`(${c[i]}, ${c[j]})`);
  });
  return { n, m, alpha: m / n, longest, pairs, empty: table.filter((c) => !c.length).length };
}

if (typeof module !== "undefined") {
  module.exports = { hashSteps, renderSVG, renderOutcomesSVG, opInsert, opLookup, opDelete, newTable, tableStats, formulaText };
}

// ---------------------------------------------------------------- UI

if (typeof document !== "undefined") {
  const $ = (id) => document.getElementById(id);
  const state = { fn: null, table: [], history: [], current: null, mode: "tail" };

  function readFn() {
    return { type: $("fnType").value, a: +$("pa").value, b: +$("pb").value, p: +$("pp").value, n: +$("pn").value };
  }

  function syncFnUI() {
    const t = $("fnType").value;
    $("lblA").style.display = t === "linear" || t === "universal" ? "" : "none";
    $("lblB").style.display = t === "linear" || t === "universal" ? "" : "none";
    $("lblP").style.display = t === "universal" ? "" : "none";
    const fn = readFn();
    $("fnFormula").textContent = formulaText(fn);
    $("fnWarn").textContent = fnWarnings(fn).join(" ");
  }

  function applyFn() {
    const fn = readFn();
    if (!Number.isInteger(fn.n) || fn.n < 1 || fn.n > 40) { alertBox("Use between 1 and 40 buckets."); return false; }
    state.fn = fn;
    state.mode = document.querySelector("input[name=mode]:checked").value;
    state.table = newTable(fn.n);
    state.current = { view: { buckets: state.table }, lines: [formulaText(fn), `${fn.n} empty buckets`], title: `${formulaText(fn)}, n = ${fn.n}` };
    draw();
    return true;
  }

  function alertBox(msg) { $("currentCalc").textContent = msg; }

  function parseKeys(s) {
    return s.split(/[\s,;]+/).filter(Boolean).map(Number);
  }

  function checkKey(k) {
    if (!Number.isInteger(k) || k < 0) { alertBox(`"${k}" is not a non-negative whole number.`); return false; }
    if (state.fn.type === "universal" && k >= state.fn.p) {
      alertBox(`Note: key ${k} is not below p = ${state.fn.p}. The lecture's universe is 0 to M − 1 with p ≥ M.`);
    }
    return true;
  }

  function push(step) {
    state.history.push(step);
    state.current = step;
  }

  function ensureFn() { if (!state.fn) applyFn(); }

  function insertKeys(keys) {
    ensureFn();
    for (const k of keys) {
      if (!checkKey(k)) return;
      const r = opInsert(state.fn, state.table, k, state.mode);
      state.table = r.table;
      push(r);
    }
    draw();
  }

  function lookup(k) {
    ensureFn();
    if (!checkKey(k)) return;
    push(opLookup(state.fn, state.table, k));
    draw();
  }

  function del(k) {
    ensureFn();
    if (!checkKey(k)) return;
    const r = opDelete(state.fn, state.table, k);
    r.steps.forEach(push);
    state.table = r.table;
    draw();
  }

  function viewSVG(step) {
    if (step.svgFn) return step.svgFn($("showTitle").checked);
    return renderSVG({ ...step.view, title: $("showTitle").checked ? step.title : null });
  }

  function draw() {
    const cur = state.current;
    $("current").innerHTML = cur ? viewSVG(cur) : "";
    $("currentCalc").textContent = cur ? cur.lines.join("\n") : "";
    const s = tableStats(state.table);
    let rows = `<tr><td>Hash function</td><td>${esc(state.fn ? formulaText(state.fn) : "-")}</td></tr>` +
      `<tr><td>Stored keys m</td><td>${s.m}</td></tr><tr><td>Buckets n</td><td>${s.n}</td></tr>` +
      `<tr><td>Load factor α = m/n</td><td>${s.m}/${s.n} = ${s.n ? (+s.alpha.toFixed(3)) : 0}</td></tr>` +
      `<tr><td>Longest chain</td><td>${s.longest}</td></tr><tr><td>Empty buckets</td><td>${s.empty}</td></tr>` +
      `<tr><td>Colliding pairs</td><td>${s.pairs.length ? esc(s.pairs.join(" ")) : "none"}</td></tr>`;
    if (state.fn && state.fn.type === "universal" && s.m) {
      rows += `<tr><td>E[chain of a stored key] ≤ 1 + (m − 1)/n</td><td>${+(1 + (s.m - 1) / s.n).toFixed(3)}</td></tr>`;
    }
    $("stats").innerHTML = `<table>${rows}</table>`;

    const h = $("history");
    if (!state.history.length) { h.innerHTML = `<p class="empty">Insert, look up or delete keys and each step appears here.</p>`; return; }
    h.innerHTML = "";
    state.history.forEach((step, i) => {
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `<div class="num">Step ${i + 1}</div><div class="svgwrap">${viewSVG(step)}</div>` +
        `<pre class="calc">${esc(step.lines.join("\n"))}</pre>` +
        `<div class="btns"><button class="small secondary" data-a="png">PNG</button>` +
        `<button class="small secondary" data-a="svg">SVG</button><button class="small secondary" data-a="copy">Copy working</button>` +
        `<button class="small secondary" data-a="show">Show above</button></div>`;
      card.querySelectorAll("button").forEach((btn) => btn.addEventListener("click", () => {
        const a = btn.dataset.a;
        const name = `step-${String(i + 1).padStart(2, "0")}`;
        if (a === "png") downloadPNG(viewSVG(step), name);
        if (a === "svg") downloadText(viewSVG(step), name + ".svg", "image/svg+xml");
        if (a === "copy") copyText(step.lines.join("\n"), btn);
        if (a === "show") { state.current = step; draw(); window.scrollTo({ top: 0, behavior: "smooth" }); }
      }));
      h.appendChild(card);
    });
  }

  function downloadText(text, name, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement("a");
    a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function downloadPNG(svg, name) {
    const img = new Image();
    const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    img.onload = () => {
      const scale = 3;
      const c = document.createElement("canvas");
      c.width = img.width * scale; c.height = img.height * scale;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "white"; ctx.fillRect(0, 0, c.width, c.height);
      ctx.scale(scale, scale); ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      c.toBlob((b) => {
        const u = URL.createObjectURL(b);
        const a = document.createElement("a");
        a.href = u; a.download = name + ".png"; a.click();
        setTimeout(() => URL.revokeObjectURL(u), 1000);
      });
    };
    img.src = url;
  }

  function copyText(text, btn) {
    const done = () => { const o = btn.textContent; btn.textContent = "Copied"; setTimeout(() => (btn.textContent = o), 1200); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, () => {});
    else { const t = document.createElement("textarea"); t.value = text; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove(); done(); }
  }

  const PRESETS = {
    a1: { type: "mod", n: 10, keys: "22, 342, 12, 102, 52, 232, 2", lookup: 2 },
    b1: { type: "linear", a: 13, b: 2, n: 5, keys: "1, 2, 4, 7, 8", lookup: 7, del: 7 },
    b2: { type: "universal", a: 3, b: 2, p: 11, n: 5, keys: "4", calc: 4 },
    ca: { type: "universal", a: 2, b: 3, p: 11, n: 5, keys: "1, 4, 6, 8, 9", lookup: 8, del: 4 },
    cb: { type: "universal", a: 3, b: 2, p: 13, n: 5, keys: "1, 3, 5, 7, 9", lookup: 9, del: 1 },
    cc: { type: "universal", a: 4, b: 1, p: 17, n: 5, keys: "2, 4, 6, 8, 12", lookup: 12, del: 2 },
    a3f: { type: "first", n: 10, keys: "101, 111" },
    a3l: { type: "last", n: 10, keys: "101, 111" },
  };

  function showOutcomes(n) {
    if (!Number.isInteger(n) || n < 1 || n > 8) { alertBox("Use between 1 and 8 buckets for the outcome diagram."); return; }
    push(outcomesStep(n));
    draw();
  }

  function loadPreset(id) {
    if (id === "a2") { $("outN").value = 5; state.history = []; showOutcomes(5); return; }
    const p = PRESETS[id];
    if (!p) return;
    $("fnType").value = p.type;
    if (p.a !== undefined) $("pa").value = p.a;
    if (p.b !== undefined) $("pb").value = p.b;
    if (p.p !== undefined) $("pp").value = p.p;
    $("pn").value = p.n;
    document.querySelector("input[name=mode][value=tail]").checked = true;
    syncFnUI();
    state.history = [];
    applyFn();
    $("keysInput").value = p.keys;
    $("lookupKey").value = p.lookup ?? "";
    $("deleteKey").value = p.del ?? "";
    $("calcKey").value = p.calc ?? "";
    insertKeys(parseKeys(p.keys));
  }

  function calc() {
    const fn = readFn();
    const raw = $("calcKey").value.trim();
    const k = raw === "" ? NaN : Number(raw);
    if (!Number.isInteger(k) || k < 0) { $("calcOut").textContent = "Enter a non-negative whole number."; return; }
    let txt = hashSteps(fn, k).lines.join("\n");
    if (fn.type === "universal" && $("skipPrime").checked) {
      const wrong = hashSteps(fn, k, true);
      txt += "\n\n" + wrong.lines.join("\n") + `\nCorrect bucket ${hashSteps(fn, k).bucket}, without mod ${fn.p}: ${wrong.bucket}`;
    }
    $("calcOut").textContent = txt;
  }

  ["fnType", "pa", "pb", "pp", "pn"].forEach((id) => $(id).addEventListener("input", syncFnUI));
  $("applyFn").addEventListener("click", () => { state.history = []; applyFn(); });
  $("insertAll").addEventListener("click", () => insertKeys(parseKeys($("keysInput").value)));
  $("keysInput").addEventListener("keydown", (e) => { if (e.key === "Enter") $("insertAll").click(); });
  const keyFrom = (id) => {
    const raw = $(id).value.trim();
    if (raw === "") { alertBox("Type a key first."); return null; }
    return Number(raw);
  };
  $("lookupBtn").addEventListener("click", () => { const k = keyFrom("lookupKey"); if (k !== null) lookup(k); });
  $("deleteBtn").addEventListener("click", () => { const k = keyFrom("deleteKey"); if (k !== null) del(k); });
  $("calcBtn").addEventListener("click", calc);
  $("outBtn").addEventListener("click", () => showOutcomes(+$("outN").value));
  $("preset").addEventListener("change", (e) => { loadPreset(e.target.value); e.target.value = ""; });
  $("showTitle").addEventListener("change", draw);
  $("clearHist").addEventListener("click", () => { state.history = []; draw(); });
  $("resetBtn").addEventListener("click", () => { state.history = []; applyFn(); });
  $("dlPng").addEventListener("click", () => state.current && downloadPNG(viewSVG(state.current), "hash-table"));
  $("dlSvg").addEventListener("click", () => state.current && downloadText(viewSVG(state.current), "hash-table.svg", "image/svg+xml"));

  syncFnUI();
  applyFn();
}
