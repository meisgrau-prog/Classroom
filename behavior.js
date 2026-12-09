/* ============================================================
   BEHAVIOR & NOTES (Teacher Tools)
   Note infractions (late, sent out, disrupting…), positives, and any
   other notes about a student — for one student or several at once.
   History with filters, totals per student, Excel/CSV, printouts,
   and it shows up in Student Profile and Reports.
   Saved only on this device: localStorage "teacher_behavior_v1".
   ============================================================ */
(function () {
  const STORE = "teacher_behavior_v1", STUDENTS = "classroom_students_v1";
  const TYPES = [
    ["infraction", "Infraction", "#b42318", "#fdecea", ""],
    ["positive", "Positive", "#2f8f57", "#e8f5ee", ""],
    ["note", "Note", "#3f63a8", "#e9effa", ""]
  ];
  const T = k => TYPES.find(t => t[0] === k) || TYPES[2];
  const DEFAULTS = {
    infraction: ["Late", "Sent out", "Disrupting", "Talking out of turn", "Not prepared", "No homework", "Phone / device", "Dress code", "Disrespect", "Physical", "Left without permission", "Other"],
    positive: ["Helped a classmate", "Great participation", "Improvement", "Extra effort", "Kindness", "Leadership", "Excellent work"],
    note: ["General", "Academic", "Social", "Health", "Family", "Other"],
    actions: ["Warning", "Spoke with student", "Moved seat", "Lost privilege", "Extra work", "Detention", "Called home", "Note home", "Sent to office", "Entered in school system"],
    periods: ["Before school", "Period 1", "Period 2", "Period 3", "Period 4", "Period 5", "Period 6", "Period 7", "Period 8", "Lunch", "Recess", "After school"]
  };
  const pad = n => String(n).padStart(2, "0");
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => iso(new Date());
  const nowTime = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const parseDay = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const fmtDate = (s, o) => parseDay(s).toLocaleDateString("en-US", o || { weekday: "short", month: "short", day: "numeric", year: "numeric" });
  const fmtTime = t => { if (!t) return ""; const [hh, mm] = t.split(":").map(Number); return new Date(2000, 0, 1, hh, mm).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }); };
  const yearStart = () => window.TeacherPrint ? TeacherPrint.schoolYearStart() : today().slice(0, 4) + "-01-01";
  const uid = () => "b" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /* ---------- data ---------- */
  function read() {
    let s = null; try { s = JSON.parse(localStorage.getItem(STORE) || "null"); } catch {}
    s = s && typeof s === "object" ? s : {};
    s.entries = Array.isArray(s.entries) ? s.entries : [];
    s.settings = Object.assign({}, DEFAULTS, s.settings || {});
    return s;
  }
  function write(s) { try { localStorage.setItem(STORE, JSON.stringify(s)); } catch { alert("Couldn't save — this device's storage is full."); } }
  function classList() { try { const s = JSON.parse(localStorage.getItem(STUDENTS) || "null"); return s && Array.isArray(s.names) ? s.names : []; } catch { return []; } }
  const sortKey = e => e.date + " " + (e.time || "99:99") + " " + (e.created || 0);
  const newestFirst = (a, b) => sortKey(a) < sortKey(b) ? 1 : -1;
  // one student's entries between two dates (used by Student Profile and the printouts)
  function data(name, from, to) {
    return read().entries.filter(e => e.student === name && (!from || e.date >= from) && (!to || e.date <= to)).sort((a, b) => -newestFirst(a, b));
  }
  function counts(list) { const c = { infraction: 0, positive: 0, note: 0 }; list.forEach(e => { c[e.type] = (c[e.type] || 0) + 1; }); return c; }
  function deleteEntry(id) { const s = read(); s.entries = s.entries.filter(e => e.id !== id); write(s); redraw(); }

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
  function toast(msg) {
    document.querySelectorAll(".pl-toast.bh-toast").forEach(t => t.remove());
    const t = h("div", { class: "pl-toast bh-toast", role: "status" }, msg); document.body.appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }
  // a row of toggle chips; returns the element, chosen values live in the Set
  function chips(list, chosen, color, onChange) {
    return h("div", { class: "bh-chips" }, list.map(v => h("button", { type: "button", class: "bh-chip", style: color ? { "--c": color } : null, "aria-pressed": chosen.has(v) ? "true" : "false",
      onclick: e => { chosen.has(v) ? chosen.delete(v) : chosen.add(v); e.currentTarget.setAttribute("aria-pressed", chosen.has(v) ? "true" : "false"); onChange && onChange(); } }, v)));
  }
  const typeSeg = (cur, onPick) => h("div", { class: "bh-types", role: "group", "aria-label": "Kind of note" }, TYPES.map(([k, l, c, bg, ic]) =>
    h("button", { type: "button", class: "bh-type", style: { "--c": c, "--bg": bg }, "aria-pressed": cur === k ? "true" : "false", onclick: () => onPick(k) }, h("span", { "aria-hidden": "true" }, ic), l)));
  const periodSelect = (S, val) => h("select", { class: "pl-select bh-period", "aria-label": "Period" }, h("option", { value: "" }, "Period —"),
    S.settings.periods.concat(val && !S.settings.periods.includes(val) ? [val] : []).map(p => h("option", { value: p, selected: p === val ? true : null }, p)));

  let root, tabsEl, panels = {}, view = "add";
  const TABS = [["add", "Add"], ["history", "History"], ["students", "By Student"], ["settings", "Settings"]];
  // the Add form (kept while switching tabs)
  const F = { students: new Set(), type: "infraction", date: "", time: "", period: "", cats: new Set(), actions: new Set(), note: "", follow: false };
  // History filters
  const Q = { student: "", type: "", cat: "", from: "", to: "", text: "", open: false };

  function show(k) {
    view = k;
    tabsEl.querySelectorAll("button").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === k ? "true" : "false"));
    Object.entries(panels).forEach(([key, el]) => el.classList.toggle("hidden", key !== k));
    ({ add: drawAdd, history: drawHistory, students: drawStudents, settings: drawSettings })[k]();
  }
  function redraw() { if (root && root.isConnected && panels[view]) show(view); if (window.StudentProfile && StudentProfile.refresh && document.getElementById("profile") && !document.getElementById("profile").classList.contains("hidden")) StudentProfile.refresh(); }

  /* ----- one entry, as a row ----- */
  function entryRow(e, opts = {}) {
    const [, l, c, bg, ic] = T(e.type);
    const fu = e.followUp;
    return h("li", { class: "bh-entry", style: { "--c": c, "--bg": bg }, "data-id": e.id },
      h("div", { class: "bh-e-main" },
        h("div", { class: "bh-e-top" },
          opts.noName ? null : h("button", { type: "button", class: "bh-e-name", title: "Show only " + e.student, onclick: () => { Q.student = e.student; show("history"); } }, e.student),
          h("span", { class: "bh-pill" }, ic + " " + l),
          (e.cats || []).map(x => h("span", { class: "bh-tag" }, x)),
          fu ? h("span", { class: "bh-fu " + (fu.done ? "done" : "") }, fu.done ? "✓ Followed up" : "Needs follow-up") : null),
        h("div", { class: "bh-e-when" }, fmtDate(e.date), e.time ? " · " + fmtTime(e.time) : "", e.period ? " · " + e.period : ""),
        (e.actions || []).length ? h("div", { class: "bh-e-act" }, h("b", null, "Done: "), e.actions.join(", ")) : null,
        e.note ? h("p", { class: "bh-e-note" }, e.note) : null),
      h("div", { class: "bh-e-btns" },
        fu && !fu.done ? h("button", { type: "button", class: "small-btn", onclick: () => { const s = read(), x = s.entries.find(y => y.id === e.id); if (x && x.followUp) { x.followUp.done = true; x.followUp.doneOn = today(); write(s); redraw(); } } }, "✓ Done") : null,
        h("button", { type: "button", class: "small-btn", onclick: () => editEntry(e.id) }, "Edit"),
        h("button", { type: "button", class: "small-btn danger", onclick: () => { if (confirm(`Delete this ${l.toLowerCase()} for ${e.student}?`)) deleteEntry(e.id); } }, "Delete")));
  }

  /* ----- Add ----- */
  function drawAdd() {
    const p = panels.add; p.innerHTML = "";
    const names = classList(), S = read();
    if (!names.length) { p.appendChild(h("div", { class: "card pl-empty" }, h("p", null, "Add your class list first (Classroom Tools → Students, or Student Info)."))); return; }
    [...F.students].forEach(n => { if (!names.includes(n)) F.students.delete(n); });
    F.date = F.date || today(); if (!F.time) F.time = nowTime();
    const [, , col] = T(F.type);

    // who
    const count = h("span", { class: "bh-count" });
    const syncCount = () => { count.textContent = F.students.size ? `${F.students.size} chosen` : "Tap one or more students"; save.disabled = !F.students.size; };
    const stuBox = h("div", { class: "bh-stus" }, names.map(n => h("button", { type: "button", class: "bh-stu", "aria-pressed": F.students.has(n) ? "true" : "false",
      onclick: e => { F.students.has(n) ? F.students.delete(n) : F.students.add(n); e.currentTarget.setAttribute("aria-pressed", F.students.has(n) ? "true" : "false"); syncCount(); } },
      h("span", { class: "stu-av" }, initials(n)), h("span", { class: "bh-stu-n" }, listName(n)))));
    const whoCard = h("div", { class: "card bh-who" },
      h("div", { class: "bh-head" }, h("h3", null, "1. Who"), count,
        F.students.size ? h("button", { type: "button", class: "small-btn", onclick: () => { F.students.clear(); drawAdd(); } }, "Clear") : null),
      names.length > 8 ? listSearch("bh-add", stuBox, ".bh-stu", { name: ".bh-stu-n" }) : null, stuBox);

    // what
    const dateIn = h("input", { type: "date", class: "pl-dt", value: F.date, max: today(), "aria-label": "Date", onchange: e => { F.date = e.target.value || today(); } });
    const timeIn = h("input", { type: "time", class: "pl-dt", value: F.time, "aria-label": "Time", onchange: e => { F.time = e.target.value; } });
    const per = periodSelect(S, F.period); per.addEventListener("change", () => { F.period = per.value; });
    const catList = S.settings[F.type] || [];
    [...F.cats].forEach(x => { if (!catList.includes(x)) F.cats.delete(x); });
    const newCat = h("input", { type: "text", class: "bh-newcat", placeholder: "+ Add your own", "aria-label": "Add a new kind" });
    newCat.addEventListener("keydown", e => { if (e.key !== "Enter") return; e.preventDefault(); const v = newCat.value.trim(); if (!v) return;
      const s = read(); if (!s.settings[F.type].includes(v)) { s.settings[F.type] = s.settings[F.type].concat(v); write(s); } F.cats.add(v); drawAdd(); });
    const note = h("textarea", { class: "bh-note", rows: 3, placeholder: F.type === "note" ? "Write your note…" : "What happened? (optional)" }); note.value = F.note;
    note.addEventListener("input", () => { F.note = note.value; });
    const follow = h("input", { type: "checkbox" }); follow.checked = F.follow; follow.addEventListener("change", () => { F.follow = follow.checked; });
    const msg = h("p", { class: "pl-msg" });
    const save = h("button", { type: "button", class: "button bh-save", style: { "--c": col }, onclick: () => {
      if (!F.students.size) { msg.textContent = "Choose at least one student."; return; }
      if (!F.cats.size && !F.note.trim()) { msg.textContent = "Pick what happened, or write a note."; return; }
      const s = read(), created = Date.now(), who = [...F.students];
      who.forEach((n, i) => s.entries.push({ id: uid(), student: n, date: F.date || today(), time: F.time || "", period: F.period || "", type: F.type,
        cats: [...F.cats], actions: [...F.actions], note: F.note.trim(), followUp: F.follow ? { done: false } : null, created: created + i }));
      write(s);
      toast(`✓ Saved ${T(F.type)[1].toLowerCase()} for ${who.length === 1 ? who[0] : who.length + " students"}`);
      F.students.clear(); F.cats.clear(); F.actions.clear(); F.note = ""; F.follow = false; F.time = "";
      drawAdd();
    } }, "Save " + T(F.type)[1].toLowerCase());
    const whatCard = h("div", { class: "card bh-what" },
      h("div", { class: "bh-head" }, h("h3", null, "2. What")),
      typeSeg(F.type, k => { F.type = k; F.cats.clear(); drawAdd(); }),
      h("div", { class: "bh-when" }, dateIn, timeIn, per),
      h("p", { class: "pl-label" }, F.type === "infraction" ? "What happened" : F.type === "positive" ? "What went well" : "About"),
      chips(catList, F.cats, col), newCat,
      h("p", { class: "pl-label" }, "What was done ", h("span", { class: "pl-opt" }, "(optional)")),
      chips(S.settings.actions, F.actions, "#14213d"),
      h("p", { class: "pl-label" }, "Note ", h("span", { class: "pl-opt" }, "(private — only on reports when you choose “private notes”)")), note,
      h("label", { class: "check-line pl-check" }, follow, " Needs a follow-up"),
      msg, h("div", { class: "pl-actions" }, save));
    p.append(h("div", { class: "bh-add" }, whoCard, whatCard));
    syncCount();

    // today so far
    const todays = S.entries.filter(e => e.date === today()).sort(newestFirst);
    p.appendChild(h("div", { class: "card" }, h("div", { class: "bh-head" }, h("h3", null, "Today"), h("span", { class: "bh-count" }, todays.length ? `${todays.length} so far` : "Nothing yet today")),
      todays.length ? h("ul", { class: "bh-list" }, todays.map(e => entryRow(e))) : null));
  }

  /* ----- History ----- */
  function filtered() {
    const S = read(), q = Q.text.trim().toLowerCase();
    return S.entries.filter(e => (!Q.student || e.student === Q.student) && (!Q.type || e.type === Q.type) && (!Q.cat || (e.cats || []).includes(Q.cat))
      && (!Q.from || e.date >= Q.from) && (!Q.to || e.date <= Q.to) && (!Q.open || (e.followUp && !e.followUp.done))
      && (!q || [e.student, e.note, e.period, ...(e.cats || []), ...(e.actions || [])].join(" ").toLowerCase().includes(q))).sort(newestFirst);
  }
  function drawHistory() {
    const p = panels.history; p.innerHTML = "";
    const S = read(), names = classList();
    Q.from = Q.from || yearStart(); Q.to = Q.to || today();
    const allNames = [...new Set(names.concat(S.entries.map(e => e.student)))];
    const allCats = [...new Set(S.entries.flatMap(e => e.cats || []))].sort();
    const stuSel = h("select", { class: "pl-select", "aria-label": "Student", onchange: e => { Q.student = e.target.value; drawHistory(); } },
      h("option", { value: "" }, "All students"), allNames.map(n => h("option", { value: n, selected: n === Q.student ? true : null }, listName(n))));
    const catSel = h("select", { class: "pl-select", "aria-label": "What happened", onchange: e => { Q.cat = e.target.value; drawHistory(); } },
      h("option", { value: "" }, "Anything"), allCats.map(c => h("option", { value: c, selected: c === Q.cat ? true : null }, c)));
    const search = h("input", { type: "search", class: "si-search", placeholder: "Search notes…", value: Q.text, "aria-label": "Search notes" });
    let tmr; search.addEventListener("input", () => { clearTimeout(tmr); tmr = setTimeout(() => { Q.text = search.value; drawList(); }, 200); });
    const openOnly = h("input", { type: "checkbox" }); openOnly.checked = Q.open; openOnly.addEventListener("change", () => { Q.open = openOnly.checked; drawHistory(); });
    const listBox = h("div");
    p.append(h("div", { class: "card bh-filters" },
      h("div", { class: "bh-frow" }, stuSel, names.length > 6 ? selectSearch(stuSel) : null, catSel,
        h("div", { class: "pl-seg" }, [["", "All"]].concat(TYPES.map(t => [t[0], t[1]])).map(([k, l]) => h("button", { type: "button", class: "pl-seg-btn", "aria-pressed": Q.type === k ? "true" : "false", onclick: () => { Q.type = k; drawHistory(); } }, l)))),
      h("div", { class: "bh-frow" },
        h("div", { class: "spf-range" }, h("span", null, "From"), h("input", { type: "date", class: "pl-dt", value: Q.from, onchange: e => { Q.from = e.target.value; drawHistory(); } }),
          h("span", null, "to"), h("input", { type: "date", class: "pl-dt", value: Q.to, onchange: e => { Q.to = e.target.value; drawHistory(); } }),
          h("button", { type: "button", class: "small-btn", onclick: () => { Q.from = yearStart(); Q.to = today(); drawHistory(); } }, "School year"),
          h("button", { type: "button", class: "small-btn", onclick: () => { const d = new Date(); d.setDate(d.getDate() - 6); Q.from = iso(d); Q.to = today(); drawHistory(); } }, "Last 7 days")),
        h("label", { class: "check-line pl-check bh-open" }, openOnly, " Open follow-ups only")),
      h("div", { class: "bh-frow" }, search,
        h("button", { type: "button", class: "small-btn", onclick: downloadCSV }, "⬇ Excel (CSV)"),
        h("button", { type: "button", class: "small-btn", onclick: () => window.TeacherPrint && TeacherPrint.dialog({ title: "Behavior & Notes", sections: ["behavior"], student: Q.student || undefined, from: Q.from, to: Q.to }) }, "Print"),
        (Q.student || Q.type || Q.cat || Q.text || Q.open) ? h("button", { type: "button", class: "small-btn", onclick: () => { Object.assign(Q, { student: "", type: "", cat: "", text: "", open: false }); drawHistory(); } }, "Clear filters") : null)),
      listBox);
    function drawList() {
      listBox.innerHTML = "";
      const list = filtered(), c = counts(list);
      if (!list.length) { listBox.appendChild(h("div", { class: "card pl-empty" }, h("p", null, S.entries.length ? "Nothing matches these filters." : "Nothing noted yet — add one on the Add tab."))); return; }
      const byDay = new Map(); list.forEach(e => { if (!byDay.has(e.date)) byDay.set(e.date, []); byDay.get(e.date).push(e); });
      listBox.appendChild(h("div", { class: "card" },
        h("div", { class: "bh-sum" }, TYPES.map(([k, l, col, bg, ic]) => h("span", { class: "bh-sum-i", style: { "--c": col, "--bg": bg } }, h("b", null, String(c[k] || 0)), ` ${ic} ${l}${(c[k] || 0) === 1 ? "" : k === "positive" ? "s" : "s"}`))),
        [...byDay].map(([d, es]) => [h("h4", { class: "bh-day" }, fmtDate(d, { weekday: "long", month: "long", day: "numeric", year: "numeric" })), h("ul", { class: "bh-list" }, es.map(e => entryRow(e, { noName: !!Q.student })))])));
    }
    drawList();
  }
  function downloadCSV() {
    const q = v => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
    const rows = [["Date", "Time", "Period", "Student", "Kind", "What happened", "What was done", "Note", "Follow-up"]].concat(filtered().slice().reverse().map(e =>
      [e.date, e.time ? fmtTime(e.time) : "", e.period, e.student, T(e.type)[1], (e.cats || []).join("; "), (e.actions || []).join("; "), e.note, e.followUp ? (e.followUp.done ? "Done" : "Open") : ""]));
    const blob = new Blob(["﻿" + rows.map(r => r.map(q).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = h("a", { href: URL.createObjectURL(blob), download: "Behavior & Notes" + (Q.student ? " - " + Q.student : "") + ".csv" });
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ----- By student ----- */
  let sFrom = "", sTo = "";
  function drawStudents() {
    const p = panels.students; p.innerHTML = "";
    const S = read(), names = classList();
    sFrom = sFrom || yearStart(); sTo = sTo || today();
    const wk = (() => { const d = new Date(); d.setDate(d.getDate() - 6); return iso(d); })();
    const inRange = S.entries.filter(e => e.date >= sFrom && e.date <= sTo);
    const rows = [...new Set(names.concat(inRange.map(e => e.student)))].map(n => {
      const es = inRange.filter(e => e.student === n), c = counts(es);
      const top = {}; es.filter(e => e.type === "infraction").forEach(e => (e.cats || []).forEach(x => top[x] = (top[x] || 0) + 1));
      const topCat = Object.entries(top).sort((a, b) => b[1] - a[1])[0];
      const last = es.slice().sort(newestFirst)[0];
      return { n, c, week: S.entries.filter(e => e.student === n && e.type === "infraction" && e.date >= wk).length, topCat, last, open: es.filter(e => e.followUp && !e.followUp.done).length };
    }).sort((a, b) => b.c.infraction - a.c.infraction || b.week - a.week || a.n.localeCompare(b.n));
    // class-wide: what happens most
    const tally = {}; inRange.filter(e => e.type === "infraction").forEach(e => (e.cats || []).forEach(x => tally[x] = (tally[x] || 0) + 1));
    const tops = Object.entries(tally).sort((a, b) => b[1] - a[1]).slice(0, 8), max = tops.length ? tops[0][1] : 1;
    const goStu = n => { Q.student = n; Q.from = sFrom; Q.to = sTo; Q.type = ""; Q.cat = ""; Q.text = ""; Q.open = false; show("history"); };
    p.append(h("div", { class: "card at-bar" }, h("div", { class: "spf-range" }, h("span", null, "From"),
      h("input", { type: "date", class: "pl-dt", value: sFrom, onchange: e => { sFrom = e.target.value; drawStudents(); } }), h("span", null, "to"),
      h("input", { type: "date", class: "pl-dt", value: sTo, onchange: e => { sTo = e.target.value; drawStudents(); } }),
      h("button", { type: "button", class: "small-btn", onclick: () => { sFrom = yearStart(); sTo = today(); drawStudents(); } }, "School year"),
      h("button", { type: "button", class: "small-btn", onclick: () => { const d = new Date(); sFrom = iso(new Date(d.getFullYear(), d.getMonth(), 1)); sTo = today(); drawStudents(); } }, "This month"))),
      tops.length ? h("div", { class: "card" }, h("h3", { class: "bh-h3" }, "What happens most"), h("div", { class: "bh-bars" }, tops.map(([k, v]) => h("div", { class: "bh-bar" },
        h("button", { type: "button", class: "bh-bar-l", onclick: () => { Object.assign(Q, { student: "", type: "infraction", cat: k, from: sFrom, to: sTo, text: "", open: false }); show("history"); } }, k),
        h("span", { class: "bh-bar-t" }, h("i", { style: { width: Math.max(4, v / max * 100) + "%" } })), h("b", null, String(v)))))) : null,
      h("div", { class: "card" }, rows.length > 6 ? listSearch("bh-stu", p, ".bh-table tbody tr", { name: "strong" }) : null, h("div", { class: "stu-scroll" }, h("table", { class: "stu-table bh-table" },
        h("thead", null, h("tr", null, h("th", null, "Student"), h("th", { class: "stu-num" }, "Infractions"), h("th", { class: "stu-num" }, "Last 7 days"), h("th", { class: "stu-num" }, "Positive"), h("th", { class: "stu-num" }, "Notes"), h("th", null, "Most often"), h("th", null, "Last entry"))),
        h("tbody", null, rows.map(r => h("tr", { class: "bh-click", tabindex: "0", onclick: () => goStu(r.n), onkeydown: e => { if (e.key === "Enter") goStu(r.n); } },
          h("td", null, h("div", { class: "stu-cell" }, h("span", { class: "stu-av " + (r.c.infraction >= 5 ? "grey" : r.c.infraction ? "gold" : "green") }, initials(r.n)), h("strong", null, listName(r.n)), r.open ? h("span", { class: "bh-fu" }, `${r.open} open`) : null)),
          h("td", { class: "stu-num" }, r.c.infraction ? h("span", { class: "stu-pill " + (r.c.infraction >= 5 ? "grey" : "gold") }, String(r.c.infraction)) : "0"),
          h("td", { class: "stu-num" }, r.week ? h("b", { class: "bh-red" }, String(r.week)) : "—"),
          h("td", { class: "stu-num" }, r.c.positive ? h("span", { class: "stu-pill green" }, String(r.c.positive)) : "0"),
          h("td", { class: "stu-num" }, String(r.c.note || 0)),
          h("td", null, r.topCat ? `${r.topCat[0]} (${r.topCat[1]})` : "—"),
          h("td", null, r.last ? fmtDate(r.last.date, { month: "short", day: "numeric" }) + " · " + T(r.last.type)[1] : "—")))))),
        h("p", { class: "help", style: { margin: "8px 0 0" } }, "Most infractions first. Click a student to see everything noted for them.")));
  }

  /* ----- Settings ----- */
  function drawSettings() {
    const p = panels.settings; p.innerHTML = "";
    const S = read();
    const boxes = [["infraction", "Kinds of infractions"], ["positive", "Kinds of positives"], ["note", "Kinds of notes"], ["actions", "What was done (actions)"], ["periods", "Periods / times of day"]].map(([k, l]) => {
      const ta = h("textarea", { class: "bh-set-ta", rows: 7, "data-k": k, "aria-label": l }); ta.value = S.settings[k].join("\n");
      return h("div", { class: "bh-set" }, h("p", { class: "pl-label" }, l), ta);
    });
    const msg = h("p", { class: "status" });
    p.appendChild(h("div", { class: "card" }, h("p", { class: "help", style: { marginTop: 0 } }, "One per line. These are the buttons you tap on the Add tab. Changing a name here doesn't change notes you already saved."),
      h("div", { class: "bh-sets" }, boxes),
      h("div", { class: "pl-actions" },
        h("button", { type: "button", class: "button secondary", onclick: () => { if (!confirm("Put back the starting lists?")) return; const s = read(); s.settings = Object.assign({}, DEFAULTS); write(s); drawSettings(); } }, "Starting lists"),
        h("button", { type: "button", class: "button", onclick: () => {
          const s = read(); p.querySelectorAll("textarea[data-k]").forEach(t => { const v = [...new Set(t.value.split("\n").map(x => x.trim()).filter(Boolean))]; s.settings[t.dataset.k] = v; });
          write(s); msg.className = "status ok"; msg.textContent = "✓ Saved.";
        } }, "Save")), msg));
  }

  /* ----- edit one entry ----- */
  function editEntry(id) {
    const S = read(), e = S.entries.find(x => x.id === id); if (!e) return;
    let type = e.type; const cats = new Set(e.cats || []), acts = new Set(e.actions || []);
    const overlay = h("div", { class: "pl-overlay", onclick: ev => { if (ev.target === overlay) overlay.remove(); } });
    const names = [...new Set(classList().concat(e.student))];
    const who = h("select", { class: "pl-select", "aria-label": "Student" }, names.map(n => h("option", { value: n, selected: n === e.student ? true : null }, listName(n))));
    const dateIn = h("input", { type: "date", class: "pl-dt", value: e.date }), timeIn = h("input", { type: "time", class: "pl-dt", value: e.time || "" }), per = periodSelect(S, e.period);
    const catBox = h("div"), note = h("textarea", { class: "bh-note", rows: 3 }); note.value = e.note || "";
    const follow = h("input", { type: "checkbox" }); follow.checked = !!e.followUp;
    const done = h("input", { type: "checkbox" }); done.checked = !!(e.followUp && e.followUp.done);
    const typeBox = h("div");
    const drawType = () => { typeBox.innerHTML = ""; typeBox.appendChild(typeSeg(type, k => { if (k !== type) { type = k; cats.clear(); drawType(); } }));
      catBox.innerHTML = ""; const list = S.settings[type].concat([...cats].filter(x => !S.settings[type].includes(x))); catBox.appendChild(chips(list, cats, T(type)[2])); };
    drawType();
    overlay.appendChild(h("div", { class: "pl-form bh-form" },
      h("div", { class: "pl-form-head" }, h("div", null, h("small", null, "Edit"), h("h2", null, e.student)), h("button", { type: "button", class: "pl-x", "aria-label": "Close", onclick: () => overlay.remove() }, "×")),
      h("p", { class: "pl-label" }, "Student"), who, names.length > 6 ? selectSearch(who) : null, typeBox,
      h("div", { class: "bh-when" }, dateIn, timeIn, per),
      h("p", { class: "pl-label" }, "What"), catBox,
      h("p", { class: "pl-label" }, "What was done"), chips(S.settings.actions.concat([...acts].filter(x => !S.settings.actions.includes(x))), acts, "#14213d"),
      h("p", { class: "pl-label" }, "Note"), note,
      h("label", { class: "check-line pl-check" }, follow, " Needs a follow-up"),
      h("label", { class: "check-line pl-check" }, done, " Follow-up done"),
      h("div", { class: "pl-actions" },
        h("button", { type: "button", class: "button secondary", onclick: () => overlay.remove() }, "Cancel"),
        h("button", { type: "button", class: "button", onclick: () => {
          const s = read(), x = s.entries.find(y => y.id === id); if (!x) { overlay.remove(); return; }
          Object.assign(x, { student: who.value, type, date: dateIn.value || x.date, time: timeIn.value, period: per.value, cats: [...cats], actions: [...acts], note: note.value.trim(),
            followUp: follow.checked || done.checked ? { done: done.checked, doneOn: done.checked ? (x.followUp && x.followUp.doneOn) || today() : undefined } : null });
          write(s); overlay.remove(); redraw();
        } }, "Save"))));
    document.body.appendChild(overlay);
  }

  // open the tool ready to note something for one student (from Student Profile)
  function addFor(name) { F.students.clear(); if (name) F.students.add(name); view = "add"; }

  function open(container) {
    root = container; root.innerHTML = "";
    root.appendChild(h("div", { class: "card cr-head" }, h("h1", { class: "page-title" }, "Behavior & Notes"),
      h("p", { class: "help", style: { margin: 0 } }, "Note infractions, positives and anything else — for one student or several at once. Saved only on this device.")));
    tabsEl = h("div", { class: "pl-tabs", role: "tablist" }, TABS.map(([k, l]) => h("button", { type: "button", role: "tab", "data-tab": k, onclick: () => show(k) }, l)));
    root.appendChild(tabsEl);
    panels = {}; TABS.forEach(([k]) => { panels[k] = h("div", { class: "pl-panel" }); root.appendChild(panels[k]); });
    show(view);
  }
  window.addEventListener("teacher-undo-changed", () => { if (root && root.offsetParent !== null) redraw(); });

  window.BehaviorNotes = { open, read, data, counts, editEntry, deleteEntry, addFor, TYPES, label: k => T(k)[1] };
})();
