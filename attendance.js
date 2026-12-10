/* ============================================================
   ATTENDANCE (Teacher Tools)
   Take attendance for any day (Present / Absent / Late / Excused + note),
   see a month at a glance, and totals per student.
   Also period by period: each period of the day (from the Lesson Plans
   bell schedule, or your own list) gets its own marks.
   Linked with Classroom Tools → Students ("Who's here today").
   Saved only on this device: localStorage "teacher_attendance_v1"
   { days: {date: {name: P|A|L|E}}, notes: {date: {name: text}},
     periods: {date: {period name: {name: P|A|L|E}}}, pset: {source, list} }.
   ============================================================ */
(function () {
  const STORE = "teacher_attendance_v1", STUDENTS = "classroom_students_v1";
  const STATUS = [["P", "Present", "#2f8f57"], ["A", "Absent", "#c0392b"], ["L", "Late", "#c9a96a"], ["E", "Excused", "#5b7db8"]];
  const COLOR = { P: "#2f8f57", A: "#c0392b", L: "#c9a96a", E: "#5b7db8" };
  const CYCLE = { "": "P", P: "A", A: "L", L: "E", E: "" };
  const DEFAULT_LIST = ["Period 1", "Period 2", "Period 3", "Period 4", "Period 5", "Period 6", "Period 7"];
  const label = k => (STATUS.find(s => s[0] === k) || [k, k])[1];
  const pad = n => String(n).padStart(2, "0");
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => iso(new Date());
  const parseDay = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const fmt = (s, o) => parseDay(s).toLocaleDateString("en-US", o || { weekday: "long", month: "long", day: "numeric", year: "numeric" });

  /* ---------- data ---------- */
  function read() { try { const s = JSON.parse(localStorage.getItem(STORE) || "null"); if (s && s.days) return s; } catch {} return { days: {}, notes: {} }; }
  function write(s) { try { localStorage.setItem(STORE, JSON.stringify(s)); } catch {} }
  function classList() { try { const s = JSON.parse(localStorage.getItem(STUDENTS) || "null"); return s && Array.isArray(s.names) ? s.names : []; } catch { return []; } }
  // keep Classroom Tools' "who's here today" in step with today's attendance
  function syncClassroomAbsent(dayRec) {
    try {
      const s = JSON.parse(localStorage.getItem(STUDENTS) || "null"); if (!s) return;
      // once attendance is taken today, only Present / Late count as here in Classroom Tools
      const rec = dayRec || {}, taken = Object.keys(rec).length > 0;
      const absent = taken ? s.names.filter(n => !(rec[n] === "P" || rec[n] === "L")) : [];
      s.absent = absent; s.day = today(); localStorage.setItem(STUDENTS, JSON.stringify(s));
    } catch {}
  }
  // called by Classroom Tools when someone is marked here / absent today
  function markToday(name, absent) {
    const S = read(), d = today(), day = S.days[d] || (S.days[d] = {});
    if (absent) day[name] = day[name] === "E" ? "E" : "A";
    else if (day[name] === "A" || day[name] === "E") day[name] = "P";
    else if (!day[name]) day[name] = "P";
    write(S);
  }
  function stats(name, from, to) {
    const S = read(), c = { P: 0, A: 0, L: 0, E: 0 }, list = [];
    Object.keys(S.days).sort().forEach(d => { if (d < from || d > to) return; const v = S.days[d][name]; if (!v) return; c[v]++; if (v !== "P") list.push({ date: d, status: v, note: ((S.notes || {})[d] || {})[name] || "" }); });
    const taken = c.P + c.A + c.L + c.E;
    return { c, taken, list, pct: taken - c.E > 0 ? Math.round((c.P + c.L) / (taken - c.E) * 1000) / 10 : null };
  }

  /* ---------- periods ---------- */
  const pset = S => { const x = (S || read()).pset || {}; return { source: x.source === "list" ? "list" : "bell", list: Array.isArray(x.list) && x.list.length ? x.list : DEFAULT_LIST }; };
  const toMin = t => { const m = /^(\d+):(\d+)/.exec(t || ""); return m ? +m[1] * 60 + +m[2] : null; };
  const clock = t => { const m = toMin(t); if (m == null) return ""; const h = Math.floor(m / 60), mi = m % 60; return `${h % 12 || 12}:${pad(mi)}`; };
  // the bell schedule (Lesson Plans) for a date: class periods only, in time order
  function bellFor(date) {
    if (!window.LessonPlan || !LessonPlan.read) return null;
    try {
      const L = LessonPlan.read(), byId = id => (L.schedules || []).find(x => x.id === id) || null;
      const o = (L.overrides || {})[date], sc = o !== undefined ? (o ? byId(o) : null) : byId((L.week || {})[parseDay(date).getDay()]);
      if (!sc) return null;
      const ps = (sc.periods || []).filter(p => (p.kind || "class") === "class" && p.name).sort((a, b) => (toMin(a.start) || 0) - (toMin(b.start) || 0));
      return ps.length ? ps.map(p => ({ name: p.name, start: p.start })) : null;
    } catch { return null; }
  }
  // the periods to mark on a date (and any already marked that aren't on today's list)
  function periodsFor(date, S) {
    S = S || read(); const ps = pset(S);
    let list = (ps.source === "bell" && bellFor(date)) || ps.list.map(name => ({ name }));
    const have = Object.keys(((S.periods || {})[date]) || {});
    have.forEach(n => { if (!list.some(p => p.name === n)) list = list.concat({ name: n }); });
    return list;
  }
  function currentPeriod() {
    if (pset().source !== "bell" || !window.LessonPlan || !LessonPlan.current) return null;
    try { const c = LessonPlan.current(LessonPlan.read()); return c && c.p && (c.p.kind || "class") === "class" ? c.p.name : null; } catch { return null; }
  }
  // put period names in bell-schedule order (then natural order)
  let rankCache = null;
  function ranks() {
    if (rankCache && Date.now() - rankCache.t < 2000) return rankCache.r;
    const rank = {}; let i = 0;
    pset().list.forEach(n => { if (!(n in rank)) rank[n] = 1000 + i++; });
    try { if (window.LessonPlan) (LessonPlan.read().schedules || []).forEach(sc => (sc.periods || []).forEach(p => { const m = toMin(p.start); if (p.name && m != null && (!(p.name in rank) || rank[p.name] >= 1000 || m < rank[p.name])) rank[p.name] = m; })); } catch {}
    rankCache = { t: Date.now(), r: rank }; return rank;
  }
  const rankCmp = (rank, a, b) => ((a in rank ? rank[a] : 1e6) - (b in rank ? rank[b] : 1e6)) || a.localeCompare(b, undefined, { numeric: true });
  function orderPeriods(names) { const rank = ranks(); return names.slice().sort((a, b) => rankCmp(rank, a, b)); }
  const short = n => { const m = /\d+/.exec(n); return m ? m[0] : n.replace(/[^A-Za-z֐-׿]/g, "").slice(0, 2) || n.slice(0, 2); };
  // every period name with marks between two dates
  function periodNames(from, to) {
    const S = read(), set = new Set();
    Object.entries(S.periods || {}).forEach(([d, r]) => { if (d >= from && d <= to) Object.keys(r || {}).forEach(n => set.add(n)); });
    return orderPeriods([...set]);
  }
  // one student's period marks between two dates (only: a list of period names, or null for all)
  function periodStats(name, from, to, only) {
    const S = read(), c = { P: 0, A: 0, L: 0, E: 0 }, list = [], by = {}, rank = ranks();
    Object.keys(S.periods || {}).sort().forEach(d => { if (d < from || d > to) return;
      Object.keys(S.periods[d] || {}).sort((a, b) => rankCmp(rank, a, b)).forEach(per => { if (only && !only.includes(per)) return; const v = (S.periods[d][per] || {})[name]; if (!v || !c.hasOwnProperty(v)) return;
        c[v]++; (by[per] || (by[per] = { P: 0, A: 0, L: 0, E: 0 }))[v]++; list.push({ date: d, period: per, status: v }); }); });
    const taken = c.P + c.A + c.L + c.E;
    return { c, taken, by, list, pct: taken - c.E > 0 ? Math.round((c.P + c.L) / (taken - c.E) * 1000) / 10 : null };
  }
  // what the whole day would be, from every period's mark (null if some period isn't marked)
  function dayFromPeriods(marks) {
    if (!marks.length || marks.some(v => !v)) return null;
    if (marks.every(v => v === "E")) return "E";
    if (marks.every(v => v === "A" || v === "E")) return "A";
    if (marks.every(v => v === "P")) return "P";
    return marks[0] === "P" ? "P" : "L";
  }

  /* ---------- DOM ---------- */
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
  const initials = n => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join("").toUpperCase();

  let root, tabsEl, panels = {}, view = "take", day = today(), month = today().slice(0, 7), from = "", to = "";
  // period-by-period state: mode ("day" | "period"), the chosen period, rows whose period strip is open
  let mode = "day", per = null, perDay = null, openRows = new Set(), monthPer = "", totMode = "day", totPer = "";
  const TABS = [["take", "Take Attendance"], ["month", "Month View"], ["totals", "Totals"]];
  function show(k) {
    view = k;
    tabsEl.querySelectorAll("button").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === k ? "true" : "false"));
    Object.entries(panels).forEach(([key, el]) => el.classList.toggle("hidden", key !== k));
    ({ take: drawTake, month: drawMonth, totals: drawTotals })[k]();
  }

  /* ----- take attendance ----- */
  function drawTake() {
    const p = panels.take; p.innerHTML = "";
    const names = classList();
    if (!names.length) { p.appendChild(h("div", { class: "card pl-empty" }, h("p", null, "No students yet — add them in Student Info."))); return; }
    const S = read();
    // today with nothing taken yet: start from Classroom Tools' absent list
    if (day === today() && !S.days[day]) { try { const cs = JSON.parse(localStorage.getItem(STUDENTS) || "null"); if (cs && (cs.absent || []).length) { S.days[day] = {}; cs.absent.forEach(n => S.days[day][n] = "A"); } } catch {} }
    const rec = S.days[day] || {};
    const set = (n, v) => {
      const s = read(), d = s.days[day] || (s.days[day] = {});
      if (v) d[n] = v; else delete d[n];
      if (!Object.keys(d).length) delete s.days[day];
      write(s); if (day === today()) syncClassroomAbsent(s.days[day]); drawTake();
    };
    const setNote = (n, txt) => { const s = read(); s.notes = s.notes || {}; const d = s.notes[day] || (s.notes[day] = {}); if (txt) d[n] = txt; else delete d[n]; if (!Object.keys(d).length) delete s.notes[day]; write(s); };

    // periods of this day
    const pers = periodsFor(day, S), pRec = ((S.periods || {})[day]) || {};
    if (perDay !== day) { perDay = day; per = null; openRows = new Set(); if (Object.keys(pRec).length) mode = "period"; }
    if (!per || !pers.some(x => x.name === per)) { const cur = day === today() ? currentPeriod() : null; per = (cur && pers.some(x => x.name === cur) ? cur : (pers.find(x => names.some(n => !(pRec[x.name] || {})[n])) || pers[0] || {}).name) || null; }
    const pm = (n, pn) => ((pRec[pn] || {})[n]) || "";
    const setP = (n, pn, v) => {
      const s = read(); s.periods = s.periods || {}; const d = s.periods[day] || (s.periods[day] = {}), r = d[pn] || (d[pn] = {});
      if (v) r[n] = v; else delete r[n];
      if (!Object.keys(r).length) delete d[pn]; if (!Object.keys(d).length) delete s.periods[day]; if (!Object.keys(s.periods).length) delete s.periods;
      write(s); drawTake();
    };
    const fillP = (pn, fn) => { const s = read(); s.periods = s.periods || {}; const d = s.periods[day] || (s.periods[day] = {}), r = d[pn] || (d[pn] = {}); names.forEach(n => { const v = fn(n, r[n]); if (v) r[n] = v; }); if (!Object.keys(r).length) delete d[pn]; if (!Object.keys(d).length) delete s.periods[day]; write(s); drawTake(); };
    const byPeriod = mode === "period" && per;
    const suggest = n => dayFromPeriods(pers.map(x => pm(n, x.name)));

    const counts = { P: 0, A: 0, L: 0, E: 0 }; names.forEach(n => { const v = byPeriod ? pm(n, per) : rec[n]; if (v) counts[v]++; });
    const unmarked = names.filter(n => !(byPeriod ? pm(n, per) : rec[n])).length;
    const dateIn = h("input", { type: "date", class: "pl-dt", value: day, max: today(), onchange: e => { day = e.target.value || today(); drawTake(); } });
    const step = d => { const x = parseDay(day); x.setDate(x.getDate() + d); const v = iso(x); if (v <= today()) { day = v; drawTake(); } };
    const modeSeg = h("div", { class: "pl-seg atp-mode", role: "group", "aria-label": "Attendance by" }, [["day", "Whole day"], ["period", "By period"]].map(([k, l]) => h("button", { type: "button", class: "pl-seg-btn", "data-mode": k, "aria-pressed": mode === k ? "true" : "false", onclick: () => { mode = k; drawTake(); } }, l)));
    const chips = mode === "period" ? h("div", { class: "atp-pers", role: "group", "aria-label": "Period" },
      pers.map(x => { const m = names.filter(n => pm(n, x.name)).length;
        return h("button", { type: "button", class: "pl-seg-btn atp-chip" + (m === names.length ? " done" : ""), "data-per": x.name, "aria-pressed": x.name === per ? "true" : "false", onclick: () => { per = x.name; drawTake(); } },
          h("span", null, x.name), h("small", null, (x.start ? clock(x.start) + " · " : "") + `${m}/${names.length}`)); }),
      h("button", { type: "button", class: "small-btn atp-set", onclick: periodSetup }, "Periods…")) : null;
    const prevPer = byPeriod ? pers[pers.findIndex(x => x.name === per) - 1] : null;
    const canCopy = prevPer && names.some(n => pm(n, prevPer.name)) && names.some(n => !pm(n, per));
    const fillable = names.filter(n => !rec[n] && suggest(n));
    const fillDay = () => { const s = read(), d = s.days[day] || (s.days[day] = {}); fillable.forEach(n => { d[n] = suggest(n); }); write(s); if (day === today()) syncClassroomAbsent(d); drawTake(); };
    const bulk = byPeriod ? [
      h("button", { type: "button", class: "button", onclick: () => fillP(per, (n, v) => v || "P") }, unmarked === names.length ? "Mark everyone present" : "Mark the rest present"),
      canCopy ? h("button", { type: "button", class: "small-btn", title: "Fill unmarked students with their marks from " + prevPer.name, onclick: () => fillP(per, (n, v) => v || pm(n, prevPer.name)) }, "Copy " + prevPer.name) : null,
      fillable.length ? h("button", { type: "button", class: "small-btn atp-fillall", title: "Set the whole-day mark from the periods (only students with no whole-day mark)", onclick: fillDay }, `Fill whole day (${fillable.length})`) : null,
      unmarked < names.length ? h("button", { type: "button", class: "small-btn danger", onclick: () => { if (!confirm(`Clear ${per} for ${fmt(day)}?`)) return; const s = read(); if (s.periods && s.periods[day]) { delete s.periods[day][per]; if (!Object.keys(s.periods[day]).length) delete s.periods[day]; if (!Object.keys(s.periods).length) delete s.periods; write(s); } drawTake(); } }, "Clear period") : null
    ] : [
      h("button", { type: "button", class: "button", onclick: () => { const s = read(), d = s.days[day] || (s.days[day] = {}); names.forEach(n => { if (!d[n]) d[n] = "P"; }); write(s); if (day === today()) syncClassroomAbsent(d); drawTake(); } }, unmarked === names.length ? "Mark everyone present" : "Mark the rest present"),
      Object.keys(rec).length ? h("button", { type: "button", class: "small-btn danger", onclick: () => { if (!confirm(`Clear attendance for ${fmt(day)}?`)) return; const s = read(); delete s.days[day]; if (s.notes) delete s.notes[day]; write(s); if (day === today()) syncClassroomAbsent({}); drawTake(); } }, "Clear this day") : null
    ];
    p.append(
      h("div", { class: "card at-bar" },
        modeSeg,
        h("div", { class: "at-day" },
          h("button", { type: "button", class: "small-btn", "aria-label": "Day before", onclick: () => step(-1) }, "‹"),
          h("div", null, h("strong", null, fmt(day)), day === today() ? h("small", null, "Today") : h("small", null, h("a", { href: "#", onclick: e => { e.preventDefault(); day = today(); drawTake(); } }, "Back to today"))),
          h("button", { type: "button", class: "small-btn", "aria-label": "Next day", disabled: day >= today() ? true : null, onclick: () => step(1) }, "›"),
          dateIn),
        chips,
        h("div", { class: "at-counts" }, byPeriod ? h("span", { class: "atp-cur" }, per) : null, STATUS.map(([k, l, c]) => h("span", { class: "at-count", style: { "--c": c } }, h("b", null, String(counts[k])), " " + l)),
          unmarked ? h("span", { class: "at-count none" }, h("b", null, String(unmarked)), " not marked") : null),
        h("div", { class: "at-bulk" }, bulk)),
      h("div", { class: "card" }, names.length > 6 ? listSearch("att-take", p, ".at-row", { name: ".at-name" }) : null, h("ol", { class: "at-list" }, names.map((n, i) => {
        const dv = rec[n] || "", v = byPeriod ? pm(n, per) : dv, note = (((S.notes || {})[day]) || {})[n] || "";
        const noteIn = h("input", { type: "text", class: "at-note", placeholder: "Note (optional)", value: note, "aria-label": "Note for " + n });
        noteIn.addEventListener("change", () => setNote(n, noteIn.value.trim()));
        const hasP = pers.some(x => pm(n, x.name)), stripOpen = mode === "period" || hasP || openRows.has(n);
        const strip = stripOpen ? h("span", { class: "atp-strip", role: "group", "aria-label": n + " by period" }, pers.map(x => { const pv = pm(n, x.name);
          return h("button", { type: "button", class: "atp-dot" + (pv ? " on" : "") + (byPeriod && x.name === per ? " sel" : ""), style: pv ? { "--c": COLOR[pv] } : null, title: `${x.name}: ${pv ? label(pv) : "not marked"}`, "aria-label": `${x.name}: ${pv ? label(pv) : "not marked"}`, onclick: () => setP(n, x.name, CYCLE[pv] || "") }, short(x.name)); }))
          : h("button", { type: "button", class: "atp-tog", title: "Mark " + n + " period by period", onclick: () => { openRows.add(n); drawTake(); } }, "Periods");
        const sg = suggest(n);
        const fill = sg && sg !== dv ? h("button", { type: "button", class: "atp-fill", title: "Whole-day mark from the periods", onclick: () => { if (dv && !confirm(`${n} is marked ${label(dv)} for the whole day. Change it to ${label(sg)}?`)) return; set(n, sg); } }, "Day: " + label(sg)) : null;
        return h("li", { class: "at-row s-" + (v || "none") + (byPeriod ? " atp-row" : "") },
          h("span", { class: "att-num" }, String(i + 1)),
          h("span", { class: "stu-av " + (v === "A" ? "grey" : v === "L" ? "gold" : "green") }, initials(n)),
          h("span", { class: "at-name" }, listName(n), byPeriod && dv ? h("small", { class: "atp-dayv" }, "Day: " + label(dv)) : null),
          strip,
          h("span", { class: "at-seg", role: "group", "aria-label": n }, STATUS.map(([k, l, c]) => h("button", { type: "button", class: "at-" + k, style: { "--c": c }, "aria-pressed": v === k ? "true" : "false", title: byPeriod ? `${per}: ${l}` : l, onclick: () => byPeriod ? setP(n, per, v === k ? "" : k) : set(n, v === k ? "" : k) }, l))),
          fill,
          !byPeriod && ((dv && dv !== "P") || note) ? noteIn : null);
      }))));
  }

  // which periods: the bell schedule (Lesson Plans) or your own list
  function periodSetup() {
    const S = read(), ps = pset(S); let src = ps.source;
    const overlay = h("div", { class: "pl-overlay", onclick: e => { if (e.target === overlay) overlay.remove(); } });
    const ta = h("textarea", { rows: "8", class: "atp-list-in", "aria-label": "Periods, one per line" }); ta.value = ps.list.join("\n");
    const listBox = h("div", { class: src === "list" ? "" : "atp-dim" }, h("p", { class: "pl-label" }, src === "list" ? "Periods (one per line)" : "Used on days with no bell schedule"), ta);
    const seg = h("div", { class: "pl-seg" }, [["bell", "Bell schedule"], ["list", "My own list"]].map(([k, l]) => h("button", { type: "button", class: "pl-seg-btn", "aria-pressed": src === k ? "true" : "false", onclick: e => {
      src = k; seg.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === e.currentTarget ? "true" : "false"));
      listBox.className = k === "list" ? "" : "atp-dim"; listBox.querySelector(".pl-label").textContent = k === "list" ? "Periods (one per line)" : "Used on days with no bell schedule"; } }, l)));
    overlay.appendChild(h("div", { class: "pl-form atp-form" },
      h("div", { class: "pl-form-head" }, h("div", null, h("small", null, "Attendance"), h("h2", null, "Periods")), h("button", { type: "button", class: "pl-x", "aria-label": "Close", onclick: () => overlay.remove() }, "×")),
      seg, window.LessonPlan ? h("p", { class: "help atp-help" }, "Bell schedule: Lesson Plans → Bell Schedule.") : null, listBox,
      h("div", { class: "pl-actions" }, h("button", { type: "button", class: "button secondary", onclick: () => overlay.remove() }, "Cancel"),
        h("button", { type: "button", class: "button", onclick: () => {
          const list = [...new Set(ta.value.split("\n").map(x => x.trim()).filter(Boolean))];
          const s = read(); s.pset = { source: src, list: list.length ? list : DEFAULT_LIST }; write(s); rankCache = null; overlay.remove(); per = null; drawTake();
        } }, "Save"))));
    document.body.appendChild(overlay);
  }

  /* ----- month view ----- */
  function drawMonth() {
    const p = panels.month; p.innerHTML = "";
    const names = classList(), S = read();
    const [y, m] = month.split("-").map(Number), days = new Date(y, m, 0).getDate();
    const P = S.periods || {}, perNames = periodNames(`${month}-01`, `${month}-31`);
    if (monthPer && !perNames.includes(monthPer)) monthPer = "";
    const recOf = d => monthPer ? ((P[d] || {})[monthPer] || {}) : (S.days[d] || {});
    const dates = Array.from({ length: days }, (_, i) => `${month}-${pad(i + 1)}`).filter(d => Object.values(S.days[d] || {}).length || Object.keys(P[d] || {}).length || (parseDay(d).getDay() !== 6 && d <= today()));
    const mIn = h("input", { type: "month", class: "pl-dt", value: month, onchange: e => { month = e.target.value || today().slice(0, 7); drawMonth(); } });
    const go = d => { const x = new Date(y, m - 1 + d, 1); month = `${x.getFullYear()}-${pad(x.getMonth() + 1)}`; drawMonth(); };
    const perSel = perNames.length ? h("select", { class: "pl-select atp-msel", "aria-label": "Show", onchange: e => { monthPer = e.target.value; drawMonth(); } }, h("option", { value: "" }, "Whole day"), perNames.map(n => h("option", { value: n }, n))) : null;
    if (perSel) perSel.value = monthPer;
    // period absences / lates in this month (whole-day view)
    const pTot = n => { let a = 0, l = 0; dates.forEach(d => Object.values(P[d] || {}).forEach(r => { if (r[n] === "A") a++; if (r[n] === "L") l++; })); return [a, l]; };
    const extra = !monthPer && perNames.length;
    p.append(h("div", { class: "card at-bar" },
      h("div", { class: "at-day" }, h("button", { type: "button", class: "small-btn", onclick: () => go(-1) }, "‹"), h("strong", null, new Date(y, m - 1, 1).toLocaleDateString("en-US", { month: "long", year: "numeric" })), h("button", { type: "button", class: "small-btn", onclick: () => go(1) }, "›"), mIn, perSel),
      h("div", { class: "at-counts" }, STATUS.map(([k, l, c]) => h("span", { class: "at-count", style: { "--c": c } }, h("i", { class: "at-key", style: { background: c } }, k), " " + l)))),
      h("div", { class: "card" }, names.length > 6 ? listSearch("att-month", p, ".at-grid tbody tr", { name: ".at-g-name" }) : null, h("div", { class: "stu-scroll" }, h("table", { class: "at-grid" },
        h("thead", null, h("tr", null, h("th", { class: "at-g-name" }, monthPer || "Student"), dates.map(d => h("th", { class: parseDay(d).getDay() === 0 ? "sun" : "" }, h("small", null, parseDay(d).toLocaleDateString("en-US", { weekday: "narrow" })), String(+d.slice(8)))), h("th", null, "A"), h("th", null, "L"),
          extra ? [h("th", { class: "atp-mth", title: "Periods absent this month" }, "Per. A"), h("th", { class: "atp-mth", title: "Periods late this month" }, "Per. L")] : null)),
        h("tbody", null, names.map(n => { let a = 0, l = 0;
          return h("tr", null, h("td", { class: "at-g-name" }, listName(n)), dates.map(d => { const v = recOf(d)[n] || ""; if (v === "A") a++; if (v === "L") l++;
            const pc = !monthPer && P[d] ? Object.values(P[d]).filter(r => r[n] && r[n] !== "P").length : 0;
            return h("td", { class: "at-cell" + (pc ? " atp-has" : ""), title: (v ? `${n} — ${fmt(d, { month: "short", day: "numeric" })}${monthPer ? " · " + monthPer : ""}: ${label(v)}` : "") + (pc ? ` (${pc} period${pc === 1 ? "" : "s"} missed or late)` : ""), onclick: () => { day = d; if (monthPer) { mode = "period"; perDay = d; per = monthPer; } show("take"); } }, v ? h("i", { class: "at-key", style: { background: COLOR[v] } }, v) : ""); }),
            h("td", { class: "num strong" }, String(a)), h("td", { class: "num" }, String(l)),
            extra ? (() => { const [pa, pl] = pTot(n); return [h("td", { class: "num strong" }, String(pa)), h("td", { class: "num" }, String(pl))]; })() : null); }))))));
  }

  /* ----- totals ----- */
  function drawTotals() {
    const p = panels.totals; p.innerHTML = "";
    const names = classList();
    from = from || (window.TeacherPrint ? TeacherPrint.schoolYearStart() : today().slice(0, 4) + "-01-01"); to = to || today();
    const f = h("input", { type: "date", class: "pl-dt", value: from, onchange: e => { from = e.target.value; drawTotals(); } }), t = h("input", { type: "date", class: "pl-dt", value: to, onchange: e => { to = e.target.value; drawTotals(); } });
    const perNames = periodNames(from, to); if (totPer && !perNames.includes(totPer)) totPer = "";
    const byP = totMode === "period";
    const seg = h("div", { class: "pl-seg atp-mode" }, [["day", "Whole day"], ["period", "By period"]].map(([k, l]) => h("button", { type: "button", class: "pl-seg-btn", "data-mode": k, "aria-pressed": totMode === k ? "true" : "false", onclick: () => { totMode = k; drawTotals(); } }, l)));
    const perSel = byP ? h("select", { class: "pl-select atp-msel", "aria-label": "Period", onchange: e => { totPer = e.target.value; drawTotals(); } }, h("option", { value: "" }, "All periods"), perNames.map(n => h("option", { value: n }, n))) : null;
    if (perSel) perSel.value = totPer;
    const rows = names.map(n => ({ n, ...(byP ? periodStats(n, from, to, totPer ? [totPer] : null) : stats(n, from, to)) })).sort((a, b) => (a.pct == null ? 101 : a.pct) - (b.pct == null ? 101 : b.pct));
    const pill = pct => pct == null ? h("span", { class: "stu-none" }, "—") : h("span", { class: "stu-pill " + (pct >= 95 ? "green" : pct >= 85 ? "gold" : "grey") }, pct + "%");
    p.append(h("div", { class: "card at-bar" }, seg, h("div", { class: "spf-range" }, h("span", null, "From"), f, h("span", null, "to"), t), perSel),
      h("div", { class: "card" }, names.length > 6 ? listSearch("att-totals", p, ".stu-table tbody tr", { name: "strong" }) : null, h("div", { class: "stu-scroll" }, h("table", { class: "stu-table" },
        h("thead", null, h("tr", null, h("th", null, "Student"), STATUS.map(([, l]) => h("th", { class: "stu-num" }, l)), h("th", { class: "stu-num" }, byP ? "Periods" : "Days"), !byP && perNames.length ? [h("th", { class: "stu-num", title: "Periods absent" }, "Per. A"), h("th", { class: "stu-num", title: "Periods late" }, "Per. L")] : null, h("th", null, "Attendance"))),
        h("tbody", null, rows.map(r => { const ps = !byP && perNames.length ? periodStats(r.n, from, to) : null;
          return h("tr", null,
          h("td", null, h("div", { class: "stu-cell" }, h("span", { class: "stu-av " + (r.pct == null ? "grey" : r.pct >= 95 ? "green" : r.pct >= 85 ? "gold" : "grey") }, initials(r.n)), h("strong", null, listName(r.n)))),
          STATUS.map(([k]) => h("td", { class: "stu-num" }, String(r.c[k]))),
          h("td", { class: "stu-num" }, String(r.taken)),
          ps ? [h("td", { class: "stu-num" }, String(ps.c.A)), h("td", { class: "stu-num" }, String(ps.c.L))] : null,
          h("td", null, pill(r.pct))); })))),
        h("p", { class: "help", style: { margin: "8px 0 0" } }, byP ? (perNames.length ? "% counts present + late periods; excused periods don't count against it." : "No periods marked for these dates.") : "% counts present + late; excused days don't count against it.")));
  }

  function injectCSS() {
    if (document.getElementById("atp-style")) return;
    document.head.appendChild(h("style", { id: "atp-style" }, `
.atp-mode { flex-basis: 100%; gap: 6px; }
.atp-mode .pl-seg-btn { padding: 6px 14px; font-size: .88rem; }
.atp-pers { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; flex-basis: 100%; }
.atp-chip { display: inline-flex; flex-direction: column; align-items: center; line-height: 1.15; padding: 6px 12px; font-size: .88rem; }
.atp-chip small { font-weight: 500; font-size: .72rem; opacity: .75; }
.atp-chip.done:not([aria-pressed=true]) { border-color: #2f8f57; color: #2f8f57; }
.atp-set { margin-left: 4px; }
.atp-cur { padding: 4px 10px; border-radius: 999px; background: var(--navy); color: #fff; font-size: .85rem; font-weight: 700; }
.at-bulk { flex-wrap: wrap; }
.atp-strip { display: inline-flex; flex-wrap: wrap; gap: 3px; flex: none; }
.atp-dot { --c: #fff; width: 25px; height: 25px; padding: 0; border-radius: 6px; border: 1.5px solid #d9d2c3; background: var(--c); color: #8a8274; font: 700 .7rem var(--sans); cursor: pointer; display: inline-grid; place-items: center; }
.atp-dot.on { border-color: var(--c); color: #fff; }
.atp-dot.sel { outline: 2px solid var(--navy); outline-offset: 1px; }
.atp-dot:focus-visible { outline: 2px solid var(--gold); outline-offset: 1px; }
.atp-tog { flex: none; border: 1px dashed #cdbf9f; background: none; border-radius: 999px; padding: 4px 11px; font: 600 .78rem var(--sans); color: #7d766a; cursor: pointer; }
.atp-tog:hover { color: var(--navy); border-color: var(--navy); }
.atp-fill { flex: none; border: 1px solid #c9a96a; background: #fdf8ee; color: #7a5a14; border-radius: 999px; padding: 4px 11px; font: 600 .78rem var(--sans); cursor: pointer; }
.atp-dayv { display: block; font-weight: 500; font-size: .75rem; color: var(--muted); }
.atp-msel { width: auto; padding: 6px 10px; }
.atp-has { box-shadow: inset 0 -3px 0 #c0392b55; }
.atp-mth { color: #8a5a00 !important; }
.atp-dim { opacity: .6; }
.atp-form textarea { width: 100%; font: inherit; }
.atp-help { margin: 8px 0 0; }
@media (max-width: 700px) { .at-row:has(.atp-tog) .at-name { flex-basis: 90px; } .atp-chip { padding: 5px 10px; } }
`));
  }

  function open(container) {
    injectCSS();
    root = container; root.innerHTML = "";
    root.appendChild(h("div", { class: "card cr-head" }, h("h1", { class: "page-title" }, "Attendance")));
    tabsEl = h("div", { class: "pl-tabs", role: "tablist" }, TABS.map(([k, l]) => h("button", { type: "button", role: "tab", "data-tab": k, onclick: () => show(k) }, l)));
    root.appendChild(tabsEl);
    TABS.forEach(([k]) => { panels[k] = h("div", { class: "pl-panel" }); root.appendChild(panels[k]); });
    show(view);
  }

  window.Attendance = { open, stats, markToday, read, STATUS, label, periodStats, periodNames, periodsFor, orderPeriods };
})();
