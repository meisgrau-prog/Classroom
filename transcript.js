/* ============================================================
   PROFESSIONAL REPORTS (transcripts) for the Teacher Tools
   One look for every printout: letterhead, student, date range,
   then sections — Student information, Grades, Phone log, Student support.
   Used by Student Profile and by the "Print report" button in each tool.
   Reads the tools' data straight from this browser (nothing is sent anywhere).
   ============================================================ */
(function () {
  const read = k => { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch { return null; } };
  const students = () => { const s = read("classroom_students_v1"); return s && Array.isArray(s.names) ? s.names : []; };
  const absentToday = () => { const s = read("classroom_students_v1"); return s && Array.isArray(s.absent) ? s.absent : []; };
  const pad = n => String(n).padStart(2, "0");
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => iso(new Date());
  const parseDay = s => { const [y, m, d] = s.slice(0, 10).split("-").map(Number); return new Date(y, m - 1, d); };
  const fmtDate = (s, long) => parseDay(s).toLocaleDateString("en-US", long ? { month: "long", day: "numeric", year: "numeric" } : { month: "short", day: "numeric", year: "numeric" });
  const fmtTime = s => s.length > 10 ? new Date(s).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : "";
  // the school year: from Sept 1 (or Aug 15) to today
  function schoolYearStart() { const d = new Date(); const y = d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1; return `${y}-08-15`; }
  const teacher = () => { const b = document.querySelector(".ts-brand strong, [data-teacher]"); return (b && b.textContent.trim()) || (window.SITE && SITE.teacherName) || ""; };
  const grade = () => { const g = document.querySelector("[data-grade]"); return (g && g.textContent.trim()) || (window.SITE && SITE.grade) || ""; };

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
  const table = (cols, rows, cls) => h("table", { class: "tp-table " + (cls || "") },
    h("thead", null, h("tr", null, cols.map(c => h("th", typeof c === "object" ? { class: c.cls } : null, typeof c === "object" ? c.t : c)))),
    h("tbody", null, rows.length ? rows : h("tr", null, h("td", { colspan: String(cols.length), class: "tp-empty" }, "Nothing recorded for these dates."))));
  const section = (title, sub, ...kids) => h("section", { class: "tp-sec" }, h("h3", { class: "tp-h" }, title, sub ? h("span", null, sub) : null), ...kids);

  /* ---------- Student information (Student Info tool) ---------- */
  function infoData(name) {
    const S = read("teacher_student_info_v1") || {}; const row = (S.rows || {})[name] || {};
    const fields = (S.fields || []).filter(f => row[f.key]);
    return { row, fields };
  }
  function pretty(f, v) {
    if (f.type !== "date" || !/\d{2}-\d{2}$/.test(v)) return v;
    const [m, d] = v.slice(-5).split("-").map(Number), y = /^\d{4}/.test(v) ? +v.slice(0, 4) : null;
    let s = new Date(2000, m - 1, d).toLocaleDateString("en-US", { month: "long", day: "numeric" }) + (y ? ", " + y : "");
    if (y && f.key === "birthday") { const n = new Date(); s += ` (age ${n.getFullYear() - y - ((n.getMonth() + 1 < m || (n.getMonth() + 1 === m && n.getDate() < d)) ? 1 : 0)})`; }
    return s;
  }
  function infoSection(name) {
    const { row, fields } = infoData(name);
    if (!fields.length) return section("Student Information", null, h("p", { class: "tp-empty" }, "No information has been entered for this student (Teacher Tools → Student Info)."));
    const half = Math.ceil(fields.length / 2);
    const dl = list => h("dl", { class: "tp-dl" }, list.map(f => [h("dt", null, f.label), h("dd", null, pretty(f, row[f.key]))]));
    return section("Student Information", null, h("div", { class: "tp-two" }, dl(fields.slice(0, half)), dl(fields.slice(half))));
  }

  /* ---------- Grades (Gradebook) ---------- */
  function num(v) { if (v == null || v === "") return null; if (typeof v === "number") return v; const m = String(v).replace(/\([^)]*\)/g, " ").match(/-?\d+(\.\d+)?/g); return m ? parseFloat(m[m.length - 1]) : null; }
  function gradeData(name, from, to) {
    const G = read("teacher_gradebook_v1"); if (!G || !G.settings) return null;
    const dec = G.settings.decimals == null ? 1 : G.settings.decimals, round = v => v == null ? "" : String(Math.round(v * 10 ** dec) / 10 ** dec);
    const cats = (G.settings.cats || []).map(c => {
      const subj = c.subjects && c.subjects.length ? c.subjects : ["_"];
      const entries = [];
      subj.forEach(sk => Object.entries(((G.grades || {})[c.id] || {})[sk] || {}).forEach(([d, row]) => { if (d >= from && d <= to && row[name] != null && row[name] !== "") entries.push({ date: d, subj: sk === "_" ? "" : sk, v: row[name] }); }));
      entries.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.subj.localeCompare(b.subj));
      const nums = entries.map(e => num(e.v)).filter(v => v != null);
      let avg = null, pct = null, text = "";
      const summed = c.better === "high" && c.calc === "sum";
      if (c.better !== "text" && nums.length) {
        const sum = nums.reduce((a, b) => a + b, 0), poss = nums.length * (c.max || 0);
        avg = c.better === "low" || summed ? sum : sum / nums.length;
        if (c.max) pct = c.better === "low" ? null : summed ? (poss ? Math.min(100, sum / poss * 100) : null) : Math.min(100, avg / c.max * 100);
        text = summed && poss ? `${round(sum)}/${round(poss)}${sum >= poss ? " done" : ""}` : round(avg);
      }
      const bySubj = {}; if (c.better !== "text" && subj[0] !== "_") subj.forEach(s => { const v = entries.filter(e => e.subj === s).map(e => num(e.v)).filter(x => x != null); if (v.length) bySubj[s] = v.reduce((a, b) => a + b, 0) / v.length; });
      return { c, entries, n: nums.length, avg, pct, bySubj, round, text, summed };
    });
    const pcts = cats.map(x => x.pct).filter(v => v != null);
    return { cats, overall: pcts.length ? pcts.reduce((a, b) => a + b, 0) / pcts.length : null, good: G.settings.good || 80, ok: G.settings.ok || 70, round };
  }
  const tone = (p, D) => p == null ? "" : p >= D.good ? "g" : p >= D.ok ? "y" : "r";
  function gradesSection(name, from, to, detail) {
    const D = gradeData(name, from, to);
    if (!D) return section("Grades", null, h("p", { class: "tp-empty" }, "The gradebook hasn't been set up on this device."));
    const used = D.cats.filter(x => x.entries.length);
    const sum = table(["Category", { t: "Grades", cls: "num" }, { t: "Result", cls: "num" }, { t: "Out of", cls: "num" }, { t: "Percent", cls: "num" }, "By subject"],
      used.map(x => h("tr", null,
        h("td", null, h("span", { class: "tp-dot", style: { background: x.c.color } }), x.c.name, x.summed ? h("small", null, " (added up)") : x.c.better === "low" ? h("small", null, " (total — lower is better)") : x.c.better === "text" ? h("small", null, " (notes)") : null),
        h("td", { class: "num" }, String(x.c.better === "text" ? x.entries.length : x.n)),
        h("td", { class: "num strong" }, x.c.better === "text" ? "—" : x.text),
        h("td", { class: "num" }, x.c.better === "low" || x.c.better === "text" || x.summed || !x.c.max ? "—" : String(x.c.max)),
        h("td", { class: "num" }, x.pct == null ? "—" : h("span", { class: "tp-pct " + tone(x.pct, D) }, Math.round(x.pct) + "%")),
        h("td", { class: "tp-subj" }, Object.entries(x.bySubj).map(([s, v]) => h("span", { dir: "auto" }, `${s}: ${x.round(v)}`))))));
    const kids = [sum];
    if (D.overall != null) kids.push(h("p", { class: "tp-overall" }, "Overall average across scored categories: ", h("b", { class: "tp-pct " + tone(D.overall, D) }, Math.round(D.overall) + "%")));
    if (detail) used.forEach(x => {
      const subjects = [...new Set(x.entries.map(e => e.subj))];
      const dates = [...new Set(x.entries.map(e => e.date))];
      const val = (d, s) => { const e = x.entries.find(e => e.date === d && e.subj === s); return e ? String(e.v) : ""; };
      kids.push(h("div", { class: "tp-sub" }, h("h4", null, h("span", { class: "tp-dot", style: { background: x.c.color } }), x.c.name),
        x.c.better === "text"
          ? table(["Date", "Note"], x.entries.map(e => h("tr", null, h("td", { class: "tp-date" }, fmtDate(e.date)), h("td", null, String(e.v)))))
          : table(["Date", ...subjects.map(s => ({ t: s || "Grade", cls: "num" }))], dates.map(d => h("tr", null, h("td", { class: "tp-date" }, fmtDate(d)), subjects.map(s => h("td", { class: "num", dir: "auto" }, val(d, s))))), "tp-compact")));
    });
    return section("Grades", used.length ? `${used.reduce((a, x) => a + x.entries.length, 0)} entries` : null, used.length ? kids : h("p", { class: "tp-empty" }, "No grades recorded for these dates."));
  }

  /* ---------- Phone log ---------- */
  function callsData(name, from, to) {
    const S = read("teacher_phone_log_v1") || {}; const cats = (S.settings && S.settings.cats) || [];
    const DEF = { nachas: "Nachas", social: "Social/emotional", behavior: "Behavior", academics: "Academics" };
    const label = k => (cats.find(c => c.key === k) || { label: DEF[k] || k }).label;
    const calls = (S.calls || []).filter(c => c.student === name && c.ts.slice(0, 10) >= from && c.ts.slice(0, 10) <= to).sort((a, b) => a.ts < b.ts ? -1 : 1);
    return { calls, label };
  }
  function callsSection(name, from, to, notes) {
    const { calls, label } = callsData(name, from, to);
    const rows = calls.map(c => h("tr", { "data-call": c.id },
      h("td", { class: "tp-date" }, fmtDate(c.ts), h("small", null, fmtTime(c.ts))),
      h("td", null, c.method || "—", h("small", null, c.result || "")),
      h("td", null, c.spoke || "—"),
      h("td", null, (c.cats || []).map(k => h("div", null, h("b", null, label(k)), ((c.subs || {})[k] || []).length ? ": " + c.subs[k].join(", ") : ""))),
      notes ? h("td", { class: "tp-note" }, c.note || "") : null,
      h("td", null, c.followUp ? (c.followUp.done ? "Done" : c.followUp.due ? "Due " + fmtDate(c.followUp.due) : "Open") : "—")));
    const last = calls[calls.length - 1];
    return section("Parent Contact Log", calls.length ? `${calls.length} contact${calls.length === 1 ? "" : "s"} · last ${fmtDate(last.ts)}` : null,
      table(["Date", "How / result", "Spoke with", "About", notes ? "Notes" : null, "Follow-up"].filter(Boolean), rows));
  }

  /* ---------- Student support ---------- */
  const OUT = { worked: "Worked", partly: "Partly worked", no: "Didn't work", wait: "Too soon to tell" };
  function supportData(name, from, to) { const S = read("teacher_support_v1") || {}; return (S.entries || []).filter(e => e.student === name && e.date >= from && e.date <= to).sort((a, b) => a.date < b.date ? -1 : 1); }
  function supportSection(name, from, to, notes) {
    const list = supportData(name, from, to);
    const worked = list.filter(e => e.outcome === "worked");
    const kids = [];
    if (worked.length) kids.push(h("div", { class: "tp-callout" }, h("b", null, "What has worked: "), worked.map(e => e.text).join(" · ")));
    kids.push(table(["Date", "Status", "What was done", "Area", "Result", notes ? "Notes" : null].filter(Boolean), list.map(e => h("tr", { "data-support": e.id },
      h("td", { class: "tp-date" }, fmtDate(e.date)),
      h("td", null, e.kind === "plan" ? "Planned" : "Done"),
      h("td", null, e.text),
      h("td", null, (e.areas || []).join(", ") || "—"),
      h("td", null, e.outcome ? h("span", { class: "tp-out " + e.outcome }, OUT[e.outcome] || e.outcome) : "—"),
      notes ? h("td", { class: "tp-note" }, e.outcomeNote || "") : null))));
    return section("Student Support", list.length ? `${list.length} entr${list.length === 1 ? "y" : "ies"} · ${worked.length} worked` : null, kids);
  }

  /* ---------- Goals & progress (Student Support) ---------- */
  function goalsData(name) { const S = read("teacher_support_v1") || {}; return (S.goals || {})[name] || {}; }
  function goalsSection(name, notes) {
    const g = goalsData(name);
    const rows = [["goal", "Goals"], ["how", "How we'll get there"], ["successes", "Successes"]].concat(notes ? [["notes", "Notes"]] : []).filter(([k]) => (g[k] || "").trim());
    if (!rows.length) return section("Goals & Progress", null, h("p", { class: "tp-empty" }, "No goals have been written for this student yet."));
    return section("Goals & Progress", g.updated ? "updated " + fmtDate(g.updated) : null,
      h("dl", { class: "tp-dl tp-goals" }, rows.map(([k, l]) => [h("dt", null, l), h("dd", { style: { whiteSpace: "pre-wrap" } }, g[k].trim())])));
  }

  /* ---------- Attendance ---------- */
  const ATT = { P: "Present", A: "Absent", L: "Late", E: "Excused" };
  function attendanceData(name, from, to) {
    const S = read("teacher_attendance_v1") || {}, days = S.days || {}, notes = S.notes || {};
    const c = { P: 0, A: 0, L: 0, E: 0 }, list = [];
    Object.keys(days).sort().forEach(d => { if (d < from || d > to) return; const v = days[d][name]; if (!v) return; c[v]++; if (v !== "P") list.push({ date: d, status: v, note: (notes[d] || {})[name] || "" }); });
    const taken = c.P + c.A + c.L + c.E;
    return { c, taken, list, pct: taken - c.E > 0 ? Math.round((c.P + c.L) / (taken - c.E) * 1000) / 10 : null };
  }
  // period-by-period marks: S.periods = { date: { period name: { student: P|A|L|E } } }
  const orderPeriods = names => window.Attendance && Attendance.orderPeriods ? Attendance.orderPeriods(names) : names.slice().sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  function periodNames(from, to) { const P = (read("teacher_attendance_v1") || {}).periods || {}, s = new Set(); Object.keys(P).forEach(d => { if (d >= from && d <= to) Object.keys(P[d] || {}).forEach(n => s.add(n)); }); return orderPeriods([...s]); }
  function periodData(name, from, to, only) {
    const P = (read("teacher_attendance_v1") || {}).periods || {}, c = { P: 0, A: 0, L: 0, E: 0 }, by = {}, list = [];
    const order = periodNames(from, to);
    Object.keys(P).sort().forEach(d => { if (d < from || d > to) return;
      order.forEach(per => { if (only && !only.includes(per)) return; const v = ((P[d] || {})[per] || {})[name]; if (!v || !(v in c)) return;
        c[v]++; (by[per] || (by[per] = { P: 0, A: 0, L: 0, E: 0 }))[v]++; list.push({ date: d, period: per, status: v }); }); });
    const taken = c.P + c.A + c.L + c.E;
    return { c, taken, by, list, order: order.filter(p => by[p]), pct: taken - c.E > 0 ? Math.round((c.P + c.L) / (taken - c.E) * 1000) / 10 : null };
  }
  function periodBlock(name, from, to) {
    const D = periodData(name, from, to); if (!D.taken) return null;
    const pc = x => { const t = x.P + x.A + x.L + x.E - x.E; return t > 0 ? Math.round((x.P + x.L) / t * 1000) / 10 : null; };
    const pctCell = v => h("td", { class: "num" }, v == null ? "—" : h("span", { class: "tp-pct " + (v >= 95 ? "g" : v >= 85 ? "y" : "r") }, v + "%"));
    return h("div", { class: "tp-sub tp-periods" }, h("h4", null, "By period"),
      table(["Period", ...["Present", "Absent", "Late", "Excused"].map(t => ({ t, cls: "num" })), { t: "Attendance", cls: "num" }],
        D.order.map(per => { const x = D.by[per]; return h("tr", null, h("td", null, per), ["P", "A", "L", "E"].map(k => h("td", { class: "num" }, String(x[k]))), pctCell(pc(x))); })
          .concat(D.order.length > 1 ? [h("tr", { class: "tp-total" }, h("td", { class: "strong" }, "All periods"), ["P", "A", "L", "E"].map(k => h("td", { class: "num strong" }, String(D.c[k]))), pctCell(D.pct))] : []), "tp-compact"));
  }
  function attendanceSection(name, from, to, notes) {
    const D = attendanceData(name, from, to);
    if (!D.taken) { const pb = periodBlock(name, from, to); return section("Attendance", null, pb ? null : h("p", { class: "tp-empty" }, "No attendance taken for these dates."), pb); }
    return section("Attendance", `${D.taken} school day${D.taken === 1 ? "" : "s"} recorded`,
      table(["Present", "Absent", "Late", "Excused", { t: "Attendance", cls: "num" }].map(x => typeof x === "string" ? { t: x, cls: "num" } : x),
        [h("tr", null, ["P", "A", "L", "E"].map(k => h("td", { class: "num strong" }, String(D.c[k]))), h("td", { class: "num" }, h("span", { class: "tp-pct " + (D.pct >= 95 ? "g" : D.pct >= 85 ? "y" : "r") }, D.pct + "%")))], "tp-compact"),
      D.list.length ? h("div", { class: "tp-sub" }, h("h4", null, "Days absent, late or excused"),
        table(["Date", "Status", notes ? "Note" : null].filter(Boolean), D.list.map(x => h("tr", null, h("td", { class: "tp-date" }, fmtDate(x.date)), h("td", null, h("span", { class: "tp-att " + x.status }, ATT[x.status])), notes ? h("td", { class: "tp-note" }, x.note) : null)), "tp-compact")) : null,
      periodBlock(name, from, to));
  }

  /* ---------- Behavior & notes ---------- */
  const BTYPE = { infraction: "Infraction", positive: "Positive", note: "Note" };
  // private notes (the "Note" kind and the written notes) only when private notes are included
  function behaviorData(name, from, to) { const S = read("teacher_behavior_v1") || {}; return (S.entries || []).filter(e => e.student === name && e.date >= from && e.date <= to).sort((a, b) => (a.date + (a.time || "")) < (b.date + (b.time || "")) ? -1 : 1); }
  function behaviorSection(name, from, to, notes) {
    const list = behaviorData(name, from, to).filter(e => notes || e.type !== "note");
    const n = k => list.filter(e => e.type === k).length;
    const sub = list.length ? [`${n("infraction")} infraction${n("infraction") === 1 ? "" : "s"}`, `${n("positive")} positive`].concat(notes ? [`${n("note")} note${n("note") === 1 ? "" : "s"}`] : []).join(" · ") : null;
    if (!list.length) return section(notes ? "Behavior & Notes" : "Behavior", null, h("p", { class: "tp-empty" }, "Nothing noted for these dates."));
    return section(notes ? "Behavior & Notes" : "Behavior", sub,
      table(["Date", "Kind", "What", "What was done", notes ? "Notes" : null].filter(Boolean), list.map(e => h("tr", { "data-behavior": e.id },
        h("td", { class: "tp-date" }, fmtDate(e.date), h("small", null, [e.time ? new Date("2000-01-01T" + e.time).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : "", e.period || ""].filter(Boolean).join(" · "))),
        h("td", null, h("span", { class: "tp-bh " + e.type }, BTYPE[e.type] || e.type)),
        h("td", null, (e.cats || []).join(", ") || "—"),
        h("td", null, (e.actions || []).join(", ") || "—"),
        notes ? h("td", { class: "tp-note" }, e.note || "") : null))));
  }

  /* ---------- class summary (one page, every student) ---------- */
  function classSummary(names, from, to) {
    const G = read("teacher_gradebook_v1");
    const cats = G && G.settings ? G.settings.cats.filter(c => c.better !== "text" && c.show !== false) : [];
    const phone = read("teacher_phone_log_v1") || {}, sup = read("teacher_support_v1") || {};
    const rows = names.map(n => { const D = gradeData(n, from, to);
      return h("tr", null, h("td", { class: "tp-nowrap" }, h("b", null, listName(n))),
        cats.map(c => { const x = D && D.cats.find(y => y.c.id === c.id); return h("td", { class: "num" }, x && x.n ? (x.pct != null ? h("span", { class: "tp-pct " + tone(x.pct, D) }, x.text) : x.text) : "—"); }),
        h("td", { class: "num strong" }, D && D.overall != null ? Math.round(D.overall) + "%" : "—"),
        (() => { const A = attendanceData(n, from, to); return [h("td", { class: "num" }, A.taken ? String(A.c.A) : "—"), h("td", { class: "num" }, A.taken ? String(A.c.L) : "—"),
          h("td", { class: "num" }, A.pct == null ? "—" : h("span", { class: "tp-pct " + (A.pct >= 95 ? "g" : A.pct >= 85 ? "y" : "r") }, A.pct + "%"))]; })(),
        h("td", { class: "num" }, String((phone.calls || []).filter(c => c.student === n && c.ts.slice(0, 10) >= from && c.ts.slice(0, 10) <= to).length)),
        h("td", { class: "num" }, String((sup.entries || []).filter(e => e.student === n && e.date >= from && e.date <= to).length)),
        h("td", { class: "num" }, String(behaviorData(n, from, to).filter(e => e.type === "infraction").length))); });
    return section("Class Summary", `${names.length} students`, table(["Student", ...cats.map(c => ({ t: c.name, cls: "num" })), { t: "Overall", cls: "num" }, { t: "Absent", cls: "num" }, { t: "Late", cls: "num" }, { t: "Attend.", cls: "num" }, { t: "Contacts", cls: "num" }, { t: "Support", cls: "num" }, { t: "Infract.", cls: "num" }], rows, "tp-compact"));
  }

  /* ---------- trends over time: graphs ---------- */
  // the first day anything was recorded (so "Everything" doesn't start in the year 2000)
  function firstDataDay() {
    let m = "9999";
    const A = read("teacher_attendance_v1"); Object.keys((A && A.days) || {}).forEach(d => { if (d < m) m = d; });
    const B = read("teacher_behavior_v1"); ((B && B.entries) || []).forEach(e => { if (e.date && e.date < m) m = e.date; });
    const C = read("teacher_phone_log_v1"); ((C && C.calls) || []).forEach(c => { if (c.ts && c.ts.slice(0, 10) < m) m = c.ts.slice(0, 10); });
    const G = read("teacher_gradebook_v1"); Object.values((G && G.grades) || {}).forEach(s => Object.values(s || {}).forEach(ds => Object.keys(ds || {}).forEach(d => { if (/^\d{4}-\d\d-\d\d$/.test(d) && d < m) m = d; })));
    return m === "9999" ? null : m;
  }
  // split the dates into days, weeks or months
  function buckets(from, to) {
    const first = firstDataDay(); if (first && first > from) from = first;
    if (from > to) return [];
    const a = parseDay(from), b = parseDay(to), days = Math.round((b - a) / 864e5) + 1, out = [];
    const step = days <= 21 ? "day" : days <= 200 ? "week" : "month";
    let d = new Date(a);
    if (step === "week") d.setDate(d.getDate() - d.getDay());
    if (step === "month") d = new Date(d.getFullYear(), d.getMonth(), 1);
    while (d <= b) {
      const s = new Date(d);
      if (step === "day") d.setDate(d.getDate() + 1); else if (step === "week") d.setDate(d.getDate() + 7); else d = new Date(d.getFullYear(), d.getMonth() + 1, 1);
      const e = new Date(d); e.setDate(e.getDate() - 1);
      const f = iso(s) < from ? from : iso(s), t = iso(e) > to ? to : iso(e);
      out.push({ from: f, to: t, label: step === "month" ? s.toLocaleDateString("en-US", { month: "short", year: "2-digit" }) : s.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        long: step === "day" ? fmtDate(f) : step === "week" ? "Week of " + fmtDate(iso(s)) : s.toLocaleDateString("en-US", { month: "long", year: "numeric" }) });
    }
    return out;
  }
  function trendData(names, from, to) {
    const bk = buckets(from, to);
    const avg = a => { const x = a.filter(v => v != null); return x.length ? Math.round(x.reduce((s, v) => s + v, 0) / x.length * 10) / 10 : null; };
    return { bk,
      att: bk.map(b => { const c = { P: 0, A: 0, L: 0, E: 0 }; names.forEach(n => { const D = attendanceData(n, b.from, b.to); Object.keys(c).forEach(k => c[k] += D.c[k]); }); const base = c.P + c.A + c.L; return base ? Math.round((c.P + c.L) / base * 1000) / 10 : null; }),
      grade: bk.map(b => avg(names.map(n => { const D = gradeData(n, b.from, b.to); return D && D.overall != null ? D.overall : null; }))),
      inf: bk.map(b => names.reduce((s, n) => s + behaviorData(n, b.from, b.to).filter(e => e.type === "infraction").length, 0)),
      pos: bk.map(b => names.reduce((s, n) => s + behaviorData(n, b.from, b.to).filter(e => e.type === "positive").length, 0)),
      calls: bk.map(b => names.reduce((s, n) => s + callsData(n, b.from, b.to).calls.length, 0)) };
  }
  const SVGNS = "http://www.w3.org/2000/svg";
  const sv = (tag, attrs, ...kids) => { const e = document.createElementNS(SVGNS, tag); Object.entries(attrs || {}).forEach(([k, v]) => v != null && e.setAttribute(k, v)); kids.forEach(k => k != null && e.appendChild(typeof k === "string" ? document.createTextNode(k) : k)); return e; };
  // one chart: a line (percent over time) or bars (counts over time); hover shows the numbers; a table is underneath
  function chart(o) {
    const W = 640, H = 230, L = 40, R = 12, T = 14, B = 30, pw = W - L - R, ph = H - T - B, n = o.labels.length;
    const vals = o.series.flatMap(s => s.values).filter(v => v != null);
    const wrap = h("figure", { class: "tc-chart" }, h("figcaption", { class: "tc-title" }, o.title, o.sub ? h("small", null, o.sub) : null));
    if (!n || !vals.length) { wrap.appendChild(h("p", { class: "tp-empty" }, "Nothing recorded for these dates yet.")); return wrap; }
    let lo = 0, hi, step;
    if (o.kind === "line") { hi = Math.max(100, Math.ceil(Math.max(...vals) / 10) * 10); lo = Math.max(0, Math.floor((Math.min(...vals) - 5) / 10) * 10); step = hi - lo <= 50 ? 10 : 20; lo = hi - Math.ceil((hi - lo) / step) * step; }
    else { const mx = Math.max(1, ...vals), raw = Math.ceil(mx / 4); step = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find(s => s >= raw) || raw; hi = step * Math.ceil(mx / step); }
    const y = v => T + ph - (v - lo) / (hi - lo) * ph, slot = pw / n, xc = i => L + slot * (i + .5);
    const svg = sv("svg", { viewBox: `0 0 ${W} ${H}`, class: "tc-svg", role: "img", "aria-label": o.title });
    const ticks = Math.round((hi - lo) / step); for (let i = 0; i <= ticks; i++) { const v = lo + (hi - lo) * i / ticks, yy = y(v);
      svg.appendChild(sv("line", { x1: L, x2: W - R, y1: yy, y2: yy, class: i ? "tc-grid" : "tc-base" }));
      svg.appendChild(sv("text", { x: L - 6, y: yy + 4, class: "tc-ax", "text-anchor": "end" }, (Math.round(v * 10) / 10) + (o.unit || ""))); }
    const every = Math.ceil(n / 8);
    o.labels.forEach((l, i) => { if (i % every === 0) svg.appendChild(sv("text", { x: xc(i), y: H - 10, class: "tc-ax", "text-anchor": "middle" }, l)); });
    const tip = h("div", { class: "tc-tip", hidden: true });
    const show = (i, x) => { tip.hidden = false; tip.innerHTML = ""; tip.append(h("div", { class: "tc-tip-h" }, o.longs[i]),
      ...o.series.map(s => h("div", { class: "tc-tip-r" }, h("i", { style: { background: s.color } }), h("strong", null, s.values[i] == null ? "—" : s.values[i] + (o.unit || "")), " " + s.name)));
      const box = wrap.querySelector(".tc-plot").getBoundingClientRect(), px = x / W * box.width; tip.style.left = Math.min(Math.max(px, 70), box.width - 70) + "px"; };
    const hide = () => { tip.hidden = true; if (hair) hair.setAttribute("opacity", 0); };
    let hair = null;
    if (o.kind === "line") {
      const s = o.series[0]; let d = "", pen = false;
      s.values.forEach((v, i) => { if (v == null) { pen = false; return; } d += (pen ? "L" : "M") + xc(i).toFixed(1) + " " + y(v).toFixed(1); pen = true; });
      svg.appendChild(sv("path", { d, class: "tc-line", stroke: s.color }));
      s.values.forEach((v, i) => { if (v != null && (n <= 40)) svg.appendChild(sv("circle", { cx: xc(i), cy: y(v), r: 4, fill: s.color, class: "tc-dot" })); });
      hair = sv("line", { y1: T, y2: T + ph, class: "tc-hair", opacity: 0 }); svg.appendChild(hair);
      const hit = sv("rect", { x: L, y: T, width: pw, height: ph, fill: "transparent" });
      hit.addEventListener("pointermove", e => { const r = svg.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * W, i = Math.max(0, Math.min(n - 1, Math.floor((x - L) / slot)));
        hair.setAttribute("x1", xc(i)); hair.setAttribute("x2", xc(i)); hair.setAttribute("opacity", 1); show(i, xc(i)); });
      hit.addEventListener("pointerleave", hide); svg.appendChild(hit);
    } else {
      const k = o.series.length, gap = 2, bw = Math.max(2, Math.min(28, (slot * .72 - gap * (k - 1)) / k));
      o.series.forEach((s, j) => s.values.forEach((v, i) => { if (!v) return;
        const x = xc(i) - (bw * k + gap * (k - 1)) / 2 + j * (bw + gap), top = y(v), base = y(0), r = Math.min(4, bw / 2, base - top);
        const bar = sv("path", { d: `M${x} ${base}V${top + r}Q${x} ${top} ${x + r} ${top}H${x + bw - r}Q${x + bw} ${top} ${x + bw} ${top + r}V${base}Z`, fill: s.color, class: "tc-bar" });
        bar.addEventListener("pointerenter", () => show(i, xc(i))); bar.addEventListener("pointerleave", hide); svg.appendChild(bar); }));
      // hover anywhere over a column
      o.labels.forEach((_, i) => { const hit = sv("rect", { x: L + slot * i, y: T, width: slot, height: ph, fill: "transparent" }); hit.addEventListener("pointerenter", () => show(i, xc(i))); hit.addEventListener("pointerleave", hide); svg.insertBefore(hit, svg.firstChild); });
    }
    wrap.appendChild(h("div", { class: "tc-plot" }, svg, tip));
    const fileName = (o.fileName || o.title).replace(/[\\/:*?"<>|]+/g, "-");
    wrap.querySelector(".tc-title").appendChild(h("span", { class: "tc-tools" },
      h("button", { type: "button", class: "small-btn", title: "PNG", onclick: () => savePng(svg, o, fileName) }, "⬇ Picture"),
      h("button", { type: "button", class: "small-btn", title: "CSV", onclick: () => {
        const q = v => /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
        const lines = [["When", ...o.series.map(s => s.name + (o.unit ? " (" + o.unit + ")" : ""))].map(q).join(",")].concat(o.labels.map((l, i) => [o.longs[i], ...o.series.map(s => s.values[i] == null ? "" : String(s.values[i]))].map(q).join(",")));
        const a = h("a", { href: URL.createObjectURL(new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv" })), download: fileName + ".csv" }); document.body.appendChild(a); a.click(); a.remove(); } }, "⬇ Excel")));
    if (o.series.length > 1) wrap.appendChild(h("div", { class: "tc-legend" }, o.series.map(s => h("span", null, h("i", { style: { background: s.color } }), s.name))));
    wrap.appendChild(h("details", { class: "tc-table" }, h("summary", null, "Show as table"),
      table([o.unitWord || "When", ...o.series.map(s => ({ t: s.name, cls: "num" }))], o.labels.map((l, i) => h("tr", null, h("td", null, o.longs[i]), o.series.map(s => h("td", { class: "num" }, s.values[i] == null ? "—" : s.values[i] + (o.unit || ""))))), "tp-compact")));
    return wrap;
  }
  // a graph → PNG picture (styles copied in, white background, title and legend drawn on)
  function savePng(svg, o, fileName) {
    const c = svg.cloneNode(true), src = svg.querySelectorAll("*"), dst = c.querySelectorAll("*");
    src.forEach((el, i) => { const cs = getComputedStyle(el), d = dst[i]; ["fill", "stroke", "stroke-width", "stroke-dasharray", "font-size", "font-family", "opacity"].forEach(k => { const v = cs.getPropertyValue(k); if (v) d.style.setProperty(k, v); }); });
    c.querySelectorAll(".tc-hair").forEach(x => x.remove());
    const W = 640, H = 230, s = 2, top = 34, bottom = o.series.length > 1 ? 30 : 8;
    c.setAttribute("width", W); c.setAttribute("height", H);
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement("canvas"); cv.width = W * s; cv.height = (H + top + bottom) * s; const x = cv.getContext("2d"); x.scale(s, s);
      x.fillStyle = "#fff"; x.fillRect(0, 0, W, H + top + bottom);
      x.fillStyle = "#191919"; x.font = "bold 15px system-ui, sans-serif"; x.fillText(o.title, 12, 22);
      x.fillStyle = "#666"; x.font = "12px system-ui, sans-serif"; x.fillText(o.sub || "", 14 + x.measureText(o.title).width + 30, 22);
      x.drawImage(img, 0, top, W, H);
      if (o.series.length > 1) { let lx = 40; o.series.forEach(se => { x.fillStyle = se.color; x.fillRect(lx, H + top + 10, 10, 10); x.fillStyle = "#444"; x.fillText(se.name, lx + 15, H + top + 19); lx += 30 + x.measureText(se.name).width; }); }
      cv.toBlob(b => { const a = h("a", { href: URL.createObjectURL(b), download: fileName + ".png" }); document.body.appendChild(a); a.click(); a.remove(); });
    };
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(c));
  }
  // print just the graphs, with the usual letterhead
  function printTrends(names, from, to, which, who) {
    const page = h("article", { class: "tp-page" }, h("header", { class: "tp-letterhead" },
      h("div", null, h("div", { class: "tp-org" }, teacher() || "Class Report"), grade() ? h("div", { class: "tp-org-sub" }, grade()) : null),
      h("div", { class: "tp-doc" }, h("div", { class: "tp-doc-title" }, "Graphs — " + (who || (names.length === 1 ? names[0] : "Whole class"))), h("div", null, `${fmtDate(from)} – ${fmtDate(to)}`))),
      trendsSection(names, from, to, which, names.length > 1 ? "Class Over Time" : "Over Time"));
    printPages([page]);
  }
  const TREND_COLORS = { line: "#257de0", bad: "#ec4647", good: "#008a17", calls: "#6a4ce2" };
  // which: any of "attendance", "grades", "behavior", "calls"
  function trendsSection(names, from, to, which, title) {
    which = which || ["attendance", "grades", "behavior", "calls"];
    const D = trendData(names, from, to), labels = D.bk.map(b => b.label), longs = D.bk.map(b => b.long);
    const per = D.bk.length && D.bk[0].long.startsWith("Week") ? "per week" : D.bk.length && /^[A-Z][a-z]+ \d{4}$/.test(D.bk[0].long) ? "per month" : "per day";
    const charts = [];
    if (which.includes("attendance")) charts.push(chart({ kind: "line", title: "Attendance", sub: "present or late, " + per, unit: "%", labels, longs, series: [{ name: "Attendance", color: TREND_COLORS.line, values: D.att }] }));
    if (which.includes("grades")) charts.push(chart({ kind: "line", title: names.length > 1 ? "Class average grade" : "Average grade", sub: "grades entered, " + per, unit: "%", labels, longs, series: [{ name: "Average", color: TREND_COLORS.line, values: D.grade }] }));
    if (which.includes("behavior")) charts.push(chart({ kind: "bar", title: "Behavior", sub: per, labels, longs, series: [{ name: "Infractions", color: TREND_COLORS.bad, values: D.inf }, { name: "Positives", color: TREND_COLORS.good, values: D.pos }] }));
    if (which.includes("calls")) charts.push(chart({ kind: "bar", title: "Parent contacts", sub: per, labels, longs, series: [{ name: "Contacts", color: TREND_COLORS.calls, values: D.calls }] }));
    return section(title || "Over Time", `${fmtDate(D.bk.length ? D.bk[0].from : from)} – ${fmtDate(to)}`, h("div", { class: "tc-grid-wrap" + (charts.length === 1 ? " one" : "") }, charts));
  }

  /* ---------- one student's report ---------- */
  const SECTIONS = [["info", "Student information"], ["trends", "Graphs over time"], ["grades", "Grades"], ["gradesDetail", "Every grade (detail)"], ["attendance", "Attendance"], ["calls", "Parent contact log"], ["goals", "Goals & progress"], ["support", "Student support"], ["behavior", "Behavior & notes"]];
  function report(name, o) {
    const page = h("article", { class: "tp-page" });
    const tch = teacher(), gr = grade();
    const { row } = infoData(name);
    page.append(
      h("header", { class: "tp-letterhead" },
        h("div", null, h("div", { class: "tp-org" }, tch || "Class Report"), gr ? h("div", { class: "tp-org-sub" }, gr) : null),
        h("div", { class: "tp-doc" }, h("div", { class: "tp-doc-title" }, o.title || "Student Report"), h("div", null, "Prepared " + fmtDate(today(), true)))),
      h("div", { class: "tp-student" },
        h("div", null, h("div", { class: "tp-label" }, "Student"), h("div", { class: "tp-name" }, name)),
        h("div", null, h("div", { class: "tp-label" }, "Period"), h("div", null, `${fmtDate(o.from, true)} – ${fmtDate(o.to, true)}`)),
        row.birthday ? h("div", null, h("div", { class: "tp-label" }, "Birthday"), h("div", null, pretty({ type: "date", key: "birthday" }, row.birthday))) : null));
    if (o.info) page.appendChild(infoSection(name));
    if (o.trends) page.appendChild(trendsSection([name], o.from, o.to));
    if (o.grades || o.gradesDetail) page.appendChild(gradesSection(name, o.from, o.to, !!o.gradesDetail));
    if (o.attendance) page.appendChild(attendanceSection(name, o.from, o.to, o.notes));
    if (o.calls) page.appendChild(callsSection(name, o.from, o.to, o.notes));
    if (o.goals) page.appendChild(goalsSection(name, o.notes));
    if (o.support) page.appendChild(supportSection(name, o.from, o.to, o.notes));
    if (o.behavior) page.appendChild(behaviorSection(name, o.from, o.to, o.notes));
    page.appendChild(h("footer", { class: "tp-foot" }, h("span", null, o.notes ? "Confidential — for school use" : "Prepared for the family"), h("span", null, tch ? "Prepared by " + tch : "")));
    return page;
  }

  /* ---------- printing ---------- */
  function printPages(pages) {
    let area = document.getElementById("tp-print");
    if (!area) { area = h("div", { id: "tp-print" }); document.body.appendChild(area); }
    area.innerHTML = ""; pages.forEach(p => area.appendChild(p));
    document.body.classList.add("tp-printing");
    const done = () => { document.body.classList.remove("tp-printing"); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    setTimeout(() => window.print(), 50);
  }

  // the "Print report" window: who, which dates, which sections
  function dialog(opts) {
    opts = opts || {};
    const names = students();
    const overlay = h("div", { class: "pl-overlay", onclick: e => { if (e.target === overlay) overlay.remove(); } });
    const who = h("select", { class: "pl-select", "aria-label": "Student" },
      opts.allowAll !== false ? h("option", { value: "__summary" }, `Whole class — summary page`) : null,
      opts.allowAll !== false ? h("option", { value: "__all" }, `All students (${names.length})`) : null,
      names.map(n => h("option", { value: n, selected: n === opts.student ? true : null }, listName(n))));
    if (opts.student) who.value = opts.student;
    const from = h("input", { type: "date", class: "pl-dt", value: opts.from || schoolYearStart() }), to = h("input", { type: "date", class: "pl-dt", value: opts.to || today() });
    const preset = (f, t) => { from.value = f; to.value = t; };
    const chosen = new Set(opts.sections || ["info", "grades", "calls", "support"]);
    const checks = SECTIONS.map(([k, l]) => { const c = h("input", { type: "checkbox", "data-k": k }); c.checked = chosen.has(k); return h("label", { class: "check-line tp-opt" }, c, " " + l); });
    const notes = h("input", { type: "checkbox" }); notes.checked = opts.notes !== false;
    const summary = h("input", { type: "checkbox" }); summary.checked = !!opts.summary;
    const sumLine = h("label", { class: "check-line tp-opt" }, summary, " Start with a class summary page");
    const msg = h("p", { class: "status err" });
    overlay.appendChild(h("div", { class: "pl-form tp-dialog" },
      h("div", { class: "pl-form-head" }, h("div", null, h("small", null, "Print"), h("h2", null, opts.title || "Student Report")), h("button", { type: "button", class: "pl-x", "aria-label": "Close", onclick: () => overlay.remove() }, "×")),
      h("p", { class: "pl-label" }, "Student"), who, studentPicker(who),
      h("p", { class: "pl-label" }, "Dates"),
      h("div", { class: "tp-dates" }, from, h("span", null, "to"), to,
        h("span", { class: "pl-seg" },
          h("button", { type: "button", class: "pl-seg-btn", onclick: () => preset(schoolYearStart(), today()) }, "School year"),
          h("button", { type: "button", class: "pl-seg-btn", onclick: () => { const d = new Date(); preset(iso(new Date(d.getFullYear(), d.getMonth(), 1)), today()); } }, "This month"),
          h("button", { type: "button", class: "pl-seg-btn", onclick: () => preset("2000-01-01", today()) }, "Everything"))),
      h("p", { class: "pl-label" }, "Include"), h("div", { class: "tp-opts" }, checks),
      h("label", { class: "check-line tp-opt" }, notes, " Include private notes"),
      sumLine, msg,
      h("div", { class: "pl-actions" },
        h("button", { type: "button", class: "button secondary", onclick: () => overlay.remove() }, "Cancel"),
        h("button", { type: "button", class: "button", onclick: () => {
          const o = { from: from.value || "2000-01-01", to: to.value || today(), notes: notes.checked, title: opts.title };
          checks.forEach(l => { const c = l.querySelector("input"); o[c.dataset.k] = c.checked; });
          if (who.value !== "__summary" && !SECTIONS.some(([k]) => o[k])) { msg.textContent = "Choose at least one thing to include."; return; }
          if (o.from > o.to) { msg.textContent = "The first date is after the second."; return; }
          const summaryOnly = who.value === "__summary";
          const list = who.value === "__all" ? names : summaryOnly ? [] : [who.value];
          if (!list.length && !summaryOnly) { msg.textContent = "Add your class list first."; return; }
          const pages = [];
          if (summaryOnly || (who.value === "__all" && summary.checked)) { const p = h("article", { class: "tp-page" }, h("header", { class: "tp-letterhead" }, h("div", null, h("div", { class: "tp-org" }, teacher() || "Class Report"), grade() ? h("div", { class: "tp-org-sub" }, grade()) : null), h("div", { class: "tp-doc" }, h("div", { class: "tp-doc-title" }, "Class Summary"), h("div", null, `${fmtDate(o.from)} – ${fmtDate(o.to)}`))), classSummary(names, o.from, o.to), o.trends ? trendsSection(names, o.from, o.to, null, "Class Over Time") : null); pages.push(p); }
          list.forEach(n => pages.push(report(n, o)));
          overlay.remove(); printPages(pages);
        } }, "Print"))));
    const optsBox = overlay.querySelector(".tp-opts");
    const syncSum = () => { sumLine.classList.toggle("hidden", who.value !== "__all"); optsBox.classList.toggle("tp-dim", who.value === "__summary"); };
    who.addEventListener("change", syncSum); syncSum();
    document.body.appendChild(overlay);
  }

  /* ---------- "Print report" button in each tool's heading ---------- */
  const TOOL_PRINT = {
    phonelog: { title: "Parent Contact Report", sections: ["calls"] },
    gradebook: { title: "Grade Report", sections: ["grades", "gradesDetail"], summary: true },
    support: { title: "Student Support Report", sections: ["goals", "support"] },
    info: { title: "Student Information", sections: ["info"], notes: false },
    attendance: { title: "Attendance Report", sections: ["attendance"], summary: true },
    behavior: { title: "Behavior & Notes", sections: ["behavior"] }
  };
  function addPrintButtons() {
    Object.entries(TOOL_PRINT).forEach(([id, o]) => {
      const head = document.querySelector(`#${id} .cr-head`); if (!head || head.querySelector(".tp-print-btn")) return;
      const btn = h("button", { type: "button", class: "ud-btn ghost tp-print-btn", onclick: () => dialog(o) }, "Print transcript");
      const bar = head.querySelector(".ud-bar");
      if (bar) bar.insertBefore(btn, bar.firstChild); else head.appendChild(h("div", { class: "ud-bar" }, btn));
    });
  }
  document.addEventListener("DOMContentLoaded", () => { addPrintButtons(); new MutationObserver(addPrintButtons).observe(document.body, { childList: true, subtree: true }); });

  window.TeacherPrint = { trendsSection, trendData, printTrends, behaviorData, behaviorSection, classSummary, attendanceData, attendanceSection, periodData, periodNames, dialog, report, printPages, infoSection, gradesSection, callsSection, supportSection, goalsSection, goalsData, gradeData, callsData, supportData, infoData, students, absentToday, schoolYearStart, today, fmtDate, pretty, tone };
})();
