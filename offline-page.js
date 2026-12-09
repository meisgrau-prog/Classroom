/* ============================================================
   OFFLINE COPY — pages and Settings
   Runs only inside a downloaded offline file (see offline.js).
   The side menu switches between the pages in the file
   (Teacher Tools, Classroom Tools, Settings).
   ============================================================ */
(function () {
  const OC = window.OFFLINE_COPY; if (!OC) return;
  const NAMES_KEY = "offline_names";
  const h = (tag, attrs, ...kids) => { const e = document.createElement(tag); if (attrs) Object.entries(attrs).forEach(([k, v]) => { if (v == null || v === false) return; if (k === "class") e.className = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : v); }); kids.flat().forEach(k => { if (k != null && k !== false) e.appendChild(typeof k === "string" ? document.createTextNode(k) : k); }); return e; };
  const views = {}; document.querySelectorAll(".ol-view").forEach(v => { views[v.dataset.view] = v; });
  const MAIN_ID = OC.page === "teacher" ? "tools" : "classroom", MAIN_TITLE = OC.page === "teacher" ? "Teacher Tools" : "Classroom Tools";
  const TITLES = { home: "Home", classroom: "Classroom Tools", settings: "Settings" };

  // your name and grade, as changed in this file's Settings
  function savedNames() { try { return JSON.parse(localStorage.getItem(NAMES_KEY) || "null"); } catch { return null; } }
  function applyNamesHere(n) {
    if (!n) return;
    Object.assign(SITE, n);
    document.querySelectorAll("[data-teacher]").forEach(e => { e.textContent = n.teacherName; });
    if (typeof applyGrade === "function") applyGrade(n.grade);
    const w = n.teacherName.split(/\s+/).filter(Boolean); const mono = document.getElementById("ts-mono"); if (mono) mono.textContent = w.slice(-2).map(x => x[0]).join("").toUpperCase();
    document.title = document.title.replace(/ – .*$/, "") + (n.teacherName ? " – " + n.teacherName : "");
  }
  const start = savedNames(); if (start) { Object.assign(SITE, start); document.addEventListener("DOMContentLoaded", () => applyNamesHere(start)); }

  /* ---------- switching pages ---------- */
  let cur = "main", prev = "main", crOpen = false, fromHome = false;
  function mainTrail() {
    if (TeacherSections.styleOf(MAIN_ID) !== "bar") return;
    const on = OC.page === "teacher" ? document.querySelector('.tt-switch button[aria-selected="true"]') : document.querySelector('#classroom .cr-tool[aria-current="true"]');
    TeacherSections.setTrail(MAIN_TITLE, on ? on.textContent.trim() : null);
  }
  function crTrail() { if (crChooser) return; const on = document.querySelector('[data-view="classroom"] .cr-tool[aria-current="true"]'); TeacherSections.setTrail("Classroom Tools", on ? on.textContent.trim() : null); }

  /* ---------- Classroom Tools view: tool bar, or a page of buttons / a list ---------- */
  const CR_DESC = { students: "Your class list and who's absent today", groups: "Make random groups in one click", number: "Pick a random number", picker: "Pick a random student", raffle: "Tickets, a drawing and a winner", prizes: "Mystery prize boxes", timer: "Countdown, stopwatch and work/break intervals" };
  const CHEV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18l6-6-6-6"/></svg>';
  let crChooser = null, crCur = null;
  function crSec() { return views.classroom && views.classroom.querySelector("#classroom"); }
  function crSetup() {
    const sec = crSec(); if (!sec || !crOpen) return;
    if (crChooser) { crChooser.remove(); crChooser = null; }
    sec.querySelectorAll(".cr-menu, .cr-view").forEach(e => e.classList.remove("sec-hide"));
    const st = TeacherSections.styleOf("classroom"); crCur = null;
    if (st === "bar") { crTrail(); return; }
    const menu = sec.querySelector(".cr-menu"); menu.classList.add("sec-hide");
    crChooser = h("div", { class: "sec-chooser " + st, role: "list" });
    sec.querySelectorAll(".cr-tool").forEach(b => {
      const ico = h("span", { class: "sec-ico" }), go = h("span", { class: "sec-go" }), icon = b.querySelector(".cr-tool-icon");
      ico.innerHTML = icon ? icon.innerHTML : ""; go.innerHTML = CHEV;
      crChooser.appendChild(h("button", { type: "button", class: "sec-choice", role: "listitem", "data-key": b.dataset.tool, onclick: () => crOpenTool(b.dataset.tool) },
        ico, h("span", { class: "sec-text" }, h("strong", null, b.textContent.trim()), CR_DESC[b.dataset.tool] ? h("small", null, CR_DESC[b.dataset.tool]) : null), go));
    });
    menu.after(crChooser); crShowChooser();
  }
  function crShowChooser() {
    if (!crChooser) return;
    crCur = null; crSec().querySelectorAll(".cr-view").forEach(e => e.classList.add("sec-hide"));
    crChooser.classList.remove("hidden"); TeacherSections.setTrail("Classroom Tools"); window.scrollTo({ top: 0 });
  }
  function crOpenTool(k) {
    crCur = k; crChooser.classList.add("hidden");
    crSec().querySelectorAll(".cr-view").forEach(e => e.classList.remove("sec-hide"));
    Classroom.show(k);
    const b = crSec().querySelector(`.cr-tool[data-tool="${k}"]`); TeacherSections.setTrail("Classroom Tools", b ? b.textContent.trim() : null);
    window.scrollTo({ top: 0 });
  }
  function show(v) {
    if (!views[v]) v = "main";
    if (v === cur) { if (v === "main") { if (TeacherSections.styleOf(MAIN_ID) !== "bar") TeacherSections.showChooser(); else window.scrollTo({ top: 0, behavior: "smooth" }); } else if (v === "classroom" && crCur) crShowChooser(); return; }
    Object.entries(views).forEach(([k, el]) => { el.hidden = k !== v; });
    document.querySelectorAll(".ts-nav .ts-item").forEach(a => { const on = a.dataset.view === v; a.classList.toggle("active", on); if (on) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    if (v === "main") { TeacherSections.suspend(false); mainTrail(); }
    else {
      if (cur === "main") TeacherSections.suspend(true, TITLES[v]); else TeacherSections.setTrail(TITLES[v]);
      if (v === "classroom") {
        const sec = views.classroom.querySelector("#classroom");
        if (!crOpen) { Classroom.open(sec); crOpen = true; sec.addEventListener("click", e => { if (e.target.closest(".cr-tool")) setTimeout(crTrail, 0); }); crSetup(); }
        else if (crChooser && !crCur) TeacherSections.setTrail("Classroom Tools");
        else if (crChooser) TeacherSections.setTrail("Classroom Tools", crSec().querySelector(`.cr-tool[data-tool="${crCur}"]`).textContent.trim());
        else crTrail();
      }
      if (v === "settings") drawSettings();
      if (v === "home") drawHome();
    }
    prev = cur; cur = v;
    document.querySelectorAll(".tn-back, .tn-home").forEach(x => { x.hidden = v === "home"; });   // on Home itself there's nothing to go back or home to
    window.scrollTo({ top: 0 });
  }
  function home() {
    if (views.home) return show("home");
    if (cur !== "main") return show("main");
    if (TeacherSections.styleOf(MAIN_ID) !== "bar") TeacherSections.showChooser(); else window.scrollTo({ top: 0, behavior: "smooth" });
  }
  document.addEventListener("click", e => {
    if (!e.target.closest) return;
    const back = e.target.closest(".tn-back");
    if (e.target.closest(".sec-choice, .tt-switch button, .tt-menu button, .cr-tool, .ts-item, .tn-crumb")) fromHome = false;   // moved on by hand
    // Back goes up a level (a tool → its page of choices → Home), never out of the file;
    // a tool opened from Home goes straight back to Home
    if (back && cur === "main") {
      if (TeacherSections.hasReturn && TeacherSections.hasReturn()) return;                                // "Back to Profile" etc.
      const ch = views.main.querySelector(".sec-chooser");
      const inTool = TeacherSections.styleOf(MAIN_ID) !== "bar" && ch && ch.classList.contains("hidden");
      if (inTool && !fromHome) return;                                                                    // in a tool → back to the choices
      e.preventDefault(); e.stopImmediatePropagation(); fromHome = false;
      if (views.home) show("home"); else if (inTool) TeacherSections.showChooser();
      return;
    }
    if (back && cur !== "main") {
      e.preventDefault(); e.stopImmediatePropagation();
      if (cur === "classroom" && crCur && !fromHome) crShowChooser(); else if (cur !== "home") show(views.home ? "home" : "main");
      fromHome = false; return;
    }
    const a = e.target.closest("a[href]"); if (!a) return;
    if (a.dataset.view) {
      e.preventDefault(); const was = cur; show(a.dataset.view);
      if (a.dataset.view === "main" && was !== "main" && TeacherSections.styleOf(MAIN_ID) !== "bar") TeacherSections.showChooser();   // the side menu opens a section at its choices, like the website
      return;
    }
    if (a.classList.contains("tn-home") || a.classList.contains("ts-brand")) { e.preventDefault(); home(); return; }
    const href = a.getAttribute("href"); if (!href || /^(#|blob:|data:|https?:|mailto:|tel:)/.test(href)) return;
    e.preventDefault();
    // pages that are inside this file open here
    const [file, hash] = href.split("#");
    fromHome = cur === "home" && !!hash;            // a card on Home that opens one tool: Back returns to Home
    if (file === "teacher.html" && views.home) return show("home");
    if (file === "classroom.html" && (views.classroom || MAIN_ID === "classroom")) return show(views.classroom ? "classroom" : "main");
    if (file === "teacher-tools.html" && MAIN_ID === "tools") { openTool(hash); return; }
    window.open(OC.site + href, "_blank", "noopener");     // other Teacher Area pages are on the website
  }, true);

  // open a Teacher Tools tool (and Phone Log's inner tabs: follow, history…) from a link
  function openTool(hash) {
    show("main");
    const SUB = ["follow", "history", "students", "log", "settings"];
    const have = k => !!document.querySelector(`.tt-switch [data-tool="${k}"]`);
    const key = hash && have(hash) ? hash : hash && SUB.includes(hash) && have("phonelog") ? "phonelog" : have("phonelog") ? "phonelog" : null;
    if (key) TeacherSections.openItem(key);
    if (hash && SUB.includes(hash)) { const t = document.querySelector(`.pl-tabs [data-tab="${hash}"]`); if (t) t.click(); }
  }

  /* ---------- Home (dashboard) ---------- */
  function drawHome() {
    if (!window.TeacherHome) return;
    const d = new Date(), hr = d.getHours();
    const date = document.getElementById("ts-date"), part = document.getElementById("ts-part");
    if (date) date.textContent = d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
    if (part) part.textContent = hr < 12 ? "morning" : hr < 17 ? "afternoon" : "evening";
    TeacherHome.render(document.getElementById("th-home"));
    // Parent Portal cards need the website
    views.home.querySelectorAll('.ts-card[href="portal.html"], .ts-card[href="parents.html"]').forEach(c => c.remove());
  }
  // the file opens on Home, like the website (unless a link asked for a tool)
  if (views.home && !location.hash) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => show("home")); else show("home");
  }

  /* ---------- Settings ---------- */
  function drawSettings() {
    const box = views.settings; box.innerHTML = "";
    box.appendChild(h("div", { class: "card" },
      h("h1", { class: "page-title" }, "Settings"),
      h("p", { class: "help" }, "Settings for this offline copy. They're saved only in this browser on this computer.")));

    // your details
    const n = savedNames() || { teacherName: SITE.teacherName || "", grade: SITE.grade || "" };
    const name = h("input", { type: "text", id: "ol-name", value: n.teacherName, maxlength: "60" });
    const grade = h("input", { type: "text", id: "ol-grade", value: n.grade || "", maxlength: "60", placeholder: "e.g. 5th Grade" });
    const msg1 = h("p", { class: "status" });
    box.appendChild(h("div", { class: "card" },
      h("h2", { class: "section-title" }, "Your Details"),
      h("div", { class: "two", style: "margin-top:12px" },
        h("div", { class: "field" }, h("label", { for: "ol-name" }, "Teacher name"), name),
        h("div", { class: "field" }, h("label", { for: "ol-grade" }, "Grade / class (optional)"), grade)),
      h("div", { class: "actions" }, h("button", { type: "button", class: "button", onclick: () => {
        const v = { teacherName: name.value.trim() || "Teacher", grade: grade.value.trim() };
        try { localStorage.setItem(NAMES_KEY, JSON.stringify(v)); } catch {}
        applyNamesHere(v); msg1.className = "status ok"; msg1.textContent = "✓ Saved.";
      } }, "Save")),
      msg1));

    // how each section opens
    const rows = h("div", { class: "sec-set" }), msg2 = h("p", { class: "status" });
    const manyTools = document.querySelectorAll(".tt-switch button[data-tool]").length > 1;
    const secs = [["tools", "Teacher Tools", "Master view, student profile, behavior & notes, attendance, seating, phone log, gradebook, student info, support, PDF tools"], ["classroom", "Classroom Tools", "Students, groups, random picks, raffle, prize boxes, timer"]]
      .filter(([id]) => id === "classroom" ? (MAIN_ID === "classroom" || !!views.classroom) : manyTools);
    secs.forEach(([id, label, sub]) => {
      const curStyle = TeacherSections.styleOf(id), seg = h("div", { class: "pl-seg" });
      [["bar", "Tool bar"], ["buttons", "Buttons"], ["list", "List"]].forEach(([v, l]) => seg.appendChild(h("button", { type: "button", class: "pl-seg-btn", "aria-pressed": curStyle === v ? "true" : "false", onclick: e => {
        TeacherSections.setStyle(id, v);
        seg.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === e.currentTarget ? "true" : "false"));
        msg2.className = "status ok"; msg2.innerHTML = "";
        const how = v === "bar" ? "the tool bar" : v === "buttons" ? "a page of buttons" : "a list of choices";
        if (id === "classroom" && MAIN_ID !== "classroom") {                 // the Classroom Tools page in this file changes right away
          if (crOpen) crSetup();
          msg2.append(`✓ ${label} now opens with ${how}. `, h("button", { type: "button", class: "small-btn", onclick: () => show("classroom") }, "See it now"));
        } else msg2.append(`✓ ${label} will open with ${how}. `, h("button", { type: "button", class: "small-btn", onclick: () => location.reload() }, "See it now"));
      } }, l)));
      rows.appendChild(h("div", { class: "sec-set-row" }, h("div", null, h("strong", null, label), h("small", null, sub)), seg));
    });
    if (secs.length)
      box.appendChild(h("div", { class: "card" },
        h("h2", { class: "section-title" }, "How Sections Open"),
        h("p", { class: "help" }, "“Tool bar” shows the tools across the top. “Buttons” or “List” opens a page of choices; press one to go to that tool, and use ‹ Back to return to the choices."),
        rows, window.toolDescSetting ? toolDescSetting() : null, msg2));

    // what shows on Home
    if (views.home && window.TeacherHome) {
      // only the first card (home page choices); the others are about the website
      const wrap = h("div", { class: "ol-home-set" }); box.appendChild(wrap); TeacherHome.settingsCard(wrap);
      wrap.querySelectorAll(":scope > .card ~ .card").forEach(c => c.remove());   // section choices are in the card above
      if (!document.getElementById("ol-home-css")) document.head.appendChild(h("style", { id: "ol-home-css" }, ".ol-home-set > .card ~ .card { display: none; }"));
      const help = wrap.querySelector(".help"); if (help) help.textContent = "Choose what shows on Home in this offline copy and in what order. Saved right away, on this computer.";
    }
    // back up / restore
    if (window.TeacherBackup) box.appendChild(TeacherBackup.card());

    // about this file
    const built = OC.built ? new Date(OC.built + "T12:00").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" }) : "";
    box.appendChild(h("div", { class: "card" },
      h("h2", { class: "section-title" }, "About This Offline Copy"),
      h("p", { class: "help" }, `Downloaded from your website${built ? " on " + built : ""}. It works with no internet. Your work is saved only in this browser on this computer — it doesn't sync with the website. To get the newest version of the tools, download it again from the website: Settings → Use the Tools Offline.`),
      h("div", { class: "actions" }, h("a", { class: "button secondary", href: OC.site + "portal.html#settings", target: "_blank", rel: "noopener", style: "text-decoration:none" }, "Open the website's Settings"))));
  }
  window.OfflinePage = { show };
})();
