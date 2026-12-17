/* YBS çalışma atlası: routing, lessons, flashcards with Leitner spaced repetition, quizzes and mock exams. */
{
const esc = window.Diagram.esc;
const $ = s => document.querySelector(s);
const app = $('#app');
const ORDER = ['ybs401', 'ybs403', 'ybs405', 'wtk207', 'isl203', 'isy203', 'ybs402', 'ybs404', 'ybs406', 'git310', 'pzl208', 'fin402'];
const COURSES = (window.YBS || []).slice().sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
const CM = {}; COURSES.forEach(c => { CM[c.id] = c; c.units.forEach((u, i) => { u.n = i + 1; u.cid = c.id; u.uid = c.id + '-' + (i + 1); }); });
const LINE = ['#8fd3ff', '#ff5c8a', '#ffd166', '#c3b5ff', '#7ee0c3', '#ff9f68'];
const KEYS = 'ABCDE';

// ---------- state ----------
let S = {};
try { S = JSON.parse(localStorage.getItem('ybs-atlas-4')) || {}; } catch (e) { S = {}; }
S.u = S.u || {};      // per unit: {r: lesson done, q: best quiz %, step}
S.k = S.k || {};      // leitner: cardId -> {b: box, d: due day}
S.w = S.w || {};      // wrong questions: qid -> count
S.x = S.x || 0;       // xp
S.st = S.st || {n: 0, d: 0};
S.notes = S.notes || {};
S.sem = S.sem || 7;
const save = () => { try { localStorage.setItem('ybs-atlas-4', JSON.stringify(S)); } catch (e) {} };
const today = () => { const t = new Date(); return Math.round(new Date(t.getFullYear(), t.getMonth(), t.getDate()).getTime() / 864e5); };
const GAP = [0, 1, 2, 4, 8, 16];
function xp(n) {
  S.x += n; const t = today();
  if (S.st.d !== t) { S.st.n = S.st.d === t - 1 ? S.st.n + 1 : 1; S.st.d = t; }
  save(); stats();
}
const U = uid => S.u[uid] || (S.u[uid] = {});
const unitDone = u => { const s = S.u[u.uid]; return !!(s && s.r && (s.q || 0) >= 60); };
const coursePct = c => Math.round(c.units.reduce((a, u) => { const s = S.u[u.uid] || {}; return a + (s.r ? 0.5 : 0) + Math.min(s.q || 0, 100) / 200; }, 0) / c.units.length * 100);

// question helpers: q = [text, options, correctIndex, explanation]
const qid = (u, i, kind = 'q') => `${u.uid}-${kind}${i}`;
function allQ(u) { return (u.quiz || []).map((q, i) => ({q, id: qid(u, i), u})); }
function findQ(id) {
  const m = id.match(/^(.+)-(\d+)-q(\d+)$/); if (!m) return null;
  const c = CM[m[1]]; const u = c && c.units[+m[2] - 1]; const q = u && u.quiz && u.quiz[+m[3]];
  return q ? {q, id, u} : null;
}
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// options are shuffled once per showing; returns {opts:[{t,ok}]}
const mix = q => shuffle(q[1].map((t, i) => ({t, ok: i === q[2]})));

// cards
const cardsOf = u => (u.cards || []).map((c, i) => ({f: c[0], b: c[1], id: `${u.uid}-k${i}`, u}));
function dueCards() {
  const t = today(), out = [];
  COURSES.forEach(c => c.units.forEach(u => cardsOf(u).forEach(k => { const s = S.k[k.id]; if (s && s.d <= t) out.push(k); })));
  return out;
}

// ---------- header ----------
function stats() {
  const due = dueCards().length, wr = Object.keys(S.w).filter(findQ).length;
  $('#stats').innerHTML = `<span title="Deneyim puanı">${S.x} XP</span><span title="Art arda çalışılan gün">${S.st.d >= today() - 1 ? S.st.n : 0} gün seri</span>` +
    `<a href="#tekrar" class="${due ? 'due' : ''}">Tekrar: ${due}</a><a href="#yanlis">Yanlışlarım: ${wr}</a>`;
}

// ---------- rich text (trusted content authored for this app) ----------
const rich = s => String(s || '').split(/\n\n+/).map(p => /^\s*</.test(p) ? p : `<p>${p}</p>`).join('').replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const figW = () => Math.min(app.clientWidth - 64, 860);
function fig(d) {
  if (!d) return '';
  return `<div class="fig" data-d='${esc(JSON.stringify(d))}'>${window.Diagram.render(d, figW())}</div>`;
}
let lastW = 0;
const ro = new ResizeObserver(() => {
  const w = figW(); if (Math.abs(w - lastW) < 24) return; lastW = w;
  document.querySelectorAll('.fig[data-d]').forEach(el => { try { el.innerHTML = window.Diagram.render(JSON.parse(el.dataset.d), w); } catch (e) {} });
  if ($('#map')) drawMap();
});
ro.observe(app);

// ---------- home ----------
function home() {
  const sem = S.sem;
  const cs = COURSES.filter(c => c.sem === sem);
  const due = dueCards().length;
  const next = (() => { for (const c of cs) for (const u of c.units) if (!unitDone(u)) return u; return null; })();
  app.innerHTML = `<section class="band"><div class="wrap hero">
    <div><h1>Önce anla, sonra pekiştir</h1>
    <p class="mut read">Her ünite görsellerle adım adım anlatılır, her adımda küçük bir soruyla kendini yoklarsın. Sonra bilgi kartları, aralıklı tekrar ve çıkmış soru tarzı testlerle kalıcı hâle getirirsin.</p>
    <div class="row">${next ? `<a class="btn pri" href="#u-${next.uid}">Kaldığın yerden: ${esc(CM[next.cid].name)} · Ünite ${next.n}</a>` : ''}
    ${due ? `<a class="btn" href="#tekrar">Bugünkü tekrar (${due} kart)</a>` : ''}</div>
    <div class="semtabs" role="tablist">${[7, 8].map(s => `<button role="tab" aria-selected="${s === sem}" data-sem="${s}" class="${s === sem ? 'pri' : ''}">${s}. dönem</button>`).join('')}</div></div>
    <div id="map" aria-label="Ünite haritası"></div>
  </div></section>
  <section class="band" style="padding-top:0"><div class="wrap"><div class="grid">${cs.map(courseCard).join('')}</div>
  ${cs.length ? '' : '<p class="mut">Bu dönemin dersleri henüz yüklenmedi.</p>'}</div></section>`;
  app.querySelectorAll('[data-sem]').forEach(b => b.onclick = () => { S.sem = +b.dataset.sem; save(); home(); });
  drawMap();
}
function courseCard(c, i) {
  const p = coursePct(c);
  return `<a class="course" href="#c-${c.id}"><span class="code"><span class="dot" style="background:${c.color}"></span>${esc(c.code)} · ${c.units.length} ünite</span><h3>${esc(c.name)}</h3><div class="bar"><i style="width:${p}%;background:${c.color}"></i></div><p class="small mut" style="margin:.5em 0 0">%${p} tamamlandı</p></a>`;
}
// metro-like map: each course is a line, each unit a station
function drawMap() {
  const el = $('#map'); if (!el) return;
  const cs = COURSES.filter(c => c.sem === S.sem);
  const W = Math.max(320, el.clientWidth - 24);
  const maxU = Math.max(...cs.map(c => c.units.length), 8);
  const lab = W < 560 ? 0 : 170, left = lab + 18, right = 20, gap = (W - left - right) / (maxU - 1);
  const rowH = 46, H = cs.length * rowH + 16;
  let o = '';
  cs.forEach((c, r) => {
    const y = 26 + r * rowH;
    const n = c.units.length, g = (W - left - right) / (n - 1);
    if (lab) o += `<a href="#c-${c.id}"><text x="${lab}" y="${y + 5}" text-anchor="end" font-size="14" font-weight="700" fill="var(--ink)">${esc(c.short || c.name)}</text></a>`;
    o += `<line x1="${left}" y1="${y}" x2="${left + (n - 1) * g}" y2="${y}" stroke="${c.color}" stroke-width="7" stroke-linecap="round"/>`;
    c.units.forEach((u, i) => {
      const x = left + i * g, d = unitDone(u), s = S.u[u.uid] || {};
      o += `<a href="#u-${u.uid}" aria-label="${esc(c.name)} ünite ${u.n}: ${esc(u.title)}"><title>${esc(c.name)} · ${u.n}. ${esc(u.title)}</title><circle cx="${x}" cy="${y}" r="${d ? 11 : 9}" fill="${d ? c.color : s.r ? 'var(--p3)' : 'var(--bg)'}" stroke="${d ? 'var(--ink)' : c.color}" stroke-width="3"/>` +
        (gap > 30 || n <= 8 ? `<text x="${x}" y="${y + 4.5}" text-anchor="middle" font-size="11" font-weight="800" fill="${d ? '#0a2540' : 'var(--ink)'}" pointer-events="none">${u.n}</text>` : '') + `</a>`;
    });
    if (!lab) o += `<a href="#c-${c.id}"><text x="${left}" y="${y - 14}" font-size="12" font-weight="700" fill="var(--mut)">${esc(c.short || c.name)}</text></a>`;
  });
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H + (lab ? 0 : 8)}" width="${W}" height="${H + (lab ? 0 : 8)}" font-family="Hanken Grotesk, system-ui, sans-serif">${o}</svg><p class="small mut" style="margin:6px 4px 0">Dolu istasyon: anlatım bitti ve testten en az %60. Bir istasyona dokunarak üniteye geç.</p>`;
}

// ---------- course ----------
const freqTxt = f => f >= 3 ? 'Sınavda çok sık' : f === 2 ? 'Sınavda sık' : 'Sınavda ara sıra';
function course(cid) {
  const c = CM[cid]; if (!c) return notFound();
  const due = c.units.reduce((a, u) => a + cardsOf(u).filter(k => S.k[k.id] && S.k[k.id].d <= today()).length, 0);
  const mid = c.mid || Math.ceil(c.units.length / 2);
  app.innerHTML = `<section class="band"><div class="wrap read" style="max-width:980px">
  <p class="small"><a href="#">Tüm dersler</a> / ${c.sem}. dönem</p>
  <h1><span class="dot" style="background:${c.color};width:18px;height:18px"></span>${esc(c.name)}</h1>
  <p class="mut">${esc(c.code)} · ${esc(c.about || '')}</p>
  ${c.exam ? `<div class="focus"><b>Çıkmış sorulara bakış</b><p style="margin:.3em 0 0">${c.exam}</p></div>` : ''}
  <div class="units">${c.units.map(u => {
    const s = S.u[u.uid] || {}, d = unitDone(u);
    return `<a class="unit" href="#u-${u.uid}"><span class="no ${d ? 'ok' : ''}" style="border-color:${c.color};${d ? 'background:' + c.color : ''}">${u.n}</span><span><b>${esc(u.title)}</b><br><span class="meta">${s.r ? 'Anlatım bitti' : 'Anlatım: ' + (u.lessons || []).length + ' adım'} · ${s.q != null ? 'Test en iyi %' + s.q : (u.quiz || []).length + ' soru'}</span></span><span class="freq ${u.freq >= 3 ? 'f3' : ''}">${freqTxt(u.freq || 1)}</span></a>`;
  }).join('')}</div>
  <h2>Deneme sınavları</h2>
  <div class="exambox">
    <div><h3>Ara sınav provası</h3><p class="small mut">Ünite 1–${mid} arasından karışık 20 soru. Sonuçlar en sonda.</p><a class="btn pri" href="#sinav-${c.id}-ara">Başla</a></div>
    <div><h3>Dönem sonu provası</h3><p class="small mut">Tüm ünitelerden karışık 20 soru. Her doğru 5 puan.</p><a class="btn pri" href="#sinav-${c.id}-final">Başla</a></div>
    <div><h3>Ders kartları</h3><p class="small mut">${due ? due + ' kartın tekrar zamanı geldi.' : 'Bu dersten tekrarı gelen kart yok.'}</p><a class="btn" href="#tekrar-${c.id}">Kart tekrarı</a></div>
  </div></div></section>`;
}

// ---------- unit ----------
let tab = 'ogren';
function unit(uid) {
  const m = uid.match(/^(.+)-(\d+)$/); const c = m && CM[m[1]]; const u = c && c.units[+m[2] - 1];
  if (!u) return notFound();
  const st = U(uid);
  const prev = c.units[u.n - 2], nx = c.units[u.n];
  app.innerHTML = `<section class="band"><div class="wrap read">
    <p class="small"><a href="#">Tüm dersler</a> / <a href="#c-${c.id}">${esc(c.name)}</a></p>
    <h1>${u.n}. ${esc(u.title)}</h1>
    <div class="tabs" role="tablist">
      <button role="tab" data-t="ogren">1 · Öğren</button>
      <button role="tab" data-t="kart">2 · Kartlar (${(u.cards || []).length})</button>
      <button role="tab" data-t="test">3 · Test (${(u.quiz || []).length})</button>
    </div>
    <div id="pane"></div>
    <div class="row" style="justify-content:space-between;margin-top:26px">
      ${prev ? `<a class="btn" href="#u-${prev.uid}">← Ünite ${prev.n}</a>` : '<span></span>'}
      ${nx ? `<a class="btn" href="#u-${nx.uid}">Ünite ${nx.n} →</a>` : `<a class="btn" href="#sinav-${c.id}-final">Dönem sonu provası →</a>`}
    </div></div></section>`;
  const set = t => {
    tab = t;
    app.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-selected', b.dataset.t === t));
    const p = $('#pane');
    if (t === 'ogren') learn(u, p); else if (t === 'kart') cards(cardsOf(u), p, () => set('test'), u); else quiz(allQ(u), p, {u});
  };
  app.querySelectorAll('[data-t]').forEach(b => b.onclick = () => set(b.dataset.t));
  set(st.r && tab === 'ogren' ? 'ogren' : tab);
  void st;
}

function check(c, onDone, tag) {
  const ops = mix(c);
  const el = document.createElement('div'); el.className = 'chk';
  el.innerHTML = `<p>${tag || 'Dur ve düşün'}: ${c[0]}</p><div class="opts">${ops.map((o, i) => `<button data-i="${i}"><span class="k">${KEYS[i]}</span><span>${o.t}</span></button>`).join('')}</div>`;
  el.querySelectorAll('button').forEach(b => b.onclick = () => {
    const o = ops[+b.dataset.i];
    el.querySelectorAll('button').forEach((x, i) => { x.disabled = true; if (ops[i].ok) x.classList.add('good'); });
    if (!o.ok) b.classList.add('bad');
    el.insertAdjacentHTML('beforeend', `<div class="fb ${o.ok ? 'good' : 'bad'}"><b>${o.ok ? 'Doğru.' : 'Tam değil.'}</b> ${c[3] || ''}</div>`);
    if (o.ok) xp(5);
    onDone && onDone(o.ok);
  });
  return el;
}

function learn(u, p) {
  const st = U(u.uid);
  const L = u.lessons || [];
  let shown = st.r ? L.length : Math.min(st.step || 1, L.length);
  p.innerHTML = `${u.focus ? `<div class="focus"><b>Sınavda en çok sorulanlar</b><ul>${u.focus.map(f => `<li>${f}</li>`).join('')}</ul></div>` : ''}
    ${u.hook ? `<p class="hook">${u.hook}</p>` : ''}<div id="steps"></div><div id="after"></div>`;
  const box = $('#steps');
  const renderStep = (i) => {
    const l = L[i];
    const el = document.createElement('article'); el.className = 'step';
    el.innerHTML = `<span class="num">Adım ${i + 1} / ${L.length}</span><h3>${l.h}</h3>${rich(l.t)}${fig(l.d)}${l.d2 ? fig(l.d2) : ''}${l.ex ? `<div class="ex"><b>Örnekle görelim</b>${rich(l.ex)}</div>` : ''}${l.tip ? `<div class="tip"><b>Aklında kalsın</b>${l.tip}</div>` : ''}`;
    box.appendChild(el);
    const go = () => {
      if (i === shown - 1 && i < L.length - 1) {
        const b = document.createElement('button'); b.className = 'pri'; b.textContent = 'Devam et'; b.style.marginTop = '14px';
        b.onclick = () => { b.remove(); shown++; st.step = shown; save(); renderStep(i + 1); el.nextElementSibling && el.nextElementSibling.scrollIntoView({behavior: 'smooth', block: 'start'}); };
        el.appendChild(b);
      } else if (i === L.length - 1) finish();
    };
    if (l.c && !(st.r)) el.appendChild(check(l.c, go));
    else { if (l.c) el.appendChild(check(l.c)); go(); }
  };
  const finish = () => {
    const a = $('#after'); if (a.dataset.on) return; a.dataset.on = 1;
    a.innerHTML = `<article class="step"><h3>Kendi cümlelerinle anlat</h3>
      <p>Kitabı kapat ve bu üniteyi bir arkadaşına anlatıyormuş gibi birkaç cümle yaz. Yazarken takıldığın yer, tekrar bakman gereken yerdir.</p>
      <textarea id="note" aria-label="Kendi anlatımın" placeholder="Bu ünitede öğrendiğim en önemli fikir…">${esc(S.notes[u.uid] || '')}</textarea>
      ${u.focus ? `<p style="margin-top:14px"><b>Şunları anlatabildin mi?</b></p><div class="checklist">${u.focus.map((f, i) => `<label><input type="checkbox" id="fc-${u.uid}-${i}" ${st['f' + i] ? 'checked' : ''}><span>${f}</span></label>`).join('')}</div>` : ''}
      <div class="row" style="margin-top:14px"><button class="pri" id="toCards">Bilgi kartlarına geç</button><button id="toTest">Doğrudan teste geç</button></div></article>`;
    $('#note').oninput = e => { S.notes[u.uid] = e.target.value; save(); };
    a.querySelectorAll('.checklist input').forEach((x, i) => x.onchange = () => { st['f' + i] = x.checked; save(); });
    if (!st.r) { st.r = 1; save(); xp(20); }
    $('#toCards').onclick = () => app.querySelector('[data-t=kart]').click();
    $('#toTest').onclick = () => app.querySelector('[data-t=test]').click();
  };
  for (let i = 0; i < shown; i++) renderStep(i);
  if (!L.length) finish();
}

// ---------- flashcards ----------
function cards(list, p, onEnd, u) {
  if (!list.length) { p.innerHTML = '<p class="mut">Burada çalışılacak kart yok. Harika!</p><p><a class="btn" href="#">Ana sayfa</a></p>'; return; }
  let q = list.slice(), i = 0, known = 0, flipped = false;
  const t = today();
  const draw = () => {
    if (i >= q.length) {
      p.innerHTML = `<div class="qcard"><p class="big">${known}/${list.length}</p><p>İlk denemede bildiğin kart sayısı. Bilemediklerin yarın tekrar karşına çıkacak, bildiklerin giderek daha seyrek gelecek (1, 2, 4, 8, 16 gün). Buna aralıklı tekrar denir ve unutma eğrisini düzleştirir.</p>
      <div class="row">${onEnd ? '<button class="pri" id="nx">Teste geç</button>' : ''}<a class="btn" href="#">Ana sayfa</a></div></div>`;
      if (onEnd) $('#nx').onclick = onEnd;
      return;
    }
    const k = q[i], s = S.k[k.id];
    p.innerHTML = `<p class="prog">Kart ${Math.min(i + 1, q.length)} / ${q.length}${s ? ` · kutu ${s.b}` : ' · yeni kart'}${!u ? ` · ${esc(CM[k.u.cid].name)}, ünite ${k.u.n}` : ''}</p>
      <button class="fc" id="fc" aria-live="polite">${flipped ? `${k.b}<small>Ne kadar yakındın?</small>` : `${k.f}<small>Önce cevabı aklından söyle, sonra çevirmek için dokun</small>`}</button>
      <div class="row" style="margin-top:12px;justify-content:center">${flipped ? '<button id="no">Bilemedim, tekrar sor</button><button class="pri" id="yes">Bildim</button>' : '<button class="pri" id="flip">Çevir</button>'}</div>`;
    if (flipped) $('#fc').classList.add('back');
    $('#fc').onclick = () => { flipped = !flipped; draw(); };
    if (!flipped) $('#flip').onclick = () => { flipped = true; draw(); };
    else {
      $('#yes').onclick = () => { const cur = S.k[k.id] || {b: 0}; const b = Math.min(5, (cur.b || 0) + 1); S.k[k.id] = {b, d: t + GAP[b]}; if (!k.again) known++; xp(2); i++; flipped = false; draw(); };
      $('#no').onclick = () => { S.k[k.id] = {b: 1, d: t + 1}; save(); q.push({...k, again: 1}); i++; flipped = false; draw(); };
    }
  };
  draw();
}

// ---------- quiz ----------
function quiz(items, p, o = {}) {
  if (!items.length) { p.innerHTML = '<p class="mut">Burada soru yok.</p>'; return; }
  const exam = !!o.exam;
  let i = 0, score = 0;
  const res = [];
  const one = () => {
    if (i >= items.length) return end();
    const it = items[i], ops = mix(it.q);
    p.innerHTML = `<p class="prog">Soru ${i + 1} / ${items.length}${o.u ? '' : ` · ${esc(CM[it.u.cid].short || CM[it.u.cid].name)}, ünite ${it.u.n}`}</p>
      <div class="qcard"><p class="q">${it.q[0]}</p><div class="opts">${ops.map((x, k) => `<button data-i="${k}"><span class="k">${KEYS[k]}</span><span>${x.t}</span></button>`).join('')}</div><div id="fbx"></div></div>`;
    p.querySelectorAll('.opts button').forEach(b => b.onclick = () => {
      const x = ops[+b.dataset.i];
      res.push({it, ok: x.ok, pick: x.t, right: it.q[1][it.q[2]]});
      if (x.ok) { score++; if (S.w[it.id]) { delete S.w[it.id]; } xp(10); } else { S.w[it.id] = (S.w[it.id] || 0) + 1; save(); stats(); }
      if (exam) { i++; return one(); }
      p.querySelectorAll('.opts button').forEach((y, k) => { y.disabled = true; if (ops[k].ok) y.classList.add('good'); });
      if (!x.ok) b.classList.add('bad');
      $('#fbx').innerHTML = `<div class="fb ${x.ok ? 'good' : 'bad'}"><b>${x.ok ? 'Doğru!' : 'Yanlış.'}</b> ${it.q[3] || ''}</div><button class="pri" id="nq" style="margin-top:12px">${i + 1 < items.length ? 'Sonraki soru' : 'Sonucu gör'}</button>`;
      $('#nq').onclick = () => { i++; one(); };
      $('#nq').focus();
    });
  };
  const end = () => {
    const pct = Math.round(score / items.length * 100);
    if (o.u) { const st = U(o.u.uid); st.q = Math.max(st.q || 0, pct); save(); }
    const wrong = res.filter(r => !r.ok);
    p.innerHTML = `<div class="qcard"><p class="big">${exam ? pct + ' puan' : '%' + pct}</p><p>${score} doğru, ${items.length - score} yanlış. ${pct >= 80 ? 'Çok iyi gidiyorsun.' : pct >= 60 ? 'İyi bir temel var; yanlışlarını gözden geçir.' : 'Anlatım adımlarına bir kez daha göz at, sonra tekrar dene.'}</p>
      <div class="row">${wrong.length ? '<button class="pri" id="redo">Yanlışları tekrar çöz</button>' : ''}<button id="again">Baştan çöz</button>${o.u ? `<a class="btn" href="#c-${o.u.cid}">Ders sayfası</a>` : '<a class="btn" href="#">Ana sayfa</a>'}</div></div>
      ${exam ? '<h2>Cevapların</h2>' + res.map((r, k) => `<div class="review ${r.ok ? 'ok' : ''}"><p class="small mut" style="margin:0">${k + 1}. soru · ${esc(CM[r.it.u.cid].short || CM[r.it.u.cid].name)}, ünite ${r.it.u.n}</p><p style="margin:.3em 0"><b>${r.it.q[0]}</b></p><p style="margin:.3em 0">${r.ok ? 'Doğru: ' + r.right : `Senin cevabın: ${r.pick}<br>Doğru cevap: <b>${r.right}</b>`}</p><p class="small mut" style="margin:0">${r.it.q[3] || ''}</p></div>`).join('') : ''}`;
    if ($('#redo')) $('#redo').onclick = () => quiz(shuffle(wrong.map(r => r.it)), p, {...o, u: null, sub: 1});
    $('#again').onclick = () => quiz(shuffle(items), p, o);
  };
  one();
}

function exam(cid, kind) {
  const c = CM[cid]; if (!c) return notFound();
  const mid = c.mid || Math.ceil(c.units.length / 2);
  const us = kind === 'ara' ? c.units.slice(0, mid) : c.units;
  // interleave: spread 20 questions evenly across units, weighted by exam frequency
  const pool = us.map(u => shuffle(allQ(u)));
  const out = []; let guard = 0;
  while (out.length < 20 && guard++ < 400) {
    pool.forEach((qs, k) => { const reps = us[k].freq >= 3 ? 2 : 1; for (let r = 0; r < reps; r++) if (qs.length && out.length < 20) out.push(qs.pop()); });
    if (pool.every(q => !q.length)) break;
  }
  app.innerHTML = `<section class="band"><div class="wrap read"><p class="small"><a href="#c-${c.id}">${esc(c.name)}</a></p>
    <h1>${kind === 'ara' ? 'Ara sınav' : 'Dönem sonu'} provası</h1>
    <p class="mut">${esc(c.code)} · ${out.length} soru · Gerçek sınavdaki gibi cevaplar en sonda gösterilir. Her soruya ortalama 1,5 dakika ayır.</p><div id="pane"></div></div></section>`;
  quiz(shuffle(out), $('#pane'), {exam: 1});
}

function review(cid) {
  const list = dueCards().filter(k => !cid || k.u.cid === cid);
  app.innerHTML = `<section class="band"><div class="wrap read"><p class="small"><a href="#">Tüm dersler</a></p><h1>Bugünkü tekrar</h1>
  <p class="mut">${cid ? esc(CM[cid].name) + ' kartları. ' : ''}Kartlar unutmaya başladığın anda karşına gelir. Bilmediklerin kısa süre sonra, bildiklerin daha uzun aralıklarla döner. Yeni kartlar bir ünitenin Kartlar sekmesini çalıştığında buraya katılır.</p><div id="pane"></div></div></section>`;
  cards(shuffle(list), $('#pane'));
}
function wrongs() {
  const list = Object.keys(S.w).map(findQ).filter(Boolean);
  app.innerHTML = `<section class="band"><div class="wrap read"><p class="small"><a href="#">Tüm dersler</a></p><h1>Yanlışlarım</h1>
  <p class="mut">Testlerde ve deneme sınavlarında yanlış yaptığın sorular burada toplanır. Doğru çözdüğün soru listeden çıkar.</p><div id="pane"></div></div></section>`;
  if (!list.length) { $('#pane').innerHTML = '<p>Şu an yanlış listen boş.</p><a class="btn" href="#">Ana sayfa</a>'; return; }
  quiz(shuffle(list), $('#pane'));
}
function notFound() { app.innerHTML = '<section class="band"><div class="wrap"><h1>Sayfa bulunamadı</h1><a class="btn" href="#">Ana sayfa</a></div></section>'; }

// ---------- router ----------
function route() {
  const h = location.hash.slice(1);
  window.scrollTo(0, 0);
  let m;
  if (!h) home();
  else if ((m = h.match(/^c-(\w+)$/))) course(m[1]);
  else if ((m = h.match(/^u-(\w+-\d+)$/))) { tab = 'ogren'; unit(m[1]); }
  else if ((m = h.match(/^sinav-(\w+)-(ara|final)$/))) exam(m[1], m[2]);
  else if ((m = h.match(/^tekrar(?:-(\w+))?$/))) review(m[1]);
  else if (h === 'yanlis') wrongs();
  else notFound();
  stats();
}
window.addEventListener('hashchange', route);
route();
window.__ybs4 = {COURSES, S};
}
