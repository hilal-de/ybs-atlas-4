/* Diagram engine: turns small declarative specs into SVG/HTML sized to the container width. */
{
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const wrap = (t, n) => {
  const out = [];
  String(t ?? '').split('\n').forEach(par => {
    let c = '';
    for (const w of par.split(' ')) {
      if (c && (c + ' ' + w).length > n) { out.push(c); c = w; } else c = c ? c + ' ' + w : w;
    }
    out.push(c);
  });
  return out.filter((l, i, a) => l !== '' || a.length === 1);
};
const nch = (w, fs) => Math.max(5, Math.floor((w - 16) / (fs * 0.55)));
const COL = ['var(--sky)', 'var(--pink)', 'var(--sun)', 'var(--c4)', 'var(--c5)', 'var(--c6)'];
const it = x => Array.isArray(x) ? {t: x[0], s: x[1]} : (typeof x === 'object' ? x : {t: x});

// a block of title + subtitle text; returns height and a draw function
function TB(t, s, w, fs = 15, anchor = 'middle') {
  const A = t ? wrap(t, nch(w, fs)) : [];
  const fs2 = Math.round(fs * 0.86);
  const B = s ? wrap(s, nch(w, fs2)) : [];
  const lh = fs * 1.28, lh2 = fs2 * 1.3;
  const h = A.length * lh + B.length * lh2 + (A.length && B.length ? 4 : 0);
  const draw = (x, top, col = 'var(--ink)') => {
    let y = top, o = '';
    A.forEach(l => { y += lh; o += `<text x="${x}" y="${y - lh * 0.28}" font-size="${fs}" font-weight="700" text-anchor="${anchor}" fill="${col}">${esc(l)}</text>`; });
    if (A.length && B.length) y += 4;
    B.forEach(l => { y += lh2; o += `<text x="${x}" y="${y - lh2 * 0.28}" font-size="${fs2}" text-anchor="${anchor}" fill="var(--mut)">${esc(l)}</text>`; });
    return o;
  };
  return {h, draw};
}
const pad = 11;
function box(x, y, w, h, tb, o = {}) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${o.f || 'var(--p1)'}" stroke="${o.s || 'var(--sky)'}" stroke-width="${o.sw || 1.6}"/>` +
    tb.draw(x + w / 2, y + (h - tb.h) / 2, o.c);
}
const ar = (x1, y1, x2, y2, c = 'var(--sky)', dash) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="2" ${dash ? 'stroke-dasharray="5 4"' : ''} marker-end="url(#ah)"/>`;
const ln = (x1, y1, x2, y2, c = 'var(--line)', wd = 1.6, dash) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${wd}" ${dash ? 'stroke-dasharray="5 4"' : ''}/>`;
const tx = (x, y, t, o = {}) => `<text x="${x}" y="${y}" font-size="${o.fs || 14}" text-anchor="${o.a || 'middle'}" fill="${o.c || 'var(--ink)'}" font-weight="${o.w || 500}">${esc(t)}</text>`;
const svg = (w, h, body, label) => `<svg viewBox="-2 -2 ${w + 4} ${Math.ceil(h) + 4}" width="${w}" height="${Math.ceil(h) + 4}" role="img" aria-label="${esc(label || 'diyagram')}" font-family="Hanken Grotesk, system-ui, sans-serif"><defs><marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--sky)"/></marker></defs>${body}</svg>`;

const R = {};

// steps in sequence
R.flow = (d, W) => {
  const xs = d.items.map(it), n = xs.length, gap = 30;
  let bw = (W - (n - 1) * gap) / n;
  if (bw >= 112 && !d.v) {
    const tbs = xs.map(x => TB(x.t, x.s, bw - 2 * pad));
    const h = Math.max(...tbs.map(t => t.h)) + 2 * pad;
    let o = '';
    tbs.forEach((tb, i) => {
      const x = i * (bw + gap);
      o += box(x, 2, bw, h, tb, {s: COL[(d.c || 0) + (d.multi ? i : 0)] || COL[0]});
      if (i < n - 1) o += ar(x + bw + 3, 2 + h / 2, x + bw + gap - 3, 2 + h / 2);
    });
    if (d.loop) { o += `<path d="M${W - bw / 2} ${h + 4} v16 H${bw / 2} v-14" fill="none" stroke="var(--pink)" stroke-width="2" marker-end="url(#ah)"/>` + tx(W / 2, h + 36, d.loop, {fs: 13, c: 'var(--mut)'}); return svg(W, h + 44, o, d.label); }
    return svg(W, h + 4, o, d.label);
  }
  bw = Math.min(W - 4, 520); const x0 = (W - bw) / 2;
  let y = 2, o = '';
  xs.forEach((x, i) => {
    const tb = TB(x.t, x.s, bw - 2 * pad), h = tb.h + 2 * pad;
    o += box(x0, y, bw, h, tb, {s: COL[(d.c || 0) + (d.multi ? i : 0)] || COL[0]});
    y += h;
    if (i < n - 1) { o += ar(W / 2, y + 2, W / 2, y + 24); y += 26; }
  });
  if (d.loop) { o += tx(W / 2, y + 22, '↺ ' + d.loop, {fs: 14, c: 'var(--pink)'}); y += 30; }
  return svg(W, y + 2, o, d.label);
};

// circular process
R.cycle = (d, W) => {
  const xs = d.items.map(it), n = xs.length;
  if (W < 460) return R.flow({...d, v: 1, loop: d.loop || 'döngü başa döner'}, W);
  const bw = Math.min(170, W / 3.2), cx = W / 2;
  const tbs = xs.map(x => TB(x.t, x.s, bw - 2 * pad, 14));
  const bh = Math.max(...tbs.map(t => t.h)) + 2 * pad;
  const rx = (W - bw) / 2 - 4, ry = Math.max(90, n * 26);
  const H = 2 * ry + bh + 8, cy = H / 2;
  const P = xs.map((_, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
  let o = `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="none" stroke="var(--line)" stroke-width="2" stroke-dasharray="6 6"/>`;
  P.forEach((p, i) => {
    const q = P[(i + 1) % n], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2;
    const a = Math.atan2(q[1] - p[1], q[0] - p[0]);
    o += `<path d="M${mx - 9 * Math.cos(a)} ${my - 9 * Math.sin(a)} L${mx + 9 * Math.cos(a)} ${my + 9 * Math.sin(a)}" stroke="var(--pink)" stroke-width="3" marker-end="url(#ah)"/>`;
  });
  P.forEach((p, i) => { o += box(p[0] - bw / 2, p[1] - bh / 2, bw, bh, tbs[i], {f: 'var(--p1)', s: COL[d.multi ? i % 6 : 0]}); });
  if (d.center) o += TB(d.center, '', rx * 0.9, 17).draw(cx, cy - 12, 'var(--sun)');
  return svg(W, H, o, d.label);
};

// hierarchy: root with children, children may have sub items
R.tree = (d, W) => {
  const kids = d.kids.map(it), n = kids.length;
  const per = Math.max(1, Math.min(n, Math.floor((W + 14) / 134)));
  const rows = Math.ceil(n / per);
  const kw = (W - 4 - (per - 1) * 14) / per;
  const rt = TB(d.root, d.rs, Math.min(W - 4, 360) - 2 * pad, 16);
  const rw = Math.min(W - 4, 360), rh = rt.h + 2 * pad;
  let o = box((W - rw) / 2, 2, rw, rh, rt, {f: 'var(--p3)', s: 'var(--sun)'});
  let y = rh + 34;
  const busY = rh + 18;
  for (let r = 0; r < rows; r++) {
    const row = kids.slice(r * per, r * per + per);
    const tbs = row.map(k => TB(k.t, k.s, kw - 2 * pad, 14));
    const h = Math.max(...tbs.map(t => t.h)) + 2 * pad;
    const off = (W - (row.length * kw + (row.length - 1) * 14)) / 2;
    row.forEach((k, i) => {
      const x = off + i * (kw + 14);
      if (r === 0) o += ln(W / 2, rh + 2, W / 2, busY, 'var(--sky)') + ln(x + kw / 2, busY, x + kw / 2, y, 'var(--sky)') + ln(W / 2, busY, x + kw / 2, busY, 'var(--sky)');
      else o += ln(x + kw / 2, y - 14, x + kw / 2, y, 'var(--line)', 1.6, 1);
      o += box(x, y, kw, h, tbs[i], {s: COL[d.multi ? (r * per + i) % 6 : 0]});
    });
    y += h + 14;
  }
  return svg(W, y, o, d.label);
};

// side by side columns (comparison); sep can be '=', '+', 'vs'
R.cols = (d, W) => {
  const cs = d.cols, n = cs.length, sepw = d.sep ? 34 : 14;
  if ((W - (n - 1) * sepw) / n < 150) {
    let y = 2, o = '';
    cs.forEach((c, i) => {
      const hb = TB(c.h, c.s, W - 2 * pad - 4, 16);
      const items = (c.items || []).map(x => TB('• ' + it(x).t, it(x).s, W - 2 * pad - 4, 14, 'start'));
      const h = hb.h + items.reduce((a, b) => a + b.h + 4, 0) + 2 * pad + 8;
      o += `<rect x="2" y="${y}" width="${W - 4}" height="${h}" rx="12" fill="var(--p1)" stroke="${COL[i % 6]}" stroke-width="1.6"/>` + hb.draw(W / 2, y + pad, COL[i % 6]);
      let yy = y + pad + hb.h + 8;
      items.forEach(t => { o += t.draw(pad + 4, yy); yy += t.h + 4; });
      y += h;
      if (i < n - 1) { o += tx(W / 2, y + 22, d.sep || '', {fs: 20, w: 800, c: 'var(--sun)'}); y += d.sep ? 32 : 12; }
    });
    return svg(W, y + 2, o, d.label);
  }
  const cw = (W - (n - 1) * sepw) / n;
  const blocks = cs.map((c, i) => {
    const hb = TB(c.h, c.s, cw - 2 * pad, 16);
    const items = (c.items || []).map(x => TB('• ' + it(x).t, it(x).s, cw - 2 * pad, 14, 'start'));
    return {hb, items, h: hb.h + items.reduce((a, b) => a + b.h + 4, 0) + 2 * pad + 8};
  });
  const H = Math.max(...blocks.map(b => b.h));
  let o = '';
  blocks.forEach((b, i) => {
    const x = i * (cw + sepw);
    o += `<rect x="${x + 1}" y="2" width="${cw - 2}" height="${H}" rx="12" fill="var(--p1)" stroke="${COL[i % 6]}" stroke-width="1.6"/>` + b.hb.draw(x + cw / 2, 2 + pad, COL[i % 6]);
    let yy = 2 + pad + b.hb.h + 8;
    b.items.forEach(t => { o += t.draw(x + pad, yy); yy += t.h + 4; });
    if (i < n - 1 && d.sep) o += tx(x + cw + sepw / 2, H / 2 + 8, d.sep, {fs: 22, w: 800, c: 'var(--sun)'});
  });
  return svg(W, H + 4, o, d.label);
};

// stacked layers top to bottom
R.layers = (d, W) => {
  const xs = d.items.map(it); let y = 2, o = '';
  const w0 = Math.min(W - 4, 620), x0 = (W - w0) / 2;
  xs.forEach((x, i) => {
    const shrink = d.pyr ? (xs.length - 1 - i) : 0;
    const ww = d.pyr ? w0 * (0.4 + 0.6 * (i + 1) / xs.length) : w0;
    const xx = x0 + (w0 - ww) / 2;
    const tb = TB(x.t, x.s, ww - 2 * pad, 15), h = tb.h + 2 * pad;
    o += box(xx, y, ww, h, tb, {f: `color-mix(in srgb, var(--sky) ${10 + i * 8}%, var(--p1))`, s: COL[d.multi ? i % 6 : 0]});
    y += h + 6;
    void shrink;
  });
  if (d.note) { o += tx(W / 2, y + 16, d.note, {fs: 13, c: 'var(--mut)'}); y += 24; }
  return svg(W, y, o, d.label);
};
R.pyr = (d, W) => R.layers({...d, pyr: 1}, W);

// center with spokes
R.hub = (d, W) => {
  const xs = d.items.map(it), n = xs.length;
  if (W < 520) return R.tree({root: d.c, rs: d.cs, kids: d.items, multi: d.multi, label: d.label}, W);
  const bw = Math.min(180, W / 3.6);
  const tbs = xs.map(x => TB(x.t, x.s, bw - 2 * pad, 14));
  const bh = Math.max(...tbs.map(t => t.h)) + 2 * pad;
  const rx = (W - bw) / 2 - 4, ry = Math.max(100, n * 24 + 30);
  const H = 2 * ry + bh + 8, cx = W / 2, cy = H / 2;
  const ct = TB(d.c, d.cs, 150, 16);
  let o = '';
  const P = xs.map((_, i) => { const a = -Math.PI / 2 + i * 2 * Math.PI / n; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
  P.forEach(p => { o += ln(cx, cy, p[0], p[1], 'var(--sky)', 1.6, 1); });
  o += `<ellipse cx="${cx}" cy="${cy}" rx="${92}" ry="${Math.max(44, ct.h / 2 + 18)}" fill="var(--p3)" stroke="var(--sun)" stroke-width="2"/>` + ct.draw(cx, cy - ct.h / 2, 'var(--ink)');
  P.forEach((p, i) => { o += box(p[0] - bw / 2, p[1] - bh / 2, bw, bh, tbs[i], {s: COL[d.multi ? i % 6 : 0]}); });
  return svg(W, H, o, d.label);
};

// vertical timeline
R.timeline = (d, W) => {
  let y = 6, o = '';
  const xs = d.items.map(x => Array.isArray(x) ? {y: x[0], t: x[1], s: x[2]} : x);
  const lw = Math.min(W * 0.42, Math.max(86, Math.max(...xs.map(x => String(x.y).length)) * 8.6 + 28));
  const rows = xs.map(x => TB(x.t, x.s, W - lw - 30, 15, 'start'));
  const H = rows.reduce((a, b) => a + Math.max(b.h, 22) + 18, 0) + 6;
  o += ln(lw, 0, lw, H, 'var(--sky)', 3);
  xs.forEach((x, i) => {
    const h = Math.max(rows[i].h, 22);
    o += `<circle cx="${lw}" cy="${y + 11}" r="8" fill="var(--bg)" stroke="${COL[i % 6]}" stroke-width="3"/>`;
    o += tx(lw - 16, y + 16, x.y, {a: 'end', fs: 14, w: 800, c: COL[i % 6]});
    o += rows[i].draw(lw + 20, y - 2);
    y += h + 18;
  });
  return svg(W, H, o, d.label);
};

// network of nodes; coordinates in 0..100 (x) and 0..60 (y)
R.net = (d, W) => {
  const H = Math.max(200, W * (d.h || 60) / 100), r = d.r || 22;
  const X = v => 30 + v / 100 * (W - 60), Y = v => 26 + v / (d.h || 60) * (H - 52);
  const N = {}; d.nodes.forEach(n => { N[n.id] = n; });
  let o = '';
  (d.edges || []).forEach(e => {
    const a = N[e[0]], b = N[e[1]];
    const x1 = X(a.x), y1 = Y(a.y), x2 = X(b.x), y2 = Y(b.y);
    const L = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / L, uy = (y2 - y1) / L;
    const col = e[3] ? 'var(--pink)' : 'var(--sky)';
    if (d.dir) o += `<line x1="${x1 + ux * r}" y1="${y1 + uy * r}" x2="${x2 - ux * (r + 3)}" y2="${y2 - uy * (r + 3)}" stroke="${col}" stroke-width="${e[3] ? 3.5 : 2}" marker-end="url(#ah)"/>`;
    else o += ln(x1, y1, x2, y2, col, e[3] ? 3.5 : 2);
    if (e[2] !== undefined && e[2] !== '') {
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      o += `<rect x="${mx - 17}" y="${my - 12}" width="34" height="22" rx="6" fill="var(--bg)"/>` + tx(mx, my + 4, e[2], {fs: 13, w: 700, c: 'var(--sun)'});
    }
  });
  d.nodes.forEach((n, i) => {
    o += `<circle cx="${X(n.x)}" cy="${Y(n.y)}" r="${r}" fill="${n.hl ? 'var(--pink)' : 'var(--p3)'}" stroke="var(--sky)" stroke-width="2"/>` + tx(X(n.x), Y(n.y) + 5, n.l ?? n.id, {fs: 15, w: 800});
    if (n.s) o += tx(X(n.x), Y(n.y) + r + 16, n.s, {fs: 12, c: 'var(--mut)'});
  });
  return svg(W, H + (d.nodes.some(n => n.s) ? 10 : 0), o, d.label);
};

// two-set venn
R.venn = (d, W) => {
  const w = Math.min(W, 560), h = w * 0.58, ox = (W - w) / 2, r = h * 0.4, cy = h / 2 + 8;
  const ax = ox + w * 0.36, bx = ox + w * 0.64;
  let o = `<circle cx="${ax}" cy="${cy}" r="${r}" fill="var(--sky)" fill-opacity=".18" stroke="var(--sky)" stroke-width="2"/>` +
    `<circle cx="${bx}" cy="${cy}" r="${r}" fill="var(--pink)" fill-opacity=".18" stroke="var(--pink)" stroke-width="2"/>`;
  o += tx(ax - r * 0.6, cy - r - 4 + (r * 0.2), d.la || 'A', {fs: 18, w: 800, c: 'var(--sky)'});
  o += tx(bx + r * 0.6, cy - r - 4 + (r * 0.2), d.lb || 'B', {fs: 18, w: 800, c: 'var(--pink)'});
  const put = (x, t) => TB(t, '', r * 0.75, 14).draw(x, cy - TB(t, '', r * 0.75, 14).h / 2);
  o += put(ax - r * 0.45, d.a || '') + put((ax + bx) / 2, d.both || '') + put(bx + r * 0.45, d.b || '');
  if (d.note) o += tx(W / 2, h + 26, d.note, {fs: 14, c: 'var(--mut)'});
  return svg(W, h + (d.note ? 36 : 18), o, d.label);
};

// function plot
R.plot = (d, W) => {
  const w = Math.min(W, 640), H = Math.min(420, Math.max(240, w * 0.66)), ox = (W - w) / 2;
  const [x0, x1] = d.x || [-5, 5], [y0, y1] = d.y || [-5, 5];
  const L = 40, B = 34, T = 14, Rr = 16;
  const X = v => ox + L + (v - x0) / (x1 - x0) * (w - L - Rr), Y = v => T + (y1 - v) / (y1 - y0) * (H - T - B);
  let o = '';
  const step = (a, b) => { const r = (b - a) / 6; const p = Math.pow(10, Math.floor(Math.log10(r))); const m = r / p; return (m < 1.5 ? 1 : m < 3.5 ? 2 : m < 7.5 ? 5 : 10) * p; };
  const sx = d.sx || step(x0, x1), sy = d.sy || step(y0, y1);
  for (let v = Math.ceil(x0 / sx) * sx; v <= x1 + 1e-9; v += sx) { o += ln(X(v), T, X(v), H - B, 'var(--line)', 1); o += tx(X(v), H - B + 18, +v.toFixed(4), {fs: 12, c: 'var(--mut)'}); }
  for (let v = Math.ceil(y0 / sy) * sy; v <= y1 + 1e-9; v += sy) { o += ln(ox + L, Y(v), ox + w - Rr, Y(v), 'var(--line)', 1); o += tx(ox + L - 6, Y(v) + 4, +v.toFixed(4), {fs: 12, a: 'end', c: 'var(--mut)'}); }
  const ax = Math.min(Math.max(0, x0), x1), ay = Math.min(Math.max(0, y0), y1);
  o += ln(ox + L, Y(ay), ox + w - Rr, Y(ay), 'var(--mut)', 1.8) + ln(X(ax), T, X(ax), H - B, 'var(--mut)', 1.8);
  if (d.xl) o += tx(ox + w - Rr, Y(ay) - 8, d.xl, {fs: 13, a: 'end', c: 'var(--mut)', w: 700});
  if (d.yl) o += tx(X(ax) + 8, T + 12, d.yl, {fs: 13, a: 'start', c: 'var(--mut)', w: 700});
  (d.area || []).forEach(a => {
    const f = new Function('x', 'return ' + a.f), g = a.g ? new Function('x', 'return ' + a.g) : () => 0;
    let p = '', q = '';
    for (let i = 0; i <= 80; i++) { const x = a.a + (a.b - a.a) * i / 80; p += `${i ? 'L' : 'M'}${X(x)} ${Y(Math.max(y0, Math.min(y1, f(x))))}`; }
    for (let i = 80; i >= 0; i--) { const x = a.a + (a.b - a.a) * i / 80; q += `L${X(x)} ${Y(Math.max(y0, Math.min(y1, g(x))))}`; }
    o += `<path d="${p}${q}Z" fill="${a.c || 'var(--sun)'}" fill-opacity=".28"/>`;
    if (a.l) o += tx(X((a.a + a.b) / 2), Y((f((a.a + a.b) / 2) + g((a.a + a.b) / 2)) / 2) + 4, a.l, {fs: 13, w: 700, c: 'var(--ink)'});
  });
  (d.hl || []).forEach(h => { o += ln(ox + L, Y(h[0]), ox + w - Rr, Y(h[0]), 'var(--sun)', 1.5, 1) + (h[1] ? tx(ox + w - Rr - 2, Y(h[0]) - 6, h[1], {fs: 12, a: 'end', c: 'var(--sun)'}) : ''); });
  (d.vl || []).forEach(h => { o += ln(X(h[0]), T, X(h[0]), H - B, 'var(--sun)', 1.5, 1) + (h[1] ? tx(X(h[0]) + 4, T + 12, h[1], {fs: 12, a: 'start', c: 'var(--sun)'}) : ''); });
  (d.fns || []).forEach((fn, k) => {
    const f = new Function('x', 'return ' + fn.f), a = fn.a ?? x0, b = fn.b ?? x1;
    let p = '', pen = false, last = null;
    for (let i = 0; i <= 240; i++) {
      const x = a + (b - a) * i / 240, y = f(x);
      if (!isFinite(y) || y < y0 - (y1 - y0) || y > y1 + (y1 - y0)) { pen = false; continue; }
      p += `${pen ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(Math.max(y0 - 1e-6, Math.min(y1 + 1e-6, y))).toFixed(1)}`; pen = true;
      if (y >= y0 && y <= y1) last = [x, y];
    }
    const c = fn.c || COL[k % 6];
    o += `<clipPath id="cp${k}${W}"><rect x="${ox + L}" y="${T}" width="${w - L - Rr}" height="${H - T - B}"/></clipPath><path d="${p}" fill="none" stroke="${c}" stroke-width="3" clip-path="url(#cp${k}${W})" ${fn.dash ? 'stroke-dasharray="7 5"' : ''}/>`;
    if (fn.l) { const at = fn.at ?? (last ? last[0] : b); const yy = Math.max(y0, Math.min(y1, f(at))); o += tx(X(at) + (fn.dx || -4), Y(yy) + (fn.dy ?? -8), fn.l, {fs: 14, w: 800, c, a: fn.anchor || 'end'}); }
  });
  (d.pts || []).forEach(pt => { o += `<circle cx="${X(pt[0])}" cy="${Y(pt[1])}" r="5.5" fill="var(--pink)" stroke="var(--bg)" stroke-width="2"/>` + (pt[2] ? tx(X(pt[0]) + (pt[3] || 8), Y(pt[1]) - 10, pt[2], {fs: 13, w: 700, a: pt[3] < 0 ? 'end' : 'start'}) : ''); });
  return svg(W, H, o, d.label);
};

// T account
R.tacc = (d, W) => {
  const accs = d.accs || [d];
  const per = W >= 560 && accs.length > 1 ? 2 : 1;
  const aw = (W - (per - 1) * 20) / per;
  let o = '', y = 4, rowH = 0;
  accs.forEach((a, i) => {
    const col = i % per, x = col * (aw + 20);
    if (col === 0 && i) { y += rowH + 18; rowH = 0; }
    const n = Math.max((a.dr || []).length, (a.cr || []).length, 1);
    const h = 64 + n * 24 + (a.bal ? 26 : 0);
    rowH = Math.max(rowH, h);
    o += tx(x + aw / 2, y + 16, a.name, {fs: 16, w: 800, c: 'var(--sun)'});
    o += ln(x + 4, y + 26, x + aw - 4, y + 26, 'var(--ink)', 2.5) + ln(x + aw / 2, y + 26, x + aw / 2, y + h - 8, 'var(--ink)', 2.5);
    o += tx(x + aw / 4, y + 44, 'Borç', {fs: 12, c: 'var(--mut)'}) + tx(x + 3 * aw / 4, y + 44, 'Alacak', {fs: 12, c: 'var(--mut)'});
    (a.dr || []).forEach((e, k) => { o += tx(x + 10, y + 68 + k * 24, e, {fs: 14, a: 'start', c: 'var(--sky)'}); });
    (a.cr || []).forEach((e, k) => { o += tx(x + aw / 2 + 10, y + 68 + k * 24, e, {fs: 14, a: 'start', c: 'var(--pink)'}); });
    if (a.bal) o += tx(x + aw / 2, y + h - 12, a.bal, {fs: 13, w: 700, c: 'var(--sun)'});
  });
  return svg(W, y + rowH + 6, o, d.label);
};

// html bars
R.bars = d => {
  const m = Math.max(...d.items.map(x => x[1]));
  return d.items.map(x => `<div class="hbar"><span>${esc(x[0])}</span><span><div style="width:${Math.max(8, x[1] / m * 100)}%">${esc(x[2] ?? x[1])}</div></span></div>`).join('') + (d.note ? `<p class="small mut">${esc(d.note)}</p>` : '');
};
// html table (cells may contain trusted simple html)
R.table = d => `<div class="tbl"><table class="${d.stack ? 'stack' : ''}">${d.head ? `<thead><tr>${d.head.map(h => `<th>${h}</th>`).join('')}</tr></thead>` : ''}<tbody>${d.rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

window.Diagram = {
  render(d, W) {
    if (!d || !R[d.type]) return '';
    W = Math.max(280, Math.min(W || 600, 900));
    try { return R[d.type](d, W); } catch (e) { console.error('diagram', d.type, e); return '<p class="mut small">Diyagram çizilemedi.</p>'; }
  },
  types: Object.keys(R),
  esc
};
}
