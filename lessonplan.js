/* ============================================================
   LESSON PLANS (Teacher Tools)
   Bell schedules (periods per weekday, special days), a timed plan for
   every period (segments with clock times), free time blocks, a week view,
   templates, printing, "Run lesson" mode, and a task list that also shows
   on the Teacher Area home page.
   Saved only on this device: localStorage "teacher_lessons_v1".
   ============================================================ */
(function () {
  const STORE = "teacher_lessons_v1", GOTO = "lp_goto";

  /* ---------- dates & times ---------- */
  const pad = n => String(n).padStart(2, "0");
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => iso(new Date());
  const parseDay = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const x = parseDay(s); x.setDate(x.getDate() + n); return iso(x); };
  const fmt = (s, o) => parseDay(s).toLocaleDateString("en-US", o || { weekday: "long", month: "long", day: "numeric" });
  const fmtShort = s => fmt(s, { weekday: "short", month: "short", day: "numeric" });
  const toMin = t => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : null; };
  const hhmm = n => `${pad(Math.floor(n / 60) % 24)}:${pad(Math.round(n) % 60)}`;
  const clock = (n, ampm) => { n = ((Math.round(n) % 1440) + 1440) % 1440; const hr = Math.floor(n / 60); return `${(hr + 11) % 12 + 1}:${pad(n % 60)}` + (ampm ? (hr < 12 ? " AM" : " PM") : ""); };
  const range = (a, b, ampm) => `${clock(a)}–${clock(b, ampm)}`;
  const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; };
  const uid = () => Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 7);
  const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const weekStart = s => addDays(s, -parseDay(s).getDay());       // the Sunday of that week

  const TYPES = [
    ["donow", "Do Now", "#b8955a", 5], ["review", "Review", "#7a6bb0", 5], ["instruction", "Instruction", "#2f5d9a", 15],
    ["practice", "Practice", "#2f8f57", 15], ["group", "Group work", "#c07a2c", 15], ["discussion", "Discussion", "#3d8a8a", 10],
    ["reading", "Reading", "#8a5a3c", 15], ["assessment", "Assessment", "#b42318", 20], ["wrapup", "Wrap-up", "#6b7180", 5],
    ["break", "Break", "#9aa3b0", 5], ["other", "Other", "#4a5568", 10]];
  const TYPE = k => TYPES.find(t => t[0] === k) || TYPES[TYPES.length - 1];
  const STATUS = [["draft", "Draft", "#9aa3b0"], ["ready", "Ready", "#2f8f57"], ["taught", "Taught", "#2f5d9a"]];
  const STAT = k => STATUS.find(s => s[0] === k) || STATUS[0];
  const PRI = [["high", "High", "#b42318"], ["normal", "Normal", "#b8955a"], ["low", "Low", "#9aa3b0"]];
  const PR = k => PRI.find(p => p[0] === k) || PRI[1];
  const KINDS = [["class", "Class"], ["break", "Break"], ["other", "Other"]];
  const BUILT_IN = [
    { id: "b-direct", name: "Direct instruction", builtIn: true, plan: { segments: [["donow", "Do Now", 5], ["review", "Review", 5], ["instruction", "Lesson", 15], ["practice", "Practice", 15], ["wrapup", "Exit ticket", 5]] } },
    { id: "b-workshop", name: "Workshop", builtIn: true, plan: { segments: [["donow", "Do Now", 5], ["instruction", "Mini-lesson", 10], ["group", "Group work", 20], ["discussion", "Share", 5], ["wrapup", "Wrap-up", 5]] } },
    { id: "b-reading", name: "Reading & discussion", builtIn: true, plan: { segments: [["review", "Review", 5], ["reading", "Reading", 20], ["discussion", "Discussion", 15], ["wrapup", "Wrap-up", 5]] } },
    { id: "b-test", name: "Test day", builtIn: true, plan: { segments: [["review", "Last questions", 5], ["assessment", "Test", 35], ["wrapup", "Collect & wrap-up", 5]] } }
  ].map(t => ({ ...t, plan: { ...blankPlan(), segments: t.plan.segments.map(([type, title, min]) => ({ id: "", type, title, min, notes: "", materials: "", link: "" })) } }));

  /* ---------- data ---------- */
  function defaults() {
    const P = (id, name, start, end, kind) => ({ id, name, start, end, kind: kind || "class" });
    return {
      v: 1,
      schedules: [
        { id: "reg", name: "Regular", periods: [P("reg-1", "Period 1", "08:30", "09:15"), P("reg-2", "Period 2", "09:20", "10:05"), P("reg-r", "Recess", "10:05", "10:20", "break"), P("reg-3", "Period 3", "10:20", "11:05"), P("reg-4", "Period 4", "11:10", "11:55"), P("reg-l", "Lunch", "11:55", "12:35", "break"), P("reg-5", "Period 5", "12:35", "13:20"), P("reg-6", "Period 6", "13:25", "14:10"), P("reg-7", "Period 7", "14:15", "15:00")] },
        { id: "fri", name: "Friday", periods: [P("fri-1", "Period 1", "08:30", "09:05"), P("fri-2", "Period 2", "09:10", "09:45"), P("fri-r", "Recess", "09:45", "10:00", "break"), P("fri-3", "Period 3", "10:00", "10:35"), P("fri-4", "Period 4", "10:40", "11:15"), P("fri-5", "Period 5", "11:20", "11:55")] },
        { id: "short", name: "Short day", periods: [P("sh-1", "Period 1", "08:30", "09:00"), P("sh-2", "Period 2", "09:05", "09:35"), P("sh-3", "Period 3", "09:40", "10:10"), P("sh-4", "Period 4", "10:15", "10:45"), P("sh-5", "Period 5", "10:50", "11:20"), P("sh-6", "Period 6", "11:25", "11:55")] }
      ],
      week: { 0: "reg", 1: "reg", 2: "reg", 3: "reg", 4: "reg", 5: "fri", 6: "" },
      show: [0, 1, 2, 3, 4, 5],
      overrides: {}, blocks: {}, plans: {}, templates: [], tasks: []
    };
  }
  function read() {
    let s = null; try { s = JSON.parse(localStorage.getItem(STORE) || "null"); } catch {}
    const d = defaults(); if (!s || typeof s !== "object") return d;
    Object.keys(d).forEach(k => { if (s[k] == null) s[k] = d[k]; });
    return s;
  }
  function write(s) { try { localStorage.setItem(STORE, JSON.stringify(s)); } catch { alert("Couldn't save — this browser's storage is full."); } }
  function mutate(fn) { const s = read(); fn(s); write(s); return s; }

  const schedById = (S, id) => S.schedules.find(x => x.id === id) || null;
  function schedFor(S, date) { const o = S.overrides[date]; if (o !== undefined) return o ? schedById(S, o) : null; return schedById(S, S.week[parseDay(date).getDay()]); }
  const sortP = list => list.slice().sort((a, b) => (toMin(a.start) || 0) - (toMin(b.start) || 0));
  const periodsFor = (S, date) => { const sc = schedFor(S, date); return sc ? sortP(sc.periods) : []; };
  const pkey = (d, pid) => d + "|" + pid;
  const planOf = (S, d, pid) => S.plans[pkey(d, pid)] || null;
  function blankPlan() { return { title: "", status: "draft", objectives: "", standards: "", homework: "", materials: [], segments: [], reflection: "" }; }
  const isEmpty = p => !p || (!p.title && !(p.segments || []).length && !p.objectives && !p.standards && !p.homework && !(p.materials || []).length && !p.reflection);
  const total = p => ((p && p.segments) || []).reduce((a, s) => a + (+s.min || 0), 0);
  const plen = p => (toMin(p.end) || 0) - (toMin(p.start) || 0);
  const findPeriod = (S, d, pid) => periodsFor(S, d).find(p => p.id === pid) || null;
  function copyPlan(p, keepAll) {
    const x = JSON.parse(JSON.stringify(Object.assign(blankPlan(), p)));
    x.segments.forEach(s => { s.id = uid(); });
    if (!keepAll) { x.status = "draft"; x.reflection = ""; x.materials.forEach(m => { m.done = false; }); }
    return x;
  }
  // which period / segment is on right now (today)
  function current(S) {
    const d = today(), n = nowMin(), ps = periodsFor(S, d);
    const p = ps.find(x => toMin(x.start) <= n && n < toMin(x.end));
    if (!p) return { d, ps, next: ps.find(x => toMin(x.start) > n) };
    const plan = planOf(S, d, p.id); let seg = null, segEnd = null, t = toMin(p.start);
    if (plan) for (const s of plan.segments) { const e = t + (+s.min || 0); if (n >= t && n < e) { seg = s; segEnd = e; break; } t = e; }
    return { d, ps, p, plan, seg, segEnd, left: toMin(p.end) - n };
  }
  const minsLeft = m => { const v = Math.max(0, Math.ceil(m)); return v + " min left"; };

  /* ---------- DOM ---------- */
  function h(tag, attrs, ...kids) {
    const e = document.createElement(tag);
    if (attrs) Object.entries(attrs).forEach(([k, v]) => {
      if (v == null || v === false) return;
      if (k === "class") e.className = v; else if (k === "html") e.innerHTML = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (k === "style" && typeof v === "object") Object.entries(v).forEach(([p, x]) => p.startsWith("--") ? e.style.setProperty(p, x) : (e.style[p] = x));
      else if (k === "value") e.value = v;
      else e.setAttribute(k, v === true ? "" : v);
    });
    kids.flat(Infinity).forEach(k => { if (k != null && k !== false) e.appendChild(typeof k === "string" || typeof k === "number" ? document.createTextNode(String(k)) : k); });
    return e;
  }
  const SVG = p => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
  const IC = {
    up: SVG('<path d="M6 15l6-6 6 6"/>'), down: SVG('<path d="M6 9l6 6 6-6"/>'), copy: SVG('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'),
    x: SVG('<path d="M6 6l12 12M18 6L6 18"/>'), note: SVG('<path d="M4 6h16M4 12h16M4 18h10"/>'), grip: SVG('<circle cx="9" cy="6" r="1.2"/><circle cx="15" cy="6" r="1.2"/><circle cx="9" cy="12" r="1.2"/><circle cx="15" cy="12" r="1.2"/><circle cx="9" cy="18" r="1.2"/><circle cx="15" cy="18" r="1.2"/>'),
    play: SVG('<path d="M7 4l13 8-13 8z"/>'), link: SVG('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>')
  };
  const ibtn = (icon, label, fn, cls) => h("button", { type: "button", class: "lp-ib" + (cls ? " " + cls : ""), title: label, "aria-label": label, html: IC[icon], onclick: fn });
  const smallMenu = (l, items, o) => { const m = dropMenu(l, items, o); m.querySelector("summary").classList.add("lp-dd"); return m; };
  const teacherName = () => ((window.SITE && SITE.teacherName) || ((document.querySelector("[data-teacher]") || {}).textContent || "")).trim();

  /* ================= THE TOOL ================= */
  let root = null, tabsEl, panels = {}, tab = "day", day = today(), sel = null, weekOf = today(), taskFilter = "open", schedEdit = null, ticker = null;
  const TABS = [["day", "Day"], ["week", "Week"], ["tasks", "Tasks"], ["templates", "Templates"], ["schedule", "Bell Schedule"]];
  const DRAW = { day: drawDay, week: drawWeek, tasks: drawTasks, templates: drawTemplates, schedule: drawSchedule };

  function show(k) {
    tab = k;
    tabsEl.querySelectorAll("button").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === k ? "true" : "false"));
    Object.entries(panels).forEach(([key, el]) => el.classList.toggle("hidden", key !== k));
    DRAW[k]();
  }
  const redraw = () => { if (root && root.isConnected) DRAW[tab](); };

  function open(container) {
    injectCSS();
    root = container; root.innerHTML = ""; panels = {}; root.classList.add("lp-ui");
    const fileIn = h("input", { type: "file", accept: ".json,application/json", class: "hidden", onchange: e => { const f = e.target.files[0]; e.target.value = ""; if (f) importJSON(f); } });
    root.appendChild(h("div", { class: "card cr-head lp-head" },
      h("h1", { class: "page-title" }, "Lesson Plans"),
      h("div", { class: "lp-head-act" },
        smallMenu("Print", [["This day", () => printDay(day)], ["This week — overview", () => printWeek(weekOf, false)], ["This week — full plans", () => printWeek(weekOf, true)], ["Task list", printTasks]], { right: true }),
        smallMenu("File", [["Download backup (.json)", exportJSON], ["Restore from a file…", () => fileIn.click()]], { right: true }), fileIn)));
    tabsEl = h("div", { class: "pl-tabs lp-tabs", role: "tablist" }, TABS.map(([k, l]) => h("button", { type: "button", role: "tab", "data-tab": k, onclick: () => show(k) }, l)));
    root.appendChild(tabsEl);
    TABS.forEach(([k]) => { panels[k] = h("div", { class: "pl-panel lp-panel" }); root.appendChild(panels[k]); });
    show(tab);
    setTimeout(consumeGoto, 0);
    if (!ticker) ticker = setInterval(() => {
      if (!root || !root.isConnected || root.classList.contains("hidden") || tab !== "day" || day !== today()) return;
      if (root.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
      drawTimeline();
    }, 30000);
  }
  // a link from the home page asked for a certain day / period / tab
  function consumeGoto() {
    let g = null; try { g = JSON.parse(sessionStorage.getItem(GOTO) || "null"); sessionStorage.removeItem(GOTO); } catch {}
    if (!g || !root) return;
    if (g.date) { day = g.date; weekOf = g.date; }
    if (g.pid !== undefined) sel = g.pid;
    show(g.tab || "day");
  }
  function setGoto(g) { try { sessionStorage.setItem(GOTO, JSON.stringify(g)); } catch {} }
  function goto(g) { if (g.date) { day = g.date; weekOf = g.date; } if (g.pid !== undefined) sel = g.pid; if (root && root.isConnected) show(g.tab || "day"); }

  /* ----- DAY ----- */
  let tlBox, edBox, dayTaskBox;
  function drawDay() {
    const p = panels.day; p.innerHTML = "";
    const S = read(), sc = schedFor(S, day), ps = periodsFor(S, day);
    if (sel && !ps.some(x => x.id === sel)) sel = null;
    if (!sel && ps.length) {
      const c = day === today() ? current(S) : null;
      sel = (c && (c.p || c.next) || ps.find(x => x.kind === "class") || ps[0]).id;
    }
    const step = n => { day = addDays(day, n); weekOf = day; sel = null; drawDay(); };
    const schedSel = h("select", { class: "pl-select", "aria-label": "Schedule for this day", onchange: e => {
      const v = e.target.value; mutate(s => { if (v === "auto") delete s.overrides[day]; else s.overrides[day] = v === "none" ? "" : v; }); sel = null; drawDay(); } },
      h("option", { value: "auto" }, "Usual (" + ((schedById(S, S.week[parseDay(day).getDay()]) || {}).name || "No school") + ")"),
      S.schedules.map(x => h("option", { value: x.id }, x.name)), h("option", { value: "none" }, "No school"));
    schedSel.value = S.overrides[day] === undefined ? "auto" : S.overrides[day] || "none";
    p.appendChild(h("div", { class: "card lp-bar" },
      h("div", { class: "lp-nav" },
        h("button", { type: "button", class: "small-btn", "aria-label": "Day before", onclick: () => step(-1) }, "‹"),
        h("div", { class: "lp-nav-t" }, h("strong", null, fmt(day)), day === today() ? h("small", null, "Today") : h("small", null, h("a", { href: "#", onclick: e => { e.preventDefault(); day = today(); weekOf = day; sel = null; drawDay(); } }, "Back to today"))),
        h("button", { type: "button", class: "small-btn", "aria-label": "Next day", onclick: () => step(1) }, "›"),
        h("input", { type: "date", class: "pl-dt", value: day, "aria-label": "Pick a day", onchange: e => { if (e.target.value) { day = e.target.value; weekOf = day; sel = null; drawDay(); } } })),
      h("label", { class: "lp-schedpick" }, h("span", null, "Schedule"), schedSel)));
    tlBox = h("div", { class: "card lp-tl" });
    edBox = h("div", { class: "lp-ed" });
    dayTaskBox = h("div", { class: "card lp-daytasks" });
    p.appendChild(h("div", { class: "lp-day" }, h("div", { class: "lp-side" }, tlBox, dayTaskBox), edBox));
    drawTimeline(); drawEditor(); drawDayTasks();
    if (!sc) edBox.appendChild(h("div", { class: "card lp-empty" }, h("p", null, "No school on this day."), h("button", { type: "button", class: "small-btn", onclick: () => show("schedule") }, "Bell schedule")));
  }

  function drawTimeline() {
    if (!tlBox) return;
    const S = read(), ps = periodsFor(S, day), blocks = (S.blocks[day] || []).slice();
    const isToday = day === today(), n = nowMin(), cur = isToday ? current(S) : null;
    tlBox.innerHTML = "";
    const items = ps.map(x => ({ kind: "p", s: toMin(x.start), e: toMin(x.end), x })).concat(blocks.map(b => ({ kind: "b", s: toMin(b.start), e: toMin(b.end), x: b }))).sort((a, b) => a.s - b.s || (a.kind === "b" ? 1 : -1));
    const list = h("ol", { class: "lp-tl-list" });
    items.forEach(it => {
      const past = isToday && it.e <= n, now = isToday && it.s <= n && n < it.e;
      if (it.kind === "b") {
        list.appendChild(h("li", { class: "lp-tl-item lp-block" + (past ? " past" : "") + (now ? " now" : "") },
          h("span", { class: "lp-tl-time" }, range(it.s, it.e)),
          h("span", { class: "lp-tl-body" }, h("strong", null, it.x.title || "Block"), now ? h("small", { class: "lp-now" }, "Now · " + minsLeft(it.e - n)) : null),
          ibtn("x", "Remove block", () => { mutate(s => { s.blocks[day] = (s.blocks[day] || []).filter(b => b.id !== it.x.id); if (!s.blocks[day].length) delete s.blocks[day]; }); drawTimeline(); }, "lp-tl-del")));
        return;
      }
      const per = it.x, plan = planOf(S, day, per.id), len = it.e - it.s, used = total(plan), st = plan ? STAT(plan.status) : null;
      const segNow = now && cur && cur.p && cur.p.id === per.id ? cur.seg : null;
      list.appendChild(h("li", { class: "lp-tl-item" + (per.kind !== "class" ? " lp-brk" : "") + (sel === per.id ? " sel" : "") + (past ? " past" : "") + (now ? " now" : "") },
        h("button", { type: "button", class: "lp-tl-btn", "aria-pressed": sel === per.id ? "true" : "false", onclick: () => { sel = per.id; drawTimeline(); drawEditor(); if (innerWidth < 900) edBox.scrollIntoView({ behavior: "smooth", block: "start" }); } },
          h("span", { class: "lp-tl-time" }, range(it.s, it.e)),
          h("span", { class: "lp-tl-body" },
            h("strong", null, per.name),
            plan && plan.title ? h("span", { class: "lp-tl-title" }, plan.title) : per.kind === "class" ? h("span", { class: "lp-tl-title none" }, "No plan yet") : null,
            now ? h("small", { class: "lp-now" }, "Now · " + minsLeft(it.e - n) + (segNow ? " · " + (segNow.title || TYPE(segNow.type)[1]) : "")) : null,
            plan && plan.segments.length ? h("span", { class: "lp-meter" + (used > len ? " over" : ""), title: `${used} of ${len} min planned` }, h("i", { style: { width: Math.min(100, used / len * 100) + "%" } })) : null),
          st && !isEmpty(plan) ? h("span", { class: "lp-pill", style: { "--c": st[2] } }, st[1]) : null)));
    });
    if (!items.length) list.appendChild(h("li", { class: "lp-tl-none" }, "Nothing scheduled."));
    tlBox.appendChild(list);
    // add a free time block
    const last = items.length ? items[items.length - 1].e : 8 * 60;
    const bs = h("input", { type: "time", class: "pl-dt", value: hhmm(last), "aria-label": "Block start" });
    const be = h("input", { type: "time", class: "pl-dt", value: hhmm(last + 20), "aria-label": "Block end" });
    const bt = h("input", { type: "text", class: "pl-dt lp-grow", placeholder: "Block (prep, duty, meeting…)", "aria-label": "Block name" });
    const add = () => {
      const s = toMin(bs.value), e = toMin(be.value); if (s == null || e == null || e <= s) { be.focus(); return; }
      mutate(x => { (x.blocks[day] = x.blocks[day] || []).push({ id: uid(), start: bs.value, end: be.value, title: bt.value.trim() || "Block" }); }); drawTimeline();
    };
    bt.addEventListener("keydown", e => { if (e.key === "Enter") add(); });
    const form = h("div", { class: "lp-addblock hidden" }, h("div", { class: "lp-row" }, bs, h("span", null, "to"), be), h("div", { class: "lp-row" }, bt, h("button", { type: "button", class: "small-btn", onclick: add }, "Add")));
    tlBox.appendChild(h("div", { class: "lp-tl-foot" }, h("button", { type: "button", class: "lp-link", onclick: e => { form.classList.toggle("hidden"); e.currentTarget.classList.add("hidden"); bt.focus(); } }, "+ Time block"), form));
  }

  // save the selected plan
  function savePlan(fn, opts) {
    const S = read(), k = pkey(day, sel), plan = S.plans[k] || blankPlan();
    fn(plan, S);
    if (isEmpty(plan)) delete S.plans[k]; else S.plans[k] = plan;
    write(S);
    if (!opts || opts.timeline !== false) drawTimeline();
    return plan;
  }

  function drawEditor() {
    edBox.innerHTML = "";
    const S = read(), per = sel && findPeriod(S, day, sel);
    if (!per) return;
    const plan = planOf(S, day, per.id) || blankPlan(), len = plen(per), start = toMin(per.start);
    const card = h("div", { class: "card lp-plan" });
    edBox.appendChild(card);

    // header
    const statSeg = h("div", { class: "lp-stat", role: "group", "aria-label": "Status" }, STATUS.map(([k, l, c]) => h("button", { type: "button", style: { "--c": c }, "aria-pressed": plan.status === k ? "true" : "false", onclick: e => { savePlan(p => { p.status = k; }); statSeg.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === e.currentTarget ? "true" : "false")); } }, l)));
    card.appendChild(h("div", { class: "lp-plan-head" },
      h("div", null, h("small", { class: "lp-kicker" }, fmt(day, { weekday: "short", month: "short", day: "numeric" }) + " · " + range(start, start + len, true) + " · " + len + " min"), h("h2", null, per.name)),
      h("div", { class: "lp-plan-act" },
        h("button", { type: "button", class: "small-btn lp-run-btn", onclick: () => runLesson(day, per.id) }, h("span", { html: IC.play }), "Run"),
        h("button", { type: "button", class: "small-btn", onclick: () => printPeriod(day, per.id) }, "Print"),
        smallMenu("More", [
          ["Copy to another day…", () => copyDialog(day, per.id)],
          ["Use a template…", () => templateDialog()],
          ["Save as template…", () => { const p = planOf(read(), day, per.id); if (!p || !p.segments.length) { alert("Add some segments first."); return; } const n = prompt("Template name:", p.title || per.name); if (!n || !n.trim()) return; mutate(s => { s.templates.push({ id: uid(), name: n.trim(), plan: copyPlan(p) }); }); }],
          ["Push this and later lessons forward a day", () => pushForward(day, per)],
          ["Add a task for this lesson", () => { const t = prompt("Task:"); if (!t || !t.trim()) return; mutate(s => { s.tasks.push({ id: uid(), title: t.trim(), due: addDays(day, -1) < today() ? today() : addDays(day, -1), pri: "normal", done: false, link: pkey(day, per.id), created: Date.now() }); }); drawDayTasks(); }],
          ["Clear this plan", () => { if (!confirm(`Clear the plan for ${per.name}, ${fmtShort(day)}?`)) return; mutate(s => { delete s.plans[pkey(day, per.id)]; }); drawTimeline(); drawEditor(); }, "danger"]
        ], { right: true }))));
    card.appendChild(statSeg);

    const field = (label, el) => h("label", { class: "lp-field" }, h("span", null, label), el);
    const text = (key, ph, area, rows) => {
      const el = h(area ? "textarea" : "input", area ? { class: "lp-in", rows: rows || 2, placeholder: ph || "" } : { type: "text", class: "lp-in", placeholder: ph || "" });
      el.value = plan[key] || "";
      let t; el.addEventListener("input", () => { clearTimeout(t); t = setTimeout(() => savePlan(p => { p[key] = el.value; }, { timeline: key === "title" }), 250); });
      el.addEventListener("change", () => { clearTimeout(t); savePlan(p => { p[key] = el.value; }, { timeline: key === "title" }); });
      return el;
    };
    const titleIn = text("title", "Lesson title"); titleIn.classList.add("lp-title-in"); titleIn.setAttribute("aria-label", "Lesson title");
    card.appendChild(titleIn);
    card.appendChild(h("div", { class: "lp-two" }, field("Objectives", text("objectives", "Students will be able to…", true)), field("Standards", text("standards", "", true))));

    // segments
    const segWrap = h("div", { class: "lp-segs" });
    const totalLine = h("div", { class: "lp-total" });
    card.appendChild(h("h3", { class: "lp-h3" }, "Timeline"));
    card.appendChild(segWrap); card.appendChild(totalLine);
    const rows = [];
    function updateTimes() {
      const P = planOf(read(), day, per.id) || blankPlan();
      let t = start;
      P.segments.forEach((s, i) => { const r = rows[i]; if (!r) return; const e = t + (+s.min || 0); r.time.textContent = range(t, e); r.el.classList.toggle("over", e > start + len); t = e; });
      const used = total(P), diff = len - used;
      totalLine.innerHTML = "";
      totalLine.className = "lp-total" + (diff < 0 ? " over" : "");
      if (!P.segments.length) return;
      totalLine.append(h("span", { class: "lp-meter big" + (diff < 0 ? " over" : "") }, h("i", { style: { width: Math.min(100, used / len * 100) + "%" } })),
        h("span", null, `${used} of ${len} min` + (diff > 0 ? ` · ${diff} min free` : diff < 0 ? ` · ${-diff} min over` : " · fits exactly")),
        diff !== 0 ? h("button", { type: "button", class: "small-btn", onclick: () => { savePlan(p => fitTo(p, len)); drawEditor(); } }, "Fit to " + len + " min") : "");
    }
    function drawSegs() {
      segWrap.innerHTML = ""; rows.length = 0;
      const P = planOf(read(), day, per.id) || blankPlan();
      P.segments.forEach((s, i) => {
        const ty = TYPE(s.type), time = h("span", { class: "lp-seg-time" });
        const set = (k, v, redrawAll) => { savePlan(p => { const x = p.segments.find(y => y.id === s.id); if (x) x[k] = v; }, { timeline: k === "min" }); if (redrawAll) drawSegs(); else updateTimes(); };
        const typeSel = h("select", { class: "lp-seg-type", "aria-label": "Type", onchange: e => { const nt = e.target.value; const was = TYPE(s.type)[1]; if (!s.title || s.title === was) set("title", TYPE(nt)[1]); set("type", nt, true); } }, TYPES.map(([k, l]) => h("option", { value: k }, l)));
        typeSel.value = ty[0];
        const title = h("input", { type: "text", class: "lp-seg-title", value: s.title || "", placeholder: ty[1], "aria-label": "Segment" });
        title.addEventListener("change", () => set("title", title.value));
        const min = h("input", { type: "number", class: "lp-seg-min", min: "1", max: "600", value: String(s.min || ""), "aria-label": "Minutes" });
        min.addEventListener("input", () => { const v = Math.max(0, Math.min(600, Math.round(+min.value || 0))); set("min", v); });
        const move = d => { savePlan(p => { const j = i + d; if (j < 0 || j >= p.segments.length) return; [p.segments[i], p.segments[j]] = [p.segments[j], p.segments[i]]; }); drawSegs(); };
        const more = h("div", { class: "lp-seg-more" + (s.notes || s.materials || s.link ? "" : " hidden") });
        const mk = (k, ph, area) => { const el = h(area ? "textarea" : "input", area ? { class: "lp-in", rows: 2, placeholder: ph } : { type: k === "link" ? "url" : "text", class: "lp-in", placeholder: ph }); el.value = s[k] || ""; el.addEventListener("change", () => set(k, el.value.trim())); return el; };
        const linkIn = mk("link", "Link (https://…)");
        more.append(mk("notes", "Notes", true), h("div", { class: "lp-two" }, mk("materials", "Materials"), h("div", { class: "lp-row" }, linkIn, s.link ? h("a", { class: "lp-ib", href: s.link, target: "_blank", rel: "noopener", title: "Open link", html: IC.link }) : null)));
        const row = h("div", { class: "lp-seg" + (s.notes || s.link || s.materials ? " has-more" : ""), style: { "--c": ty[2] }, draggable: "false", "data-i": i },
          h("div", { class: "lp-seg-main" },
            h("span", { class: "lp-grip", title: "Drag to reorder", html: IC.grip }),
            time, typeSel, title,
            h("span", { class: "lp-seg-minw" }, min, h("small", null, "min")),
            h("span", { class: "lp-seg-act" },
              ibtn("up", "Move up", () => move(-1)), ibtn("down", "Move down", () => move(1)),
              ibtn("note", "Notes, materials, link", () => more.classList.toggle("hidden"), "lp-ib-note"),
              ibtn("copy", "Duplicate", () => { savePlan(p => { const x = JSON.parse(JSON.stringify(p.segments[i])); x.id = uid(); p.segments.splice(i + 1, 0, x); }); drawSegs(); }),
              ibtn("x", "Delete", () => { savePlan(p => { p.segments.splice(i, 1); }); drawSegs(); }, "danger"))),
          more);
        // drag by the grip
        const grip = row.querySelector(".lp-grip");
        grip.addEventListener("pointerdown", () => { row.draggable = true; });
        row.addEventListener("dragstart", e => { row.classList.add("drag"); e.dataTransfer.effectAllowed = "move"; try { e.dataTransfer.setData("text/plain", String(i)); } catch {} });
        row.addEventListener("dragend", () => { row.draggable = false; row.classList.remove("drag"); segWrap.querySelectorAll(".drop").forEach(x => x.classList.remove("drop")); });
        row.addEventListener("dragover", e => { e.preventDefault(); row.classList.add("drop"); });
        row.addEventListener("dragleave", () => row.classList.remove("drop"));
        row.addEventListener("drop", e => { e.preventDefault(); const from = +e.dataTransfer.getData("text/plain"); if (isNaN(from) || from === i) return; savePlan(p => { const [x] = p.segments.splice(from, 1); p.segments.splice(i, 0, x); }); drawSegs(); });
        rows.push({ el: row, time });
        segWrap.appendChild(row);
      });
      if (!P.segments.length) segWrap.appendChild(h("p", { class: "lp-muted" }, "Add segments below, or use a template."));
      updateTimes();
    }
    drawSegs();
    const addSeg = (type, title, min) => { savePlan(p => { const left = len - total(p); p.segments.push({ id: uid(), type, title, min: min || Math.max(1, Math.min(TYPE(type)[3], left > 0 ? left : TYPE(type)[3])), notes: "", materials: "", link: "" }); }); drawSegs(); const ins = segWrap.querySelectorAll(".lp-seg-title"); if (ins.length) ins[ins.length - 1].focus(); };
    card.appendChild(h("div", { class: "lp-chips", "aria-label": "Add a segment" }, h("span", { class: "lp-chips-l" }, "Add"),
      TYPES.map(([k, l, c, m]) => h("button", { type: "button", class: "lp-chip", style: { "--c": c }, onclick: () => addSeg(k, l, null) }, l)),
      h("button", { type: "button", class: "lp-chip lp-chip-t", onclick: templateDialog }, "Template…")));

    // materials checklist
    const matList = h("ul", { class: "lp-mats" });
    const drawMats = () => {
      matList.innerHTML = "";
      const P = planOf(read(), day, per.id) || blankPlan();
      P.materials.forEach((m, i) => {
        const cb = h("input", { type: "checkbox" }); cb.checked = !!m.done;
        cb.addEventListener("change", () => { savePlan(p => { p.materials[i].done = cb.checked; }, { timeline: false }); li.classList.toggle("done", cb.checked); });
        const li = h("li", { class: m.done ? "done" : "" }, h("label", null, cb, h("span", null, m.text)), ibtn("x", "Remove", () => { savePlan(p => { p.materials.splice(i, 1); }, { timeline: false }); drawMats(); }));
        matList.appendChild(li);
      });
    };
    drawMats();
    const matIn = h("input", { type: "text", class: "lp-in", placeholder: "Add material (copies, markers…)", "aria-label": "Add material" });
    const addMat = () => { const v = matIn.value.trim(); if (!v) return; savePlan(p => { p.materials.push({ text: v, done: false }); }, { timeline: false }); matIn.value = ""; drawMats(); matIn.focus(); };
    matIn.addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); addMat(); } });
    card.appendChild(h("div", { class: "lp-two lp-gap" },
      h("div", null, h("h3", { class: "lp-h3" }, "Materials"), matList, h("div", { class: "lp-row" }, matIn, h("button", { type: "button", class: "small-btn", onclick: addMat }, "Add"))),
      h("div", null, h("h3", { class: "lp-h3" }, "Homework"), text("homework", "", true, 3))));
    card.appendChild(field("Reflection — how did it go?", text("reflection", "", true, 2)));
  }

  function fitTo(p, len) {
    const segs = p.segments, sum = total(p); if (!segs.length || !sum) return;
    segs.forEach(s => { s.min = Math.max(1, Math.round((+s.min || 0) * len / sum)); });
    let diff = len - total(p), guard = 200;
    while (diff !== 0 && guard--) {
      const big = segs.reduce((a, s) => (+s.min > +a.min ? s : a), segs[0]);
      if (diff > 0) { big.min++; diff--; } else if (big.min > 1) { big.min--; diff++; } else break;
    }
  }

  function pushForward(d, per) {
    const S = read(), slots = [];
    for (let i = 0, x = d; i < 400 && slots.length < 200; i++, x = addDays(x, 1)) { const p = periodsFor(S, x).find(q => q.name === per.name); if (p) slots.push(pkey(x, p.id)); }
    let last = -1; slots.forEach((k, i) => { if (S.plans[k]) last = i; });
    if (last < 0) { alert("Nothing to push."); return; }
    if (last + 1 >= slots.length) return;
    const count = slots.slice(0, last + 1).filter(k => S.plans[k]).length;
    if (!confirm(`Move ${count} ${per.name} plan${count === 1 ? "" : "s"} from ${fmtShort(d)} on, one ${per.name} later?`)) return;
    for (let i = last; i >= 0; i--) { if (S.plans[slots[i]]) S.plans[slots[i + 1]] = S.plans[slots[i]]; else delete S.plans[slots[i + 1]]; }
    delete S.plans[slots[0]];
    write(S); drawTimeline(); drawEditor();
  }

  // tasks due on this day (small list beside the timeline)
  function drawDayTasks() {
    if (!dayTaskBox) return;
    dayTaskBox.innerHTML = "";
    const S = read(), list = S.tasks.filter(t => !t.done && t.due && (t.due === day || (day === today() && t.due < day))).sort(taskSort);
    const inp = h("input", { type: "text", class: "pl-dt lp-grow", placeholder: "Task for " + (day === today() ? "today" : fmtShort(day)), "aria-label": "New task" });
    const add = () => { const v = inp.value.trim(); if (!v) return; mutate(s => { s.tasks.push({ id: uid(), title: v, due: day, pri: "normal", done: false, created: Date.now() }); }); drawDayTasks(); dayTaskBox.querySelector("input[type=text]").focus(); };
    inp.addEventListener("keydown", e => { if (e.key === "Enter") add(); });
    dayTaskBox.append(h("div", { class: "lp-mini-head" }, h("h3", { class: "lp-h3" }, "Tasks"), h("button", { type: "button", class: "lp-link", onclick: () => show("tasks") }, "All tasks")),
      taskList(list, drawDayTasks, true), h("div", { class: "lp-row" }, inp, h("button", { type: "button", class: "small-btn", onclick: add }, "Add")));
  }

  /* ----- dialogs ----- */
  function dialog(kicker, title, body, wide) {
    const overlay = h("div", { class: "pl-overlay lp-overlay lp-ui" });
    const close = () => { overlay.remove(); document.removeEventListener("keydown", esc); };
    const esc = e => { if (e.key === "Escape") close(); };
    overlay.addEventListener("click", e => { if (e.target === overlay) close(); });
    document.addEventListener("keydown", esc);
    const box = h("div", { class: "pl-form lp-dialog" + (wide ? " wide" : ""), role: "dialog", "aria-label": title },
      h("div", { class: "pl-form-head" }, h("div", null, h("small", null, kicker), h("h2", null, title)), h("button", { type: "button", class: "pl-x", "aria-label": "Close", onclick: close }, "×")),
      typeof body === "function" ? body(close) : body);
    overlay.appendChild(box); document.body.appendChild(overlay);
    const f = box.querySelector("input, select"); if (f) f.focus();
    return close;
  }
  // date + period picker
  function slotPicker(d0, onPick, label) {
    const S = read();
    const dIn = h("input", { type: "date", class: "pl-dt", value: d0 });
    const pSel = h("select", { class: "pl-select" });
    const fill = () => { pSel.innerHTML = ""; const ps = periodsFor(S, dIn.value || d0); ps.forEach(p => { const has = planOf(S, dIn.value, p.id); pSel.appendChild(h("option", { value: p.id }, `${p.name} · ${range(toMin(p.start), toMin(p.end))}` + (has && !isEmpty(has) ? " (has a plan)" : ""))); }); if (!ps.length) pSel.appendChild(h("option", { value: "" }, "No school that day")); };
    dIn.addEventListener("change", fill); fill();
    return h("div", { class: "lp-pick" }, h("label", { class: "lp-field" }, h("span", null, "Day"), dIn), h("label", { class: "lp-field" }, h("span", null, "Period"), pSel),
      h("div", { class: "actions" }, h("button", { type: "button", class: "button", onclick: () => { if (!pSel.value) return; onPick(dIn.value, pSel.value); } }, label)));
  }
  function copyDialog(d, pid) {
    const S = read(), src = planOf(S, d, pid);
    if (isEmpty(src)) { alert("This plan is empty."); return; }
    const per = findPeriod(S, d, pid);
    // suggest the same period next week
    const nd = addDays(d, 7);
    dialog("Copy plan", per.name + (src.title ? " · " + src.title : ""), close => slotPicker(nd, (td, tp) => {
      const s = read(), k = pkey(td, tp);
      if (!isEmpty(s.plans[k]) && !confirm("That period already has a plan. Replace it?")) return;
      s.plans[k] = copyPlan(src); write(s); close();
      day = td; weekOf = td; sel = tp; show("day");
    }, "Copy"));
  }
  function templates(S) { return S.templates.concat(BUILT_IN); }
  function applyTemplate(t, d, pid) {
    const s = read(), k = pkey(d, pid), cur = s.plans[k];
    if (cur && cur.segments.length && !confirm("Replace this lesson's timeline with the template?")) return false;
    const x = copyPlan(t.plan), p = cur || blankPlan();
    p.segments = x.segments;
    ["title", "objectives", "standards", "homework"].forEach(f => { if (!p[f] && x[f]) p[f] = x[f]; });
    if (!p.materials.length) p.materials = x.materials;
    s.plans[k] = p; write(s); return true;
  }
  function templateDialog() {
    const S = read(), d = day, pid = sel, per = findPeriod(S, d, pid); if (!per) return;
    dialog("Use a template", per.name + " · " + fmtShort(d), close => h("div", { class: "lp-tpl-pick" }, templates(S).map(t =>
      h("button", { type: "button", class: "lp-tpl-opt", onclick: () => { if (applyTemplate(t, d, pid)) { close(); drawTimeline(); drawEditor(); } } },
        h("strong", null, t.name), h("small", null, tplSummary(t))))));
  }
  const tplSummary = t => t.plan.segments.map(s => `${s.title || TYPE(s.type)[1]} ${s.min}`).join(" · ") + ` = ${total(t.plan)} min`;

  /* ----- WEEK ----- */
  function weekDays(S, of) { const s = weekStart(of); return (S.show && S.show.length ? S.show : [0, 1, 2, 3, 4, 5]).slice().sort().map(i => addDays(s, i)); }
  function drawWeek() {
    const p = panels.week; p.innerHTML = "";
    const S = read(), days = weekDays(S, weekOf), msg = h("span", { class: "lp-msg" });
    const step = n => { weekOf = addDays(weekOf, 7 * n); drawWeek(); };
    p.appendChild(h("div", { class: "card lp-bar" },
      h("div", { class: "lp-nav" },
        h("button", { type: "button", class: "small-btn", "aria-label": "Week before", onclick: () => step(-1) }, "‹"),
        h("div", { class: "lp-nav-t" }, h("strong", null, "Week of " + fmt(weekStart(weekOf), { month: "long", day: "numeric", year: "numeric" })),
          weekStart(weekOf) === weekStart(today()) ? h("small", null, "This week") : h("small", null, h("a", { href: "#", onclick: e => { e.preventDefault(); weekOf = today(); drawWeek(); } }, "Back to this week"))),
        h("button", { type: "button", class: "small-btn", "aria-label": "Next week", onclick: () => step(1) }, "›")),
      h("div", { class: "lp-row" },
        h("button", { type: "button", class: "small-btn", onclick: () => { const n = copyLastWeek(days); msg.textContent = n ? `Copied ${n} plan${n === 1 ? "" : "s"} from last week.` : "Nothing to copy (empty periods only)."; if (n) { drawWeek(); } } }, "Copy last week"),
        h("button", { type: "button", class: "small-btn", onclick: () => printWeek(weekOf, false) }, "Print"), msg)));
    const grid = h("div", { class: "lp-week", style: { "--n": days.length } });
    days.forEach(d => {
      const ps = periodsFor(S, d), sc = schedFor(S, d), isT = d === today();
      const col = h("div", { class: "lp-wday" + (isT ? " today" : "") },
        h("button", { type: "button", class: "lp-wday-head", onclick: () => { day = d; sel = null; show("day"); } }, h("strong", null, fmt(d, { weekday: "long" })), h("small", null, fmt(d, { month: "short", day: "numeric" }) + (sc && sc.id !== S.week[parseDay(d).getDay()] ? " · " + sc.name : ""))));
      if (!ps.length) col.appendChild(h("p", { class: "lp-muted lp-wnone" }, "No school"));
      ps.forEach(per => {
        const plan = planOf(S, d, per.id), st = plan && !isEmpty(plan) ? STAT(plan.status) : null;
        if (per.kind !== "class" && isEmpty(plan)) { col.appendChild(h("div", { class: "lp-wbrk" }, `${per.name} ${clock(toMin(per.start))}`)); return; }
        col.appendChild(h("button", { type: "button", class: "lp-wcell" + (st ? " has" : ""), style: st ? { "--c": st[2] } : null, onclick: () => { day = d; weekOf = d; sel = per.id; show("day"); } },
          h("span", { class: "lp-wcell-t" }, h("b", null, per.name), h("small", null, clock(toMin(per.start)))),
          plan && plan.title ? h("span", { class: "lp-wcell-title" }, plan.title) : h("span", { class: "lp-wcell-title none" }, "—"),
          st ? h("span", { class: "lp-wcell-st" }, st[1]) : null));
      });
      grid.appendChild(col);
    });
    p.appendChild(grid);
  }
  function copyLastWeek(days) {
    const S = read(); let n = 0;
    days.forEach(d => {
      const prev = addDays(d, -7), pp = periodsFor(S, prev);
      periodsFor(S, d).forEach(per => {
        const from = pp.find(x => x.name === per.name), src = from && planOf(S, prev, from.id);
        if (isEmpty(src) || !isEmpty(planOf(S, d, per.id))) return;
        S.plans[pkey(d, per.id)] = copyPlan(src); n++;
      });
    });
    if (n) write(S);
    return n;
  }

  /* ----- TASKS ----- */
  const taskSort = (a, b) => (a.done - b.done) || ((a.due || "9999") < (b.due || "9999") ? -1 : (a.due || "9999") > (b.due || "9999") ? 1 : 0) || (PRI.findIndex(p => p[0] === a.pri) - PRI.findIndex(p => p[0] === b.pri)) || (a.created || 0) - (b.created || 0);
  function dueLabel(t) {
    if (!t.due) return "";
    const td = today();
    if (t.due < td) return "Overdue · " + fmtShort(t.due);
    if (t.due === td) return "Today";
    if (t.due === addDays(td, 1)) return "Tomorrow";
    return fmtShort(t.due);
  }
  function setTask(id, fn) { mutate(s => { const t = s.tasks.find(x => x.id === id); if (t) fn(t, s); }); }
  // a list of tasks with check boxes (used in the tool and on the home page)
  function taskList(list, after, compact, onDash) {
    const ul = h("ul", { class: "lp-tasks" + (compact ? " compact" : "") });
    const S = read();
    list.forEach(t => {
      const cb = h("input", { type: "checkbox", "aria-label": "Done: " + t.title }); cb.checked = !!t.done;
      cb.addEventListener("change", () => { setTask(t.id, x => { x.done = cb.checked; x.doneAt = cb.checked ? Date.now() : null; }); li.classList.toggle("done", cb.checked); setTimeout(after, cb.checked ? 450 : 0); });
      const pr = PR(t.pri), overdue = !t.done && t.due && t.due < today();
      let link = null;
      if (t.link) {
        const [ld, lp] = t.link.split("|"), per = findPeriod(S, ld, lp);
        if (per) link = onDash
          ? h("a", { class: "lp-tlink", href: "teacher-tools.html#lessons", onclick: () => setGoto({ date: ld, pid: lp }) }, per.name + " · " + fmtShort(ld))
          : h("button", { type: "button", class: "lp-tlink", onclick: () => goto({ date: ld, pid: lp }) }, per.name + " · " + fmtShort(ld));
      }
      let titleEl;
      if (compact) titleEl = h("span", { class: "lp-task-title" }, t.title);
      else { titleEl = h("input", { type: "text", class: "lp-task-title", value: t.title, "aria-label": "Task" }); titleEl.addEventListener("change", () => { const v = titleEl.value.trim(); if (v) setTask(t.id, x => { x.title = v; }); else titleEl.value = t.title; }); }
      const li = h("li", { class: "lp-task" + (t.done ? " done" : "") + (overdue ? " late" : ""), style: { "--c": pr[2] } },
        h("label", { class: "lp-task-cb" }, cb), titleEl,
        compact ? h("span", { class: "lp-task-meta" }, t.due && t.due !== (compact === true && day) ? h("span", { class: "lp-due" }, dueLabel(t)) : null, link)
          : h("span", { class: "lp-task-meta" },
            (() => { const di = h("input", { type: "date", class: "lp-task-due", value: t.due || "", "aria-label": "Due" }); di.addEventListener("change", () => { setTask(t.id, x => { x.due = di.value; }); after(); }); return di; })(),
            (() => { const ps = h("select", { class: "lp-task-pri", "aria-label": "Priority", onchange: e => { setTask(t.id, x => { x.pri = e.target.value; }); after(); } }, PRI.map(([k, l]) => h("option", { value: k }, l))); ps.value = t.pri || "normal"; return ps; })(),
            link, ibtn("x", "Delete task", () => { mutate(s => { s.tasks = s.tasks.filter(x => x.id !== t.id); }); after(); }, "danger")));
      ul.appendChild(li);
    });
    if (!list.length) ul.appendChild(h("li", { class: "lp-tasks-none" }, compact ? "Nothing due." : "No tasks here."));
    return ul;
  }
  function filtered(S, f) {
    const td = today(), we = addDays(weekStart(td), 6);
    return S.tasks.filter(t => f === "done" ? t.done : !t.done && (f === "open" || (f === "today" && t.due && t.due <= td) || (f === "week" && t.due && t.due <= we))).sort(f === "done" ? (a, b) => (b.doneAt || 0) - (a.doneAt || 0) : taskSort);
  }
  function drawTasks() {
    const p = panels.tasks; p.innerHTML = "";
    const S = read();
    const tIn = h("input", { type: "text", class: "pl-dt lp-grow", placeholder: "New task…", "aria-label": "New task" });
    const dIn = h("input", { type: "date", class: "pl-dt", value: "", "aria-label": "Due date" });
    const pSel = h("select", { class: "pl-select", "aria-label": "Priority" }, PRI.map(([k, l]) => h("option", { value: k }, l))); pSel.value = "normal";
    const add = () => { const v = tIn.value.trim(); if (!v) { tIn.focus(); return; } mutate(s => { s.tasks.push({ id: uid(), title: v, due: dIn.value || "", pri: pSel.value, done: false, created: Date.now() }); }); drawTasks(); p.querySelector("input[type=text]").focus(); };
    tIn.addEventListener("keydown", e => { if (e.key === "Enter") add(); });
    const quick = (l, d) => h("button", { type: "button", class: "lp-chip", onclick: () => { dIn.value = d; } }, l);
    p.appendChild(h("div", { class: "card lp-taskadd" },
      h("div", { class: "lp-row" }, tIn, dIn, pSel, h("button", { type: "button", class: "button", onclick: add }, "Add")),
      h("div", { class: "lp-chips" }, h("span", { class: "lp-chips-l" }, "Due"), quick("Today", today()), quick("Tomorrow", addDays(today(), 1)), quick("Friday", (() => { let d = today(); while (parseDay(d).getDay() !== 5) d = addDays(d, 1); return d; })()), quick("Next week", addDays(weekStart(today()), 7)), quick("No date", ""))));
    const counts = { today: filtered(S, "today").length, week: filtered(S, "week").length, open: filtered(S, "open").length, done: filtered(S, "done").length };
    const seg = h("div", { class: "pl-seg" }, [["today", "Today"], ["week", "This week"], ["open", "All open"], ["done", "Done"]].map(([k, l]) =>
      h("button", { type: "button", class: "pl-seg-btn", "aria-pressed": taskFilter === k ? "true" : "false", onclick: () => { taskFilter = k; drawTasks(); } }, `${l} (${counts[k]})`)));
    const list = filtered(S, taskFilter);
    p.appendChild(h("div", { class: "card" },
      h("div", { class: "lp-mini-head" }, seg, taskFilter === "done" && list.length ? h("button", { type: "button", class: "small-btn danger", onclick: () => { if (!confirm("Delete all finished tasks?")) return; mutate(s => { s.tasks = s.tasks.filter(t => !t.done); }); drawTasks(); } }, "Clear done") : null),
      taskList(list, drawTasks, false)));
  }

  /* ----- TEMPLATES ----- */
  function drawTemplates() {
    const p = panels.templates; p.innerHTML = "";
    const S = read();
    const card = h("div", { class: "card" });
    const list = h("div", { class: "lp-tpls" });
    templates(S).forEach(t => {
      list.appendChild(h("div", { class: "lp-tpl" },
        h("div", { class: "lp-tpl-head" }, h("strong", null, t.name), t.builtIn ? h("small", { class: "lp-muted" }, "Built-in") : null),
        h("div", { class: "lp-tpl-bar" }, t.plan.segments.map(s => h("i", { style: { flex: String(+s.min || 1), background: TYPE(s.type)[2] }, title: `${s.title || TYPE(s.type)[1]} · ${s.min} min` }))),
        h("small", { class: "lp-muted" }, tplSummary(t)),
        h("div", { class: "lp-row" },
          h("button", { type: "button", class: "small-btn", onclick: () => dialog("Use template", t.name, close => slotPicker(day, (d, pid) => { if (applyTemplate(t, d, pid)) { close(); day = d; weekOf = d; sel = pid; show("day"); } }, "Use")) }, "Use…"),
          t.builtIn ? null : h("button", { type: "button", class: "small-btn", onclick: () => { const n = prompt("Rename template:", t.name); if (n && n.trim()) { mutate(s => { const x = s.templates.find(y => y.id === t.id); if (x) x.name = n.trim(); }); drawTemplates(); } } }, "Rename"),
          t.builtIn ? null : h("button", { type: "button", class: "small-btn danger", onclick: () => { if (!confirm(`Delete the template "${t.name}"?`)) return; mutate(s => { s.templates = s.templates.filter(y => y.id !== t.id); }); drawTemplates(); } }, "Delete"))));
    });
    card.append(h("p", { class: "help lp-help" }, "Save any lesson as a template from its More menu."), list);
    p.appendChild(card);
  }

  /* ----- BELL SCHEDULE ----- */
  function drawSchedule() {
    const p = panels.schedule; p.innerHTML = "";
    const S = read();
    if (!schedById(S, schedEdit)) schedEdit = (S.schedules[0] || {}).id || null;
    const sc = schedById(S, schedEdit);
    const save = fn => { mutate(s => fn(s, schedById(s, schedEdit))); drawSchedule(); };

    // schedules
    const chips = h("div", { class: "pl-seg" }, S.schedules.map(x => h("button", { type: "button", class: "pl-seg-btn", "aria-pressed": x.id === schedEdit ? "true" : "false", onclick: () => { schedEdit = x.id; drawSchedule(); } }, x.name)),
      h("button", { type: "button", class: "pl-seg-btn lp-addchip", onclick: () => { const n = prompt("New schedule name (e.g. Fast day, Assembly):"); if (!n || !n.trim()) return; const id = uid(); mutate(s => { s.schedules.push({ id, name: n.trim(), periods: [] }); }); schedEdit = id; drawSchedule(); } }, "+ New"));
    const card = h("div", { class: "card" }, h("div", { class: "lp-mini-head" }, h("h2", { class: "lp-h2" }, "Schedules"),
      sc ? smallMenu(sc.name, [
        ["Rename…", () => { const n = prompt("Rename schedule:", sc.name); if (n && n.trim()) save((s, x) => { x.name = n.trim(); }); }],
        ["Duplicate", () => { const id = uid(); mutate(s => { const x = JSON.parse(JSON.stringify(schedById(s, schedEdit))); x.id = id; x.name += " (copy)"; x.periods.forEach(q => { q.id = uid(); }); s.schedules.push(x); }); schedEdit = id; drawSchedule(); }],
        ["Delete schedule", () => { if (S.schedules.length < 2) { alert("Keep at least one schedule."); return; } if (!confirm(`Delete "${sc.name}"? Plans saved on its periods stay saved but won't show.`)) return; mutate(s => { s.schedules = s.schedules.filter(x => x.id !== schedEdit); Object.keys(s.week).forEach(k => { if (s.week[k] === schedEdit) s.week[k] = ""; }); Object.keys(s.overrides).forEach(k => { if (s.overrides[k] === schedEdit) delete s.overrides[k]; }); }); schedEdit = null; drawSchedule(); }, "danger"]
      ], { right: true }) : null), chips);
    p.appendChild(card);
    if (sc) {
      const tbl = h("div", { class: "lp-ptable" });
      const ps = sortP(sc.periods);
      ps.forEach(per => {
        const upd = (k, v) => save((s, x) => { const q = x.periods.find(y => y.id === per.id); if (q) q[k] = v; });
        const nm = h("input", { type: "text", class: "pl-dt lp-pname", value: per.name, "aria-label": "Period name", onchange: e => upd("name", e.target.value.trim() || per.name) });
        const st = h("input", { type: "time", class: "pl-dt", value: per.start, "aria-label": "Start", onchange: e => { if (e.target.value) { const len = plen(per); save((s, x) => { const q = x.periods.find(y => y.id === per.id); q.start = e.target.value; if (toMin(q.end) <= toMin(q.start)) q.end = hhmm(toMin(q.start) + (len > 0 ? len : 45)); }); } } });
        const en = h("input", { type: "time", class: "pl-dt", value: per.end, "aria-label": "End", onchange: e => { if (e.target.value && toMin(e.target.value) > toMin(per.start)) upd("end", e.target.value); else e.target.value = per.end; } });
        const kd = h("select", { class: "pl-select", "aria-label": "Kind", onchange: e => upd("kind", e.target.value) }, KINDS.map(([k, l]) => h("option", { value: k }, l))); kd.value = per.kind || "class";
        tbl.appendChild(h("div", { class: "lp-prow" + (per.kind !== "class" ? " brk" : "") }, nm, h("span", { class: "lp-ptimes" }, st, h("span", null, "–"), en), h("span", { class: "lp-plen" }, plen(per) + " min"), kd,
          ibtn("x", "Delete period", () => { if (!confirm(`Delete ${per.name}?`)) return; save((s, x) => { x.periods = x.periods.filter(y => y.id !== per.id); }); }, "danger")));
      });
      if (!ps.length) tbl.appendChild(h("p", { class: "lp-muted" }, "No periods yet."));
      const addP = () => save((s, x) => {
        const sorted = sortP(x.periods), last = sorted[sorted.length - 1], lastClass = sorted.filter(q => q.kind === "class").pop();
        const len = lastClass ? plen(lastClass) : 45, st = last ? toMin(last.end) + (last.kind === "class" ? 5 : 0) : 8 * 60 + 30;
        const num = x.periods.filter(q => q.kind === "class").length + 1;
        x.periods.push({ id: uid(), name: "Period " + num, start: hhmm(st), end: hhmm(st + len), kind: "class" });
      });
      card.append(tbl, h("div", { class: "lp-row lp-gap" }, h("button", { type: "button", class: "small-btn", onclick: addP }, "+ Add period"),
        h("button", { type: "button", class: "small-btn", onclick: () => { const n = prompt("Break name:", "Break"); if (!n) return; save((s, x) => { const last = sortP(x.periods).pop(), st = last ? toMin(last.end) : 10 * 60; x.periods.push({ id: uid(), name: n.trim() || "Break", start: hhmm(st), end: hhmm(st + 15), kind: "break" }); }); } }, "+ Add break")));
    }

    // weekdays
    const wk = h("div", { class: "lp-wk" });
    DAYS.forEach((dn, i) => {
      const s = h("select", { class: "pl-select", "aria-label": dn + " schedule", onchange: e => { mutate(x => { x.week[i] = e.target.value; }); } }, h("option", { value: "" }, "No school"), S.schedules.map(x => h("option", { value: x.id }, x.name)));
      s.value = S.week[i] || "";
      const cb = h("input", { type: "checkbox", "aria-label": "Show " + dn + " in week view" }); cb.checked = (S.show || []).includes(i);
      cb.addEventListener("change", () => mutate(x => { const set = new Set(x.show || []); cb.checked ? set.add(i) : set.delete(i); x.show = [...set].sort(); }));
      wk.appendChild(h("div", { class: "lp-wkrow" }, h("strong", null, dn), s, h("label", { class: "lp-wkshow" }, cb, h("span", null, "In week"))));
    });
    p.appendChild(h("div", { class: "card" }, h("h2", { class: "lp-h2" }, "Days of the week"), wk));

    // special days
    const od = h("input", { type: "date", class: "pl-dt", value: today(), "aria-label": "Date" });
    const os = h("select", { class: "pl-select", "aria-label": "Schedule" }, S.schedules.map(x => h("option", { value: x.id }, x.name)), h("option", { value: "" }, "No school"));
    const ol = Object.keys(S.overrides).sort().filter(d => d >= addDays(today(), -30));
    p.appendChild(h("div", { class: "card" }, h("h2", { class: "lp-h2" }, "Special days"),
      h("div", { class: "lp-row" }, od, os, h("button", { type: "button", class: "small-btn", onclick: () => { if (!od.value) return; mutate(x => { x.overrides[od.value] = os.value; }); drawSchedule(); } }, "Add")),
      ol.length ? h("ul", { class: "lp-ovr" }, ol.map(d => h("li", null, h("strong", null, fmt(d, { weekday: "short", month: "short", day: "numeric", year: "numeric" })), h("span", null, S.overrides[d] ? (schedById(S, S.overrides[d]) || { name: "?" }).name : "No school"),
        ibtn("x", "Remove", () => { mutate(x => { delete x.overrides[d]; }); drawSchedule(); }, "danger")))) : null));
  }

  /* ================= RUN LESSON ================= */
  function runLesson(d, pid) {
    const S = read(), per = findPeriod(S, d, pid), plan = planOf(S, d, pid);
    if (!per) return;
    const segs = plan && plan.segments.length ? plan.segments : [{ title: per.name, type: "other", min: plen(per) }];
    const ends = []; segs.reduce((a, s, i) => (ends[i] = a + (+s.min || 0) * 60000), 0);
    const pStart = parseDay(d).getTime() + toMin(per.start) * 60000;
    // live if it's this period right now; otherwise start the clock now
    let t0 = Date.now() >= pStart && Date.now() < pStart + plen(per) * 60000 ? pStart : Date.now();
    let paused = null;
    const el = h("div", { class: "lp-run lp-ui", role: "dialog", "aria-label": "Run lesson" });
    const T = { kick: h("div", { class: "lp-run-kick" }), title: h("div", { class: "lp-run-title" }), type: h("div", { class: "lp-run-type" }), time: h("div", { class: "lp-run-time" }), bar: h("div", { class: "lp-run-bar" }, h("i")), notes: h("div", { class: "lp-run-notes" }), next: h("div", { class: "lp-run-next" }), steps: h("div", { class: "lp-run-steps" }) };
    const elapsed = () => (paused != null ? paused : Date.now()) - t0;
    const idx = () => { const e = elapsed(); const i = ends.findIndex(x => e < x); return i < 0 ? segs.length : i; };
    const jump = i => { i = Math.max(0, Math.min(segs.length, i)); const at = i === 0 ? 0 : ends[i - 1]; t0 = (paused != null ? paused : Date.now()) - at; tick(); };
    const pauseBtn = h("button", { type: "button", class: "lp-run-b", onclick: () => { if (paused == null) { paused = Date.now(); pauseBtn.textContent = "Resume"; } else { t0 += Date.now() - paused; paused = null; pauseBtn.textContent = "Pause"; } tick(); } }, "Pause");
    const fsBtn = h("button", { type: "button", class: "lp-run-b", onclick: () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); else if (el.requestFullscreen) el.requestFullscreen().catch(() => {}); } }, "Full screen");
    const close = () => { clearInterval(iv); document.removeEventListener("keydown", key); if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); el.remove(); };
    const key = e => { if (e.key === "Escape" && !document.fullscreenElement) close(); else if (e.key === "ArrowRight") jump(idx() + 1); else if (e.key === "ArrowLeft") jump(idx() - 1); else if (e.key === " ") { e.preventDefault(); pauseBtn.click(); } };
    el.append(h("div", { class: "lp-run-top" }, T.kick, h("button", { type: "button", class: "lp-run-x", "aria-label": "Close", onclick: close }, "×")),
      h("div", { class: "lp-run-mid" }, T.type, T.title, T.time, T.bar, T.notes),
      h("div", { class: "lp-run-bottom" }, T.next, T.steps,
        h("div", { class: "lp-run-ctl" },
          h("button", { type: "button", class: "lp-run-b", onclick: () => jump(idx() - 1) }, "‹ Back"),
          pauseBtn,
          h("button", { type: "button", class: "lp-run-b", onclick: () => { t0 += 60000; tick(); } }, "+1 min"),
          h("button", { type: "button", class: "lp-run-b gold", onclick: () => jump(idx() + 1) }, "Next ›"),
          fsBtn)));
    function tick() {
      const i = idx(), e = elapsed(), endClock = toMin(per.start) + Math.round(ends[ends.length - 1] / 60000);
      T.kick.textContent = `${per.name}${plan && plan.title ? " · " + plan.title : ""}`;
      T.steps.innerHTML = "";
      segs.forEach((s, j) => T.steps.appendChild(h("i", { class: j < i ? "done" : j === i ? "on" : "", style: { flex: String(+s.min || 1), "--c": TYPE(s.type)[2] } })));
      if (i >= segs.length) {
        T.type.textContent = ""; T.title.textContent = "Done"; T.time.textContent = "0:00"; T.bar.firstChild.style.width = "100%"; T.notes.textContent = ""; T.next.textContent = "";
        el.style.setProperty("--c", "#2f8f57"); return;
      }
      const s = segs[i], ty = TYPE(s.type), start = i ? ends[i - 1] : 0, left = Math.max(0, ends[i] - e), len = ends[i] - start;
      el.style.setProperty("--c", ty[2]);
      T.type.textContent = ty[1] + (paused != null ? " · paused" : "");
      T.title.textContent = s.title || ty[1];
      const sec = Math.ceil(left / 1000); T.time.textContent = `${Math.floor(sec / 60)}:${pad(sec % 60)}`;
      T.time.classList.toggle("low", sec <= 60);
      T.bar.firstChild.style.width = Math.max(0, Math.min(100, (e - start) / len * 100)) + "%";
      T.notes.textContent = [s.notes, s.materials ? "Materials: " + s.materials : ""].filter(Boolean).join("  ·  ");
      const nx = segs[i + 1];
      T.next.textContent = nx ? `Next: ${nx.title || TYPE(nx.type)[1]} · ${nx.min} min` : `Last segment · class ends ${clock(endClock)}`;
    }
    document.addEventListener("keydown", key);
    document.body.appendChild(el); tick();
    const iv = setInterval(() => { if (!el.isConnected) { clearInterval(iv); return; } tick(); }, 250);
  }

  /* ================= PRINT ================= */
  function printPages(pages) {
    injectCSS();
    let area = document.getElementById("lp-print");
    if (!area) { area = h("div", { id: "lp-print" }); document.body.appendChild(area); }
    area.innerHTML = ""; pages.forEach(pg => area.appendChild(pg));
    document.body.classList.add("lp-printing");
    const done = () => { document.body.classList.remove("lp-printing"); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    setTimeout(() => { window.print(); if (!("onafterprint" in window)) setTimeout(done, 1000); }, 50);
  }
  const pHead = (title, sub) => h("div", { class: "lpp-head" }, h("div", null, h("h1", null, title), sub ? h("p", null, sub) : null), h("div", { class: "lpp-who" }, teacherName()));
  function planBlock(S, d, per, showDate) {
    const plan = planOf(S, d, per.id) || blankPlan(), st = toMin(per.start), len = plen(per);
    const box = h("section", { class: "lpp-plan" },
      h("div", { class: "lpp-plan-head" }, h("h2", null, per.name + (plan.title ? " — " + plan.title : "")),
        h("span", null, (showDate ? fmt(d, { weekday: "short", month: "short", day: "numeric" }) + " · " : "") + range(st, st + len, true) + " · " + len + " min" + (!isEmpty(plan) ? " · " + STAT(plan.status)[1] : ""))));
    if (isEmpty(plan)) { box.appendChild(h("p", { class: "lpp-none" }, "No plan.")); return box; }
    const meta = [["Objectives", plan.objectives], ["Standards", plan.standards]].filter(x => x[1]);
    if (meta.length) box.appendChild(h("div", { class: "lpp-meta" }, meta.map(([l, v]) => h("div", null, h("b", null, l), h("p", null, v)))));
    if (plan.segments.length) {
      let t = st;
      box.appendChild(h("table", { class: "lpp-table" },
        h("thead", null, h("tr", null, h("th", null, "Time"), h("th", null, "Min"), h("th", null, "Type"), h("th", null, "Activity"), h("th", null, "Notes / materials"))),
        h("tbody", null, plan.segments.map(s => { const a = t, b = t + (+s.min || 0); t = b; const ty = TYPE(s.type);
          return h("tr", null, h("td", { class: "nw" }, range(a, b)), h("td", { class: "num" }, String(s.min)), h("td", null, h("span", { class: "lpp-type", style: { "--c": ty[2] } }, ty[1])), h("td", null, h("b", null, s.title || ty[1])),
            h("td", null, [s.notes, s.materials ? "Materials: " + s.materials : "", s.link].filter(Boolean).join("\n"))); }))));
      const used = total(plan);
      if (used !== len) box.appendChild(h("p", { class: "lpp-note" }, used > len ? `${used - len} min over the period.` : `${len - used} min not planned.`));
    }
    const extra = [];
    if (plan.materials.length) extra.push(h("div", null, h("b", null, "Materials"), h("ul", { class: "lpp-check" }, plan.materials.map(m => h("li", { class: m.done ? "done" : "" }, m.text)))));
    if (plan.homework) extra.push(h("div", null, h("b", null, "Homework"), h("p", null, plan.homework)));
    if (extra.length) box.appendChild(h("div", { class: "lpp-meta" }, extra));
    box.appendChild(h("div", { class: "lpp-refl" }, h("b", null, "Reflection"), plan.reflection ? h("p", null, plan.reflection) : h("div", { class: "lpp-lines" })));
    return box;
  }
  function dayPage(S, d) {
    const ps = periodsFor(S, d), sc = schedFor(S, d), blocks = S.blocks[d] || [];
    const pg = h("div", { class: "lpp-page" }, pHead("Lesson Plans", fmt(d, { weekday: "long", month: "long", day: "numeric", year: "numeric" }) + (sc ? " · " + sc.name + " schedule" : " · No school")));
    const items = ps.map(p => ({ s: toMin(p.start), e: toMin(p.end), name: p.name, title: (planOf(S, d, p.id) || {}).title || "", brk: p.kind !== "class" }))
      .concat(blocks.map(b => ({ s: toMin(b.start), e: toMin(b.end), name: b.title, title: "", brk: true }))).sort((a, b) => a.s - b.s);
    if (items.length) pg.appendChild(h("table", { class: "lpp-table lpp-glance" }, h("tbody", null, items.map(it => h("tr", { class: it.brk ? "brk" : "" }, h("td", { class: "nw" }, range(it.s, it.e)), h("td", null, h("b", null, it.name)), h("td", null, it.title))))));
    const tasks = S.tasks.filter(t => !t.done && t.due === d);
    if (tasks.length) pg.appendChild(h("div", { class: "lpp-meta" }, h("div", null, h("b", null, "Tasks"), h("ul", { class: "lpp-check" }, tasks.map(t => h("li", null, t.title))))));
    ps.filter(p => !isEmpty(planOf(S, d, p.id))).forEach(p => pg.appendChild(planBlock(S, d, p)));
    return pg;
  }
  function printPeriod(d, pid) {
    const S = read(), per = findPeriod(S, d, pid); if (!per) return;
    const pg = h("div", { class: "lpp-page" }, pHead("Lesson Plan", fmt(d, { weekday: "long", month: "long", day: "numeric", year: "numeric" })), planBlock(S, d, per));
    printPages([pg]);
  }
  function printDay(d) { printPages([dayPage(read(), d)]); }
  function printWeek(of, full) {
    const S = read(), days = weekDays(S, of);
    const names = [];
    days.forEach(d => periodsFor(S, d).forEach(p => { if (!names.some(n => n.name === p.name)) names.push({ name: p.name, s: toMin(p.start) }); }));
    names.sort((a, b) => a.s - b.s);
    const pg = h("div", { class: "lpp-page lpp-land" }, pHead("Week Plan", "Week of " + fmt(weekStart(of), { month: "long", day: "numeric", year: "numeric" })),
      h("table", { class: "lpp-table lpp-week" },
        h("thead", null, h("tr", null, h("th", null, ""), days.map(d => h("th", null, fmt(d, { weekday: "short", month: "short", day: "numeric" }))))),
        h("tbody", null, names.map(n => h("tr", null, h("th", null, n.name), days.map(d => {
          const p = periodsFor(S, d).find(x => x.name === n.name); if (!p) return h("td", { class: "off" }, "");
          const plan = planOf(S, d, p.id);
          return h("td", { class: p.kind !== "class" ? "brk" : "" }, h("small", null, range(toMin(p.start), toMin(p.end))), plan && plan.title ? h("b", null, plan.title) : null,
            plan && plan.segments.length ? h("span", null, plan.segments.map(s => s.title || TYPE(s.type)[1]).join(" · ")) : null, plan && plan.homework ? h("em", null, "HW: " + plan.homework) : null);
        }))))));
    printPages([pg].concat(full ? days.filter(d => periodsFor(S, d).some(p => !isEmpty(planOf(S, d, p.id)))).map(d => dayPage(S, d)) : []));
  }
  function printTasks() {
    const S = read(), list = S.tasks.filter(t => !t.done).sort(taskSort);
    printPages([h("div", { class: "lpp-page" }, pHead("Tasks", fmt(today(), { weekday: "long", month: "long", day: "numeric", year: "numeric" })),
      list.length ? h("ul", { class: "lpp-check lpp-tasks" }, list.map(t => h("li", null, t.title, t.due ? h("small", null, "  " + dueLabel(t)) : null, t.pri === "high" ? h("small", null, "  · High") : null))) : h("p", null, "No open tasks."))]);
  }

  /* ================= FILE ================= */
  function exportJSON() {
    const blob = new Blob([JSON.stringify(read(), null, 2)], { type: "application/json" });
    const a = h("a", { href: URL.createObjectURL(blob), download: `Lesson plans - ${today()}.json` });
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  function importJSON(file) {
    const r = new FileReader();
    r.onload = () => {
      let x; try { x = JSON.parse(r.result); } catch { alert("That file isn't a lesson plan backup."); return; }
      if (!x || typeof x !== "object" || !Array.isArray(x.schedules) || typeof x.plans !== "object") { alert("That file isn't a lesson plan backup."); return; }
      const n = Object.keys(x.plans || {}).length;
      if (!confirm(`Replace your lesson plans, schedules and tasks with this file's (${n} plan${n === 1 ? "" : "s"})?`)) return;
      write(Object.assign(defaults(), x)); sel = null; schedEdit = null; redraw();
    };
    r.readAsText(file);
  }

  /* ================= HOME PAGE CARDS ================= */
  const dashCard = (title, link, linkTab, ...kids) => h("section", { class: "th-card lp-dash lp-ui" },
    h("div", { class: "th-card-head" }, h("h3", null, title), h("a", { href: "teacher-tools.html#lessons", class: "th-more", onclick: () => setGoto({ tab: linkTab }) }, link)), ...kids);
  const live = (el, draw, ms) => { const iv = setInterval(() => { if (!el.isConnected) { if (el.dataset.seen) clearInterval(iv); return; } el.dataset.seen = "1"; if (!el.contains(document.activeElement)) draw(); }, ms); };

  function todayCard() {
    injectCSS();
    const body = h("div", { class: "lp-dash-body" });
    const el = dashCard("Today's lessons", "Lesson Plans", "day", body);
    const draw = () => {
      body.innerHTML = "";
      const S = read(), d = today(), c = current(S), n = nowMin();
      const items = c.ps.map(p => ({ s: toMin(p.start), e: toMin(p.end), p })).concat((S.blocks[d] || []).map(b => ({ s: toMin(b.start), e: toMin(b.end), b }))).sort((a, b) => a.s - b.s);
      if (!items.length) { body.appendChild(h("p", { class: "th-none" }, schedFor(S, d) ? "Nothing scheduled today." : "No school today.")); return; }
      if (c.p) {
        const left = c.segEnd != null ? c.segEnd - n : null;
        body.appendChild(h("div", { class: "lp-dash-now", style: { "--c": c.seg ? TYPE(c.seg.type)[2] : "var(--gold)" } },
          h("small", null, "Now · " + c.p.name + " · " + minsLeft(c.left)),
          h("strong", null, c.seg ? (c.seg.title || TYPE(c.seg.type)[1]) : (c.plan && c.plan.title) || c.p.name),
          c.seg ? h("span", null, minsLeft(left) + " in this part" + (() => { const i = c.plan.segments.indexOf(c.seg), nx = c.plan.segments[i + 1]; return nx ? " · next: " + (nx.title || TYPE(nx.type)[1]) : ""; })()) : null,
          h("button", { type: "button", class: "small-btn", onclick: () => runLesson(d, c.p.id) }, "Run lesson")));
      }
      body.appendChild(h("ul", { class: "th-list lp-dash-list" }, items.map(it => {
        const now = it.s <= n && n < it.e, past = it.e <= n;
        if (it.b) return h("li", { class: "lp-dash-b" + (now ? " today" : past ? " past" : "") }, h("span", { class: "lp-dash-t" }, range(it.s, it.e)), h("strong", null, it.b.title));
        const plan = planOf(S, d, it.p.id), st = plan && !isEmpty(plan) ? STAT(plan.status) : null;
        return h("li", { class: (now ? "today" : past ? "past" : "") + (it.p.kind !== "class" ? " lp-dash-b" : "") },
          h("span", { class: "lp-dash-t" }, range(it.s, it.e)),
          h("a", { class: "lp-dash-a", href: "teacher-tools.html#lessons", onclick: () => setGoto({ date: d, pid: it.p.id }) }, h("strong", null, it.p.name), plan && plan.title ? h("span", null, plan.title) : it.p.kind === "class" ? h("span", { class: "lp-muted" }, "No plan") : null),
          st ? h("span", { class: "lp-pill", style: { "--c": st[2] } }, st[1]) : null);
      })));
    };
    draw(); live(el, draw, 30000);
    return el;
  }

  function tasksCard() {
    injectCSS();
    const body = h("div", { class: "lp-dash-body" });
    const el = dashCard("Tasks", "All tasks", "tasks", body);
    const draw = () => {
      body.innerHTML = "";
      const S = read(), open = S.tasks.filter(t => !t.done).sort(taskSort), shown = open.slice(0, 8);
      const inp = h("input", { type: "text", class: "pl-dt lp-grow", placeholder: "Add a task…", "aria-label": "New task" });
      const due = h("select", { class: "pl-select lp-dash-due", "aria-label": "Due" }, h("option", { value: "" }, "No date"), h("option", { value: today() }, "Today"), h("option", { value: addDays(today(), 1) }, "Tomorrow"));
      const add = () => { const v = inp.value.trim(); if (!v) { inp.focus(); return; } mutate(s => { s.tasks.push({ id: uid(), title: v, due: due.value, pri: "normal", done: false, created: Date.now() }); }); draw(); body.querySelector("input[type=text]").focus(); };
      inp.addEventListener("keydown", e => { if (e.key === "Enter") add(); });
      body.append(h("div", { class: "lp-row lp-dash-add" }, inp, due, h("button", { type: "button", class: "small-btn", onclick: add }, "Add")), taskList(shown, draw, "dash", true));
      if (open.length > shown.length) body.appendChild(h("p", { class: "th-none" }, `+ ${open.length - shown.length} more`));
    };
    draw(); live(el, draw, 60000);
    return el;
  }

  /* ================= STYLES ================= */
  function injectCSS() {
    if (document.getElementById("lp-style")) return;
    const css = `
#lessons .lp-head { display: flex; flex-direction: column; align-items: flex-start; gap: 10px; padding: 20px 28px; }
#lessons .lp-head .page-title { margin: 0; }
.lp-head-act { display: flex; gap: 8px; flex-wrap: wrap; }
.lp-dd { padding: 8px 14px !important; font-size: .9rem !important; }
.lp-panel .card { padding: 18px 20px; margin-bottom: 16px; }
.lp-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
.lp-nav { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.lp-nav-t { display: flex; flex-direction: column; min-width: 0; }
.lp-nav-t strong { color: var(--navy); font-family: var(--serif); font-size: 1.45rem; line-height: 1.15; }
.lp-nav-t small { color: var(--muted); }
.lp-nav-t small a { color: var(--gold); font-weight: 600; }
.lp-schedpick { display: flex; align-items: center; gap: 8px; color: var(--muted); font-size: .9rem; }
.lp-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.lp-grow { flex: 1 1 160px; min-width: 0; }
.lp-gap { margin-top: 12px; }
.lp-muted { color: var(--muted); }
.lp-msg { color: #2f6b3f; font-size: .9rem; }
.lp-link { background: none; border: 0; padding: 4px 0; color: var(--gold); font: 600 .9rem var(--sans); cursor: pointer; }
.lp-link:hover { text-decoration: underline; }
.lp-h2 { font-family: var(--serif); color: var(--navy); font-size: 1.5rem; margin: 0 0 10px; }
.lp-h3 { font: 600 .78rem var(--sans); letter-spacing: 1.5px; text-transform: uppercase; color: var(--muted); margin: 18px 0 8px; }
.lp-mini-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 8px; }
.lp-mini-head .lp-h3, .lp-mini-head .lp-h2 { margin: 0; }
.lp-ib { display: inline-grid; place-items: center; width: 32px; height: 32px; flex: none; border: 1px solid transparent; border-radius: 8px; background: none; color: var(--muted); cursor: pointer; padding: 0; }
.lp-ib svg { width: 17px; height: 17px; }
.lp-ib:hover { border-color: var(--border); color: var(--navy); background: #fff; }
.lp-ib.danger:hover { color: #b42318; border-color: #f0c9c4; }
.lp-pill { display: inline-block; padding: 2px 9px; border-radius: 999px; font: 600 .72rem var(--sans); color: var(--c); background: color-mix(in srgb, var(--c) 13%, #fff); border: 1px solid color-mix(in srgb, var(--c) 30%, #fff); white-space: nowrap; }
.lp-meter { display: block; height: 4px; border-radius: 4px; background: #eee7da; overflow: hidden; margin-top: 6px; }
.lp-meter i { display: block; height: 100%; background: var(--gold); border-radius: 4px; }
.lp-meter.over i { background: #b42318; }
.lp-meter.big { height: 7px; flex: 1 1 120px; margin: 0; max-width: 260px; }
/* day */
.lp-day { display: grid; grid-template-columns: minmax(250px, 330px) minmax(0, 1fr); gap: 16px; align-items: start; }
.lp-side { position: sticky; top: 12px; }
.lp-tl-list { list-style: none; margin: 0; padding: 0; }
.lp-tl-item { display: flex; align-items: center; border-radius: 10px; margin: 2px 0; position: relative; }
.lp-tl-btn { flex: 1; display: grid; grid-template-columns: 92px minmax(0, 1fr) auto; gap: 8px; align-items: start; text-align: left; background: none; border: 1px solid transparent; border-radius: 10px; padding: 9px 10px; font: inherit; color: inherit; cursor: pointer; min-width: 0; }
.lp-tl-btn:hover { background: var(--cream); }
.lp-tl-item.sel .lp-tl-btn { background: #fff8ea; border-color: var(--gold-soft); }
.lp-tl-time { font-size: .8rem; color: var(--muted); font-variant-numeric: tabular-nums; padding-top: 2px; white-space: nowrap; }
.lp-tl-body { display: flex; flex-direction: column; min-width: 0; }
.lp-tl-body strong { color: var(--navy); font-size: .95rem; }
.lp-tl-title { font-size: .88rem; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lp-tl-title.none { color: var(--muted); font-style: italic; }
.lp-tl-item.lp-brk .lp-tl-btn, .lp-tl-item.lp-block { opacity: .85; }
.lp-tl-item.lp-brk strong, .lp-block strong { font-weight: 500; color: var(--muted); }
.lp-block { padding: 7px 10px; display: grid; grid-template-columns: 92px minmax(0, 1fr) auto; gap: 8px; align-items: center; background: repeating-linear-gradient(135deg, #faf7f1, #faf7f1 6px, #f4efe5 6px, #f4efe5 12px); }
.lp-tl-item.past { opacity: .55; }
.lp-tl-item.now { opacity: 1; }
.lp-tl-item.now::before { content: ""; position: absolute; left: -6px; top: 8px; bottom: 8px; width: 4px; border-radius: 4px; background: var(--gold); }
.lp-now { color: #8a5a00; font-weight: 700; font-size: .78rem; }
.lp-tl-none { color: var(--muted); padding: 8px 0; }
.lp-tl-foot { border-top: 1px solid #f0ebe0; margin-top: 8px; padding-top: 6px; }
.lp-addblock { display: grid; gap: 8px; margin-top: 6px; }
.lp-addblock .pl-dt { padding: 7px 9px; }
.lp-daytasks .lp-row .pl-dt { padding: 7px 10px; }
.lp-empty { text-align: center; color: var(--muted); }
/* plan editor */
.lp-plan { padding: 20px 22px !important; }
.lp-plan-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; flex-wrap: wrap; }
.lp-plan-head h2 { margin: 0; font-family: var(--serif); color: var(--navy); font-size: 1.9rem; line-height: 1.1; }
.lp-kicker { color: var(--gold); font-weight: 700; letter-spacing: 1px; text-transform: uppercase; font-size: .72rem; }
.lp-plan-act { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
.lp-plan-act .small-btn { padding: 8px 12px; }
.lp-run-btn { display: inline-flex; align-items: center; gap: 6px; }
.lp-run-btn span { display: inline-grid; } .lp-run-btn svg { width: 13px; height: 13px; fill: currentColor; }
.lp-stat { display: inline-flex; border: 1px solid var(--border); border-radius: 999px; padding: 3px; margin: 12px 0 4px; background: #fff; }
.lp-stat button { border: 0; background: none; padding: 5px 14px; border-radius: 999px; font: 600 .82rem var(--sans); color: var(--muted); cursor: pointer; }
.lp-stat button[aria-pressed=true] { background: var(--c); color: #fff; }
.lp-in, .lp-title-in { width: 100%; padding: 9px 11px; font: inherit; font-size: .95rem; border: 1px solid var(--border); border-radius: 8px; background: #fff; color: var(--text); resize: vertical; }
.lp-in:focus, .lp-title-in:focus, .lp-seg input:focus, .lp-seg select:focus { outline: 2px solid var(--gold-soft); outline-offset: 0; border-color: var(--gold); }
.lp-title-in { font-family: var(--serif); font-size: 1.35rem; font-weight: 600; color: var(--navy); margin-top: 10px; }
.lp-field { display: flex; flex-direction: column; gap: 4px; margin-top: 10px; }
.lp-field > span { font-size: .8rem; font-weight: 600; color: var(--muted); }
.lp-two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.lp-two > .lp-field { margin-top: 10px; }
.lp-segs { display: grid; grid-template-columns: minmax(0, 1fr); gap: 6px; }
.lp-seg { border: 1px solid var(--border); border-left: 5px solid var(--c); border-radius: 10px; background: #fff; padding: 6px 8px; }
.lp-seg.over { background: #fff6f5; }
.lp-seg.over .lp-seg-time { color: #b42318; }
.lp-seg.drag { opacity: .4; }
.lp-seg.drop { box-shadow: 0 -3px 0 var(--gold); }
.lp-seg-main { display: flex; align-items: center; gap: 6px; }
.lp-grip { display: inline-grid; place-items: center; width: 18px; color: #b8b2a6; cursor: grab; flex: none; }
.lp-grip svg { width: 16px; height: 16px; }
.lp-seg-time { width: 88px; flex: none; font-size: .8rem; color: var(--muted); font-variant-numeric: tabular-nums; }
.lp-seg-type { flex: none; width: 118px; padding: 6px 6px; border: 1px solid var(--border); border-radius: 7px; background: #fff; font: 600 .82rem var(--sans); color: var(--c); }
.lp-seg-title { flex: 1 1 auto; min-width: 60px; padding: 6px 8px; border: 1px solid transparent; border-radius: 7px; font: inherit; font-size: .95rem; background: transparent; color: var(--navy); font-weight: 500; }
.lp-seg-title:hover { border-color: var(--border); }
.lp-seg-minw { display: inline-flex; align-items: center; gap: 3px; flex: none; color: var(--muted); font-size: .8rem; }
.lp-seg-min { width: 54px; padding: 6px 4px; border: 1px solid var(--border); border-radius: 7px; font: inherit; text-align: center; }
.lp-seg-act { display: inline-flex; flex: none; }
.lp-seg.has-more .lp-ib-note { color: var(--gold); }
.lp-seg-more { padding: 6px 0 2px 24px; display: grid; gap: 6px; }
.lp-seg-more .lp-row .lp-in { flex: 1; }
.lp-total { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 10px; font-size: .9rem; color: var(--muted); }
.lp-total.over { color: #b42318; font-weight: 600; }
.lp-total .small-btn { padding: 5px 10px; font-size: .82rem; }
.lp-chips { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-top: 12px; }
.lp-chips-l { font: 600 .75rem var(--sans); text-transform: uppercase; letter-spacing: 1.2px; color: var(--muted); margin-right: 2px; }
.lp-chip { --c: var(--navy); border: 1px solid color-mix(in srgb, var(--c) 35%, #fff); background: color-mix(in srgb, var(--c) 7%, #fff); color: var(--c); padding: 5px 11px; border-radius: 999px; font: 600 .8rem var(--sans); cursor: pointer; }
.lp-chip:hover { background: var(--c); color: #fff; }
.lp-chip-t { border-style: dashed; }
.lp-mats { list-style: none; margin: 0 0 8px; padding: 0; }
.lp-mats li { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 2px 0; }
.lp-mats label { display: flex; gap: 8px; align-items: center; cursor: pointer; }
.lp-mats input { width: 17px; height: 17px; accent-color: var(--navy); }
.lp-mats li.done span { text-decoration: line-through; color: var(--muted); }
.lp-mats .lp-ib { width: 26px; height: 26px; }
.lp-mats + .lp-row .lp-in { flex: 1; width: auto; }
/* dialogs */
.lp-dialog .lp-pick { display: grid; gap: 4px; }
.lp-dialog .lp-pick .pl-dt, .lp-dialog .lp-pick .pl-select { width: 100%; }
.lp-tpl-pick { display: grid; gap: 8px; margin-top: 12px; }
.lp-tpl-opt { text-align: left; border: 1px solid var(--border); background: #fff; border-radius: 10px; padding: 12px 14px; cursor: pointer; font: inherit; display: grid; gap: 2px; }
.lp-tpl-opt:hover { border-color: var(--gold); background: #fffaf0; }
.lp-tpl-opt strong { color: var(--navy); }
.lp-tpl-opt small { color: var(--muted); }
/* week */
.lp-week { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 10px; }
.lp-wday { background: #fff; border: 1px solid var(--border); border-radius: 14px; padding: 8px; display: flex; flex-direction: column; gap: 5px; min-width: 0; }
.lp-wday.today { border-color: var(--gold); box-shadow: 0 0 0 2px var(--gold-soft); }
.lp-wday-head { background: var(--navy); color: #fff; border: 0; border-radius: 10px; padding: 8px 10px; text-align: left; cursor: pointer; display: flex; flex-direction: column; font: inherit; }
.lp-wday.today .lp-wday-head { background: var(--gold); color: var(--navy); }
.lp-wday-head strong { font-size: .95rem; }
.lp-wday-head small { opacity: .8; font-size: .78rem; }
.lp-wcell { --c: var(--border); text-align: left; border: 1px solid var(--border); border-left: 4px solid var(--c); background: #fff; border-radius: 8px; padding: 6px 8px; font: inherit; cursor: pointer; display: flex; flex-direction: column; gap: 1px; min-width: 0; }
.lp-wcell:hover { border-color: var(--gold); }
.lp-wcell-t { display: flex; justify-content: space-between; gap: 6px; font-size: .75rem; color: var(--muted); }
.lp-wcell-t b { color: var(--navy); font-weight: 600; }
.lp-wcell-title { font-size: .86rem; color: var(--text); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lp-wcell-title.none { color: #c3bdb0; }
.lp-wcell-st { font-size: .7rem; font-weight: 700; color: var(--c); text-transform: uppercase; letter-spacing: .5px; }
.lp-wbrk { font-size: .72rem; color: var(--muted); text-align: center; padding: 1px 0; border-top: 1px dashed var(--border); border-bottom: 1px dashed var(--border); }
.lp-wnone { text-align: center; padding: 14px 0; margin: 0; }
/* tasks */
.lp-taskadd .lp-row .pl-dt, .lp-taskadd .pl-select { padding: 10px 12px; }
.lp-tasks { list-style: none; margin: 0; padding: 0; }
.lp-task { display: flex; align-items: center; gap: 8px; padding: 6px 4px 6px 10px; border-top: 1px solid #f0ebe0; border-left: 3px solid var(--c); flex-wrap: wrap; }
.lp-task:first-child { border-top: 0; }
.lp-task-cb input { width: 19px; height: 19px; accent-color: var(--navy); cursor: pointer; display: block; }
.lp-task-title { flex: 1 1 180px; min-width: 0; color: var(--navy); font-weight: 500; }
input.lp-task-title { border: 1px solid transparent; border-radius: 7px; padding: 6px 8px; font: inherit; font-weight: 500; background: transparent; }
input.lp-task-title:hover { border-color: var(--border); }
.lp-task.done .lp-task-title { text-decoration: line-through; color: var(--muted); }
.lp-task-meta { display: inline-flex; align-items: center; gap: 6px; flex-wrap: wrap; font-size: .85rem; color: var(--muted); }
.lp-task-due, .lp-task-pri { padding: 5px 6px; border: 1px solid var(--border); border-radius: 7px; font: inherit; font-size: .85rem; background: #fff; }
.lp-task.late .lp-task-due, .lp-task.late .lp-due { color: #b42318; font-weight: 600; }
.lp-task.late { background: #fff8f7; }
.lp-tlink { background: none; border: 0; padding: 0; font: inherit; font-size: .82rem; color: var(--gold); font-weight: 600; cursor: pointer; text-decoration: none; }
.lp-tlink:hover { text-decoration: underline; }
.lp-tasks-none { color: var(--muted); padding: 6px 0; }
.lp-tasks.compact .lp-task { padding: 5px 2px 5px 8px; }
.lp-tasks.compact .lp-task-title { flex-basis: 120px; font-size: .92rem; }
.lp-daytasks .lp-tasks { margin-bottom: 8px; }
/* templates */
.lp-tpls { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 12px; margin-top: 12px; }
.lp-tpl { border: 1px solid var(--border); border-radius: 12px; padding: 14px; display: grid; gap: 8px; background: #fff; }
.lp-tpl-head { display: flex; justify-content: space-between; gap: 8px; align-items: baseline; }
.lp-tpl-head strong { color: var(--navy); font-size: 1.05rem; }
.lp-tpl-bar { display: flex; height: 10px; border-radius: 6px; overflow: hidden; gap: 2px; }
.lp-tpl .small-btn { padding: 6px 12px; }
.lp-help { margin: 0; }
/* bell schedule */
.lp-ptable { display: grid; gap: 6px; margin-top: 14px; }
.lp-prow { display: grid; grid-template-columns: minmax(120px, 1fr) auto 64px 110px 34px; gap: 8px; align-items: center; }
.lp-prow.brk .lp-pname { color: var(--muted); font-style: italic; }
.lp-prow .pl-dt, .lp-prow .pl-select { padding: 7px 9px; min-width: 0; }
.lp-ptimes { display: inline-flex; align-items: center; gap: 4px; }
.lp-ui .lp-ptimes input.pl-dt { width: 130px; }
.lp-wkshow input { accent-color: var(--navy); }
.lp-plen { font-size: .85rem; color: var(--muted); text-align: right; }
.lp-addchip { border-style: dashed !important; }
.lp-wk { display: grid; gap: 6px; }
.lp-wkrow { display: grid; grid-template-columns: 110px minmax(0, 220px) auto; gap: 10px; align-items: center; }
.lp-wkrow strong { color: var(--navy); font-weight: 600; }
.lp-wkrow .pl-select { padding: 7px 9px; }
.lp-wkshow { display: inline-flex; align-items: center; gap: 6px; font-size: .88rem; color: var(--muted); }
.lp-ovr { list-style: none; padding: 0; margin: 12px 0 0; }
.lp-ovr li { display: flex; align-items: center; gap: 12px; padding: 4px 0; border-top: 1px solid #f0ebe0; }
.lp-ovr li span { color: var(--muted); flex: 1; }
/* home page cards */
.lp-dash { min-width: 0; }
.lp-dash .lp-dash-body { min-width: 0; }
.lp-dash-now { border-left: 4px solid var(--c); background: #fffaf0; border-radius: 10px; padding: 10px 12px; margin-bottom: 8px; display: grid; gap: 2px; }
.lp-dash-now small { color: #8a5a00; font-weight: 700; font-size: .78rem; }
.lp-dash-now strong { color: var(--navy); font-size: 1.1rem; }
.lp-dash-now span { color: var(--muted); font-size: .88rem; }
.lp-dash-now .small-btn { justify-self: start; margin-top: 6px; padding: 6px 12px; font-size: .85rem; }
.lp-dash-list li { flex-wrap: nowrap !important; align-items: center !important; }
.lp-dash-t { width: 84px; flex: none; font-size: .8rem !important; font-variant-numeric: tabular-nums; }
.lp-dash-a { flex: 1; min-width: 0; display: flex; flex-direction: column; text-decoration: none; }
.lp-dash-a span { color: var(--text) !important; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.lp-dash-a span.lp-muted { color: var(--muted) !important; font-style: italic; }
.lp-dash-a:hover strong { text-decoration: underline; }
.lp-dash-b strong { font-weight: 500; color: var(--muted) !important; }
.lp-dash-add { margin-bottom: 6px; flex-wrap: nowrap; }
.lp-dash-add .pl-dt, .lp-dash-add .pl-select { padding: 7px 9px; }
.lp-dash-due { flex: none; width: auto; }
.lp-dash .lp-tasks .lp-task { border-left-width: 3px; }
/* run lesson */
.lp-run { --c: var(--gold); position: fixed; inset: 0; z-index: 2000; background: radial-gradient(circle at 50% 30%, var(--navy-2), var(--navy)); color: #fff; display: flex; flex-direction: column; padding: clamp(14px, 3vw, 36px); font-family: var(--sans); }
.lp-run-top { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
.lp-run-kick { color: var(--gold-soft); font-weight: 600; letter-spacing: 1px; font-size: clamp(.9rem, 1.6vw, 1.15rem); }
.lp-run-x { width: 44px; height: 44px; border-radius: 50%; border: 1px solid rgba(255,255,255,.25); background: none; color: #fff; font-size: 1.6rem; cursor: pointer; }
.lp-run-mid { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; gap: 6px; min-height: 0; }
.lp-run-type { display: inline-block; padding: 4px 16px; border-radius: 999px; background: var(--c); color: #fff; font-weight: 700; letter-spacing: 1.5px; text-transform: uppercase; font-size: clamp(.75rem, 1.3vw, 1rem); }
.lp-run-title { font-family: var(--serif); font-weight: 600; font-size: clamp(2rem, 6vw, 5rem); line-height: 1.05; max-width: 90vw; }
.lp-run-time { font-variant-numeric: tabular-nums; font-weight: 600; font-size: clamp(4rem, 17vw, 13rem); line-height: 1; letter-spacing: -2px; }
.lp-run-time.low { color: #ffb4a8; }
.lp-run-bar { width: min(700px, 86vw); height: 8px; border-radius: 8px; background: rgba(255,255,255,.15); overflow: hidden; }
.lp-run-bar i { display: block; height: 100%; background: var(--c); transition: width .25s linear; }
.lp-run-notes { color: #d8cfbd; max-width: 760px; font-size: clamp(.95rem, 1.6vw, 1.2rem); white-space: pre-wrap; }
.lp-run-bottom { display: grid; gap: 12px; }
.lp-run-next { text-align: center; color: #d8cfbd; font-size: clamp(1rem, 1.8vw, 1.3rem); }
.lp-run-steps { display: flex; gap: 3px; height: 8px; }
.lp-run-steps i { border-radius: 4px; background: rgba(255,255,255,.15); }
.lp-run-steps i.done { background: rgba(255,255,255,.45); }
.lp-run-steps i.on { background: var(--c); }
.lp-run-ctl { display: flex; justify-content: center; gap: 8px; flex-wrap: wrap; }
.lp-run-b { padding: 11px 20px; border-radius: 10px; border: 1px solid rgba(255,255,255,.25); background: rgba(255,255,255,.06); color: #fff; font: 600 1rem var(--sans); cursor: pointer; }
.lp-run-b:hover { background: rgba(255,255,255,.14); }
.lp-run-b.gold { background: var(--gold); border-color: var(--gold); color: var(--navy); }
/* phones & tablets */
@media (max-width: 900px) {
  .lp-day { grid-template-columns: 1fr; }
  .lp-side { position: static; }
  .lp-week { grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); }
}
@media (max-width: 640px) {
  #lessons .lp-head { padding: 14px 16px; }
  .lp-panel .card, .lp-plan { padding: 14px !important; }
  .lp-two { grid-template-columns: 1fr; }
  .lp-tabs button { min-width: 0; flex: 1 1 28%; padding: 9px 6px; font-size: .88rem; }
  .lp-wkrow { grid-template-columns: 1fr 1.4fr auto !important; }
  .lp-wkrow .lp-wkshow { grid-column: auto !important; }
  .lp-wkshow span { display: none; }
  .lp-nav-t strong { font-size: 1.2rem; }
  .lp-bar .pl-dt { flex: 1 1 140px; }
  .lp-schedpick { width: 100%; } .lp-schedpick .pl-select { flex: 1; }
  .lp-seg-main { flex-wrap: wrap; row-gap: 4px; }
  .lp-seg-time { width: auto; flex: 1; }
  .lp-seg-title { order: 5; flex: 1 1 100%; border-color: var(--border); }
  .lp-seg-act { order: 6; margin-left: auto; }
  .lp-seg-minw { order: 6; }
  .lp-seg-more { padding-left: 0; }
  .lp-week { grid-template-columns: 1fr; }
  .lp-prow { grid-template-columns: 1fr auto; }
  .lp-prow .lp-pname { grid-column: 1 / -1; }
  .lp-prow .lp-plen { display: none; }
  .lp-prow .lp-ptimes { grid-column: 1 / -1; }
  .lp-wkrow { grid-template-columns: 1fr 1fr; }
  .lp-wkrow .lp-wkshow { grid-column: 1 / -1; }
  .lp-task-meta { width: 100%; padding-left: 27px; }
  .lp-tasks.compact .lp-task-meta, .lp-dash .lp-task-meta { width: auto; padding-left: 0; }
  .lp-taskadd .lp-row > * { flex: 1 1 auto; }
  .lp-taskadd .lp-grow { flex-basis: 100%; }
  .lp-run-ctl .lp-run-b { padding: 10px 12px; font-size: .9rem; }
}
/* the site's form styles (.portal input…, .portal label, .pl-panel h3) are stronger than plain class names: restate ours */
.lp-ui input[type=text], .lp-ui input[type=date], .lp-ui input[type=time], .lp-ui input[type=url], .lp-ui input[type=number], .lp-ui input[type=search], .lp-ui textarea { width: auto; min-height: 0; background: #fff; margin: 0; }
.lp-ui input.lp-in, .lp-ui textarea.lp-in, .lp-ui input.lp-title-in { width: 100%; padding: 9px 11px; }
.lp-ui input.lp-title-in { font-family: var(--serif); font-size: 1.35rem; font-weight: 600; color: var(--navy); margin-top: 10px; }
.lp-ui input.lp-seg-title { padding: 6px 8px; background: transparent; border: 1px solid transparent; flex: 1 1 auto; width: 0; min-width: 60px; }
.lp-ui input.lp-seg-title:hover { border-color: var(--border); }
.lp-ui input.lp-seg-min { width: 54px; padding: 6px 4px; background: #fff; }
.lp-ui input.lp-task-title { width: 0; padding: 6px 8px; background: transparent; border: 1px solid transparent; }
.lp-ui input.lp-task-title:hover { border-color: var(--border); }
.lp-ui input.lp-task-due { padding: 5px 6px; }
.lp-ui input.pl-dt { padding: 9px 11px; }
.lp-ui .lp-addblock input.pl-dt, .lp-ui .lp-daytasks input.pl-dt, .lp-ui .lp-prow input.pl-dt, .lp-ui .lp-dash-add input.pl-dt { padding: 7px 9px; }
.lp-ui input.lp-grow { flex: 1 1 160px; min-width: 0; width: 0; }
.lp-ui .lp-dash-add input.lp-grow { flex-basis: 100px; }
.lp-ui .lp-prow input.lp-pname { width: 100%; }
.lp-ui label.lp-field { display: flex; margin: 10px 0 0; font-weight: inherit; font-size: inherit; }
.lp-ui label.lp-schedpick, .lp-ui label.lp-wkshow { display: inline-flex; margin: 0; font-weight: inherit; font-size: .88rem; }
.lp-ui label.lp-task-cb, .lp-ui .lp-mats label { display: flex; margin: 0; font-weight: inherit; font-size: inherit; }
.lp-ui .lp-dialog .lp-pick input.pl-dt { width: 100%; }
.lp-ui h3.lp-h3 { font: 600 .78rem var(--sans); letter-spacing: 1.5px; text-transform: uppercase; color: var(--muted); margin: 18px 0 8px; }
.lp-ui .lp-mini-head h3.lp-h3 { margin: 0; }
.lp-ui h2.lp-h2 { font-family: var(--serif); color: var(--navy); font-size: 1.5rem; margin: 0 0 10px; }
.lp-ui .lp-mini-head h2.lp-h2 { margin: 0; }
@media (max-width: 640px) {
  .lp-ui input.lp-seg-title { order: 5; flex: 1 1 100%; border-color: var(--border); }
  .lp-ui .lp-taskadd input.lp-grow { flex-basis: 100%; }
  .lp-ui .lp-bar input.pl-dt { flex: 1 1 140px; }
}
/* printing */
#lp-print { display: none; }
@media print {
  body.lp-printing > *:not(#lp-print) { display: none !important; }
  body.lp-printing { background: #fff !important; display: block !important; padding: 0 !important; margin: 0 !important; }
  body.lp-printing #lp-print { display: block; font-family: var(--sans); color: #1c2333; font-size: 10pt; }
  .lpp-page { break-after: page; page-break-after: always; }
  .lpp-page:last-child { break-after: auto; page-break-after: auto; }
  .lpp-head { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2.5pt solid var(--navy); padding-bottom: 6pt; margin-bottom: 10pt; }
  .lpp-head h1 { font-family: var(--serif); font-size: 22pt; margin: 0; color: var(--navy); line-height: 1.1; }
  .lpp-head p { margin: 2pt 0 0; color: #555; font-size: 10.5pt; }
  .lpp-who { font-family: var(--serif); font-size: 12pt; color: var(--navy); }
  .lpp-plan { break-inside: avoid; page-break-inside: avoid; margin: 0 0 14pt; padding-top: 4pt; }
  .lpp-plan-head { display: flex; justify-content: space-between; align-items: baseline; gap: 10pt; border-bottom: 1pt solid var(--gold-2); padding-bottom: 3pt; margin-bottom: 6pt; }
  .lpp-plan-head h2 { font-family: var(--serif); font-size: 15pt; color: var(--navy); margin: 0; }
  .lpp-plan-head span { font-size: 9pt; color: #555; white-space: nowrap; }
  .lpp-none { color: #888; font-style: italic; margin: 2pt 0; }
  .lpp-meta { display: grid; grid-template-columns: 1fr 1fr; gap: 6pt 16pt; margin: 4pt 0 6pt; }
  .lpp-meta b, .lpp-refl b { font-size: 8pt; text-transform: uppercase; letter-spacing: 1pt; color: #8a6d3b; }
  .lpp-meta p, .lpp-refl p { margin: 1pt 0 0; white-space: pre-wrap; }
  .lpp-table { width: 100%; border-collapse: collapse; margin: 4pt 0; }
  .lpp-table th, .lpp-table td { border: .6pt solid #cfc8b8; padding: 3pt 5pt; text-align: left; vertical-align: top; white-space: pre-wrap; }
  .lpp-table th { background: #f3eee4 !important; font-size: 8.5pt; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .lpp-table td.nw { white-space: nowrap; font-variant-numeric: tabular-nums; }
  .lpp-table td.num { text-align: center; }
  .lpp-type { display: inline-block; border-left: 3pt solid var(--c); padding-left: 4pt; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .lpp-glance { margin-bottom: 10pt; }
  .lpp-glance tr.brk td { color: #777; }
  .lpp-note { color: #b42318; font-size: 8.5pt; margin: 2pt 0; }
  .lpp-check { margin: 2pt 0; padding-left: 0; list-style: none; }
  .lpp-check li::before { content: ""; display: inline-block; width: 7pt; height: 7pt; border: .8pt solid #555; margin-right: 5pt; vertical-align: -1pt; }
  .lpp-check li.done { text-decoration: line-through; color: #777; }
  .lpp-tasks li { padding: 3pt 0; border-bottom: .5pt solid #e5dfd2; }
  .lpp-refl { margin-top: 4pt; }
  .lpp-lines { height: 30pt; background: repeating-linear-gradient(#fff, #fff 14pt, #ccc 14pt, #ccc 14.6pt); -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .lpp-week { table-layout: fixed; }
  .lpp-week thead th:first-child { width: 58pt; }
  .lpp-week th, .lpp-week td { font-size: 8.5pt; }
  .lpp-week td b { display: block; font-size: 9pt; }
  .lpp-week td small { display: block; color: #777; font-size: 7.5pt; }
  .lpp-week td span { display: block; color: #444; font-size: 7.5pt; }
  .lpp-week td em { display: block; color: #8a6d3b; font-size: 7.5pt; }
  .lpp-week td.off { background: #f6f3ec !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .lpp-week td.brk { color: #888; }
  .lpp-week tbody th { white-space: nowrap; }
}
`;
    document.head.appendChild(h("style", { id: "lp-style" }, css));
  }

  window.LessonPlan = { open, todayCard, tasksCard, goto, read, current };
})();
