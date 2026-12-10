/* ============================================================
   REPORTS & TRANSCRIPTS (Teacher Tools)
   Print polished reports — parent–teacher meeting (PTA) sheets,
   transcripts, full records — for one student, some, or the whole class.
   Choose what goes on them, a classy header (school name, logo, colors),
   and how pages work: every student starts on a new page, and for
   two-sided printing each student can get whole sheets (an empty back
   says "This page intentionally left blank").
   The pages are laid out here at the real paper size, so the page
   count is exact. Uses the section builders in transcript.js.
   Saved on this device only: localStorage "teacher_reports_v1".
   ============================================================ */
(function () {
  const KEY = "teacher_reports_v1";
  const P = () => window.TeacherPrint;
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || "null") || {}; } catch { return {}; } };
  let R = null;
  function load() {
    R = read();
    R.look = Object.assign({ school: "", title: "", subtitle: "", teacher: "", grade: "", logo: "", accent: "navy", layout: "classic", opening: "" }, R.look || {});
    R.opts = Object.assign({ preset: "pta", who: "all", chosen: [], summary: false, sections: null, comments: true, meeting: true, signatures: false, notes: false, fullSheet: false, pageNums: true, paper: "letter", from: "", to: "" }, R.opts || {});
    if (!R.comments || typeof R.comments !== "object") R.comments = {};
    R.opts.paper = "letter";                         // every print is Letter, 8½ × 11
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(R)); } catch { alert("Couldn't save — this browser's storage may be full (try a smaller logo)."); } };

  const ACCENTS = { navy: ["#14213d", "#b8954f", "Navy & gold"], burgundy: ["#5e1a26", "#b8954f", "Burgundy"], forest: ["#1d4536", "#a8894a", "Forest green"], royal: ["#1f3a7a", "#9aa7c7", "Royal blue"], charcoal: ["#222222", "#888888", "Black & grey"] };
  const LAYOUTS = [["classic", "Classic", "Centered, with a crest-style top"], ["letterhead", "Letterhead", "Name on the left, title on the right"], ["minimal", "Simple", "Clean and light"]];
  const SECTIONS = [["info", "Student information"], ["trends", "Graphs over time"], ["grades", "Grades (averages)"], ["gradesDetail", "Every grade (detail)"], ["attendance", "Attendance"], ["calls", "Parent contact log"], ["goals", "Goals & progress"], ["support", "Student support log"], ["behavior", "Behavior & notes"]];
  const PRESETS = {
    pta: { icon: "", label: "Parent–Teacher Meeting", sub: "Grades, attendance, goals and room for notes", title: "Parent–Teacher Conference", sections: ["grades", "attendance", "goals"], comments: true, meeting: true, signatures: false, notes: false },
    transcript: { icon: "", label: "Transcript", sub: "A formal record of grades and attendance", title: "Student Transcript", sections: ["info", "grades", "attendance"], comments: false, meeting: false, signatures: true, notes: false },
    card: { icon: "", label: "Report Card", sub: "Grades, attendance and your comment", title: "Report Card", sections: ["grades", "attendance"], comments: true, meeting: false, signatures: true, notes: false },
    full: { icon: "", label: "Full Record", sub: "Everything, with private notes — for school use", title: "Student Record", sections: ["info", "grades", "gradesDetail", "attendance", "calls", "goals", "support", "behavior"], comments: true, meeting: false, signatures: false, notes: true },
    custom: { icon: "✏️", label: "Custom", sub: "Pick exactly what goes on it", title: "Student Report", sections: null }
  };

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
  const teacherName = () => R.look.teacher || (window.SITE && SITE.teacherName) || ((document.querySelector(".ts-brand strong") || {}).textContent || "").trim();
  const gradeName = () => R.look.grade || (window.SITE && SITE.grade) || "";
  const sectionsNow = () => R.opts.sections || PRESETS[R.opts.preset].sections || ["grades", "attendance"];
  let forceTitle = null;   // the period attendance report has its own title
  const titleNow = () => forceTitle || R.look.title || PRESETS[R.opts.preset].title;
  const dates = () => ({ from: R.opts.from || P().schoolYearStart(), to: R.opts.to || P().today() });
  const whoList = () => { const all = P().students(); return R.opts.who === "all" ? all : all.filter(n => R.opts.chosen.includes(n)); };

  /* ================= building one student's report ================= */
  function headerBlock(name) {
    const L = R.look, [c1] = ACCENTS[L.accent] || ACCENTS.navy, { from, to } = dates();
    const org = L.school || teacherName() || "Class Report";
    const logo = L.logo ? h("img", { class: "rp-logo", src: L.logo, alt: "" }) : null;
    const sub = [L.school && teacherName() ? teacherName() : null, gradeName()].filter(Boolean).join(" · ");
    let head;
    if (L.layout === "letterhead") {
      head = h("header", { class: "rp-head rp-head-letter" },
        h("div", { class: "rp-head-l" }, logo, h("div", null, h("div", { class: "rp-org" }, org), sub ? h("div", { class: "rp-org-sub" }, sub) : null)),
        h("div", { class: "rp-head-r" }, h("div", { class: "rp-title" }, titleNow()), L.subtitle ? h("div", { class: "rp-subtitle" }, L.subtitle) : null, h("div", { class: "rp-prepared" }, "Prepared " + P().fmtDate(P().today(), true))));
    } else if (L.layout === "minimal") {
      head = h("header", { class: "rp-head rp-head-min" },
        h("div", null, h("div", { class: "rp-title" }, titleNow()), L.subtitle ? h("div", { class: "rp-subtitle" }, L.subtitle) : null),
        h("div", { class: "rp-head-r" }, logo, h("div", null, h("div", { class: "rp-org-sm" }, org), sub ? h("div", { class: "rp-org-sub" }, sub) : null)));
    } else {
      head = h("header", { class: "rp-head rp-head-classic" }, logo,
        h("div", { class: "rp-org" }, org), sub ? h("div", { class: "rp-org-sub" }, sub) : null,
        h("div", { class: "rp-rule" }, h("span")),
        h("div", { class: "rp-title" }, titleNow()), L.subtitle ? h("div", { class: "rp-subtitle" }, L.subtitle) : null);
    }
    const band = name ? h("div", { class: "rp-band" },
      h("div", null, h("div", { class: "rp-label" }, "Student"), h("div", { class: "rp-name" }, name)),
      gradeName() ? h("div", null, h("div", { class: "rp-label" }, "Class"), h("div", null, gradeName())) : null,
      h("div", null, h("div", { class: "rp-label" }, "Teacher"), h("div", null, teacherName() || "—")),
      h("div", null, h("div", { class: "rp-label" }, "Period"), h("div", null, `${P().fmtDate(from)} – ${P().fmtDate(to)}`))) : null;
    return [head, band].filter(Boolean);
  }
  const ruled = n => h("div", { class: "rp-lines" }, Array.from({ length: n }, () => h("div", { class: "rp-line" })));
  function studentBlocks(name) {
    const { from, to } = dates(), o = R.opts, secs = new Set(sectionsNow()), notes = !!o.notes, out = [];
    out.push(...headerBlock(name));
    if (R.look.opening.trim()) out.push(h("div", { class: "rp-opening" }, R.look.opening.trim()));
    if (secs.has("info")) out.push(P().infoSection(name));
    if (secs.has("trends") && P().trendsSection) out.push(P().trendsSection([name], from, to));
    if (secs.has("grades") || secs.has("gradesDetail")) out.push(P().gradesSection(name, from, to, secs.has("gradesDetail")));
    if (secs.has("attendance")) out.push(P().attendanceSection(name, from, to, notes));
    if (secs.has("goals") && P().goalsSection) out.push(P().goalsSection(name, notes));
    if (secs.has("calls")) out.push(P().callsSection(name, from, to, notes));
    if (secs.has("support")) out.push(P().supportSection(name, from, to, notes));
    if (secs.has("behavior") && P().behaviorSection) out.push(P().behaviorSection(name, from, to, notes));
    if (o.comments) {
      const c = (R.comments[name] || "").trim();
      out.push(h("section", { class: "tp-sec rp-comments" }, h("h3", { class: "tp-h" }, "Teacher's Comments"), c ? h("p", { class: "rp-comment" }, c) : ruled(4)));
    }
    if (o.meeting) out.push(h("section", { class: "tp-sec rp-meeting" }, h("h3", { class: "tp-h" }, "Notes From Our Meeting"), ruled(6)));
    if (o.signatures) out.push(h("div", { class: "rp-sign" },
      h("div", null, h("div", { class: "rp-sign-line" }), h("small", null, "Teacher signature"), h("div", { class: "rp-sign-line short" }), h("small", null, "Date")),
      h("div", null, h("div", { class: "rp-sign-line" }), h("small", null, "Parent / guardian signature"), h("div", { class: "rp-sign-line short" }), h("small", null, "Date"))));
    // action buttons (edit/delete) from the tool views don't belong on paper
    out.forEach(el => el.querySelectorAll && el.querySelectorAll(".tp-act, button, .tc-table, .tc-tools").forEach(b => b.remove()));
    return out;
  }

  /* ================= laying out pages ================= */
  let area = null;
  // pages are built in a hidden box: #rp-stage for previews, #rp-print for printing (kept apart so a preview never wipes a print job)
  function stage(id) {
    area = document.getElementById(id);
    if (!area) { area = h("div", { id }); document.body.appendChild(area); }
    area.innerHTML = ""; area.className = "rp-doc rp-staging rp-paper-" + R.opts.paper + " rp-accent-" + R.look.accent;
    const [c1, c2] = ACCENTS[R.look.accent] || ACCENTS.navy; area.style.setProperty("--rp-c1", c1); area.style.setProperty("--rp-c2", c2);
    return area;
  }
  function newPage(name, first) {
    const body = h("div", { class: "rp-body" });
    const page = h("article", { class: "rp-page" + (first ? " first" : "") },
      first || !name ? null : h("div", { class: "rp-running" }, h("span", null, name), h("span", null, titleNow())),
      body, h("footer", { class: "rp-foot" }, h("span", { class: "rp-foot-l" }), h("span", { class: "rp-foot-r" })));
    area.appendChild(page);
    return { page, body };
  }
  // put blocks on pages; sections and tables split across pages (the heading repeats, marked "continued");
  // a heading is never left alone at the bottom of a page
  function layOut(name, blocks) {
    const pages = []; let cur = null;
    const fresh = first => { cur = newPage(name, first); pages.push(cur.page); };
    const fits = () => cur.body.scrollHeight <= cur.body.clientHeight + 1;
    const isHead = el => /^H[34]$/.test(el.tagName);
    const isBox = el => el.classList && (el.classList.contains("tp-sec") || el.classList.contains("tp-sub")) && el.children.length > 1;
    const isTable = el => el.tagName === "TABLE" && el.tBodies[0] && el.tBodies[0].rows.length > 1;
    // carry on in a new page, inside copies of the same sections
    function carryOn(parent) {
      const chain = []; for (let p = parent; p && p !== cur.body; p = p.parentNode) chain.unshift(p);
      const moved = new Set();
      for (let i = chain.length - 1; i >= 0; i--) { const c = chain[i]; if ([...c.children].every(k => isHead(k) || moved.has(k))) { moved.add(c); } else break; }
      chain.forEach(c => { if (moved.has(c) && c.parentNode && (!c.parentNode.closest || !moved.has(c.parentNode))) c.remove(); });
      fresh(false); let host = cur.body;
      chain.forEach(c => {
        const s = c.cloneNode(false), hd = [...c.children].find(isHead);
        if (hd) { const x = hd.cloneNode(true); if (!moved.has(c) && !x.querySelector(".rp-cont")) x.appendChild(h("em", { class: "rp-cont" }, " (continued)")); s.appendChild(x); }
        host.appendChild(s); host = s;
      });
      return host;
    }
    const onlyChainOnPage = parent => { let p = parent; while (p !== cur.body) { if ([...p.children].some(k => !isHead(k))) return false; p = p.parentNode; } return cur.body.children.length <= (parent === cur.body ? 0 : 1); };
    // returns the container the next sibling goes into
    function add(el, parent) {
      parent.appendChild(el);
      if (fits()) return parent;
      parent.removeChild(el);
      if (isTable(el)) return addTable(el, parent);
      if (isBox(el)) {
        let shell = el.cloneNode(false); parent.appendChild(shell);
        let host = shell;
        [...el.children].forEach(k => { host = add(k, host); });
        return host.parentNode || parent;
      }
      if (onlyChainOnPage(parent)) { parent.appendChild(el); return parent; }   // taller than a whole page: let it be
      const host = carryOn(parent); host.appendChild(el); return host;
    }
    function addTable(t, parent) {
      const mk = () => { const c = t.cloneNode(false); if (t.tHead) c.appendChild(t.tHead.cloneNode(true)); c.appendChild(document.createElement("tbody")); return c; };
      let tb = mk(); parent.appendChild(tb);
      [...t.tBodies[0].rows].forEach(r => {
        tb.tBodies[0].appendChild(r);
        if (fits()) return;
        tb.tBodies[0].removeChild(r);
        if (!tb.tBodies[0].rows.length) tb.remove();
        parent = carryOn(parent); tb = mk(); parent.appendChild(tb); tb.tBodies[0].appendChild(r);
      });
      return parent;
    }
    fresh(true);
    let host = cur.body;
    blocks.forEach(b => { host = add(b, cur.body); });
    return pages;
  }
  function blankPage() {
    const { page, body } = newPage(null, true);
    page.classList.add("rp-blank"); body.appendChild(h("p", { class: "rp-blank-msg" }, "This page intentionally left blank."));
    return page;
  }
  // every page of the print job, in order
  async function build(names, forPrint) {
    stage(forPrint ? "rp-print" : "rp-stage");
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const all = [], o = R.opts, title = titleNow();
    const finish = (pages, label) => pages.forEach((pg, i) => {
      pg.querySelector(".rp-foot-l").textContent = label;
      if (o.pageNums && pages.length > 1) pg.querySelector(".rp-foot-r").textContent = `Page ${i + 1} of ${pages.length}`;
      else if (o.pageNums) pg.querySelector(".rp-foot-r").textContent = R.opts.notes ? "Confidential — for school use" : "";
    });
    const pad = () => { if (o.fullSheet && all.length % 2) all.push(blankPage()); };
    if (o.summary && names.length > 1 && P().classSummary) {
      const { from, to } = dates();
      const pages = layOut(null, [...headerBlock(null), P().classSummary(names, from, to)].concat(new Set(sectionsNow()).has("trends") && P().trendsSection ? [P().trendsSection(names, from, to, null, "Class Over Time")] : []));
      finish(pages, "Class summary · " + title); all.push(...pages); pad();
    }
    names.forEach(n => {
      const pages = layOut(n, studentBlocks(n));
      finish(pages, n + " · " + title); all.push(...pages); pad();
    });
    return all;
  }
  async function doPrint(names) {
    clearTimeout(prevTimer);
    const pages = R.mode === "period" ? await buildPeriod(true) : await build(names, true);
    const old = document.getElementById("rp-page-css"); if (old) old.remove();
    const css = h("style", { id: "rp-page-css" }, "@page { size: letter; margin: 0; }");
    document.head.appendChild(css);
    const pa = area;
    pa.classList.remove("rp-staging");
    document.body.classList.add("rp-printing");
    const done = () => { document.body.classList.remove("rp-printing"); css.remove(); pa.classList.add("rp-staging"); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    setTimeout(() => window.print(), 60);
    return pages.length;
  }

  /* ================= the tool ================= */
  let root, msgEl, previewBox, prevTimer = null;
  function open(container) {
    root = container; load();
    if (!P()) { root.innerHTML = "<div class='card'><p>The report maker isn't loaded on this page.</p></div>"; return; }
    draw();
  }
  function draw() {
    root.innerHTML = "";
    const o = R.opts, L = R.look, names = P().students();
    root.appendChild(h("div", { class: "card cr-head" }, h("h1", { class: "page-title" }, "Reports & Transcripts")));
    if (!names.length) { root.appendChild(h("div", { class: "card pl-empty" }, h("p", null, "No students yet — add them in Student Info."))); return; }
    injectCSS();
    root.appendChild(h("div", { class: "pl-seg rpa-mode", role: "group", "aria-label": "Report" }, [["student", "Student reports"], ["period", "Period attendance"]].map(([k, l]) =>
      h("button", { type: "button", class: "pl-seg-btn", "data-mode": k, "aria-pressed": (R.mode === "period" ? "period" : "student") === k ? "true" : "false", onclick: () => { R.mode = k; save(); draw(); } }, l))));
    if (R.mode === "period") { drawPeriod(); return; }

    const step = (n, title, ...kids) => h("section", { class: "card rp-step" }, h("h2", { class: "rp-step-h" }, h("span", { class: "rp-step-n" }, String(n)), title), ...kids);
    const changed = (redraw) => { save(); if (redraw) draw(); else schedulePreview(); };

    // 1. kind of report
    const kinds = h("div", { class: "rp-kinds" }, Object.entries(PRESETS).map(([k, p]) => h("button", { type: "button", class: "rp-kind", "aria-pressed": o.preset === k ? "true" : "false", onclick: () => {
      o.preset = k; if (p.sections) { o.sections = p.sections.slice(); ["comments", "meeting", "signatures", "notes"].forEach(x => { o[x] = !!p[x]; }); }
      changed(true);
    } }, h("strong", null, p.label), h("small", null, p.sub))));

    // 2. who
    const chosen = new Set(o.chosen);
    const boxes = h("div", { class: "rp-who-list" }, names.map(n => h("label", { class: "check-line rp-who-item", "data-name": n },
      h("input", { type: "checkbox", checked: chosen.has(n) ? true : null, onchange: e => { e.target.checked ? chosen.add(n) : chosen.delete(n); o.chosen = names.filter(x => chosen.has(x)); count(); changed(); } }), " ", h("span", { class: "rp-who-name" }, listName(n)))));
    const cnt = h("span", { class: "help" });
    const count = () => { cnt.textContent = o.who === "all" ? `${names.length} students` : `${o.chosen.length} of ${names.length} chosen`; };
    const pick = h("div", { class: "rp-pick" + (o.who === "all" ? " hidden" : "") },
      h("div", { class: "rp-pick-bar" }, listSearch("reports-who", boxes, ".rp-who-item", { name: ".rp-who-name" }),
        h("button", { type: "button", class: "small-btn", onclick: () => { boxes.querySelectorAll(".rp-who-item:not(.ls-hide) input").forEach(c => { c.checked = true; chosen.add(c.closest("label").dataset.name); }); o.chosen = names.filter(x => chosen.has(x)); count(); changed(); } }, "Select all shown"),
        h("button", { type: "button", class: "small-btn", onclick: () => { boxes.querySelectorAll("input").forEach(c => { c.checked = false; }); chosen.clear(); o.chosen = []; count(); changed(); } }, "None")),
      boxes);
    const whoSeg = h("div", { class: "pl-seg" }, [["all", `Whole class (${names.length})`], ["some", "Choose students"]].map(([k, l]) => h("button", { type: "button", class: "pl-seg-btn", "aria-pressed": o.who === k ? "true" : "false", onclick: e => {
      o.who = k; whoSeg.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === e.currentTarget ? "true" : "false")); pick.classList.toggle("hidden", k === "all"); count(); changed();
    } }, l)));
    count();
    const sumChk = h("input", { type: "checkbox", checked: o.summary ? true : null, onchange: e => { o.summary = e.target.checked; changed(); } });

    // 3. dates
    const { from, to } = dates();
    const fromIn = h("input", { type: "date", class: "pl-dt", value: from, onchange: e => { o.from = e.target.value; changed(); } });
    const toIn = h("input", { type: "date", class: "pl-dt", value: to, onchange: e => { o.to = e.target.value; changed(); } });
    const range = (f, t) => { o.from = f; o.to = t; fromIn.value = f; toIn.value = t; changed(); };
    const pad2 = n => String(n).padStart(2, "0"), d0 = new Date();

    // 4. what's on it
    const secs = new Set(sectionsNow());
    const secChecks = h("div", { class: "tp-opts" }, SECTIONS.map(([k, l]) => h("label", { class: "check-line tp-opt" },
      h("input", { type: "checkbox", checked: secs.has(k) ? true : null, onchange: e => { e.target.checked ? secs.add(k) : secs.delete(k); o.sections = SECTIONS.map(s => s[0]).filter(x => secs.has(x)); o.preset = "custom"; kinds.querySelectorAll(".rp-kind").forEach((b, i) => b.setAttribute("aria-pressed", Object.keys(PRESETS)[i] === "custom" ? "true" : "false")); changed(); } }), " " + l)));
    const extra = (k, label, hint) => h("label", { class: "check-line tp-opt" }, h("input", { type: "checkbox", checked: o[k] ? true : null, onchange: e => { o[k] = e.target.checked; changed(); } }), h("span", null, " " + label, hint ? h("small", { class: "rp-hint" }, " " + hint) : null));
    const nComments = names.filter(n => (R.comments[n] || "").trim()).length;

    // 5. look
    const field = (k, label, ph) => h("div", { class: "field" }, h("label", null, label), h("input", { type: "text", value: L[k] || "", placeholder: ph || "", maxlength: "120", oninput: e => { L[k] = e.target.value; changed(); } }));
    const logoIn = h("input", { type: "file", accept: "image/*", class: "hidden", onchange: e => { const f = e.target.files[0]; e.target.value = ""; if (f) setLogo(f); } });
    const swatches = h("div", { class: "rp-swatches" }, Object.entries(ACCENTS).map(([k, [c1, c2, l]]) => h("button", { type: "button", class: "rp-swatch", title: l, "aria-label": l, "aria-pressed": L.accent === k ? "true" : "false", style: { "--a": c1, "--b": c2 }, onclick: e => { L.accent = k; swatches.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === e.currentTarget ? "true" : "false")); changed(); } })));
    const layoutSeg = h("div", { class: "pl-seg" }, LAYOUTS.map(([k, l, s]) => h("button", { type: "button", class: "pl-seg-btn", title: s, "aria-pressed": L.layout === k ? "true" : "false", onclick: e => { L.layout = k; layoutSeg.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === e.currentTarget ? "true" : "false")); changed(); } }, l)));
    const opening = h("textarea", { rows: "3", placeholder: "Printed at the top of every report", oninput: e => { L.opening = e.target.value; changed(); } }); opening.value = L.opening;

    // 6. pages

    previewBox = h("div", { class: "rp-preview", "aria-label": "Preview of the first page" });
    msgEl = h("p", { class: "status" });

    const left = h("div", { class: "rp-steps" },
      step(1, "What kind of report?", kinds),
      step(2, "For whom?", whoSeg, cnt, pick, h("label", { class: "check-line tp-opt", style: "margin-top:10px" }, sumChk, " Start with a one-page class summary")),
      step(3, "Which dates?", h("div", { class: "tp-dates" }, fromIn, h("span", null, "to"), toIn,
        h("span", { class: "pl-seg" },
          h("button", { type: "button", class: "pl-seg-btn", onclick: () => range(P().schoolYearStart(), P().today()) }, "School year"),
          h("button", { type: "button", class: "pl-seg-btn", onclick: () => range(`${d0.getFullYear()}-${pad2(d0.getMonth() + 1)}-01`, P().today()) }, "This month"),
          h("button", { type: "button", class: "pl-seg-btn", onclick: () => range("2000-01-01", P().today()) }, "Everything")))),
      step(4, "What goes on it?", secChecks,
        h("p", { class: "pl-label" }, "Also add"),
        h("div", { class: "tp-opts" },
          extra("comments", "Teacher's comments", nComments ? `(${nComments} written)` : "(lines to write on)"),
          extra("meeting", "Lines for meeting notes"),
          extra("signatures", "Signature lines"),
          extra("notes", "Private notes", "(call & support notes)")),
        h("div", { class: "actions" }, h("button", { type: "button", class: "small-btn", onclick: commentsEditor }, "✎ Write comments for each student…"))),
      step(5, "How it looks", h("div", { class: "two" }, field("school", "School or organization"), field("title", "Report title", PRESETS[o.preset].title)),
        h("div", { class: "two" }, field("subtitle", "Line under the title (optional)"), field("teacher", "Teacher name", teacherName())),
        h("div", { class: "two" }, field("grade", "Class / grade (optional)", gradeName() || "e.g. 5th Grade"),
          h("div", { class: "field" }, h("label", null, "Logo (optional)"), h("div", { class: "rp-logo-row" }, L.logo ? h("img", { class: "rp-logo-thumb", src: L.logo, alt: "Logo" }) : null,
            h("button", { type: "button", class: "small-btn", onclick: () => logoIn.click() }, L.logo ? "Change logo" : "Upload logo"),
            L.logo ? h("button", { type: "button", class: "small-btn danger", onclick: () => { L.logo = ""; changed(true); } }, "Remove") : null, logoIn))),
        h("p", { class: "pl-label" }, "Colors"), swatches,
        h("p", { class: "pl-label" }, "Header style"), layoutSeg,
        h("div", { class: "field", style: "margin-top:12px" }, h("label", null, "Opening note (optional)"), opening)),
      step(6, "Pages", h("p", { class: "pl-label", style: "margin-top:0" }, "Paper: Letter (8½ × 11)"),
        h("div", { class: "tp-opts", style: "margin-top:10px" },
          h("label", { class: "check-line tp-opt rp-full" }, h("input", { type: "checkbox", checked: o.fullSheet ? true : null, onchange: e => { o.fullSheet = e.target.checked; changed(); } }),
            h("span", null, " Printing two-sided: give each student whole sheets", h("small", { class: "rp-hint rp-hint-block" }, "Adds a blank back page when needed."))),
          extra("pageNums", "Page numbers"))));
    const right = h("aside", { class: "rp-side" },
      h("div", { class: "card rp-side-card" },
        h("h3", null, "Preview"), previewBox,
        h("div", { class: "rp-go" },
          h("button", { type: "button", class: "button secondary", onclick: () => preview() }, "See every page"),
          h("button", { type: "button", class: "button", onclick: () => go() }, "Print")),
        msgEl));
    root.appendChild(h("div", { class: "rp-layout" }, left, right));
    schedulePreview(0);
  }
  function setLogo(f) {
    const img = new Image(), url = URL.createObjectURL(f);
    img.onload = () => {
      const s = Math.min(1, 360 / Math.max(img.width, img.height)), c = document.createElement("canvas");
      c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url); R.look.logo = c.toDataURL("image/png"); save(); draw();
    };
    img.onerror = () => alert("That picture couldn't be opened.");
    img.src = url;
  }
  function check() {
    if (R.mode === "period") return checkPeriod();
    const names = whoList();
    if (!names.length) return "Choose at least one student.";
    if (!sectionsNow().length && !R.opts.comments && !R.opts.meeting && !R.opts.signatures) return "Choose at least one thing to put on the report.";
    const { from, to } = dates(); if (from > to) return "The first date is after the second.";
    return null;
  }
  async function go() {
    const bad = check(); if (bad) { msgEl.className = "status err"; msgEl.textContent = bad; return; }
    msgEl.className = "status"; msgEl.textContent = "Getting the pages ready…";
    const n = await doPrint(R.mode === "period" ? [] : whoList());
    msgEl.className = "status ok"; msgEl.textContent = `✓ ${n} page${n === 1 ? "" : "s"} sent to the printer.` + (R.opts.fullSheet && R.mode !== "period" ? " Print two-sided (flip on the long edge)." : "");
  }
  function schedulePreview(ms) { clearTimeout(prevTimer); prevTimer = setTimeout(miniPreview, ms == null ? 350 : ms); }
  async function miniPreview() {
    if (!previewBox || !previewBox.isConnected) return;
    const period = R.mode === "period", names = period ? paWho() : whoList(); previewBox.innerHTML = "";
    if (!names.length) { previewBox.appendChild(h("p", { class: "help" }, "No student chosen.")); return; }
    if (period && checkPeriod()) { previewBox.appendChild(h("p", { class: "help" }, checkPeriod())); return; }
    const pages = period ? await buildPeriod() : await build([names[0]]);
    const pg = pages[0].cloneNode(true); area.innerHTML = "";
    const wrap = h("div", { class: "rp-doc rp-mini rp-paper-" + R.opts.paper }, pg);
    const [c1, c2] = ACCENTS[R.look.accent] || ACCENTS.navy; wrap.style.setProperty("--rp-c1", c1); wrap.style.setProperty("--rp-c2", c2); previewBox.append(wrap, h("p", { class: "help rp-mini-cap" }, period ? `${pages.length} page${pages.length === 1 ? "" : "s"} · ${names.length} student${names.length === 1 ? "" : "s"}` : `${names[0]} · ${pages.length} page${pages.length === 1 ? "" : "s"}` + (names.length > 1 ? ` · ${names.length} students in all` : "")));
    const fit = () => { const s = previewBox.clientWidth / pg.offsetWidth; wrap.style.setProperty("--s", s); wrap.style.height = pg.offsetHeight * s + "px"; };
    requestAnimationFrame(fit);
  }
  async function preview() {
    const bad = check(); if (bad) { msgEl.className = "status err"; msgEl.textContent = bad; return; }
    const pages = R.mode === "period" ? await buildPeriod() : await build(whoList());
    const overlay = h("div", { class: "pl-overlay rp-overlay", onclick: e => { if (e.target === overlay) close(); } });
    const close = () => { overlay.remove(); area.innerHTML = ""; document.removeEventListener("keydown", esc); };
    const esc = e => { if (e.key === "Escape") close(); };
    const list = h("div", { class: "rp-doc rp-overlay-pages rp-paper-" + R.opts.paper }, pages.map(p => p.cloneNode(true)));
    const [c1, c2] = ACCENTS[R.look.accent] || ACCENTS.navy; list.style.setProperty("--rp-c1", c1); list.style.setProperty("--rp-c2", c2);
    overlay.appendChild(h("div", { class: "rp-overlay-box" },
      h("div", { class: "rp-overlay-bar" }, h("strong", null, `${pages.length} page${pages.length === 1 ? "" : "s"}` + (R.opts.fullSheet ? ` · ${Math.ceil(pages.length / 2)} sheets two-sided` : "")),
        h("span", null, h("button", { type: "button", class: "button", onclick: () => { close(); go(); } }, "Print"), " ", h("button", { type: "button", class: "button secondary", onclick: close }, "Close"))),
      list));
    document.body.appendChild(overlay); document.addEventListener("keydown", esc);
    const first = list.querySelector(".rp-page"); if (first) list.style.zoom = String(Math.min(0.85, (list.clientWidth - 24) / first.offsetWidth));
    area.innerHTML = "";
  }
  function commentsEditor() {
    const names = whoList().length ? whoList() : P().students();
    const overlay = h("div", { class: "pl-overlay", onclick: e => { if (e.target === overlay) done(); } });
    const done = () => { overlay.remove(); draw(); };
    const rows = names.map(n => {
      const ta = h("textarea", { rows: "3", placeholder: "", oninput: e => { const v = e.target.value; if (v.trim()) R.comments[n] = v; else delete R.comments[n]; save(); } });
      ta.value = R.comments[n] || "";
      return h("div", { class: "rp-com-row" }, h("label", { class: "rp-com-name" }, n), ta);
    });
    const listEl = h("div", { class: "rp-com-list" }, rows);
    overlay.appendChild(h("div", { class: "pl-form rp-com" },
      h("div", { class: "pl-form-head" }, h("div", null, h("small", null, "Reports"), h("h2", null, "Teacher's comments")), h("button", { type: "button", class: "pl-x", "aria-label": "Close", onclick: done }, "×")),
      listSearch("reports-comments", listEl, ".rp-com-row", { name: ".rp-com-name" }), listEl,
      h("div", { class: "pl-actions" }, h("button", { type: "button", class: "button", onclick: done }, "Done"))));
    document.body.appendChild(overlay);
    const first = overlay.querySelector("textarea"); if (first) first.focus();
  }

  /* ================= period attendance report ================= */
  const A = () => window.Attendance;
  function paOpts() {
    if (!R.pa || !R.pa._ok) R.pa = Object.assign({ who: "all", chosen: [], pers: [], from: "", to: "", totals: true, byPer: true, detail: false, missed: true }, R.pa || {}, { _ok: 1 });
    return R.pa;
  }
  const paDates = () => { const o = paOpts(); return { from: o.from || P().schoolYearStart(), to: o.to || P().today() }; };
  const paWho = () => { const o = paOpts(), all = P().students(); return o.who === "all" ? all : all.filter(n => o.chosen.includes(n)); };
  const paAllPers = () => { const { from, to } = paDates(); return P().periodNames ? P().periodNames(from, to) : []; };
  const paPers = () => { const o = paOpts(), all = paAllPers(); return o.pers.length ? all.filter(x => o.pers.includes(x)) : all; };
  function checkPeriod() {
    const o = paOpts(), { from, to } = paDates();
    if (from > to) return "The first date is after the second.";
    if (!paWho().length) return "Choose at least one student.";
    if (!paAllPers().length) return "No periods marked for these dates.";
    if (!paPers().length) return "Choose at least one period.";
    if (!o.totals && !o.byPer && !o.detail) return "Choose what goes on the report.";
    return null;
  }
  // every number the report shows, per student
  function paRows() {
    const { from, to } = paDates(), pers = paPers();
    return paWho().map(n => ({ n, ...P().periodData(n, from, to, pers) }));
  }
  const pct = x => { const t = x.P + x.A + x.L; return t > 0 ? Math.round((x.P + x.L) / t * 1000) / 10 : null; };
  const missText = x => !x ? "—" : [["A", x.A], ["L", x.L], ["E", x.E]].filter(([, v]) => v).map(([k, v]) => v + k).join(" ") || "0";
  function periodReportBlocks() {
    const o = paOpts(), { from, to } = paDates(), pers = paPers(), rows = paRows(), all = paAllPers();
    const sec = (title, sub, ...kids) => h("section", { class: "tp-sec" }, h("h3", { class: "tp-h" }, title, sub ? h("span", null, sub) : null), ...kids);
    const tbl = (cols, trs, cls) => h("table", { class: "tp-table tp-compact " + (cls || "") }, h("thead", null, h("tr", null, cols.map(c => h("th", typeof c === "object" ? { class: c.cls } : null, typeof c === "object" ? c.t : c)))), h("tbody", null, trs));
    const pctTd = v => h("td", { class: "num" }, v == null ? "—" : h("span", { class: "tp-pct " + (v >= 95 ? "g" : v >= 85 ? "y" : "r") }, v + "%"));
    const out = [h("div", { class: "rp-opening rpa-meta" }, `${P().fmtDate(from)} – ${P().fmtDate(to)} · ${pers.length === all.length ? "All periods" : pers.join(", ")} · ${rows.length} student${rows.length === 1 ? "" : "s"}`)];
    if (o.totals) {
      const sum = { P: 0, A: 0, L: 0, E: 0 }; rows.forEach(r => Object.keys(sum).forEach(k => { sum[k] += r.c[k]; }));
      out.push(sec("Totals", `${sum.P + sum.A + sum.L + sum.E} period marks`, tbl(["Student", ...["Present", "Absent", "Late", "Excused", "Periods"].map(t => ({ t, cls: "num" })), { t: "Attendance", cls: "num" }],
        rows.map(r => h("tr", null, h("td", { class: "tp-nowrap" }, h("b", null, listName(r.n))), ["P", "A", "L", "E"].map(k => h("td", { class: "num" + (k !== "P" && r.c[k] ? " strong" : "") }, String(r.c[k]))), h("td", { class: "num" }, String(r.taken)), pctTd(r.pct)))
          .concat(rows.length > 1 ? [h("tr", { class: "rpa-total" }, h("td", null, h("b", null, "Class")), ["P", "A", "L", "E"].map(k => h("td", { class: "num strong" }, String(sum[k]))), h("td", { class: "num strong" }, String(sum.P + sum.A + sum.L + sum.E)), pctTd(pct(sum)))] : []))));
    }
    if (o.byPer) out.push(sec("By Period", "absent (A) · late (L) · excused (E)", tbl(["Student", ...pers.map(t => ({ t, cls: "num" }))],
      rows.map(r => h("tr", null, h("td", { class: "tp-nowrap" }, h("b", null, listName(r.n))), pers.map(x => h("td", { class: "num" + (r.by[x] && r.by[x].A ? " strong" : "") }, missText(r.by[x]))))), "rpa-by")));
    if (o.detail) {
      const S = A() ? A().read() : {}, PD = S.periods || {};
      const dates = Object.keys(PD).filter(d => d >= from && d <= to).sort();
      out.push(sec("By Date", o.missed ? "absent, late or excused" : null, rows.map(r => {
        const ds = dates.filter(d => pers.some(x => { const v = ((PD[d] || {})[x] || {})[r.n]; return v && (!o.missed || v !== "P"); }));
        return h("div", { class: "tp-sub" }, h("h4", null, listName(r.n), h("span", { class: "rpa-sub" }, ` ${r.c.A} absent · ${r.c.L} late · ${r.c.E} excused`)),
          ds.length ? tbl(["Date", ...pers.map(t => ({ t, cls: "num" }))], ds.map(d => h("tr", null, h("td", { class: "tp-date" }, P().fmtDate(d)), pers.map(x => { const v = ((PD[d] || {})[x] || {})[r.n] || ""; return h("td", { class: "num" }, v ? h("span", { class: "tp-att " + v }, v) : "·"); }))), "rpa-detail")
            : h("p", { class: "tp-empty" }, r.taken ? "Present every period." : "No period marks."));
      })));
    }
    return out;
  }
  async function buildPeriod(forPrint) {
    stage(forPrint ? "rp-print" : "rp-stage");
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    forceTitle = "Period Attendance";
    try {
      const pages = layOut(null, [...headerBlock(null), ...periodReportBlocks()]);
      pages.forEach((pg, i) => { pg.querySelector(".rp-foot-l").textContent = "Period Attendance"; if (R.opts.pageNums && pages.length > 1) pg.querySelector(".rp-foot-r").textContent = `Page ${i + 1} of ${pages.length}`; });
      return pages;
    } finally { forceTitle = null; }
  }
  // spreadsheets
  function paSheets() {
    const o = paOpts(), { from, to } = paDates(), pers = paPers(), rows = paRows();
    const title = [{ v: `Period attendance — ${P().fmtDate(from)} to ${P().fmtDate(to)}`, s: 4 }];
    const totals = [title, [], ["Student", "Present", "Absent", "Late", "Excused", "Periods", "Attendance %"].map(v => ({ v, s: 1 }))]
      .concat(rows.map(r => [listName(r.n), r.c.P, r.c.A, r.c.L, r.c.E, r.taken, r.pct == null ? "" : r.pct]));
    const byPer = [title, [], ["Student", ...pers.flatMap(x => [x + " absent", x + " late", x + " excused"])].map(v => ({ v, s: 1 }))]
      .concat(rows.map(r => [listName(r.n), ...pers.flatMap(x => { const b = r.by[x]; return b ? [b.A, b.L, b.E] : ["", "", ""]; })]));
    const marks = [["Date", "Student", "Period", "Status"].map(v => ({ v, s: 1 }))]
      .concat(rows.flatMap(r => r.list.map(x => [x.date, listName(r.n), x.period, A() ? A().label(x.status) : x.status]))
        .sort((a, b) => (a[0] + a[1]).localeCompare(b[0] + b[1])));
    return { totals, byPer, marks };
  }
  const fileBase = () => { const { from, to } = paDates(); return `Period attendance ${from} to ${to}`; };
  function paExcel() {
    const bad = checkPeriod(); if (bad) { msgEl.className = "status err"; msgEl.textContent = bad; return; }
    const x = paSheets();
    if (window.Gradebook && Gradebook.excel) Gradebook.excel([{ name: "Totals", rows: x.totals, widths: [26, 10, 10, 10, 10, 10, 14], freeze: [1, 3] }, { name: "By period", rows: x.byPer, widths: [26, ...x.byPer[2].slice(1).map(() => 14)], freeze: [1, 3] }, { name: "Marks", rows: x.marks, widths: [12, 26, 16, 10], freeze: [0, 1] }], fileBase() + ".xlsx");
    else paCSV("totals");
  }
  function paCSV(which) {
    const bad = checkPeriod(); if (bad) { msgEl.className = "status err"; msgEl.textContent = bad; return; }
    const x = paSheets(), rows = (which === "marks" ? x.marks : x.totals.slice(2)).map(r => r.map(c => c && typeof c === "object" ? c.v : c));
    const q = v => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
    const blob = new Blob(["﻿" + rows.map(r => r.map(q).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
    const a = h("a", { href: URL.createObjectURL(blob), download: fileBase() + (which === "marks" ? " - every mark" : "") + ".csv" });
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function drawPeriod() {
    const o = paOpts(), names = P().students();
    if (!P().periodData) { root.appendChild(h("div", { class: "card" }, h("p", null, "Period attendance isn't loaded on this page."))); return; }
    const step = (n, title, ...kids) => h("section", { class: "card rp-step" }, h("h2", { class: "rp-step-h" }, h("span", { class: "rp-step-n" }, String(n)), title), ...kids);
    const changed = redraw => { save(); if (redraw) draw(); else schedulePreview(); };
    // 1. dates
    const { from, to } = paDates();
    const fromIn = h("input", { type: "date", class: "pl-dt", value: from, onchange: e => { o.from = e.target.value; changed(true); } });
    const toIn = h("input", { type: "date", class: "pl-dt", value: to, onchange: e => { o.to = e.target.value; changed(true); } });
    const range = (f, t) => { o.from = f; o.to = t; changed(true); };
    const pad2 = n => String(n).padStart(2, "0"), d0 = new Date(), wk = new Date(d0); wk.setDate(d0.getDate() - d0.getDay());
    const isoD = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    // 2. who
    const chosen = new Set(o.chosen);
    const cnt = h("span", { class: "help" });
    const count = () => { cnt.textContent = o.who === "all" ? `${names.length} students` : `${o.chosen.length} of ${names.length} chosen`; };
    const boxes = h("div", { class: "rp-who-list" }, names.map(n => h("label", { class: "check-line rp-who-item", "data-name": n },
      h("input", { type: "checkbox", checked: chosen.has(n) ? true : null, onchange: e => { e.target.checked ? chosen.add(n) : chosen.delete(n); o.chosen = names.filter(x => chosen.has(x)); count(); changed(); } }), " ", h("span", { class: "rp-who-name" }, listName(n)))));
    const pick = h("div", { class: "rp-pick" + (o.who === "all" ? " hidden" : "") },
      h("div", { class: "rp-pick-bar" }, listSearch("reports-pa-who", boxes, ".rp-who-item", { name: ".rp-who-name" }),
        h("button", { type: "button", class: "small-btn", onclick: () => { boxes.querySelectorAll(".rp-who-item:not(.ls-hide) input").forEach(c => { c.checked = true; chosen.add(c.closest("label").dataset.name); }); o.chosen = names.filter(x => chosen.has(x)); count(); changed(); } }, "Select all shown"),
        h("button", { type: "button", class: "small-btn", onclick: () => { boxes.querySelectorAll("input").forEach(c => { c.checked = false; }); chosen.clear(); o.chosen = []; count(); changed(); } }, "None")),
      boxes);
    const whoSeg = h("div", { class: "pl-seg" }, [["all", `Whole class (${names.length})`], ["some", "Choose students"]].map(([k, l]) => h("button", { type: "button", class: "pl-seg-btn", "aria-pressed": o.who === k ? "true" : "false", onclick: e => {
      o.who = k; whoSeg.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === e.currentTarget ? "true" : "false")); pick.classList.toggle("hidden", k === "all"); count(); changed();
    } }, l)));
    count();
    // 3. periods
    const all = paAllPers(), sel = new Set(o.pers.filter(x => all.includes(x)));
    const perBox = all.length ? h("div", { class: "pl-seg rpa-pers" },
      h("button", { type: "button", class: "pl-seg-btn", "aria-pressed": sel.size ? "false" : "true", onclick: () => { o.pers = []; changed(true); } }, "All periods"),
      all.map(x => h("button", { type: "button", class: "pl-seg-btn", "data-per": x, "aria-pressed": sel.has(x) ? "true" : "false", onclick: () => { sel.has(x) ? sel.delete(x) : sel.add(x); o.pers = all.filter(y => sel.has(y)); changed(true); } }, x)))
      : h("p", { class: "help" }, "No periods marked for these dates.");
    // 4. what
    const chk = (k, l, dis) => h("label", { class: "check-line tp-opt" + (dis ? " tp-dim" : "") }, h("input", { type: "checkbox", "data-k": k, checked: o[k] ? true : null, onchange: e => { o[k] = e.target.checked; changed(k === "detail"); } }), " " + l);
    previewBox = h("div", { class: "rp-preview", "aria-label": "Preview of the first page" });
    msgEl = h("p", { class: "status" });
    const left = h("div", { class: "rp-steps" },
      step(1, "Which dates?", h("div", { class: "tp-dates" }, fromIn, h("span", null, "to"), toIn,
        h("span", { class: "pl-seg" },
          h("button", { type: "button", class: "pl-seg-btn", onclick: () => range(P().schoolYearStart(), P().today()) }, "School year"),
          h("button", { type: "button", class: "pl-seg-btn", onclick: () => range(`${d0.getFullYear()}-${pad2(d0.getMonth() + 1)}-01`, P().today()) }, "This month"),
          h("button", { type: "button", class: "pl-seg-btn", onclick: () => range(isoD(wk), P().today()) }, "This week"),
          h("button", { type: "button", class: "pl-seg-btn", onclick: () => range(P().today(), P().today()) }, "Today")))),
      step(2, "For whom?", whoSeg, cnt, pick),
      step(3, "Which periods?", perBox),
      step(4, "What goes on it?", h("div", { class: "tp-opts" },
        chk("totals", "Totals per student"), chk("byPer", "Absences by period"), chk("detail", "By date"),
        o.detail ? chk("missed", "By date: only absent, late, excused") : null)));
    const right = h("aside", { class: "rp-side" },
      h("div", { class: "card rp-side-card" },
        h("h3", null, "Preview"), previewBox,
        h("div", { class: "rp-go" },
          h("button", { type: "button", class: "button secondary", onclick: () => preview() }, "See every page"),
          h("button", { type: "button", class: "button", onclick: () => go() }, "Print")),
        h("div", { class: "rp-go rpa-dl" },
          h("button", { type: "button", class: "button secondary rpa-xl", onclick: paExcel }, "Excel"),
          h("button", { type: "button", class: "button secondary rpa-csv", onclick: () => paCSV("totals") }, "CSV"),
          h("button", { type: "button", class: "button secondary rpa-csv2", onclick: () => paCSV("marks") }, "CSV: every mark")),
        msgEl));
    root.appendChild(h("div", { class: "rp-layout" }, left, right));
    schedulePreview(0);
  }
  function injectCSS() {
    if (document.getElementById("rpa-style")) return;
    document.head.appendChild(h("style", { id: "rpa-style" }, `
.rpa-mode { margin: 0 0 14px; }
.rpa-pers .pl-seg-btn { padding: 7px 14px; font-size: .9rem; }
.rpa-dl { margin-top: 8px; flex-wrap: wrap; }
.rpa-dl .button { padding: 8px 14px; font-size: .88rem; }
.rpa-meta { font-size: 10pt; color: #4b5160; }
.rpa-sub { margin-left: 6px; font-weight: 400; color: #6b7280; font-size: .85em; text-transform: none; letter-spacing: 0; }
.rpa-total td { border-top: 1.5px solid #c9bda4; background: #faf6ee; }
.rpa-detail td, .rpa-detail th, .rpa-by td, .rpa-by th { white-space: nowrap; }
.rpa-detail td.num .tp-att { display: inline-block; min-width: 1.4em; }
`));
  }

  window.Reports = { open, _build: names => { if (!R) load(); return build(names); }, _state: () => R };
})();
