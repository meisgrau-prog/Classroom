/* ============================================================
   SEATING CHART (Teacher Tools)
   Build the room (rows, pairs, groups, U-shape…), drag desks around,
   then drag names into desks. Several charts can be saved.
   Saved only on this device: localStorage "teacher_seating_v1".
   ============================================================ */
(function () {
  const STORE = "teacher_seating_v1", STUDENTS = "classroom_students_v1";
  const RW = 1000, RH = 640, DW = 104, DH = 62, SNAP = 8;     // room and desk size (room units)
  const uid = () => Math.random().toString(36).slice(2, 9);
  const read = () => { try { const s = JSON.parse(localStorage.getItem(STORE) || "null"); if (s && Array.isArray(s.charts)) return s; } catch {} return null; };
  let S = null;
  function load() { S = read() || { charts: [], current: null }; if (!S.charts.length) { const c = newChart("My classroom"); preset(c, "rows"); S.charts.push(c); S.current = c.id; } }
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(S)); } catch {} };
  const chart = () => S.charts.find(c => c.id === S.current) || S.charts[0];
  function newChart(name) { return { id: uid(), name, desks: [], seats: {}, teacherDesk: { x: 440, y: 18 } }; }
  function students() { try { const s = JSON.parse(localStorage.getItem(STUDENTS) || "null"); return s && Array.isArray(s.names) ? s.names : []; } catch { return []; } }
  function absent() { try { const s = JSON.parse(localStorage.getItem(STUDENTS) || "null"); return s && Array.isArray(s.absent) ? s.absent : []; } catch { return []; } }
  const snap = v => Math.round(v / SNAP) * SNAP;
  const clampX = (x, w) => Math.max(0, Math.min(RW - (w || DW), x)), clampY = (y, hh) => Math.max(84, Math.min(RH - (hh || DH), y));

  /* ---------- layouts ---------- */
  // group sizes: n desks in groups of `size` as even as can be (13 in 4s → 4, 3, 3, 3)
  function evenSizes(n, size) { const g = Math.max(1, Math.ceil(n / size)), base = Math.floor(n / g), extra = n % g; return Array.from({ length: g }, (_, i) => base + (i < extra ? 1 : 0)); }
  function parseSizes(txt) { return String(txt || "").split(/[^0-9]+/).map(Number).filter(x => x > 0 && x <= 12); }
  // one group of s desks pushed together: two rows facing each other (1–2 desks: one row)
  function cluster(s) { const cols = s <= 2 ? s : Math.ceil(s / 2), rows = s <= 2 ? 1 : 2; return { w: cols * DW, h: rows * DH, spots: Array.from({ length: s }, (_, i) => ({ x: (i % cols) * DW, y: Math.floor(i / cols) * DH })) }; }
  function groupLayout(sizes, top) {
    const cl = sizes.map(cluster), lines = [[]]; let w = 0;
    cl.forEach(g => { const line = lines[lines.length - 1]; if (line.length && w + g.w + 40 * (line.length + 1) > RW - 40) { lines.push([g]); w = g.w; } else { line.push(g); w += g.w; } });
    const totalH = lines.reduce((a, l) => a + Math.max(...l.map(g => g.h)), 0), gy = Math.min(70, Math.max(18, (RH - top - 10 - totalH) / Math.max(1, lines.length))), out = [];
    let y = top;
    lines.forEach(l => {
      const sw = l.reduce((a, g) => a + g.w, 0), gx = (RW - sw) / (l.length + 1); let x = gx;
      l.forEach(g => { g.spots.forEach(p => out.push([x + p.x, y + p.y])); x += g.w + gx; });
      y += Math.max(...l.map(g => g.h)) + gy;
    });
    return out;
  }
  // long tables: `rows` rows of `perRow` tables, `seats` at each table, on one side (facing the front) or both sides.
  // Seats shrink to fit the room when needed.
  function tableLayout(rows, perRow, seats, both, top) {
    const cols = both ? Math.ceil(seats / 2) : seats, depth = both && seats > 1 ? 2 : 1;
    const gapMin = 28, availW = RW - 40, availH = RH - top - 12;
    const w = Math.max(40, Math.min(DW, (availW - gapMin * (perRow + 1)) / (perRow * cols)));
    const hh = Math.max(34, Math.min(DH, (availH - 14 * (rows - 1)) / (rows * depth)));
    const tw = cols * w, th = depth * hh;
    const gx = (RW - perRow * tw) / (perRow + 1), gy = rows > 1 ? Math.min(56, (availH - rows * th) / (rows - 0.4)) : 0;
    const out = [];
    for (let r = 0; r < rows; r++) for (let t = 0; t < perRow; t++) {
      const x0 = gx + t * (tw + gx), y0 = top + r * (th + gy);
      for (let s = 0; s < seats; s++) { const side = both ? Math.floor(s / cols) : 0, k = both ? s % cols : s; out.push({ x: x0 + k * w, y: y0 + side * hh, w, h: hh, table: r * perRow + t + 1 }); }
    }
    return out;
  }
  // desks in a grid: `cols` blocks per row, each block `per` desks side by side (1 = single desks, 2 = pairs); desks shrink to fit
  function gridLayout(n, cols, per, top) {
    const blocks = Math.ceil(n / per), rows = Math.ceil(blocks / cols);
    const availW = RW - 40, availH = RH - top - 10;
    const w = Math.max(40, Math.min(DW, (availW - 16 * (cols + 1)) / (cols * per))), hh = Math.max(30, Math.min(DH, (availH - 10 * (rows - 1)) / rows));
    const bw = per * w, gx = (RW - cols * bw) / (cols + 1), gy = rows > 1 ? Math.max(6, Math.min(per > 1 ? 44 : 40, (availH - rows * hh) / (rows - 0.5))) : 0;
    const out = [];
    for (let i = 0; i < n; i++) { const b = Math.floor(i / per), r = Math.floor(b / cols), k = b % cols; out.push({ x: gx + k * (bw + gx) + (i % per) * w, y: top + r * (hh + gy), w, h: hh }); }
    return out;
  }
  const autoCols = (n, per) => per === 1 ? Math.min(7, Math.max(3, Math.ceil(Math.sqrt(n * 1.6)))) : Math.min(4, Math.max(2, Math.ceil(Math.sqrt(Math.ceil(n / 2) * 1.4))));
  // U-shape: desks down the left side, across the back, and up the right side, open toward the board
  function uLayout(n, top) {
    const back = Math.max(1, Math.min(n, Math.round(n * 0.36))), left = Math.ceil((n - back) / 2), right = n - back - left;
    const availH = RH - top - 20, side = Math.max(left, right, 1);
    const w = Math.max(40, Math.min(DW, (RW - 2 * DW - 120) / Math.max(1, back))), hh = Math.max(30, Math.min(DH, (availH - DH - 12) / side - 8));
    const by = RH - DH - 16, bx = (RW - back * w) / 2, out = [];
    const sideY = k => top + k * (hh + Math.min(18, Math.max(4, (by - top - side * hh) / side)));
    for (let k = 0; k < left; k++) out.push({ x: 30, y: sideY(k), w: DW, h: hh });
    for (let k = 0; k < back; k++) out.push({ x: bx + k * w, y: by, w, h: DH });
    for (let k = right - 1; k >= 0; k--) out.push({ x: RW - DW - 30, y: sideY(k), w: DW, h: hh });
    return out;
  }
  function preset(c, kind, n, sizes, opt) {
    n = n || Math.max(students().length, 12); opt = opt || {};
    const desks = [], add = (x, y, rot) => desks.push({ id: uid(), x: snap(clampX(x)), y: snap(clampY(y)), rot: rot || 0 });
    const addP = p => { const r1 = v => Math.round(v * 10) / 10, d = { id: uid(), x: r1(clampX(p.x, p.w)), y: r1(clampY(p.y, p.h)), rot: 0 }; if (p.w < DW) d.w = r1(p.w); if (p.h < DH) d.h = r1(p.h); desks.push(d); };
    const top = 110;
    if (kind === "rows") gridLayout(n, Math.min(n, +opt.perRow || autoCols(n, 1)), 1, top).forEach(addP);
    else if (kind === "pairs") gridLayout(n, Math.min(Math.ceil(n / 2), +opt.perRow || autoCols(n, 2)), 2, top).forEach(addP);
    else if (kind === "ushape") uLayout(n, top).forEach(addP);
    else if (kind === "groups") {
      groupLayout(sizes && sizes.length ? sizes : evenSizes(n, 4), top).forEach(([x, y]) => add(x, y));
    } else if (kind === "tables") {
      const t = sizes;     // { rows, perRow, seats, both }
      tableLayout(t.rows, t.perRow, t.seats, t.both, top).forEach(p => {
        const r1 = v => Math.round(v * 10) / 10, d = { id: uid(), x: r1(clampX(p.x, p.w)), y: r1(clampY(p.y, p.h)), rot: 0, table: p.table };
        if (p.w < DW) d.w = Math.round(p.w * 10) / 10; if (p.h < DH) d.h = Math.round(p.h * 10) / 10;
        desks.push(d);
      });
    }
    c.desks = desks;
    const names = Object.values(c.seats); c.seats = {};
    names.forEach((nm, i) => { if (desks[i]) c.seats[desks[i].id] = nm; });
  }

  /* ---------- DOM ---------- */
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    if (attrs) Object.entries(attrs).forEach(([k, v]) => {
      if (v == null || v === false) return;
      if (k === "class") e.className = v; else if (k === "html") e.innerHTML = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (k === "style" && typeof v === "object") Object.entries(v).forEach(([p, x]) => e.style[p] = x);
      else e.setAttribute(k, v === true ? "" : v);
    });
    kids.flat(Infinity).forEach(k => { if (k != null && k !== false) e.appendChild(typeof k === "string" || typeof k === "number" ? document.createTextNode(String(k)) : k); });
    return e;
  }
  const short = n => { const p = n.split(/\s+/); return p.length > 1 ? p[0] + " " + p[p.length - 1][0] + "." : n; };

  let root, mode = "seat", selDesk = null, pickName = null, roomEl, sideEl, msgEl;

  function open(container) { root = container; load(); draw(); }

  function draw() {
    const c = chart(); root.innerHTML = "";
    root.appendChild(h("div", { class: "card cr-head" }, h("h1", { class: "page-title" }, "Seating Chart"),
      h("p", { class: "help", style: { margin: 0 } }, "Choose how the room is set up (desks or tables), then drag names into desks. Saved only on this device.")));
    // one tab per saved chart — click to switch; double-click to rename
    const go = id => { if (id === S.current) return; S.current = id; save(); selDesk = null; pickName = null; draw(); };
    const addChart = () => { const n = prompt("Name for the new chart (e.g. “Gemara groups” or “Test seating”):", "Chart " + (S.charts.length + 1)); if (!n) return; const x = newChart(n.trim() || "New chart"); preset(x, "rows"); S.charts.push(x); S.current = x.id; save(); draw(); };
    const saveCopy = () => { const n = prompt("Save this chart as a new chart named:", c.name + " (copy)"); if (!n) return; const x = JSON.parse(JSON.stringify(c)); x.id = uid(); x.name = n.trim() || c.name + " (copy)"; const map = {}; x.desks.forEach(d => { const o = d.id; d.id = uid(); map[o] = d.id; }); x.seats = Object.fromEntries(Object.entries(c.seats).map(([k, v]) => [map[k], v])); S.charts.push(x); S.current = x.id; save(); draw(); };
    const moveTab = d => { const i = S.charts.indexOf(c), j = i + d; if (j < 0 || j >= S.charts.length) return; [S.charts[i], S.charts[j]] = [S.charts[j], S.charts[i]]; save(); draw(); };
    root.appendChild(h("nav", { class: "sc-tabs", role: "tablist", "aria-label": "Seating charts" },
      S.charts.map(x => { const n = Object.keys(x.seats).length; return h("button", { type: "button", role: "tab", class: "sc-tab", "aria-selected": x.id === c.id ? "true" : "false", title: x.id === c.id ? "Double-click to rename" : "Open this chart", onclick: () => go(x.id), ondblclick: () => { const v = prompt("Rename this chart:", x.name); if (v && v.trim()) { x.name = v.trim(); save(); draw(); } } },
        h("span", { class: "sc-tab-name" }, x.name), h("small", null, `${n} seated · ${x.desks.length} desks`)); }),
      h("button", { type: "button", class: "sc-tab sc-tab-add", onclick: addChart, title: "Make another seating chart" }, "+ New chart")));
    root.appendChild(h("div", { class: "card sc-bar" },
      h("div", { class: "sc-charts" }, h("strong", { class: "sc-cur" }, c.name), h("span", { class: "sc-saved" }, "✓ Saved"),
        h("button", { type: "button", class: "small-btn", onclick: saveCopy, title: "Keep this chart as it is and save a copy you can change" }, "💾 Save as a new chart"),
        S.charts.length > 1 ? [h("button", { type: "button", class: "small-btn", "aria-label": "Move tab left", disabled: S.charts[0] === c ? true : null, onclick: () => moveTab(-1) }, "‹"),
          h("button", { type: "button", class: "small-btn", "aria-label": "Move tab right", disabled: S.charts[S.charts.length - 1] === c ? true : null, onclick: () => moveTab(1) }, "›")] : null,
        h("button", { type: "button", class: "small-btn", onclick: () => { const n = prompt("Rename this chart:", c.name); if (n) { c.name = n.trim() || c.name; save(); draw(); } } }, "Rename"),
        S.charts.length > 1 ? h("button", { type: "button", class: "small-btn danger", onclick: () => { if (!confirm(`Delete the chart “${c.name}”?`)) return; S.charts = S.charts.filter(x => x !== c); S.current = S.charts[0].id; save(); draw(); } }, "Delete") : null),
      h("div", { class: "pl-seg sc-mode" },
        h("button", { type: "button", class: "pl-seg-btn", "aria-pressed": mode === "seat" ? "true" : "false", onclick: () => { mode = "seat"; selDesk = null; draw(); } }, "👤 Names into desks"),
        h("button", { type: "button", class: "pl-seg-btn", "aria-pressed": mode === "layout" ? "true" : "false", onclick: () => { mode = "layout"; pickName = null; draw(); } }, "🪑 Set up desks / tables"))));
    // tools for the mode
    const tools = h("div", { class: "card sc-tools" });
    if (mode === "layout") { layoutTools(c, tools);
    } else {
      tools.append(
        h("button", { type: "button", class: "small-btn", onclick: () => { fill(c, true); } }, "🔀 Shuffle names into desks"),
        h("button", { type: "button", class: "small-btn", onclick: () => { fill(c, false); } }, "A–Z into desks"),
        h("button", { type: "button", class: "small-btn", onclick: () => { fill(c, true, true); } }, "Fill the empty desks"),
        h("button", { type: "button", class: "small-btn danger", onclick: () => { if (Object.keys(c.seats).length && confirm("Take every name out of the desks?")) { c.seats = {}; save(); draw(); } } }, "Clear all desks"),
        h("span", { class: "sc-sep" }),
        h("button", { type: "button", class: "small-btn sc-fs-btn", onclick: () => fullscreen() }, isFull() ? "✕ Exit full screen" : "⛶ Full screen"),
        h("button", { type: "button", class: "small-btn", onclick: () => print(c) }, "🖨 Print"),
        h("button", { type: "button", class: "small-btn", onclick: () => excel(c) }, "⬇ Excel"));
    }
    root.appendChild(tools);
    // room + student list
    roomEl = h("div", { class: "sc-room" + (mode === "layout" ? " layout" : ""), role: "application", "aria-label": "Classroom" });
    roomEl.appendChild(h("div", { class: "sc-front" }, "Front of the room · Board"));
    roomEl.appendChild(h("button", { type: "button", class: "sc-fs-exit", onclick: () => exitFull() }, "✕ Exit full screen"));
    const td = c.teacherDesk || (c.teacherDesk = { x: 440, y: 18 });
    const tdEl = h("div", { class: "sc-tdesk", style: { left: pctX(td.x), top: pctY(td.y + 40) } }, "Teacher's desk");
    if (mode === "layout") dragThing(tdEl, (x, y) => { td.x = snap(Math.max(0, Math.min(RW - 120, x))); td.y = snap(Math.max(0, Math.min(RH - 40, y - 40))); tdEl.style.left = pctX(td.x); tdEl.style.top = pctY(td.y + 40); }, () => save());
    roomEl.appendChild(tdEl);
    const away = absent();
    c.desks.forEach((d, i) => {
      const who = c.seats[d.id];
      const el = h("div", { class: "sc-desk" + (d.w && d.w < 80 ? " narrow" : "") + (d.table ? " in-table" : "") + (d.id === selDesk ? " sel" : "") + (who ? " full" : "") + (who && away.includes(who) ? " away" : "") + (pickName ? " target" : ""), "data-desk": d.id,
        style: Object.assign({ left: pctX(d.x), top: pctY(d.y), transform: `rotate(${d.rot || 0}deg)` }, d.w ? { width: (d.w / RW * 100) + "%" } : null, d.h ? { height: (d.h / RH * 100) + "%" } : null),
        title: (who || "Empty desk") + (d.table ? ` · table ${d.table}` : "") },
        h("span", { class: "sc-num" }, String(i + 1)),
        who ? h("span", { class: "sc-name", "data-name": who, style: { transform: `rotate(${-(d.rot || 0)}deg)` } }, short(who)) : h("span", { class: "sc-empty" }, mode === "seat" ? "empty" : ""));
      if (mode === "layout") {
        dragThing(el, (x, y) => { d.x = snap(clampX(x, d.w)); d.y = snap(clampY(y, d.h)); el.style.left = pctX(d.x); el.style.top = pctY(d.y); }, moved => { if (!moved) { selDesk = d.id === selDesk ? null : d.id; } save(); draw(); }, d);
      } else {
        el.addEventListener("click", () => { if (pickName) { seat(c, pickName, d.id); pickName = null; save(); draw(); } });
        const nm = el.querySelector(".sc-name");
        if (nm) dragName(nm, who, d.id);
      }
      roomEl.appendChild(el);
    });
    // unseated students
    const seated = new Set(Object.values(c.seats));
    const left = students().filter(n => !seated.has(n));
    sideEl = h("div", { class: "sc-side", "data-drop": "side" },
      h("h3", null, mode === "seat" ? `Names not in a desk yet (${left.length})` : "Names"),
      mode === "seat" ? h("p", { class: "help" }, "Drag a name into a desk — or click a name, then click a desk. Drag a name back here to take it out of its desk.") : h("p", { class: "help" }, "Switch to “Names into desks” to place them."),
      left.length > 6 ? listSearch("seating", () => sideEl, ".sc-chip", { cls: "sc-search" }) : null,
      h("div", { class: "sc-list" }, left.map(n => {
        const chip = h("span", { class: "sc-chip" + (pickName === n ? " picked" : "") + (away.includes(n) ? " away" : ""), tabindex: "0", "data-name": n }, n);
        if (mode === "seat") { dragName(chip, n, null); chip.addEventListener("keydown", e => { if (e.key === "Enter") { pickName = pickName === n ? null : n; draw(); } }); }
        return chip;
      }), !left.length && students().length ? h("p", { class: "th-none" }, "Everyone has a seat. ✓") : null, !students().length ? h("p", { class: "th-none" }, "Add your class list first (Classroom Tools → Students).") : null));
    msgEl = h("p", { class: "help sc-msg" }, `${c.desks.length} desks · ${Object.keys(c.seats).length} seated` + (c.desks.length < students().length ? ` · ${students().length - c.desks.length} more desk${students().length - c.desks.length === 1 ? "" : "s"} needed` : ""));
    root.appendChild(h("div", { class: "sc-wrap" }, h("div", { class: "sc-room-col" }, roomEl, msgEl), sideEl));
    if (mode === "layout") document.onkeydown = e => {
      if (!selDesk || !root.isConnected || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
      const d = c.desks.find(x => x.id === selDesk); if (!d) return;
      const step = e.shiftKey ? 40 : SNAP;
      if (e.key === "ArrowLeft") d.x = clampX(d.x - step, d.w); else if (e.key === "ArrowRight") d.x = clampX(d.x + step, d.w);
      else if (e.key === "ArrowUp") d.y = clampY(d.y - step, d.h); else if (e.key === "ArrowDown") d.y = clampY(d.y + step, d.h);
      else if (e.key === "Delete" || e.key === "Backspace") { removeDesk(c); return; } else if (e.key === "r" || e.key === "R") { rotate(c, 90); return; } else return;
      e.preventDefault(); save(); draw();
    }; else document.onkeydown = null;
  }
  const pctX = x => (x / RW * 100) + "%", pctY = y => (y / RH * 100) + "%";
  function rotate(c, by) { const d = c.desks.find(x => x.id === selDesk); if (!d) return; d.rot = ((d.rot || 0) + by) % 360; save(); draw(); }
  function removeDesk(c) { const d = c.desks.find(x => x.id === selDesk); if (!d) return; if (c.seats[d.id] && !confirm(`${c.seats[d.id]} sits here. Delete the desk anyway?`)) return; c.desks = c.desks.filter(x => x !== d); delete c.seats[d.id]; selDesk = null; save(); draw(); }
  function seat(c, name, deskId) {
    const from = Object.keys(c.seats).find(k => c.seats[k] === name);
    const there = deskId ? c.seats[deskId] : null;
    if (from) delete c.seats[from];
    if (deskId) { c.seats[deskId] = name; if (there && there !== name) { if (from) c.seats[from] = there; } }   // swap when moving desk to desk
  }
  function fill(c, shuffle, emptyOnly) {
    const names = students(), seated = new Set(Object.values(c.seats));
    let list = emptyOnly ? names.filter(n => !seated.has(n)) : names.slice();
    if (shuffle) for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    else list.sort((a, b) => a.localeCompare(b));
    if (!emptyOnly) c.seats = {};
    const free = c.desks.filter(d => !c.seats[d.id]);
    list.forEach((n, i) => { if (free[i]) c.seats[free[i].id] = n; });
    save(); draw();
  }

  /* ---------- dragging (mouse, pen and touch) ---------- */
  function toRoom(e) { const r = roomEl.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * RW, (e.clientY - r.top) / r.height * RH]; }
  function dragThing(el, onMove, onEnd, d) {
    el.addEventListener("pointerdown", e => {
      if (e.button > 0) return; e.preventDefault();
      const [sx, sy] = toRoom(e), ox = d ? d.x : parseFloat(el.style.left) / 100 * RW, oy = d ? d.y : parseFloat(el.style.top) / 100 * RH;
      let moved = false; el.setPointerCapture(e.pointerId); el.classList.add("dragging");
      const mv = ev => { const [x, y] = toRoom(ev); if (Math.abs(x - sx) + Math.abs(y - sy) > 4) moved = true; if (moved) onMove(ox + x - sx, oy + y - sy); };
      const up = () => { el.classList.remove("dragging"); el.removeEventListener("pointermove", mv); el.removeEventListener("pointerup", up); el.removeEventListener("pointercancel", up); onEnd && onEnd(moved); };
      el.addEventListener("pointermove", mv); el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
    });
  }
  function dragName(el, name, fromDesk) {
    el.addEventListener("pointerdown", e => {
      if (e.button > 0) return; e.preventDefault(); e.stopPropagation();
      const ghost = h("div", { class: "sc-ghost" }, short(name)); document.body.appendChild(ghost);
      const place = ev => { ghost.style.left = ev.clientX + "px"; ghost.style.top = ev.clientY + "px"; };
      place(e); let moved = false, sx = e.clientX, sy = e.clientY, over = null;
      const mv = ev => {
        if (Math.abs(ev.clientX - sx) + Math.abs(ev.clientY - sy) > 5) moved = true; place(ev);
        ghost.style.display = "none"; const t = document.elementFromPoint(ev.clientX, ev.clientY); ghost.style.display = "";
        const target = t && (t.closest("[data-desk]") || t.closest("[data-drop=side]"));
        if (over !== target) { if (over) over.classList.remove("over"); over = target; if (over) over.classList.add("over"); }
      };
      const up = ev => {
        document.removeEventListener("pointermove", mv); document.removeEventListener("pointerup", up); ghost.remove(); if (over) over.classList.remove("over");
        const c = chart();
        if (!moved) { pickName = pickName === name ? null : name; draw(); return; }          // a click: pick, then click a desk
        if (over && over.dataset.desk) { seat(c, name, over.dataset.desk); save(); draw(); }
        else if (over && over.dataset.drop === "side" && fromDesk) { delete c.seats[fromDesk]; save(); draw(); }
      };
      document.addEventListener("pointermove", mv); document.addEventListener("pointerup", up);
    });
  }

  // full screen: the room fills the screen; "Exit full screen" (or Esc) brings it back.
  // Where the browser can't do real full screen (iPhone), the room covers the page instead.
  const isFull = () => !!(document.fullscreenElement || document.querySelector(".sc-room.sc-fakefs"));
  function fullscreen() {
    if (isFull()) { exitFull(); return; }
    const el = roomEl, fake = () => { el.classList.add("sc-fakefs"); document.body.classList.add("sc-fs-on"); syncFull(); };
    if (el.requestFullscreen) el.requestFullscreen().then(syncFull).catch(fake); else fake();
  }
  function exitFull() {
    document.querySelectorAll(".sc-room.sc-fakefs").forEach(r => r.classList.remove("sc-fakefs")); document.body.classList.remove("sc-fs-on");
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    syncFull();
  }
  function syncFull() { document.querySelectorAll(".sc-fs-btn").forEach(b => { b.textContent = isFull() ? "✕ Exit full screen" : "⛶ Full screen"; }); }
  document.addEventListener("fullscreenchange", syncFull);
  document.addEventListener("keydown", e => { if (e.key === "Escape" && document.querySelector(".sc-room.sc-fakefs")) exitFull(); });
  function print(c) {
    let area = document.getElementById("tp-print"); if (!area) { area = h("div", { id: "tp-print" }); document.body.appendChild(area); }
    const room = roomEl.cloneNode(true); room.classList.add("sc-print-room"); room.classList.remove("layout");
    area.innerHTML = ""; area.appendChild(h("article", { class: "tp-page sc-print" }, h("h1", { class: "sc-print-title" }, c.name), h("p", { class: "sc-print-sub" }, new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })), room));
    document.body.classList.add("tp-printing", "sc-printing");
    const done = () => { document.body.classList.remove("tp-printing", "sc-printing"); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done); setTimeout(() => window.print(), 50);
  }

  /* ---------- 1. what kind of seating  2. how many  3. build — then fine-tune single desks ---------- */
  const KINDS = [
    ["rows", "🪑 Single desks in rows", "Each student has their own desk, in straight rows"],
    ["pairs", "👥 Desks in pairs", "Two desks side by side, in rows"],
    ["groups", "🔲 Desks pushed together in groups", "Groups of desks facing each other (2, 3, 4, 5, 6 or 8 — or mixed)"],
    ["tables", "🟫 Long tables", "Rows of tables with several seats at each table"],
    ["ushape", "⊔ U-shape (horseshoe)", "Desks around the sides and back, open toward the board"]
  ];
  function layoutTools(c, tools) {
    const L = c.layout = Object.assign({ kind: "rows", n: Math.max(students().length, 12), perRow: "", pairsPerRow: "", gSize: "4", gMixed: "", rows: 3, tablesPerRow: 2, seats: 4, both: false }, c.layout || {});
    const keep = () => save();
    const opts = (list, val) => list.map(([v, l]) => h("option", { value: String(v), selected: String(val) === String(v) ? true : null }, l));
    const range = (a, b, f) => Array.from({ length: b - a + 1 }, (_, i) => [a + i, f ? f(a + i) : String(a + i)]);
    const field = (label, el) => h("label", { class: "sc-f" }, h("span", null, label), el);
    const sel = (list, key, label) => h("select", { class: "pl-select", "aria-label": label, onchange: e => { L[key] = e.target.value; keep(); refresh(); } }, opts(list, L[key]));
    const count = h("input", { type: "number", class: "cr-num", min: "1", max: "60", value: String(L.n), "aria-label": "How many desks", oninput: e => { const v = Math.round(+e.target.value); if (v >= 1 && v <= 60) { L.n = v; keep(); note(); } } });
    const mixed = h("input", { type: "text", class: "pl-dt sc-mixed", value: L.gMixed, placeholder: "e.g. 4, 4, 3, 5", "aria-label": "Group sizes", oninput: e => { L.gMixed = e.target.value; keep(); note(); } });
    const info = h("p", { class: "sc-sum" });
    const sizesNow = () => L.gSize === "mixed" ? parseSizes(L.gMixed) : evenSizes(L.n, +L.gSize);
    function note() {
      const need = students().length; let txt = "", total = L.n;
      if (L.kind === "rows") { const cols = Math.min(L.n, +L.perRow || autoCols(L.n, 1)); txt = `${L.n} single desks · ${Math.ceil(L.n / cols)} row${Math.ceil(L.n / cols) === 1 ? "" : "s"} of ${cols}`; }
      else if (L.kind === "pairs") { const p = Math.ceil(L.n / 2), cols = Math.min(p, +L.pairsPerRow || autoCols(L.n, 2)); txt = `${L.n} desks · ${p} pairs · ${Math.ceil(p / cols)} row${Math.ceil(p / cols) === 1 ? "" : "s"} of ${cols} pair${cols === 1 ? "" : "s"}`; }
      else if (L.kind === "groups") { const z = sizesNow(); total = z.reduce((a, b) => a + b, 0); txt = z.length ? `${z.length} group${z.length === 1 ? "" : "s"} (${z.join(", ")}) · ${total} desks` : "Type the size of each group, e.g. 4, 4, 3, 5"; }
      else if (L.kind === "tables") { const t = L.rows * L.tablesPerRow; total = t * L.seats; txt = `${t} table${t === 1 ? "" : "s"} (${L.rows} row${+L.rows === 1 ? "" : "s"} of ${L.tablesPerRow}) · ${L.seats} seats each${L.both ? ", both sides" : ", facing the board"} · ${total} seats`; }
      else if (L.kind === "ushape") { const back = Math.max(1, Math.min(L.n, Math.round(L.n * 0.36))), left = Math.ceil((L.n - back) / 2); txt = `${L.n} desks · ${left} down the left, ${back} across the back, ${L.n - back - left} down the right`; }
      info.textContent = txt + (need && total < need ? ` — ${need - total} short for your class of ${need}` : need && total > need ? ` — ${total - need} extra` : "");
      info.classList.toggle("short", need > total);
    }
    const build = () => {
      if (L.kind === "groups" && !sizesNow().length) { mixed.focus(); return; }
      if (c.desks.length && !confirm("Build this layout? It replaces the desks now in the room. Names already in desks are kept, in order.")) return;
      if (L.kind === "groups") { const z = sizesNow(); preset(c, "groups", z.reduce((a, b) => a + b, 0), z); }
      else if (L.kind === "tables") preset(c, "tables", 0, { rows: +L.rows, perRow: +L.tablesPerRow, seats: +L.seats, both: !!L.both });
      else preset(c, L.kind, L.n, null, { perRow: L.kind === "pairs" ? L.pairsPerRow : L.perRow });
      selDesk = null; save(); draw();
      if (msgEl) msgEl.textContent = info.textContent.replace(/ —.*$/, "") + ". Drag any desk to move it.";
    };
    const addGroup = () => {
      const sz = L.gSize === "mixed" ? (parseSizes(L.gMixed)[0] || 4) : +L.gSize, g = cluster(sz);
      const maxY = c.desks.reduce((m, d) => Math.max(m, d.y + (d.h || DH)), 100), y = maxY + DH + 20 <= RH ? maxY + 20 : RH - g.h - 10, x = (RW - g.w) / 2;
      g.spots.forEach(p => c.desks.push({ id: uid(), x: snap(clampX(x + p.x)), y: snap(clampY(y + p.y)), rot: 0 }));
      selDesk = null; save(); draw(); if (msgEl) msgEl.textContent = `Added a group of ${sz}. Drag the desks where you want them.`;
    };
    const kindSel = h("select", { class: "pl-select sc-kind", "aria-label": "What kind of seating", onchange: e => { L.kind = e.target.value; keep(); refresh(); } },
      KINDS.map(([k, l]) => h("option", { value: k, selected: L.kind === k ? true : null }, l)));
    const kindHelp = h("p", { class: "help sc-kind-help" });
    const optRow = h("div", { class: "sc-opts" });
    function refresh() {
      kindSel.value = L.kind; kindHelp.textContent = (KINDS.find(k => k[0] === L.kind) || KINDS[0])[2];
      optRow.innerHTML = "";
      if (L.kind === "rows") optRow.append(field("How many desks", count), field("Desks in each row", sel([["", "Automatic"], ...range(1, 10)], "perRow", "Desks in each row")));
      if (L.kind === "pairs") optRow.append(field("How many desks", count), field("Pairs in each row", sel([["", "Automatic"], ...range(1, 6)], "pairsPerRow", "Pairs in each row")));
      if (L.kind === "groups") {
        const gs = sel([...["2", "3", "4", "5", "6", "8"].map(v => [v, v + " desks in each group"]), ["mixed", "Mixed sizes (type them)…"]], "gSize", "Group size");
        optRow.append(field("Group size", gs), L.gSize === "mixed" ? field("Sizes of the groups", mixed) : field("How many desks", count));
      }
      if (L.kind === "tables") optRow.append(
        field("Rows of tables", sel(range(1, 8), "rows", "Rows of tables")),
        field("Tables in each row", sel(range(1, 6), "tablesPerRow", "Tables in each row")),
        field("Seats at each table", sel(range(1, 16), "seats", "Seats at each table")),
        field("Seats on", h("select", { class: "pl-select", "aria-label": "Seats on", onchange: e => { L.both = e.target.value === "both"; keep(); note(); } }, opts([["one", "One side (facing the board)"], ["both", "Both sides (facing each other)"]], L.both ? "both" : "one"))));
      if (L.kind === "ushape") optRow.append(field("How many desks", count));
      note();
      buildRow.innerHTML = "";
      buildRow.append(...[h("button", { type: "button", class: "button sc-build", onclick: build }, "Build this layout"),
        L.kind === "groups" ? h("button", { type: "button", class: "small-btn", onclick: addGroup, title: "Add one more group without changing the other desks" }, "+ Add one more group") : null,
        h("span", { class: "help" }, "Builds a new room; names already in desks are kept.")].filter(Boolean));
    }
    const buildRow = h("div", { class: "sc-buildrow" });
    const sd = c.desks.find(x => x.id === selDesk);
    tools.classList.add("sc-layout-tools");
    tools.append(
      h("div", { class: "sc-step" }, h("span", { class: "sc-stepn" }, "1"), h("div", { class: "sc-stepb" }, h("p", { class: "sc-steph" }, "What kind of seating?"), kindSel, kindHelp)),
      h("div", { class: "sc-step" }, h("span", { class: "sc-stepn" }, "2"), h("div", { class: "sc-stepb" }, h("p", { class: "sc-steph" }, "How many?"), optRow, info, buildRow)),
      h("div", { class: "sc-step" }, h("span", { class: "sc-stepn" }, "3"), h("div", { class: "sc-stepb" }, h("p", { class: "sc-steph" }, "Fine-tune (optional)"),
        h("div", { class: "sc-fine" },
          h("button", { type: "button", class: "small-btn", onclick: () => { const d = { id: uid(), x: snap(RW / 2 - DW / 2), y: snap(RH - DH - 30), rot: 0 }; c.desks.push(d); selDesk = d.id; save(); draw(); } }, "+ Add one desk"),
          sd ? [h("strong", { class: "sc-selname" }, `Desk ${c.desks.indexOf(sd) + 1}:`),
            h("button", { type: "button", class: "small-btn", onclick: () => rotate(c, 90) }, "↻ Turn"),
            h("button", { type: "button", class: "small-btn", onclick: () => { const n = { id: uid(), x: snap(clampX(sd.x + (sd.w || DW) + 8, sd.w)), y: sd.y, rot: sd.rot }; if (sd.w) n.w = sd.w; if (sd.h) n.h = sd.h; c.desks.push(n); selDesk = n.id; save(); draw(); } }, "⧉ Copy"),
            h("button", { type: "button", class: "small-btn danger", onclick: () => removeDesk(c) }, "Delete")] : h("span", { class: "help" }, "Drag desks (or the teacher's desk) to move them. Click a desk to turn, copy or delete it."),
          h("button", { type: "button", class: "small-btn sc-done", onclick: () => { mode = "seat"; selDesk = null; draw(); } }, "Done → put names into desks")))));
    refresh();
  }

  // download the chart as an Excel sheet: the room laid out in cells + a list
  function excel(c) {
    if (!window.Gradebook || !Gradebook.excel) { alert("The Excel maker isn't loaded on this page."); return; }
    const COLW = 116, ROWH = 74, away = absent();
    const grid = [];   // grid[row][col] = text
    const put = (r, col, v) => { (grid[r] = grid[r] || []); while (grid[r][col] != null) col++; grid[r][col] = v; return col; };
    const order = c.desks.map((d, i) => ({ d, i })).sort((a, b) => a.d.y - b.d.y || a.d.x - b.d.x);
    order.forEach(({ d, i }) => { const who = c.seats[d.id]; put(Math.max(0, Math.round((d.y - 84) / ROWH)), Math.max(0, Math.round(d.x / COLW)), { v: who ? who + (away.includes(who) ? " (absent)" : "") : `Desk ${i + 1} (empty)`, s: who ? 1 : 0 }); });
    let width = 4; for (let r = 0; r < grid.length; r++) if (grid[r]) width = Math.max(width, grid[r].length);
    const td = c.teacherDesk || { x: 440 };
    const rows = [[{ v: c.name, s: 4 }], [{ v: new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) }], []];
    const front = []; front[Math.floor(width / 2) - 1] = { v: "FRONT OF THE ROOM · BOARD", s: 4 }; rows.push(front);
    const tdr = []; tdr[Math.max(0, Math.min(width - 1, Math.round(td.x / COLW)))] = { v: "Teacher's desk", s: 4 }; rows.push(tdr, []);
    for (let r = 0; r < grid.length; r++) { rows.push(grid[r] || []); rows.push([]); }
    const list = [[{ v: "Desk", s: 1 }, { v: "Student", s: 1 }, { v: "Absent today", s: 1 }]];
    c.desks.forEach((d, i) => { const who = c.seats[d.id] || ""; list.push([i + 1, who || "(empty)", who && away.includes(who) ? "Absent" : ""]); });
    const seated = new Set(Object.values(c.seats)), left = students().filter(n => !seated.has(n));
    if (left.length) { list.push([], [{ v: "Not seated", s: 4 }]); left.forEach(n => list.push(["", n, away.includes(n) ? "Absent" : ""])); }
    Gradebook.excel([{ name: "Seating chart", rows, widths: Array(width).fill(20) }, { name: "List", rows: list, widths: [8, 26, 14], freeze: [0, 1] }],
      `Seating chart - ${c.name.replace(/[\\/:*?"<>|]+/g, "-")}.xlsx`);
  }
  // which seat a student has (for Student Profile)
  function seatOf(name) { const s = read(); if (!s) return null; for (const c of s.charts) { const i = c.desks.findIndex(d => c.seats[d.id] === name); if (i >= 0) return { chart: c.name, desk: i + 1 }; } return null; }
  window.SeatingChart = { open, seatOf };
})();
