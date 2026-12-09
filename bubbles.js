/* ============================================================
   BUBBLE SHEETS (Teacher Tools)
   Make a multiple-choice answer sheet (any number of questions,
   A–D, A–E, A–C or True/False), print it — blank, or one per student
   with the name and student number already filled in — then scan or
   photograph the filled sheets (pictures or a PDF) and they're marked
   against your answer key. Review any sheet, fix a mark, see which
   questions the class missed, download the results or send them to
   the Gradebook.
   How it reads a sheet: the four black corner squares line the page
   up (even a tilted phone photo), the small square beside the top-left
   one tells which way is up, then each bubble's darkness is measured.
   Saved on this device only: localStorage "teacher_bubbles_v1"
   (the scanned pictures are kept only until the page is closed).
   ============================================================ */
(function () {
  const STORE = "teacher_bubbles_v1", STUDENTS = "classroom_students_v1";
  const SETS = { abcd: ["A", "B", "C", "D"], abcde: ["A", "B", "C", "D", "E"], abc: ["A", "B", "C"], tf: ["T", "F"] };
  const SET_LABEL = { abcd: "A B C D", abcde: "A B C D E", abc: "A B C", tf: "True / False" };
  const PAPER = { letter: [612, 792, "letter"] };            // every print is Letter, 8½ × 11
  const FW = 500, FH = 680, MK = 22, OR = { x: 36, y: 0, s: 12 };   // frame between the corner squares, marker size, "this way up" square
  const MAXQ = 100;
  const pad = n => String(n).padStart(2, "0");
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const esc = s => String(s == null ? "" : s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ---------- data ---------- */
  let B = null;
  function load() {
    try { B = JSON.parse(localStorage.getItem(STORE) || "null"); } catch { B = null; }
    if (!B || !Array.isArray(B.tests)) B = { tests: [], cur: null, paper: "letter" };
    B.tests.forEach(t => { t.key = t.key || []; t.scans = t.scans || []; t.points = +t.points || 1; });
  }
  function save() { try { localStorage.setItem(STORE, JSON.stringify(B)); } catch { alert("Couldn't save — this browser's storage may be full."); } }
  function classList() { try { const s = JSON.parse(localStorage.getItem(STUDENTS) || "null"); return s && Array.isArray(s.names) ? s.names : []; } catch { return []; } }
  const cur = () => B.tests.find(t => t.id === B.cur) || null;
  const roster = t => (t.roster && t.roster.length ? t.roster : classList());
  function newTest(name, n, set) {
    const t = { id: uid(), name: name || "Quiz", n: Math.max(1, Math.min(MAXQ, n || 20)), set: SETS[set] ? set : "abcd", key: [], points: 1, created: today(), scans: [] };
    B.tests.unshift(t); B.cur = t.id; save(); return t;
  }
  // score from the answers and the key (so changing the key re-marks everything)
  // a key entry or an answer can be one letter (a number), several (an array), or nothing; old sheets may say "M" (2+ filled)
  const keySet = (t, q) => { const k = t.key[q]; return k == null ? [] : Array.isArray(k) ? k : [k]; };
  const ansSet = a => a == null ? [] : Array.isArray(a) ? a : a === "M" ? ["M"] : [a];
  const hasMark = (a, j) => Array.isArray(a) ? a.includes(j) : a === j;
  // right or wrong: with "any", one bubble that is one of the right answers; with "all", exactly the right answers
  function isRight(t, q, a) {
    const k = keySet(t, q), m = ansSet(a);
    if (!k.length || !m.length || m.includes("M")) return false;
    if (k.length > 1 && t.multiRule === "all") return m.length === k.length && m.every(x => k.includes(x));
    return m.length === 1 && k.includes(m[0]);
  }
  const keyTxt = (t, q) => keySet(t, q).map(j => SETS[t.set][j]).join("/");
  function score(t, s) {
    let right = 0, asked = 0;
    for (let q = 0; q < t.n; q++) { if (!keySet(t, q).length) continue; asked++; if (isRight(t, q, s.answers[q])) right++; }
    const total = asked * t.points, got = right * t.points;
    return { right, asked, got, total, pct: total ? Math.round(got / total * 1000) / 10 : null };
  }
  const markTxt = (t, a) => a == null || (Array.isArray(a) && !a.length) ? "—" : a === "M" ? "2+" : Array.isArray(a) ? a.map(j => SETS[t.set][j]).join("+") : SETS[t.set][a];

  /* ---------- the sheet's layout (in points, inside the frame) ---------- */
  function layout(t) {
    // fewer questions → bigger bubbles, spread down the page (easier to fill in)
    const n = t.n, k = SETS[t.set].length, cols = Math.min(4, Math.ceil(n / 25)), rows = Math.ceil(n / cols);
    const pitch = Math.min(32, 500 / Math.max(rows, 1));
    const r = Math.max(7, Math.min(9.5, pitch * 0.34, (FW / cols - 40) / (k * 2.75)));
    const sp = r * 2.7, colW = Math.min(FW / cols, 34 + r + (k - 1) * sp + r + 26);
    const x0 = (FW - cols * colW) / 2, y0 = 150 + r;
    const qs = [];
    for (let i = 0; i < n; i++) {
      const c = Math.floor(i / rows), row = i % rows, x = x0 + c * colW, y = y0 + row * pitch;
      qs.push({ q: i, lx: x + 26, y, b: SETS[t.set].map((_, j) => ({ x: x + 34 + r + j * sp, y })) });
    }
    const id = [66, 90].map(y => Array.from({ length: 10 }, (_, d) => ({ x: 318 + d * 17, y })));
    return { qs, id, r, rid: 6.5, sp, spid: 17, pitch, fs: Math.max(7, r * 0.95) };
  }
  /* ---------- drawing a sheet (SVG) ---------- */
  function sheetSVG(t, opt) {
    opt = opt || {};
    const [pw, ph] = PAPER.letter, ox = (pw - FW) / 2, oy = (ph - FH) / 2, L = layout(t), set = SETS[t.set];
    const filled = opt.answers || [];
    const out = [];
    out.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${pw} ${ph}" width="${pw}" height="${ph}" font-family="Helvetica, Arial, sans-serif"><rect width="${pw}" height="${ph}" fill="#fff"/><g transform="translate(${ox} ${oy})">`);
    [[0, 0], [FW, 0], [0, FH], [FW, FH]].forEach(([x, y]) => out.push(`<rect x="${x - MK / 2}" y="${y - MK / 2}" width="${MK}" height="${MK}" fill="#000"/>`));
    out.push(`<rect x="${OR.x - OR.s / 2}" y="${OR.y - OR.s / 2}" width="${OR.s}" height="${OR.s}" fill="#000"/>`);
    out.push(`<text x="${FW / 2}" y="30" text-anchor="middle" font-size="15" font-weight="bold" fill="#111">${esc(t.name)}</text>`);
    // name, date
    out.push(`<text x="20" y="70" font-size="10" fill="#333">Name</text><line x1="52" y1="72" x2="232" y2="72" stroke="#444" stroke-width=".7"/>`);
    out.push(`<text x="20" y="94" font-size="10" fill="#333">Date</text><line x1="52" y1="96" x2="232" y2="96" stroke="#444" stroke-width=".7"/>`);
    if (opt.student) out.push(`<text x="56" y="68" font-size="12" font-weight="bold" fill="#111">${esc(opt.student)}</text>`);
    // student number: tens and ones
    out.push(`<text x="394" y="50" text-anchor="middle" font-size="9" font-weight="bold" fill="#333">STUDENT NUMBER</text>`);
    ["Tens", "Ones"].forEach((w, i) => out.push(`<text x="306" y="${L.id[i][0].y + 3}" text-anchor="end" font-size="8" fill="#555">${w}</text>`));
    const num = opt.number || 0, dig = num ? [Math.floor(num / 10), num % 10] : null;
    L.id.forEach((row, i) => row.forEach((p, k) => {
      const on = dig && dig[i] === k;
      out.push(`<circle cx="${p.x}" cy="${p.y}" r="${L.rid}" fill="${on ? "#111" : "#fff"}" stroke="#555" stroke-width=".9"/>`);
      if (!on) out.push(`<text x="${p.x}" y="${p.y + 2.6}" text-anchor="middle" font-size="7" fill="#9a9a9a">${k}</text>`);
    }));
    if (num) out.push(`<text x="${FW - 14}" y="${L.id[1][0].y + 22}" text-anchor="end" font-size="8" fill="#555">#${num}</text>`);
    out.push(`<text x="${FW / 2}" y="122" text-anchor="middle" font-size="8.5" fill="#444">Use a dark pencil and fill each bubble completely (not ✓ or ✗). Erase changes fully. One answer per question.</text>`);
    out.push(`<line x1="10" y1="132" x2="${FW - 10}" y2="132" stroke="#bbb" stroke-width=".6"/>`);
    L.qs.forEach(q => {
      out.push(`<text x="${q.lx}" y="${q.y + 3.6}" text-anchor="end" font-size="${Math.max(9.5, L.r * 1.25)}" font-weight="bold" fill="#222">${q.q + 1}</text>`);
      q.b.forEach((p, j) => {
        const on = hasMark(filled[q.q], j);
        out.push(`<circle cx="${p.x}" cy="${p.y}" r="${L.r}" fill="${on ? "#111" : "#fff"}" stroke="#555" stroke-width=".9"/>`);
        if (!on) out.push(`<text x="${p.x}" y="${p.y + L.fs * 0.36}" text-anchor="middle" font-size="${L.fs}" fill="#9a9a9a">${set[j]}</text>`);
      });
    });
    out.push(`<text x="${FW / 2}" y="${FH - 4}" text-anchor="middle" font-size="7.5" fill="#888">${esc(opt.footer || `${t.name} · ${t.n} questions`)}</text>`);
    out.push(`</g></svg>`);
    return out.join("");
  }
  // print pages through a hidden frame (works offline too)
  function printPages(svgs, paper, title) {
    const [pw, ph, size] = PAPER.letter;
    const f = document.createElement("iframe");
    f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
    document.body.appendChild(f);
    const d = f.contentDocument;
    d.open();
    d.write(`<!doctype html><html><head><meta charset="utf-8"><title>${esc(title || "Bubble sheets")}</title><style>@page{size:${size};margin:0}html,body{margin:0;padding:0}.pg{width:${pw}pt;height:${ph}pt;overflow:hidden;page-break-after:always;break-after:page}.pg:last-child{page-break-after:auto;break-after:auto}.pg svg{display:block;width:${pw}pt;height:${ph}pt}</style></head><body>${svgs.map(s => `<div class="pg">${s}</div>`).join("")}</body></html>`);
    d.close();
    setTimeout(() => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch {} setTimeout(() => f.remove(), 60000); }, 300);
  }

  /* ================= reading a sheet ================= */
  // grayscale picture, at most ~1700 px on the long side
  function grayOf(canvas) {
    const w = canvas.width, h = canvas.height, px = canvas.getContext("2d").getImageData(0, 0, w, h).data, g = new Uint8ClampedArray(w * h);
    for (let i = 0, j = 0; j < g.length; i += 4, j++) g[j] = (px[i] * 299 + px[i + 1] * 587 + px[i + 2] * 114) / 1000;
    return { w, h, g };
  }
  function fitCanvas(src, sw, sh) {
    const k = Math.min(1, 1700 / Math.max(sw, sh)), c = document.createElement("canvas");
    c.width = Math.round(sw * k); c.height = Math.round(sh * k);
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height);
    return c;
  }
  // dark, solid, square-ish blobs (the corner squares are the biggest ones near the corners)
  function blobs(G) {
    const { w, h, g } = G, W1 = w + 1, I = new Float64Array(W1 * (h + 1));
    for (let y = 0; y < h; y++) { let row = 0; for (let x = 0; x < w; x++) { row += g[y * w + x]; I[(y + 1) * W1 + x + 1] = I[y * W1 + x + 1] + row; } }
    const R = Math.max(15, Math.round(Math.max(w, h) / 22)), dark = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
      const y1 = Math.max(0, y - R), y2 = Math.min(h, y + R + 1);
      for (let x = 0; x < w; x++) {
        const x1 = Math.max(0, x - R), x2 = Math.min(w, x + R + 1);
        const mean = (I[y2 * W1 + x2] - I[y1 * W1 + x2] - I[y2 * W1 + x1] + I[y1 * W1 + x1]) / ((x2 - x1) * (y2 - y1));
        const v = g[y * w + x];
        if (v < mean * 0.72 && v < 150) dark[y * w + x] = 1;
      }
    }
    const lab = new Int32Array(w * h), out = [], stack = [], minA = Math.pow(Math.min(w, h) / 110, 2);
    let id = 0;
    for (let s = 0; s < w * h; s++) {
      if (!dark[s] || lab[s]) continue;
      id++; lab[s] = id; stack.length = 0; stack.push(s);
      let a = 0, sx = 0, sy = 0, x1 = w, y1 = h, x2 = 0, y2 = 0, edge = false;
      while (stack.length) {
        const p = stack.pop(), x = p % w, y = (p - x) / w;
        a++; sx += x; sy += y; if (x < x1) x1 = x; if (x > x2) x2 = x; if (y < y1) y1 = y; if (y > y2) y2 = y;
        if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge = true;
        if (x > 0 && dark[p - 1] && !lab[p - 1]) { lab[p - 1] = id; stack.push(p - 1); }
        if (x < w - 1 && dark[p + 1] && !lab[p + 1]) { lab[p + 1] = id; stack.push(p + 1); }
        if (y > 0 && dark[p - w] && !lab[p - w]) { lab[p - w] = id; stack.push(p - w); }
        if (y < h - 1 && dark[p + w] && !lab[p + w]) { lab[p + w] = id; stack.push(p + w); }
      }
      if (edge || a < minA) continue;
      const bw = x2 - x1 + 1, bh = y2 - y1 + 1, fill = a / (bw * bh), asp = bw / bh;
      if (fill < 0.62 || asp < 0.55 || asp > 1.8 || a > (w * h) / 60) continue;
      out.push({ x: sx / a, y: sy / a, a, bw, bh });
    }
    return out;
  }
  // 4 points → 4 points (perspective)
  function homography(src, dst) {
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = src[i], [u, v] = dst[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
    }
    for (let c = 0; c < 8; c++) {
      let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
      if (Math.abs(A[c][c]) < 1e-12) return null;
      for (let r = 0; r < 8; r++) { if (r === c) continue; const f = A[r][c] / A[c][c]; if (!f) continue; for (let k = c; k < 8; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; }
    }
    const H = b.map((v, i) => v / A[i][i]);
    return (x, y) => { const d = H[6] * x + H[7] * y + 1; return [(H[0] * x + H[1] * y + H[2]) / d, (H[3] * x + H[4] * y + H[5]) / d]; };
  }
  function analyze(canvas, t) {
    const G = grayOf(canvas), { w, h, g } = G;
    const at = (x, y) => { x = Math.round(x); y = Math.round(y); return x < 0 || y < 0 || x >= w || y >= h ? 255 : g[y * w + x]; };
    let C = blobs(G).sort((a, b) => b.a - a.a).slice(0, 10);
    if (C.length < 4) return { ok: false, error: "Couldn't find the four black corner squares. Make sure the whole sheet is in the picture, flat and not too dark." };
    // the corner squares: farthest out toward each corner of the picture
    const pick = f => C.reduce((best, c) => (f(c) < f(best) ? c : best), C[0]);
    const tl = pick(c => c.x + c.y), tr = pick(c => -c.x + c.y), br = pick(c => -c.x - c.y), bl = pick(c => c.x - c.y);
    const four = [tl, tr, br, bl];
    if (new Set(four).size < 4) return { ok: false, error: "Couldn't find all four corner squares — is part of the sheet cut off?" };
    const areas = four.map(c => c.a), ratio = Math.max(...areas) / Math.min(...areas);
    if (ratio > 4) return { ok: false, error: "The corner squares didn't line up — try a straighter, closer picture of the whole sheet." };
    // which way is up: the small square sits beside the top-left corner square
    const F = [[0, 0], [FW, 0], [FW, FH], [0, FH]], P = four.map(c => [c.x, c.y]);
    let best = null;
    for (let k = 0; k < 4; k++) {
      const map = homography(F, F.map((_, i) => P[(i + k) % 4]));
      if (!map) continue;
      let s = 0, n = 0;
      for (let dy = -3; dy <= 3; dy += 1.5) for (let dx = -3; dx <= 3; dx += 1.5) { const [u, v] = map(OR.x + dx, OR.y + dy); s += at(u, v); n++; }
      const v = s / n;
      if (!best || v < best.v) best = { k, map, v };
    }
    if (!best) return { ok: false, error: "Couldn't line up the sheet." };
    const map = best.map;
    // black (inside the corner squares) and paper white
    let bs = 0, bn = 0;
    F.forEach(([fx, fy]) => { for (let dy = -6; dy <= 6; dy += 2) for (let dx = -6; dx <= 6; dx += 2) { const [u, v] = map(fx + dx, fy + dy); bs += at(u, v); bn++; } });
    const black = bs / bn;
    const samp = [];
    for (let i = 0; i < 400; i++) { const [u, v] = map(40 + (i % 20) * 22, 140 + Math.floor(i / 20) * 25); samp.push(at(u, v)); }
    samp.sort((a, b) => a - b);
    const paper = samp[Math.floor(samp.length * 0.85)];
    if (best.v > (black + paper) / 2) return { ok: false, error: "This doesn't look like one of the bubble sheets from here (couldn't tell which way is up)." };
    // how dark one bubble is (0 = empty paper, 1 = as dark as the corner squares)
    const ring = [], inner = [];
    function darkness(p, r, sp, pitch) {
      inner.length = 0; ring.length = 0;
      const ri = r * 0.6;
      for (let dy = -ri; dy <= ri; dy += 0.8) for (let dx = -ri; dx <= ri; dx += 0.8) if (dx * dx + dy * dy <= ri * ri) { const [u, v] = map(p.x + dx, p.y + dy); inner.push(at(u, v)); }
      const r1 = r + 1.6, r2 = Math.max(r1, Math.min(sp - r - 1, (pitch || sp) - r - 1, r + 4));
      for (let a = 0; a < 24; a++) for (const rr of [r1, (r1 + r2) / 2, r2]) { const [u, v] = map(p.x + Math.cos(a / 24 * 6.2832) * rr, p.y + Math.sin(a / 24 * 6.2832) * rr); ring.push(at(u, v)); }
      ring.sort((a, b) => a - b);
      const white = Math.max(ring[Math.floor(ring.length * 0.7)], black + 40);
      const m = inner.reduce((s, v) => s + v, 0) / inner.length;
      return Math.max(0, Math.min(1, (white - m) / (white - black)));
    }
    function choose(ds, manyOK) {
      const mx = Math.max(...ds), marks = [];
      ds.forEach((d, j) => { if (d >= 0.4 && d >= mx - 0.2) marks.push(j); });
      const faint = ds.some((d, j) => d >= 0.24 && !marks.includes(j));
      const ans = marks.length === 0 ? null : marks.length === 1 ? marks[0] : marks;
      return { ans, unsure: (marks.length > 1 && !manyOK) || faint || (mx >= 0.4 && mx < 0.5) };
    }
    const L = layout(t), answers = [], unsure = [], dk = [];
    L.qs.forEach(q => { const ds = q.b.map(p => darkness(p, L.r, L.sp, L.pitch)); dk.push(ds); const c = choose(ds, t.multiOK && t.multiRule === "all"); answers.push(c.ans); if (c.unsure) unsure.push(q.q); });
    const idc = L.id.map(row => choose(row.map(p => darkness(p, L.rid, L.spid, 24))));
    const number = idc.every(c => typeof c.ans === "number") ? idc[0].ans * 10 + idc[1].ans : null;
    return { ok: true, answers, unsure, number, idUnsure: idc.some(c => c.unsure), map, dk };
  }

  // pictures and PDFs → canvases
  let pdfjsPromise = null;
  function loadPdfJs() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (!pdfjsPromise) pdfjsPromise = new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = "pdf.min.js?v=3.11.174";
      s.onload = () => { if (!window.pdfjsLib) return rej(new Error("no pdf.js")); pdfjsLib.GlobalWorkerOptions.workerSrc = "pdf.worker.min.js?v=3.11.174"; res(pdfjsLib); };
      s.onerror = () => { pdfjsPromise = null; rej(new Error("no pdf.js")); };
      document.head.appendChild(s);
    });
    return pdfjsPromise;
  }
  async function pagesOf(file) {
    if (/pdf$/i.test(file.type) || /\.pdf$/i.test(file.name)) {
      const lib = await loadPdfJs(), doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise, out = [];
      for (let i = 1; i <= doc.numPages; i++) {
        const pg = await doc.getPage(i), v1 = pg.getViewport({ scale: 1 }), k = 1700 / Math.max(v1.width, v1.height), vp = pg.getViewport({ scale: k });
        const c = document.createElement("canvas"); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
        const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height);
        await pg.render({ canvasContext: x, viewport: vp }).promise;
        out.push({ canvas: c, label: `${file.name} · page ${i}` });
      }
      return out;
    }
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("not a picture")); i.src = url; });
      return [{ canvas: fitCanvas(img, img.naturalWidth, img.naturalHeight), label: file.name }];
    } finally { URL.revokeObjectURL(url); }
  }

  /* ================= the screen ================= */
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    if (attrs) Object.entries(attrs).forEach(([k, v]) => {
      if (v == null || v === false) return;
      if (k === "class") e.className = v; else if (k === "html") e.innerHTML = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (k === "style" && typeof v === "object") Object.entries(v).forEach(([p, x]) => p.startsWith("--") ? e.style.setProperty(p, x) : (e.style[p] = x));
      else e.setAttribute(k, v === true ? "" : v);
    });
    kids.flat(Infinity).forEach(k => { if (k != null && k !== false) e.appendChild(typeof k === "string" || typeof k === "number" ? document.createTextNode(String(k)) : k); });
    return e;
  }
  const pics = {};          // scan id → picture (this visit only)
  let root, view = "key", tabsEl, body;
  const TABS = [["key", "1 · Answer Key"], ["print", "2 · Print Sheets"], ["scan", "3 · Scan & Mark"], ["results", "4 · Results"]];

  function open(container) {
    root = container; load();
    if (!cur() && B.tests.length) B.cur = B.tests[0].id;
    draw();
  }
  function draw() {
    root.innerHTML = "";
    root.appendChild(h("div", { class: "card cr-head" }, h("h1", { class: "page-title" }, "Bubble Sheets"),
      h("p", { class: "help", style: "margin:0" }, "Make an answer sheet, print it, then scan or photograph the filled sheets — they're marked for you. Saved only on this device.")));
    if (B.tests.length) root.appendChild(testBar());
    const t = cur();
    if (!t) { root.appendChild(newTestCard(true)); return; }
    tabsEl = h("div", { class: "pl-tabs bs-tabs", role: "tablist" }, TABS.map(([k, l]) => h("button", { type: "button", role: "tab", "data-tab": k, "aria-selected": view === k ? "true" : "false", onclick: () => { view = k; draw(); } }, l)));
    root.appendChild(tabsEl);
    body = h("div", { class: "bs-body" });
    root.appendChild(body);
    ({ key: drawKey, print: drawPrint, scan: drawScan, results: drawResults })[view](t);
  }
  function testBar() {
    const t = cur();
    const sel = h("select", { "aria-label": "Test", onchange: e => { if (e.target.value === "__new") { B.cur = null; draw(); return; } B.cur = e.target.value; save(); draw(); } },
      B.tests.map(x => h("option", { value: x.id, selected: t && x.id === t.id ? true : null }, `${x.name} (${x.n} q · ${x.scans.length} marked)`)),
      h("option", { value: "__new", selected: !t ? true : null }, "＋ New test…"));
    return h("div", { class: "card bs-bar" },
      h("label", { class: "bs-field" }, h("span", null, "Test"), sel),
      t ? h("button", { type: "button", class: "small-btn", onclick: () => { B.cur = null; draw(); } }, "＋ New test") : null,
      t ? h("button", { type: "button", class: "small-btn", onclick: () => { const c = JSON.parse(JSON.stringify(t)); c.id = uid(); c.name = t.name + " (copy)"; c.scans = []; c.created = today(); B.tests.unshift(c); B.cur = c.id; save(); draw(); } }, "Copy") : null,
      t ? h("button", { type: "button", class: "small-btn danger", onclick: () => { if (!confirm(`Delete "${t.name}" and its ${t.scans.length} marked sheet(s)?`)) return; B.tests = B.tests.filter(x => x !== t); B.cur = B.tests[0] ? B.tests[0].id : null; save(); draw(); } }, "Delete") : null);
  }
  function newTestCard(first) {
    const name = h("input", { type: "text", placeholder: "e.g. Chumash Quiz 4", value: "" });
    const n = h("input", { type: "number", min: "1", max: String(MAXQ), value: "20", inputmode: "numeric" });
    const set = h("select", null, Object.entries(SET_LABEL).map(([k, l]) => h("option", { value: k }, l)));
    const go = () => { const q = parseInt(n.value, 10); if (!(q >= 1 && q <= MAXQ)) { alert(`Number of questions: 1 to ${MAXQ}.`); return; } newTest(name.value.trim() || "Quiz", q, set.value); view = "key"; draw(); };
    return h("div", { class: "card bs-new" },
      h("h3", null, first && !B.tests.length ? "Make your first bubble sheet" : "New test"),
      h("div", { class: "bs-row" },
        h("label", { class: "bs-field" }, h("span", null, "Name"), name),
        h("label", { class: "bs-field bs-narrow" }, h("span", null, "Questions"), n),
        h("label", { class: "bs-field" }, h("span", null, "Choices"), set)),
      h("div", { class: "bs-row" }, h("button", { type: "button", class: "button", onclick: go }, "Make it"),
        B.tests.length ? h("button", { type: "button", class: "small-btn", onclick: () => { B.cur = B.tests[0].id; draw(); } }, "Cancel") : null));
  }

  /* ----- 1. answer key ----- */
  function drawKey(t) {
    const set = SETS[t.set];
    const setSel = h("select", { onchange: e => { if (t.scans.length && !confirm("Changing the choices changes how sheets are read. Sheets already marked keep their answers. Continue?")) { e.target.value = t.set; return; } t.set = e.target.value; t.key = t.key.map(k => k != null && k < SETS[t.set].length ? k : null); save(); draw(); } }, Object.entries(SET_LABEL).map(([k, l]) => h("option", { value: k, selected: k === t.set ? true : null }, l)));
    const nIn = h("input", { type: "number", min: "1", max: String(MAXQ), value: String(t.n), inputmode: "numeric", onchange: e => { const q = parseInt(e.target.value, 10); if (!(q >= 1 && q <= MAXQ)) { e.target.value = t.n; return; } t.n = q; t.key.length = Math.min(t.key.length, q); save(); draw(); } });
    const nameIn = h("input", { type: "text", value: t.name, onchange: e => { t.name = e.target.value.trim() || t.name; save(); draw(); } });
    const ptsIn = h("input", { type: "number", min: "0.5", step: "0.5", value: String(t.points), onchange: e => { const p = parseFloat(e.target.value); if (p > 0) { t.points = p; save(); } } });
    const typed = h("input", { type: "text", placeholder: t.set === "tf" ? "e.g. TFFT…" : t.multiOK ? "e.g. AB(CD)C — (CD) = C or D" : "e.g. ABDC CADB…", value: Array.from({ length: t.n }, (_, i) => { const k = keySet(t, i); return !k.length ? "-" : k.length > 1 ? "(" + k.map(j => set[j]).join("") + ")" : set[k[0]]; }).join("").replace(/-+$/, ""), "aria-label": "Type the answer key" });
    const applyTyped = () => {
      // one letter per question; letters in ( ) or [ ] are several right answers for one question
      const toks = typed.value.toUpperCase().replace(/[\s,.;]/g, "").match(/\([^)]*\)?|\[[^\]]*\]?|./g) || [];
      let multi = false;
      for (let i = 0; i < t.n; i++) {
        const tk = toks[i];
        if (tk == null) { t.key[i] = null; continue; }
        const js = [...new Set(tk.replace(/[()[\]]/g, "").split("").map(c => set.indexOf(c)).filter(j => j >= 0))].sort((a, b) => a - b);
        t.key[i] = !js.length ? null : js.length === 1 ? js[0] : (multi = true, js);
      }
      if (multi) t.multiOK = true;
      save(); draw();
    };
    typed.addEventListener("keydown", e => { if (e.key === "Enter") applyTyped(); });
    const filledN = t.key.filter((k, i) => i < t.n && k != null).length;
    // tap a letter: with "more than one right answer" on, each tap adds or removes that letter
    const tapKey = (i, j) => {
      const k = keySet(t, i);
      if (!t.multiOK) t.key[i] = k.length === 1 && k[0] === j ? null : j;
      else { const n = k.includes(j) ? k.filter(x => x !== j) : k.concat(j).sort((a, b) => a - b); t.key[i] = !n.length ? null : n.length === 1 ? n[0] : n; }
      save(); draw();
    };
    const grid = h("div", { class: "bs-keygrid" }, Array.from({ length: t.n }, (_, i) => h("div", { class: "bs-keyq" + (!keySet(t, i).length ? " empty" : "") + (keySet(t, i).length > 1 ? " multi" : "") },
      h("b", null, i + 1),
      set.map((l, j) => h("button", { type: "button", class: "bs-bub", "aria-pressed": keySet(t, i).includes(j) ? "true" : "false", "aria-label": `Question ${i + 1}: ${l}`, onclick: () => tapKey(i, j) }, l)))));
    const multiN = Array.from({ length: t.n }, (_, i) => i).filter(i => keySet(t, i).length > 1).length;
    const multiBox = h("input", { type: "checkbox", onchange: e => {
      if (!e.target.checked && multiN && !confirm(`${multiN} question${multiN === 1 ? " has" : "s have"} more than one right answer. Keep only the first letter of each?`)) { e.target.checked = true; return; }
      t.multiOK = e.target.checked;
      if (!t.multiOK) t.key = t.key.map(k => Array.isArray(k) ? k[0] : k);
      save(); draw();
    } }); multiBox.checked = !!t.multiOK;
    const ruleSel = h("select", { "aria-label": "When a question has more than one right answer", onchange: e => { t.multiRule = e.target.value; save(); } },
      h("option", { value: "any", selected: t.multiRule !== "all" ? true : null }, "Any one of them counts (fill one bubble)"),
      h("option", { value: "all", selected: t.multiRule === "all" ? true : null }, "Must fill all of them (choose all that apply)"));
    const keyScan = h("input", { type: "file", accept: "image/*,application/pdf", hidden: true, onchange: async e => {
      const f = e.target.files[0]; e.target.value = ""; if (!f) return;
      try {
        const pg = (await pagesOf(f))[0], r = analyze(pg.canvas, t);
        if (!r.ok) { alert(r.error); return; }
        const got = r.answers.filter(a => typeof a === "number" || (Array.isArray(a) && a.length)).length;
        if (!confirm(`Read ${got} of ${t.n} answers from the sheet${r.unsure.length ? ` (${r.unsure.length} unclear — check them)` : ""}. Use it as the answer key?`)) return;
        t.key = r.answers.map(a => typeof a === "number" ? a : Array.isArray(a) && a.length ? (a.length > 1 ? (t.multiOK = true, a.slice()) : a[0]) : null); save(); draw();
      } catch (err) { alert("Couldn't read that file: " + err.message); }
    } });
    body.appendChild(h("div", { class: "card" },
      h("div", { class: "bs-row" },
        h("label", { class: "bs-field" }, h("span", null, "Name"), nameIn),
        h("label", { class: "bs-field bs-narrow" }, h("span", null, "Questions"), nIn),
        h("label", { class: "bs-field" }, h("span", null, "Choices"), setSel),
        h("label", { class: "bs-field bs-narrow" }, h("span", null, "Points each"), ptsIn)),
      h("div", { class: "bs-row bs-multirow" },
        h("label", { class: "check-line bs-check" }, multiBox, h("span", null, "Some questions have more than one right answer")),
        t.multiOK ? h("label", { class: "bs-field" }, h("span", null, "When more than one is right"), ruleSel) : null),
      h("p", { class: "bs-help" }, t.multiOK
        ? `Tap every right answer for each question — tap again to remove one (${filledN} of ${t.n} done${multiN ? `, ${multiN} with more than one` : ""}). A question with no answer isn't counted.`
        : `Tap the right answer for each question (${filledN} of ${t.n} done). A question with no answer isn't counted.`),
      h("div", { class: "bs-row" },
        h("label", { class: "bs-field bs-grow" }, h("span", null, t.multiOK ? "Or type the whole key, then press Enter (- skips one; (BD) means B and D are both right)" : "Or type the whole key, then press Enter (use - to skip one)"), typed),
        h("button", { type: "button", class: "small-btn", onclick: applyTyped }, "Use typed key"),
        h("button", { type: "button", class: "small-btn", onclick: () => keyScan.click() }, "Read key from a filled sheet"), keyScan,
        filledN ? h("button", { type: "button", class: "small-btn danger", onclick: () => { if (confirm("Clear the whole answer key?")) { t.key = []; save(); draw(); } } }, "Clear key") : null),
      grid,
      h("div", { class: "bs-row bs-next" }, h("button", { type: "button", class: "button", onclick: () => { view = "print"; draw(); } }, "Next: print the sheets →"))));
  }

  /* ----- 2. print ----- */
  function drawPrint(t) {
    const names = classList();
    let mode = names.length ? "named" : "blank";
    const copies = h("input", { type: "number", min: "1", max: "200", value: String(Math.max(1, names.length || 25)), inputmode: "numeric" });
    const pickBox = h("div", { class: "bs-pick" }, names.map((n, i) => h("label", null, h("input", { type: "checkbox", checked: true, value: n }), ` ${i + 1}. ${listName(n)}`)));
    const modeRow = h("div", { class: "bs-seg", role: "group" },
      [["named", "One per student (name & number printed)"], ["blank", "Blank sheets"], ["key", "Answer key sheet"]].map(([k, l]) => h("button", { type: "button", "aria-pressed": mode === k ? "true" : "false", disabled: k === "named" && !names.length ? true : null, onclick: () => { mode = k; modeRow.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b.textContent === l ? "true" : "false")); opts(); preview(); } }, l)));
    const optsEl = h("div");
    function opts() {
      optsEl.innerHTML = "";
      if (mode === "named") optsEl.append(h("p", { class: "bs-help" }, "Each sheet has the student's name and number filled in, so it's matched to them automatically."),
        h("div", { class: "bs-row" }, h("button", { type: "button", class: "small-btn", onclick: () => pickBox.querySelectorAll("label:not(.ls-hide) input").forEach(c => c.checked = true) }, "All"), h("button", { type: "button", class: "small-btn", onclick: () => pickBox.querySelectorAll("label:not(.ls-hide) input").forEach(c => c.checked = false) }, "None"), names.length > 6 ? listSearch("bubbles-print", pickBox, "label") : null), pickBox);
      if (mode === "blank") optsEl.append(h("label", { class: "bs-field bs-narrow" }, h("span", null, "How many"), copies),
        h("p", { class: "bs-help" }, "Students fill in their student number (tens and ones) so the sheet is matched to them. ", names.length ? h("button", { type: "button", class: "small-btn", onclick: () => printList() }, "Print the class number list") : "Add your class list to use numbers."));
      if (mode === "key") optsEl.append(h("p", { class: "bs-help" }, "A sheet with the right answers filled in — to keep, or to hold over a sheet."));
    }
    const pv = h("div", { class: "bs-preview" });
    function preview() { pv.innerHTML = sheetSVG(t, mode === "named" && names[0] ? { student: names[0], number: 1 } : mode === "key" ? { answers: t.key, footer: `${t.name} · ANSWER KEY` } : {}); }
    function doPrint() {
      let svgs = [];
      if (mode === "named") {
        const chosen = [...pickBox.querySelectorAll("input:checked")].map(c => c.value);
        if (!chosen.length) { alert("Choose at least one student."); return; }
        if (names.length > 99) { alert("Student numbers go up to 99."); return; }
        svgs = chosen.map(n => sheetSVG(t, { student: n, number: names.indexOf(n) + 1 }));
      } else if (mode === "blank") {
        const c = Math.max(1, Math.min(200, parseInt(copies.value, 10) || 1)), one = sheetSVG(t, {});
        svgs = Array.from({ length: c }, () => one);
      } else svgs = [sheetSVG(t, { answers: t.key, footer: `${t.name} · ANSWER KEY` })];
      if (mode !== "key" && names.length) { t.roster = names.slice(); save(); }      // numbers on these sheets → these names
      printPages(svgs, B.paper, t.name);
    }
    function printList() {
      const rows = names.map((n, i) => `<tr><td>${i + 1}</td><td>${esc(n)}</td></tr>`).join("");
      const f = document.createElement("iframe"); f.style.cssText = "position:fixed;width:0;height:0;border:0;visibility:hidden"; document.body.appendChild(f);
      f.contentDocument.write(`<!doctype html><meta charset="utf-8"><title>Student numbers</title><style>@page{size:letter;margin:.5in}body{font:14pt Helvetica,Arial,sans-serif;margin:0}h1{font-size:20pt}table{border-collapse:collapse;columns:2}td{padding:4px 14px;border-bottom:1px solid #ccc}td:first-child{font-weight:bold;text-align:right}</style><h1>Student numbers — ${esc(t.name)}</h1><table>${rows}</table>`);
      f.contentDocument.close(); t.roster = names.slice(); save();
      setTimeout(() => { f.contentWindow.print(); setTimeout(() => f.remove(), 60000); }, 200);
    }
    opts(); preview();
    body.appendChild(h("div", { class: "bs-printwrap" },
      h("div", { class: "card" },
                h("p", { class: "bs-label" }, "What to print"), modeRow, optsEl,
        h("p", { class: "bs-help" }, "Prints on Letter paper (8½ × 11). Print at 100% (actual size) if you can. Don't staple over the black corner squares."),
        h("div", { class: "bs-row" }, h("button", { type: "button", class: "button", onclick: doPrint }, "Print"), h("button", { type: "button", class: "small-btn", onclick: () => { view = "scan"; draw(); } }, "Next: scan →"))),
      h("div", { class: "card bs-pvcard" }, h("p", { class: "bs-label" }, "Preview"), pv)));
  }

  /* ----- 3. scan ----- */
  function drawScan(t) {
    const keyN = t.key.filter((k, i) => i < t.n && k != null).length;
    const log = h("div", { class: "bs-log", "aria-live": "polite" });
    const input = h("input", { type: "file", accept: "image/*,application/pdf", multiple: true, hidden: true, onchange: e => { run([...e.target.files]); e.target.value = ""; } });
    const cam = h("input", { type: "file", accept: "image/*", capture: "environment", hidden: true, onchange: e => { run([...e.target.files]); e.target.value = ""; } });
    const drop = h("div", { class: "bs-drop", tabindex: "0", role: "button", onclick: () => input.click(), onkeydown: e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); input.click(); } } },
      h("strong", null, "Drop scanned sheets here, or click to choose"), h("span", null, "Pictures (JPG, PNG) or a PDF from the copier — many pages at once is fine"));
    drop.addEventListener("dragover", e => { e.preventDefault(); drop.classList.add("over"); });
    drop.addEventListener("dragleave", () => drop.classList.remove("over"));
    drop.addEventListener("drop", e => { e.preventDefault(); drop.classList.remove("over"); run([...e.dataTransfer.files]); });
    async function run(files) {
      if (!files.length) return;
      let ok = 0, bad = 0;
      for (const f of files) {
        let pages;
        try { pages = await pagesOf(f); } catch (err) { log.prepend(h("div", { class: "bs-msg bad" }, `✗ ${f.name}: couldn't open it (${err.message}).`)); bad++; continue; }
        for (const pg of pages) {
          await new Promise(r => setTimeout(r, 0));
          const r = analyze(pg.canvas, t);
          if (!r.ok) { log.prepend(h("div", { class: "bs-msg bad" }, `✗ ${pg.label}: ${r.error}`)); bad++; continue; }
          const ros = roster(t), who = r.number && ros[r.number - 1] ? ros[r.number - 1] : "";
          const s = { id: uid(), student: who, number: r.number, answers: r.answers, unsure: r.unsure, idUnsure: r.idUnsure || !who, at: today(), from: pg.label };
          if (who) { const old = t.scans.findIndex(x => x.student === who); if (old >= 0) { delete pics[t.scans[old].id]; t.scans.splice(old, 1); } }
          t.scans.push(s);
          pics[s.id] = { url: pg.canvas.toDataURL("image/jpeg", 0.75), map: r.map, w: pg.canvas.width, h: pg.canvas.height };
          save(); ok++;
          const sc = score(t, s);
          log.prepend(h("div", { class: "bs-msg" + (s.unsure.length || s.idUnsure ? " warn" : "") },
            `✓ ${who || "Unknown student" + (r.number ? ` (#${r.number})` : "")} — ${sc.pct == null ? "no key yet" : `${sc.got}/${sc.total} (${sc.pct}%)`}`,
            s.unsure.length ? ` · ${s.unsure.length} to check` : "", !who ? " · choose who this is" : "",
            " ", h("button", { type: "button", class: "small-btn", onclick: () => review(t, s) }, "Look")));
        }
      }
      log.prepend(h("div", { class: "bs-msg sum" }, `Done: ${ok} sheet${ok === 1 ? "" : "s"} marked${bad ? `, ${bad} couldn't be read` : ""}.`));
    }
    body.appendChild(h("div", { class: "card" },
      !keyN ? h("p", { class: "bs-warn" }, "No answer key yet — sheets will be read now and marked once you add the key.") : null,
      drop, input, cam,
      h("div", { class: "bs-row" }, h("button", { type: "button", class: "small-btn", onclick: () => cam.click() }, "Take a photo"),
        h("button", { type: "button", class: "small-btn", onclick: () => { view = "results"; draw(); } }, `See results (${t.scans.length}) →`)),
      h("p", { class: "bs-help" }, "Tips: scan in black & white or grayscale, or take a photo straight on in good light with the whole sheet showing. Each student's newest sheet replaces an older one."),
      log));
  }

  /* ----- 4. results ----- */
  function drawResults(t) {
    if (!t.scans.length) { body.appendChild(h("div", { class: "card pl-empty" }, h("p", null, "No sheets marked yet."), h("button", { type: "button", class: "button", onclick: () => { view = "scan"; draw(); } }, "Scan sheets"))); return; }
    const rows = t.scans.map(s => ({ s, sc: score(t, s) })).sort((a, b) => (a.s.student ? listName(a.s.student) : "~").localeCompare(b.s.student ? listName(b.s.student) : "~"));
    const pcts = rows.map(r => r.sc.pct).filter(p => p != null);
    const avg = pcts.length ? Math.round(pcts.reduce((a, b) => a + b, 0) / pcts.length * 10) / 10 : null;
    const toCheck = rows.filter(r => r.s.unsure.length || r.s.idUnsure).length;
    body.appendChild(h("div", { class: "bs-stats" },
      [["Sheets", rows.length], ["Average", avg == null ? "—" : avg + "%"], ["Highest", pcts.length ? Math.max(...pcts) + "%" : "—"], ["Lowest", pcts.length ? Math.min(...pcts) + "%" : "—"], ["To check", toCheck]].map(([l, v]) => h("div", { class: "card bs-stat" }, h("b", null, String(v)), h("span", null, l)))));
    const tb = h("tbody", null, rows.map(({ s, sc }) => h("tr", { class: "bs-res-row" + (s.unsure.length || s.idUnsure ? " check" : "") },
      h("td", null, s.student ? listName(s.student) : h("em", null, "Unknown" + (s.number ? ` (#${s.number})` : ""))),
      h("td", { class: "num" }, sc.pct == null ? "—" : `${sc.got}/${sc.total}`),
      h("td", { class: "num" }, sc.pct == null ? "—" : sc.pct + "%"),
      h("td", null, [s.idUnsure ? "who?" : "", s.unsure.length ? `${s.unsure.length} to check` : ""].filter(Boolean).join(" · ") || "✓"),
      h("td", { class: "bs-act" }, h("button", { type: "button", class: "small-btn", onclick: () => review(t, s) }, "Review"),
        h("button", { type: "button", class: "small-btn danger", "aria-label": "Remove", onclick: () => { if (!confirm(`Remove ${s.student || "this sheet"}?`)) return; t.scans = t.scans.filter(x => x !== s); delete pics[s.id]; save(); draw(); } }, "✕")))));
    const table = h("table", { class: "bs-table" }, h("thead", null, h("tr", null, ["Student", "Score", "%", "Check", ""].map(x => h("th", null, x)))), tb);
    const scroll = h("div", { class: "bs-scroll" }, table);
    const card = h("div", { class: "card" }, h("div", { class: "bs-row" },
      h("button", { type: "button", class: "button", onclick: () => toGradebook(t) }, "Send to Gradebook"),
      h("button", { type: "button", class: "small-btn", onclick: () => csv(t) }, "⬇ Download (Excel / CSV)"),
      h("button", { type: "button", class: "small-btn", onclick: () => printResults(t) }, "Print results"),
      h("button", { type: "button", class: "small-btn", onclick: () => { view = "scan"; draw(); } }, "Scan more")), scroll);
    body.appendChild(card);
    if (typeof listSearch === "function" && rows.length > 6) { try { scroll.before(listSearch("bubbles", tb, "tr", { name: "td" })); } catch {} }
    // which questions were missed
    const keyQs = Array.from({ length: t.n }, (_, q) => q).filter(q => t.key[q] != null);
    if (keyQs.length) {
      const set = SETS[t.set];
      body.appendChild(h("div", { class: "card" }, h("h3", null, "Question by question"), h("p", { class: "bs-help" }, "How many got each one right, and the most common wrong answer."),
        h("div", { class: "bs-items" }, keyQs.map(q => {
          const got = t.scans.filter(s => isRight(t, q, s.answers[q])).length, pct = Math.round(got / t.scans.length * 100);
          const wrong = {}; t.scans.forEach(s => { const a = s.answers[q]; if (!isRight(t, q, a)) { const k = markTxt(t, a); wrong[k] = (wrong[k] || 0) + 1; } });
          const top = Object.entries(wrong).sort((a, b) => b[1] - a[1])[0];
          return h("div", { class: "bs-item" + (pct < 50 ? " low" : pct < 75 ? " mid" : "") },
            h("b", null, q + 1), h("span", { class: "bs-barw" }, h("span", { class: "bs-barf", style: { width: pct + "%" } })),
            h("span", { class: "bs-pct" }, pct + "%"), h("span", { class: "bs-wr" }, `key ${keyTxt(t, q)}` + (top ? ` · most wrong: ${top[0]} (${top[1]})` : "")));
        }))));
    }
  }
  function csv(t) {
    const set = SETS[t.set], head = ["Student", "Number", "Score", "Out of", "Percent"].concat(Array.from({ length: t.n }, (_, q) => "Q" + (q + 1)));
    const keyRow = ["ANSWER KEY", "", "", "", ""].concat(Array.from({ length: t.n }, (_, q) => keyTxt(t, q)));
    const lines = [head, keyRow].concat(t.scans.map(s => { const sc = score(t, s); return [s.student || "Unknown", s.number || "", sc.got, sc.total, sc.pct == null ? "" : sc.pct].concat(s.answers.map(a => a == null ? "" : markTxt(t, a))); }));
    const txt = "﻿" + lines.map(r => r.map(v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v).join(",")).join("\r\n");
    const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([txt], { type: "text/csv" })); a.download = `${t.name.replace(/[\\/:*?"<>|]/g, "")} results.csv`;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  function printResults(t) {
    const rows = t.scans.map(s => ({ s, sc: score(t, s) })).sort((a, b) => (a.s.student || "~").localeCompare(b.s.student || "~"));
    const set = SETS[t.set];
    const trs = rows.map(({ s, sc }) => `<tr><td>${esc(s.student || "Unknown")}</td><td>${sc.pct == null ? "—" : sc.got + "/" + sc.total}</td><td>${sc.pct == null ? "—" : sc.pct + "%"}</td><td class="w">${s.answers.map((a, q) => keySet(t, q).length && !isRight(t, q, a) ? `${q + 1}${markTxt(t, a) === "—" ? "(blank)" : ":" + markTxt(t, a)}` : "").filter(Boolean).join(", ")}</td></tr>`).join("");
    const f = document.createElement("iframe"); f.style.cssText = "position:fixed;width:0;height:0;border:0;visibility:hidden"; document.body.appendChild(f);
    f.contentDocument.write(`<!doctype html><meta charset="utf-8"><title>${esc(t.name)} results</title><style>@page{size:letter;margin:.5in}body{font:11pt Helvetica,Arial,sans-serif;margin:0}h1{font-size:17pt;margin:0 0 4px}p{color:#555;margin:0 0 12px}table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid #ccc;padding:5px 8px;text-align:left;vertical-align:top}th{border-bottom:2px solid #333}.w{font-size:9pt;color:#a33}</style><h1>${esc(t.name)}</h1><p>Answer key: ${Array.from({ length: t.n }, (_, q) => `${q + 1}${keySet(t, q).length ? keyTxt(t, q) : "–"}`).join(" ")}</p><table><thead><tr><th>Student</th><th>Score</th><th>%</th><th>Wrong answers</th></tr></thead><tbody>${trs}</tbody></table>`);
    f.contentDocument.close();
    setTimeout(() => { f.contentWindow.print(); setTimeout(() => f.remove(), 60000); }, 200);
  }
  // the Gradebook as saved — or, if it was never opened, its starting setup
  function gbData() {
    let G; try { G = JSON.parse(localStorage.getItem("teacher_gradebook_v1") || "null"); } catch { G = null; }
    if ((!G || !G.settings) && window.Gradebook && Gradebook._t) { try { G = JSON.parse(JSON.stringify(Gradebook._t.G())); } catch {} }
    return G && G.settings ? G : null;
  }
  function toGradebook(t) {
    const G = gbData();
    const cats = (G && G.settings && G.settings.cats) || [{ id: "tests", name: "Tests", max: 100, subjects: ["גמרא", "חומש", "משניות", "הלכה"] }];
    const usable = cats.filter(c => c.better !== "text" && c.max > 0);
    const ready = t.scans.filter(s => s.student && score(t, s).pct != null);
    if (!ready.length) { alert("No sheets with a student and a score yet."); return; }
    const dlg = h("div", { class: "bs-modal", role: "dialog", "aria-modal": "true", "aria-label": "Send to Gradebook" });
    const catSel = h("select", null, usable.map(c => h("option", { value: c.id, selected: c.id === "tests" ? true : null }, c.name)));
    const subjWrap = h("label", { class: "bs-field" }, h("span", null, "Subject"));
    const subjSel = h("select"); subjWrap.appendChild(subjSel);
    const date = h("input", { type: "date", value: today() });
    const note = h("p", { class: "bs-help" });
    function fill() {
      const c = usable.find(x => x.id === catSel.value), subs = c && c.subjects && c.subjects.length ? c.subjects : [];
      subjSel.innerHTML = ""; subs.forEach(s => subjSel.appendChild(h("option", { value: s }, s)));
      subjWrap.hidden = !subs.length;
      note.textContent = `${ready.length} score${ready.length === 1 ? "" : "s"} go in as ${c.max === 100 ? "a percent" : `out of ${c.max} (the percent × ${c.max / 100})`}.`;
    }
    catSel.addEventListener("change", fill); fill();
    const close = () => dlg.remove();
    function send() {
      const c = usable.find(x => x.id === catSel.value), sk = c.subjects && c.subjects.length ? subjSel.value : "_", d = date.value;
      if (!d) { alert("Choose a date."); return; }
      const S = gbData();
      if (!S) { alert("Open the Gradebook once first, then try again."); return; }
      S.grades = S.grades || {};
      const a = S.grades[c.id] || (S.grades[c.id] = {}), b = a[sk] || (a[sk] = {}), day = b[d] || (b[d] = {});
      const clash = ready.filter(s => day[s.student] != null && day[s.student] !== "").length;
      if (clash && !confirm(`${clash} student(s) already have a grade there on that day. Replace them?`)) return;
      const vals = {};
      ready.forEach(s => { const v = Math.round(score(t, s).pct / 100 * c.max * 10) / 10; day[s.student] = String(v); vals[s.student] = String(v); });
      try { localStorage.setItem("teacher_gradebook_v1", JSON.stringify(S)); } catch { alert("Couldn't save to the Gradebook."); return; }
      try { if (window.Gradebook && Gradebook._t) Object.entries(vals).forEach(([n, v]) => Gradebook._t.setV(c.id, sk, d, n, v)); } catch {}
      close(); if (typeof toast === "function") toast(`Sent ${ready.length} scores to the Gradebook (${c.name}).`); else alert(`Sent ${ready.length} scores to the Gradebook.`);
    }
    dlg.appendChild(h("div", { class: "bs-modal-box card" }, h("h3", null, "Send to Gradebook"),
      h("label", { class: "bs-field" }, h("span", null, "Category"), catSel), subjWrap, h("label", { class: "bs-field" }, h("span", null, "Date"), date), note,
      h("div", { class: "bs-row" }, h("button", { type: "button", class: "button", onclick: send }, "Send"), h("button", { type: "button", class: "small-btn", onclick: close }, "Cancel"))));
    dlg.addEventListener("click", e => { if (e.target === dlg) close(); });
    document.body.appendChild(dlg);
  }

  /* ----- review one sheet: picture with the marks, and fix anything ----- */
  function review(t, s) {
    const set = SETS[t.set], pic = pics[s.id], L = layout(t);
    const dlg = h("div", { class: "bs-modal", role: "dialog", "aria-modal": "true", "aria-label": "Review sheet" });
    const close = () => { dlg.remove(); document.removeEventListener("keydown", onKey); if (view === "results") draw(); };
    const onKey = e => { if (e.key === "Escape") close(); };
    document.addEventListener("keydown", onKey);
    const ros = roster(t), names = [...new Set(ros.concat(classList()))];
    const who = h("select", { onchange: e => { s.student = e.target.value; s.idUnsure = !s.student; save(); paint(); } }, h("option", { value: "" }, "— choose the student —"), names.map(n => h("option", { value: n, selected: n === s.student ? true : null }, listName(n))));
    const scoreEl = h("strong");
    const qs = h("div", { class: "bs-keygrid bs-revgrid" });
    const cv = pic ? h("canvas", { class: "bs-revpic", width: pic.w, height: pic.h }) : null;
    let img = null;
    if (pic) { img = new Image(); img.onload = paint; img.src = pic.url; }
    function paint() {
      const sc = score(t, s);
      scoreEl.textContent = sc.pct == null ? "No answer key yet" : `${sc.got} / ${sc.total} · ${sc.pct}%`;
      qs.innerHTML = "";
      for (let q = 0; q < t.n; q++) {
        const a = s.answers[q], k = keySet(t, q), keyed = k.length > 0, bad = keyed && !isRight(t, q, a), many = ansSet(a).length > 1 || a === "M";
        // tapping: with "fill all of them", each tap adds or removes a bubble; otherwise it picks that one
        const tap = j => {
          if (t.multiOK && t.multiRule === "all") { const m = ansSet(a).filter(x => x !== "M"), n = m.includes(j) ? m.filter(x => x !== j) : m.concat(j).sort((x, y) => x - y); s.answers[q] = !n.length ? null : n.length === 1 ? n[0] : n; }
          else s.answers[q] = !many && a === j ? null : j;
          s.unsure = s.unsure.filter(x => x !== q); save(); paint();
        };
        qs.appendChild(h("div", { class: "bs-keyq" + (s.unsure.includes(q) ? " unsure" : "") + (bad ? " wrong" : keyed ? " right" : "") },
          h("b", null, q + 1),
          set.map((l, j) => h("button", { type: "button", class: "bs-bub" + (k.includes(j) ? " key" : ""), "aria-pressed": hasMark(a, j) ? "true" : "false", title: k.includes(j) ? "Correct answer" : "", onclick: () => tap(j) }, l)),
          many ? h("span", { class: "bs-multi", title: "More than one bubble filled" }, "2+") : null));
      }
      if (cv && img && img.complete) {
        const x = cv.getContext("2d"); x.drawImage(img, 0, 0);
        x.lineWidth = Math.max(2, pic.w / 450);
        L.qs.forEach(q => {
          const a = s.answers[q.q], k = keySet(t, q.q), right = isRight(t, q.q, a);
          q.b.forEach((p, j) => {
            const mine = hasMark(a, j) || a === "M", isKey = k.includes(j);
            if (!mine && !isKey) return;
            const [u, v] = pic.map(p.x, p.y), [u2] = pic.map(p.x + L.r + 2.5, p.y), rad = Math.abs(u2 - u) || 10;
            if (isKey && !hasMark(a, j)) { x.strokeStyle = "#1f6feb"; x.setLineDash([4, 3]); x.beginPath(); x.arc(u, v, rad, 0, 7); x.stroke(); x.setLineDash([]); }
            if (hasMark(a, j)) { x.strokeStyle = !k.length ? "#888" : isKey && right ? "#1a7f37" : isKey && t.multiRule === "all" && k.length > 1 ? "#d29922" : "#cf222e"; x.beginPath(); x.arc(u, v, rad, 0, 7); x.stroke(); }
          });
          if (s.unsure.includes(q.q)) { const [u, v] = pic.map(q.lx - 18, q.y); x.fillStyle = "#d29922"; x.beginPath(); x.arc(u, v, Math.max(4, pic.w / 260), 0, 7); x.fill(); }
        });
      }
    }
    dlg.appendChild(h("div", { class: "bs-modal-box bs-review card" },
      h("div", { class: "bs-row bs-revhead" }, h("label", { class: "bs-field" }, h("span", null, "Student"), who), names.length > 6 ? selectSearch(who) : null, scoreEl, h("button", { type: "button", class: "small-btn", onclick: close }, "Done")),
      h("p", { class: "bs-help" }, "Tap a letter to change an answer. ", h("span", { class: "bs-legend ok" }, "green = right"), " ", h("span", { class: "bs-legend no" }, "red = wrong"), " ", h("span", { class: "bs-legend key" }, "blue = the right answer"), s.unsure.length ? h("span", { class: "bs-legend uns" }, ` ● ${s.unsure.length} unclear — please check`) : null),
      h("div", { class: "bs-revbody" }, cv ? h("div", { class: "bs-revpicw" }, cv) : h("p", { class: "bs-help" }, "(The picture is only kept until the page is closed — the answers are saved.)"), qs)));
    dlg.addEventListener("click", e => { if (e.target === dlg) close(); });
    document.body.appendChild(dlg);
    paint();
  }

  window.BubbleSheets = { open, _t: { analyze, sheetSVG, layout, score, pagesOf, load: () => { load(); return B; } } };
})();
