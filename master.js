/* ============================================================
   MASTER VIEW (Teacher Tools)
   Everything from every tool in one place — chosen with drop-downs:
   who (the whole class or one student), which dates, and which parts
   to show (Options). "+ Add" opens any tool to add something, and
   Back comes right back here. The separate tools stay as they are.
   Reads the tools' data from this browser; the choices are saved on
   this device: localStorage "teacher_master_v1" (no student data).
   ============================================================ */
(function () {
  const PREFS = "teacher_master_v1";
  const P = () => window.TeacherPrint;
  const PARTS = [
    ["attendance", "Attendance", ""], ["grades", "Grades", ""], ["behavior", "Behavior & notes", ""], ["calls", "Parent contacts", ""],
    ["followups", "Open follow-ups", ""], ["support", "Student support", ""], ["goals", "Goals", ""], ["info", "Student info", ""], ["trends", "Graphs over time", ""]
  ];
  // the "Show" drop-down: everything, or one area
  const SHOW = [["all", "Everything"], ["grades", "Grades"], ["attendance", "Attendance"], ["behavior", "Behavior & notes"], ["calls", "Phone log"], ["followups", "Open follow-ups"],
    ["support", "Student support"], ["goals", "Goals"], ["info", "Student info"], ["trends", "Graphs over time"]];
  const REPORT_SEC = { grades: "grades", attendance: "attendance", behavior: "behavior", calls: "calls", followups: "calls", support: "support", goals: "goals", info: "info", trends: "trends" };
  const RANGES = [["today", "Today"], ["week", "Last 7 days"], ["month", "This month"], ["year", "School year"], ["all", "Everything"], ["custom", "Pick dates…"]];
  const SORTS = [["attention", "Needs attention first"], ["name", "Name (class order)"], ["grade", "Lowest grade first"], ["attendance", "Lowest attendance first"], ["behavior", "Most infractions first"]];
  const ADD = [["behavior", "Behavior note / infraction"], ["phonelog", "Parent call"], ["attendance", "Attendance"], ["gradebook", "Grades"], ["support", "Student support"], ["info", "Student info"]];

  function prefs() {
    let p = {}; try { p = JSON.parse(localStorage.getItem(PREFS) || "{}") || {}; } catch {}
    p = Object.assign({ who: "", show: "all", range: "year", from: "", to: "", parts: ["trends", "attendance", "grades", "behavior", "calls", "followups"], sort: "attention", onlyFlag: false }, p);
    if (!p.trendsAdded) { if (!p.parts.includes("trends")) p.parts.unshift("trends"); p.trendsAdded = 1; }
    return p;
  }
  function savePrefs() { try { localStorage.setItem(PREFS, JSON.stringify(O)); } catch {} }
  let O = prefs(), root;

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
  const on = k => O.show && O.show !== "all" ? O.show === k : O.parts.includes(k);
  const TREND_KEYS = ["attendance", "grades", "behavior", "calls"];
  const trendWhich = () => O.show === "all" || O.show === "trends" ? TREND_KEYS.filter(k => O.show === "trends" || O.parts.includes(k)) : TREND_KEYS.includes(O.show) ? [O.show] : [];
  function trendsCard(names, from, to) {
    const which = trendWhich(); if (!which.length || !P().trendsSection) return null;
    if (O.show === "all" && !O.parts.includes("trends")) return null;
    const card = h("div", { class: "card ms-trends" }, P().trendsSection(names, from, to, which, names.length > 1 ? "Class Over Time" : "Over Time"));
    const head = card.querySelector(".tp-h");
    if (head && P().printTrends) head.appendChild(h("button", { type: "button", class: "small-btn ms-print-graphs", onclick: () => P().printTrends(names, from, to, which, O.who || "Whole class") }, "Print graphs"));
    return card;
  }
  function report(names) {
    const sections = O.show === "all" ? [...new Set(O.parts.map(k => REPORT_SEC[k]).filter(Boolean))] : [REPORT_SEC[O.show]].filter(Boolean);
    if (!sections.includes("trends") && trendWhich().length && (O.show !== "all" || O.parts.includes("trends"))) sections.unshift("trends");
    const [from, to] = dates();
    P().dialog({ title: O.who ? "Student Report" : "Class Report", student: O.who || undefined, allowAll: true, from, to, sections, summary: !O.who });
  }
  const pad = n => String(n).padStart(2, "0");
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  function dates() {
    const t = P().today(), d = new Date();
    if (O.range === "today") return [t, t];
    if (O.range === "week") { d.setDate(d.getDate() - 6); return [iso(d), t]; }
    if (O.range === "month") return [iso(new Date(d.getFullYear(), d.getMonth(), 1)), t];
    if (O.range === "all") return ["2000-01-01", t];
    if (O.range === "custom") return [O.from || P().schoolYearStart(), O.to || t];
    return [P().schoolYearStart(), t];
  }
  const tool = t => document.querySelector(`.tt-switch [data-tool="${t}"], .sec-choice[data-key="${t}"]`);
  // open a separate tool; its Back button comes right back to Master
  function goTool(t, student) {
    const b = tool(t); if (!b) return;
    if (t === "behavior" && window.BehaviorNotes) BehaviorNotes.addFor(student || "");
    if (student && t === "profile") try { localStorage.setItem("teacher_profile_last", student); } catch {}
    if (window.TeacherSections && TeacherSections.setReturn) TeacherSections.setReturn({ label: "Dashboard", target: t, go: () => { const m = tool("master"); if (m) m.click(); } });
    b.click(); window.scrollTo({ top: 0 });
  }

  /* ---------- one student's numbers ---------- */
  function stats(n, from, to) {
    const G = P().gradeData(n, from, to), A = P().attendanceData(n, from, to);
    const B = P().behaviorData ? P().behaviorData(n, from, to) : [];
    const calls = P().callsData(n, from, to).calls, allCalls = P().callsData(n, "2000-01-01", "9999-12-31").calls;
    const allB = P().behaviorData ? P().behaviorData(n, "2000-01-01", "9999-12-31") : [];
    const fu = allCalls.filter(c => c.followUp && !c.followUp.done).length + allB.filter(e => e.followUp && !e.followUp.done).length;
    const sup = P().supportData(n, from, to), goals = P().goalsData(n);
    const inf = B.filter(e => e.type === "infraction").length, pos = B.filter(e => e.type === "positive").length;
    const grade = G && G.overall != null ? G.overall : null, gTone = grade == null ? "" : P().tone(grade, G);
    const why = [];
    if (gTone === "r") why.push("low grade");
    if (A.pct != null && A.pct < 85) why.push("attendance");
    if (inf >= 3) why.push(inf + " infractions");
    if (fu) why.push(fu + " follow-up" + (fu === 1 ? "" : "s"));
    return { n, G, grade, gTone, A, inf, pos, notes: B.filter(e => e.type === "note").length, calls, last: calls[calls.length - 1], fu, sup, goals, why };
  }

  /* ---------- the bar of drop-downs ---------- */
  const put = (el, ...kids) => kids.flat(Infinity).forEach(k => { if (k) el.append(k); });
  function menu(label, cls, build) {
    const wrap = h("div", { class: "ms-dd " + (cls || "") });
    const btn = h("button", { type: "button", class: "ms-dd-btn", "aria-haspopup": "true", "aria-expanded": "false" }, label,
      h("span", { class: "ms-chev", html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>' }));
    const panel = h("div", { class: "ms-dd-panel" }); build(panel);
    const set = v => { wrap.classList.toggle("open", v); btn.setAttribute("aria-expanded", v ? "true" : "false"); };
    btn.addEventListener("click", e => { e.stopPropagation(); const was = wrap.classList.contains("open"); document.querySelectorAll(".ms-dd.open").forEach(x => x.classList.remove("open")); set(!was); });
    panel.addEventListener("click", e => e.stopPropagation());
    wrap.append(btn, panel); wrap.close = () => set(false);
    return wrap;
  }
  document.addEventListener("click", () => document.querySelectorAll(".ms-dd.open").forEach(x => { x.classList.remove("open"); x.querySelector(".ms-dd-btn").setAttribute("aria-expanded", "false"); }));
  document.addEventListener("keydown", e => { if (e.key === "Escape") document.querySelectorAll(".ms-dd.open").forEach(x => x.classList.remove("open")); });

  function bar(names) {
    const who = h("select", { class: "pl-select ms-who", "aria-label": "Show", onchange: e => { O.who = e.target.value; savePrefs(); draw(); } },
      h("option", { value: "" }, `Everyone (${names.length})`), h("optgroup", { label: "One student" }, names.map(n => h("option", { value: n, selected: n === O.who ? true : null }, listName(n)))));
    const showSel = h("select", { class: "pl-select ms-show", "aria-label": "Show", onchange: e => { O.show = e.target.value; savePrefs(); draw(); } },
      SHOW.map(([k, l]) => h("option", { value: k, selected: k === (O.show || "all") ? true : null }, k === "all" ? "Show: Everything" : l)));
    const range = h("select", { class: "pl-select ms-range", "aria-label": "Dates", onchange: e => { O.range = e.target.value; savePrefs(); draw(); } },
      RANGES.map(([k, l]) => h("option", { value: k, selected: k === O.range ? true : null }, "" + l)));
    const [from, to] = dates();
    const custom = O.range === "custom" ? h("div", { class: "spf-range ms-custom" },
      h("input", { type: "date", class: "pl-dt", value: from, "aria-label": "From", onchange: e => { O.from = e.target.value; savePrefs(); draw(); } }), h("span", null, "to"),
      h("input", { type: "date", class: "pl-dt", value: to, "aria-label": "To", onchange: e => { O.to = e.target.value; savePrefs(); draw(); } })) : null;
    const opts = menu("Options", "ms-opts", panel => {
      put(panel, h("p", { class: "ms-dd-h" }, "“Everything” includes"),
        PARTS.map(([k, l, ic]) => { const c = h("input", { type: "checkbox" }); c.checked = on(k);
          c.addEventListener("change", () => { O.parts = PARTS.map(p => p[0]).filter(x => x === k ? c.checked : on(x)); savePrefs(); draw(true); });
          return h("label", { class: "ms-check" }, c, h("span", null, l)); }),
        h("div", { class: "ms-dd-row" },
          h("button", { type: "button", class: "small-btn", onclick: () => { O.parts = PARTS.map(p => p[0]); savePrefs(); draw(true); } }, "All"),
          h("button", { type: "button", class: "small-btn", onclick: () => { O.parts = ["trends", "attendance", "grades", "behavior", "calls", "followups"]; savePrefs(); draw(true); } }, "Default")));
      if (!O.who) {
        const f = h("input", { type: "checkbox" }); f.checked = O.onlyFlag; f.addEventListener("change", () => { O.onlyFlag = f.checked; savePrefs(); draw(true); });
        put(panel, h("p", { class: "ms-dd-h" }, "Whole class"), h("label", { class: "ms-check" }, f, h("span", null, "Only students who need attention")),
          h("p", { class: "ms-dd-h" }, "Sort"), h("select", { class: "pl-select", "aria-label": "Sort", onchange: e => { O.sort = e.target.value; savePrefs(); draw(true); } },
            SORTS.map(([k, l]) => h("option", { value: k, selected: k === O.sort ? true : null }, l))));
      }
    });
    const add = menu("+ Add", "ms-add", panel => put(panel, 
      h("p", { class: "ms-dd-h" }, O.who ? "Add for " + O.who : "Add"),
      ADD.filter(([t]) => tool(t)).map(([t, l]) => h("button", { type: "button", class: "ms-dd-item", onclick: () => goTool(t, O.who) }, l))));
    const more = menu("⋯ More", "ms-more", panel => put(panel, 
      O.who && tool("profile") ? h("button", { type: "button", class: "ms-dd-item", onclick: () => goTool("profile", O.who) }, "Open full Student Profile") : null,
      h("button", { type: "button", class: "ms-dd-item", onclick: () => report(names) }, "Print what's shown"),
      tool("reports") ? h("button", { type: "button", class: "ms-dd-item", onclick: () => goTool("reports") }, "Report cards & PTA sheets") : null));
    return h("div", { class: "card ms-bar" },
      h("div", { class: "ms-row" }, h("div", { class: "ms-pick" },
        O.who ? h("button", { type: "button", class: "small-btn", "aria-label": "Previous student", disabled: names.indexOf(O.who) <= 0 ? true : null, onclick: () => { O.who = names[names.indexOf(O.who) - 1]; savePrefs(); draw(); } }, "‹") : null,
        who, names.length > 6 ? selectSearch(who) : null,
        O.who ? h("button", { type: "button", class: "small-btn", "aria-label": "Next student", disabled: names.indexOf(O.who) >= names.length - 1 ? true : null, onclick: () => { O.who = names[names.indexOf(O.who) + 1]; savePrefs(); draw(); } }, "›") : null,
        O.who ? h("button", { type: "button", class: "small-btn", onclick: () => { O.who = ""; savePrefs(); draw(); } }, "Whole class") : null),
        showSel, range, custom, h("span", { class: "ms-gap" }), opts, add, more,
        h("button", { type: "button", class: "button ms-report", onclick: () => report(names) }, "Report")),
      O.show !== "all" ? null : h("div", { class: "ms-chips" }, PARTS.filter(([k]) => on(k)).map(([k, l, ic]) => h("button", { type: "button", class: "ms-chip", title: "Hide " + l, onclick: () => { O.parts = O.parts.filter(x => x !== k); savePrefs(); draw(); } }, l, h("span", { "aria-hidden": "true" }, " ×"))),
        O.parts.length ? null : h("span", { class: "help" }, "Nothing chosen — open Options to pick what to show.")));
  }

  /* ---------- whole class ---------- */
  function classView(names, from, to) {
    let rows = names.map(n => stats(n, from, to));
    const S = O.sort, v = (x, d) => x == null ? d : x;
    rows.sort(S === "grade" ? (a, b) => v(a.grade, 999) - v(b.grade, 999) : S === "attendance" ? (a, b) => v(a.A.pct, 999) - v(b.A.pct, 999)
      : S === "behavior" ? (a, b) => b.inf - a.inf : S === "attention" ? (a, b) => b.why.length - a.why.length : () => 0);
    const flagged = rows.filter(r => r.why.length).length;
    if (O.onlyFlag) rows = rows.filter(r => r.why.length);
    const absent = P().absentToday();
    const all = names.map(n => stats(n, from, to));
    const sum = (f) => all.reduce((a, r) => a + f(r), 0);
    const tile = (l, big, sub, cls, onclick) => h("button", { type: "button", class: "spf-tile " + (cls || ""), onclick }, h("span", { class: "spf-tile-l" }, l), h("strong", null, String(big)), h("small", null, sub));
    const out = [h("div", { class: "spf-tiles ms-tiles" },
      tile("Here today", names.length - absent.length, absent.length ? absent.length + " absent" : "Everyone's here", absent.length ? "t-y" : "t-g", () => goTool("attendance")),
      tile("Need attention", flagged, flagged ? "tap to show only them" : "All good", flagged ? "t-r" : "t-g", () => { O.onlyFlag = !O.onlyFlag; savePrefs(); draw(true); }),
      on("followups") || on("calls") ? tile("Open follow-ups", sum(r => r.fu), "calls & notes", sum(r => r.fu) ? "t-y" : "t-g", () => goTool("phonelog")) : null,
      on("behavior") ? tile("Infractions", sum(r => r.inf), sum(r => r.pos) + " positive", sum(r => r.inf) ? "t-y" : "t-g", () => goTool("behavior")) : null,
      on("calls") ? tile("Parent contacts", sum(r => r.calls.length), "in these dates", "", () => goTool("phonelog")) : null)];
    out.push(trendsCard(names, from, to));
    if (O.show === "trends") return out;
    const cols = [];
    if (on("grades") && O.show === "grades") {
      const G0 = P().gradeData(names[0], from, to);
      (G0 ? G0.cats : []).forEach(x => cols.push([x.c.name, r => { const y = r.G && r.G.cats.find(z => z.c.id === x.c.id); return y && y.n ? (y.pct != null ? h("span", { class: "stu-pill " + ({ g: "green", y: "gold", r: "grey" })[P().tone(y.pct, r.G)] }, y.text) : y.text) : "—"; }]));
    }
    if (on("grades")) cols.push([O.show === "grades" ? "Overall" : "Grade", r => r.grade == null ? "—" : h("span", { class: "stu-pill " + ({ g: "green", y: "gold", r: "grey" })[r.gTone] }, Math.round(r.grade) + "%")]);
    if (on("attendance")) cols.push(["Attendance", r => r.A.pct == null ? "—" : h("span", null, h("span", { class: "stu-pill " + (r.A.pct >= 95 ? "green" : r.A.pct >= 85 ? "gold" : "grey") }, r.A.pct + "%"), h("small", { class: "ms-sub" }, `${r.A.c.A}A · ${r.A.c.L}L`))]);
    if (on("behavior")) cols.push(["Behavior", r => h("span", { class: "ms-bh" }, h("b", { class: r.inf ? "bad" : "" }, r.inf + " infr."), h("b", { class: "good" }, r.pos + " pos."), r.notes ? h("b", null, r.notes + " notes") : null)]);
    if (on("calls")) cols.push(["Parent contact", r => r.last ? h("span", null, String(r.calls.length), h("small", { class: "ms-sub" }, "last " + P().fmtDate(r.last.ts))) : h("span", { class: "stu-none" }, "None")]);
    if (on("followups")) cols.push(["Follow-ups", r => r.fu ? h("span", { class: "bh-fu" }, r.fu + " open") : "—"]);
    if (on("support")) cols.push(["Support", r => r.sup.length ? `${r.sup.length} (${r.sup.filter(e => e.outcome === "worked").length} worked)` : "—"]);
    if (on("goals")) cols.push(["Goals", r => (r.goals.goal || "").trim() ? h("span", { class: "ms-goal", title: r.goals.goal }, r.goals.goal.trim().split("\n")[0]) : "—"]);
    if (on("info") && O.show === "info") {
      const { fields } = P().infoData(names[0]);
      fields.filter(f => names.some(n => (P().infoData(n).row || {})[f.key])).forEach(f => cols.push([f.label, r => { const v = (P().infoData(r.n).row || {})[f.key]; return v ? (f.type === "tel" ? h("a", { href: "tel:" + v.replace(/[^0-9+]/g, ""), onclick: e => e.stopPropagation() }, v) : f.type === "email" ? h("a", { href: "mailto:" + v, onclick: e => e.stopPropagation() }, v) : P().pretty(f, v)) : "—"; }]));
    } else if (on("info")) cols.push(["Contact", r => { const { row, fields } = P().infoData(r.n); const f = fields.find(x => x.type === "tel") || fields[0]; return f ? h("span", null, f.type === "tel" ? h("a", { href: "tel:" + row[f.key].replace(/[^0-9+]/g, ""), onclick: e => e.stopPropagation() }, row[f.key]) : row[f.key], h("small", { class: "ms-sub" }, f.label)) : "—"; }]);
    const open = n => { O.who = n; savePrefs(); draw(); };
    out.push(h("div", { class: "card" }, rows.length > 6 ? listSearch("ms-class", root, ".ms-table tbody tr", { name: "strong" }) : null,
      rows.length ? h("div", { class: "stu-scroll" }, h("table", { class: "stu-table ms-table" },
        h("thead", null, h("tr", null, h("th", null, "Student"), cols.map(([l]) => h("th", null, l)), h("th", null, ""))),
        h("tbody", null, rows.map(r => h("tr", { class: "bh-click" + (absent.includes(r.n) ? " ms-absent" : ""), tabindex: "0", onclick: () => open(r.n), onkeydown: e => { if (e.key === "Enter") open(r.n); } },
          h("td", null, h("div", { class: "stu-cell" }, h("span", { class: "stu-av " + (r.why.length ? "grey" : "green") }, initials(r.n)), h("strong", null, listName(r.n)),
            absent.includes(r.n) ? h("span", { class: "ms-tag" }, "absent") : null)),
          cols.map(([, f]) => h("td", null, f(r))),
          h("td", { class: "ms-why" }, r.why.length ? h("span", { class: "ms-flag", title: r.why.join(", ") }, "Needs attention: " + r.why.join(" · ")) : null)))))) :
        h("p", { class: "pl-empty" }, "No one needs attention right now."),
      h("p", { class: "help", style: { margin: "8px 0 0" } }, "Click a student to see everything about them. Flagged = low grade, attendance under 85%, 3+ infractions, or an open follow-up.")));
    // one area chosen: every entry for the whole class, newest first (Edit / Delete right here)
    const stuCol = n => h("td", { class: "tp-nowrap" }, h("button", { type: "button", class: "gb-link", onclick: () => open(n) }, h("b", null, n)));
    if (O.show === "behavior" && P().behaviorData) {
      const list = names.flatMap(n => P().behaviorData(n, from, to)).sort((a, b) => (b.date + (b.time || "")) < (a.date + (a.time || "")) ? -1 : 1);
      const K = { infraction: "Infraction", positive: "Positive", note: "Note" };
      out.push(h("div", { class: "card" }, h("h3", { class: "tp-h" }, "Every entry", h("span", null, `${list.length} in these dates`)),
        list.length ? h("div", { class: "stu-scroll" }, h("table", { class: "tp-table ms-all" }, h("thead", null, h("tr", null, ["Date", "Student", "Kind", "What", "Note"].map(t => h("th", null, t)))),
          h("tbody", null, list.map(e => h("tr", { "data-behavior": e.id }, h("td", { class: "tp-date" }, P().fmtDate(e.date)), stuCol(e.student), h("td", null, h("span", { class: "tp-bh " + e.type }, K[e.type] || e.type)), h("td", null, (e.cats || []).join(", ") || "—"), h("td", { class: "tp-note" }, e.note || "")))))) : h("p", { class: "tp-empty" }, "Nothing noted for these dates.")));
    }
    if (O.show === "calls" || O.show === "followups") {
      let list = names.flatMap(n => P().callsData(n, O.show === "followups" ? "2000-01-01" : from, O.show === "followups" ? "9999-12-31" : to).calls);
      if (O.show === "followups") list = list.filter(c => c.followUp && !c.followUp.done);
      list.sort((a, b) => a.ts < b.ts ? 1 : -1);
      out.push(h("div", { class: "card" }, h("h3", { class: "tp-h" }, O.show === "followups" ? "Open follow-ups" : "Every parent contact", h("span", null, `${list.length}`)),
        list.length ? h("div", { class: "stu-scroll" }, h("table", { class: "tp-table ms-all" }, h("thead", null, h("tr", null, ["Date", "Student", "How / result", O.show === "followups" ? "Follow up" : "Note"].map(t => h("th", null, t)))),
          h("tbody", null, list.map(c => h("tr", { "data-call": c.id }, h("td", { class: "tp-date" }, P().fmtDate(c.ts)), stuCol(c.student), h("td", null, [c.method, c.result].filter(Boolean).join(" · ") || "—"),
            h("td", { class: "tp-note" }, O.show === "followups" ? [(c.followUp && c.followUp.due) ? "due " + P().fmtDate(c.followUp.due) : "", (c.followUp && c.followUp.note) || c.note || ""].filter(Boolean).join(" — ") : (c.note || ""))))))) : h("p", { class: "tp-empty" }, "Nothing for these dates.")));
    }
    return out;
  }

  /* ---------- one student ---------- */
  function studentView(n, from, to) {
    const r = stats(n, from, to), absent = P().absentToday().includes(n);
    const card = (k, label, toolKey, el) => h("div", { class: "card spf-card ms-card", "data-part": k },
      h("div", { class: "spf-card-tools" }, tool(toolKey) ? h("button", { type: "button", class: "small-btn", onclick: () => goTool(toolKey, n) }, "Open " + label + " ›") : null), el);
    const out = [h("div", { class: "card spf-hero ms-hero" }, h("div", { class: "spf-id" }, h("span", { class: "spf-av" }, initials(n)),
      h("div", null, h("h2", null, n), h("div", { class: "spf-tags" },
        h("span", { class: "spf-tag " + (absent ? "red" : "green") }, absent ? "Absent today" : "Here today"),
        r.grade != null ? h("span", { class: "spf-tag" }, "Grade " + Math.round(r.grade) + "%") : null,
        r.A.pct != null ? h("span", { class: "spf-tag" }, "Attendance " + r.A.pct + "%") : null,
        h("span", { class: "spf-tag" }, `${r.inf} infractions · ${r.pos} positives`),
        r.why.length ? h("span", { class: "spf-tag red" }, "Needs attention: " + r.why.join(", ")) : null))))];
    out.push(trendsCard([n], from, to));
    if (on("followups")) {
      const calls = P().callsData(n, "2000-01-01", "9999-12-31").calls.filter(c => c.followUp && !c.followUp.done);
      const bh = (P().behaviorData ? P().behaviorData(n, "2000-01-01", "9999-12-31") : []).filter(e => e.followUp && !e.followUp.done);
      out.push(card("followups", "Phone Log", "phonelog", h("section", { class: "tp-sec" }, h("h3", { class: "tp-h" }, "Open Follow-ups"),
        calls.length || bh.length ? h("ul", { class: "ms-fus" },
          calls.map(c => h("li", null, "", h("b", null, P().fmtDate(c.ts)), " — ", c.followUp.note || c.note || "Follow up on this call", c.followUp.due ? h("small", null, " · due " + P().fmtDate(c.followUp.due)) : null)),
          bh.map(e => h("li", null, "", h("b", null, P().fmtDate(e.date)), " — ", [(e.cats || []).join(", "), e.note].filter(Boolean).join(": ") || "Follow up")))
          : h("p", { class: "tp-empty" }, "Nothing waiting. ✓"))));
    }
    if (on("attendance")) out.push(card("attendance", "Attendance", "attendance", P().attendanceSection(n, from, to, true)));
    if (on("grades")) out.push(card("grades", "Gradebook", "gradebook", P().gradesSection(n, from, to, true)));
    if (on("behavior") && P().behaviorSection) out.push(card("behavior", "Behavior & Notes", "behavior", P().behaviorSection(n, from, to, true)));
    if (on("calls")) out.push(card("calls", "Phone Log", "phonelog", P().callsSection(n, from, to, true)));
    if (on("goals") && P().goalsSection) out.push(card("goals", "Student Support", "support", P().goalsSection(n, true)));
    if (on("support")) out.push(card("support", "Student Support", "support", P().supportSection(n, from, to, true)));
    if (on("info")) out.push(card("info", "Student Info", "info", P().infoSection(n)));
    return out;
  }
  // edit / delete right here, like Student Profile
  function wireActions() {
    const act = (sel, edit, del, what) => root.querySelectorAll(sel).forEach(tr => {
      const id = tr.getAttribute(sel.slice(3, -1)), tbl = tr.closest("table");
      if (!tbl.querySelector("th.tp-act")) tbl.querySelector("thead tr").appendChild(h("th", { class: "tp-act" }, ""));
      tr.appendChild(h("td", { class: "tp-act" }, edit ? h("button", { type: "button", class: "small-btn", onclick: () => edit(id) }, "Edit") : null,
        del ? h("button", { type: "button", class: "small-btn danger", onclick: () => { if (confirm(`Delete this ${what}?`)) { del(id); draw(); } } }, "Delete") : null));
    });
    if (window.PhoneLog) act("tr[data-call]", PhoneLog.editCall, PhoneLog.deleteCall, "call");
    if (window.StudentSupport) act("tr[data-support]", StudentSupport.editEntry, StudentSupport.deleteEntry, "entry");
    if (window.BehaviorNotes) act("tr[data-behavior]", BehaviorNotes.editEntry, BehaviorNotes.deleteEntry, "note");
  }

  function draw(keepScroll) {
    if (!root) return;
    const y = window.scrollY, openDd = [...root.querySelectorAll(".ms-dd.open")].map(x => x.className.split(" ").find(c => c !== "ms-dd" && c !== "open"));
    O = prefs();
    root.innerHTML = "";
    root.appendChild(h("div", { class: "card cr-head" }, h("h1", { class: "page-title" }, "Student Dashboard"),
      h("p", { class: "help", style: { margin: 0 } }, "Grades, attendance, behavior, phone log, student info and more — in one place. Choose a student or everyone, what to show and which dates. Click anything to open or change it; Report prints it.")));
    const names = P().students();
    if (!names.length) { root.appendChild(h("div", { class: "card pl-empty" }, h("p", null, "Add your class list first (Classroom Tools → Students, or Student Info)."))); return; }
    if (O.who && !names.includes(O.who)) O.who = "";
    root.appendChild(bar(names));
    const [from, to] = dates();
    root.appendChild(h("p", { class: "ms-range-txt" }, `${O.who || "Everyone"} · ${(SHOW.find(s => s[0] === (O.show || "all")) || SHOW[0])[1].replace(/^\S+ /, "")} · ${P().fmtDate(from)} – ${P().fmtDate(to)}`));
    (O.who ? studentView(O.who, from, to) : classView(names, from, to)).forEach(el => el && root.appendChild(el));
    if (O.who || O.show === "behavior" || O.show === "calls" || O.show === "followups") wireActions();
    openDd.forEach(c => { const d = root.querySelector(".ms-dd." + c); if (d) { d.classList.add("open"); d.querySelector(".ms-dd-btn").setAttribute("aria-expanded", "true"); } });
    if (keepScroll) window.scrollTo({ top: y });
  }
  function open(container) { root = container; draw(); }
  let t = null;
  window.addEventListener("teacher-undo-changed", () => { if (root && root.offsetParent !== null) { clearTimeout(t); t = setTimeout(() => draw(true), 150); } });

  window.MasterView = { open, refresh: () => root && root.offsetParent !== null && draw(true) };
})();
