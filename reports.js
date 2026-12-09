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
  const titleNow = () => R.look.title || PRESETS[R.opts.preset].title;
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
    const pages = await build(names, true);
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
    root.appendChild(h("div", { class: "card cr-head" }, h("h1", { class: "page-title" }, "Reports & Transcripts"),
      h("p", { class: "help", style: "margin:0" }, "Print polished reports for parent–teacher meetings, report cards and transcripts. Choose who, what goes on it, and how it looks. Nothing leaves this device.")));
    if (!names.length) { root.appendChild(h("div", { class: "card pl-empty" }, h("p", null, "Add your class list first (Classroom Tools → Students)."))); return; }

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
    const opening = h("textarea", { rows: "3", placeholder: "Optional — printed at the top of every report. e.g. Dear Parents, thank you for meeting with me…", oninput: e => { L.opening = e.target.value; changed(); } }); opening.value = L.opening;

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
      step(5, "How it looks", h("div", { class: "two" }, field("school", "School or organization", "e.g. your school's name"), field("title", "Report title", PRESETS[o.preset].title)),
        h("div", { class: "two" }, field("subtitle", "Line under the title (optional)", "e.g. Winter Conferences · 2026"), field("teacher", "Teacher name", teacherName())),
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
            h("span", null, " Printing two-sided: give each student whole sheets", h("small", { class: "rp-hint rp-hint-block" }, "If a student's report ends on a front side, the back says “This page intentionally left blank,” so the next student starts on a new sheet."))),
          extra("pageNums", "Page numbers")),
        h("p", { class: "help" }, "Every student always starts on a new page.")));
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
    const names = whoList();
    if (!names.length) return "Choose at least one student.";
    if (!sectionsNow().length && !R.opts.comments && !R.opts.meeting && !R.opts.signatures) return "Choose at least one thing to put on the report.";
    const { from, to } = dates(); if (from > to) return "The first date is after the second.";
    return null;
  }
  async function go() {
    const bad = check(); if (bad) { msgEl.className = "status err"; msgEl.textContent = bad; return; }
    msgEl.className = "status"; msgEl.textContent = "Getting the pages ready…";
    const n = await doPrint(whoList());
    msgEl.className = "status ok"; msgEl.textContent = `✓ ${n} page${n === 1 ? "" : "s"} sent to the printer.` + (R.opts.fullSheet ? " Print two-sided (flip on the long edge)." : "");
  }
  function schedulePreview(ms) { clearTimeout(prevTimer); prevTimer = setTimeout(miniPreview, ms == null ? 350 : ms); }
  async function miniPreview() {
    if (!previewBox || !previewBox.isConnected) return;
    const names = whoList(); previewBox.innerHTML = "";
    if (!names.length) { previewBox.appendChild(h("p", { class: "help" }, "Choose a student to see a preview.")); return; }
    const pages = await build([names[0]]);
    const pg = pages[0].cloneNode(true); area.innerHTML = "";
    const wrap = h("div", { class: "rp-doc rp-mini rp-paper-" + R.opts.paper }, pg);
    const [c1, c2] = ACCENTS[R.look.accent] || ACCENTS.navy; wrap.style.setProperty("--rp-c1", c1); wrap.style.setProperty("--rp-c2", c2); previewBox.append(wrap, h("p", { class: "help rp-mini-cap" }, `${names[0]} · ${pages.length} page${pages.length === 1 ? "" : "s"}` + (names.length > 1 ? ` · ${names.length} students in all` : "")));
    const fit = () => { const s = previewBox.clientWidth / pg.offsetWidth; wrap.style.setProperty("--s", s); wrap.style.height = pg.offsetHeight * s + "px"; };
    requestAnimationFrame(fit);
  }
  async function preview() {
    const bad = check(); if (bad) { msgEl.className = "status err"; msgEl.textContent = bad; return; }
    const pages = await build(whoList());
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
      const ta = h("textarea", { rows: "3", placeholder: "A few words for " + n.split(" ")[0] + "'s family…", oninput: e => { const v = e.target.value; if (v.trim()) R.comments[n] = v; else delete R.comments[n]; save(); } });
      ta.value = R.comments[n] || "";
      return h("div", { class: "rp-com-row" }, h("label", { class: "rp-com-name" }, n), ta);
    });
    const listEl = h("div", { class: "rp-com-list" }, rows);
    overlay.appendChild(h("div", { class: "pl-form rp-com" },
      h("div", { class: "pl-form-head" }, h("div", null, h("small", null, "Reports"), h("h2", null, "Teacher's comments")), h("button", { type: "button", class: "pl-x", "aria-label": "Close", onclick: done }, "×")),
      h("p", { class: "help" }, "Saved as you type, on this device. Students without a comment get blank lines to write on."),
      listSearch("reports-comments", listEl, ".rp-com-row", { name: ".rp-com-name" }), listEl,
      h("div", { class: "pl-actions" }, h("button", { type: "button", class: "button", onclick: done }, "Done"))));
    document.body.appendChild(overlay);
    const first = overlay.querySelector("textarea"); if (first) first.focus();
  }

  window.Reports = { open, _build: names => { if (!R) load(); return build(names); }, _state: () => R };
})();
