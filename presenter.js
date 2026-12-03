/* ============================================================
   QUIZ PRESENTER (Teacher Tools)
   Make multiple-choice question sets, then present them to the class
   one question per slide: tap an answer and it's checked right away
   (wrong answers turn red and stay; the right one glows gold with
   confetti). Sets can be saved, downloaded / opened as .json files,
   or loaded from an Excel sheet (one question per row).
   Saved on this device only: localStorage "teacher_presenter_v1".
   ============================================================ */
(function () {
  const STORE = "teacher_presenter_v1";
  const LET = ["a", "b", "c", "d", "e", "f"], HEB = ["א", "ב", "ג", "ד", "ה", "ו"];
  const LCOL = ["#1d4ed8", "#7e22ce", "#047857", "#c2410c", "#be185d", "#0e7490"];      // each letter its own deep color
  // background colors: [name, dark edge, center, light background (dark text)?]
  const THEMES = {
    teal: ["Deep teal", "#0b3d4a", "#13657a"], royal: ["Royal blue", "#14256b", "#2747a8"], plum: ["Plum", "#3f1236", "#6e2660"],
    forest: ["Forest green", "#123821", "#25643d"], green: ["Bright green", "#0f5132", "#1f8a4c"], navy: ["Navy & gold", "#0d1730", "#1c2c55"],
    burgundy: ["Burgundy", "#3d0c16", "#6e1a2b"], charcoal: ["Charcoal", "#17181c", "#383b44"], sunset: ["Sunset", "#5a1d0c", "#a8441c"],
    tan: ["Tan", "#d9c7a3", "#f3e9d4", true], sage: ["Sage", "#b9c9b0", "#e6eee0", true], sky: ["Sky", "#b7d3ea", "#e8f3fb", true], cream: ["Cream", "#e8dfc9", "#fffaf0", true]
  };
  const DEF = () => ({ style: "squares", theme: "teal", confetti: true, right: "Correct!", wrong: "Not quite — try again" });
  const XLSX_URL = "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const clone = o => JSON.parse(JSON.stringify(o));

  /* ---------- data (all storage wrapped in try/catch) ---------- */
  let P = { sets: [], cur: null };
  function load() {
    try { const s = JSON.parse(localStorage.getItem(STORE) || "null"); if (s && Array.isArray(s.sets)) P = s; } catch {}
    P.sets.forEach(fix);
  }
  function persist() { try { localStorage.setItem(STORE, JSON.stringify(P)); return true; } catch { alert("Couldn't save — this browser's storage may be full."); return false; } }
  const blankQ = () => ({ id: uid(), text: "", label: "", answers: ["", "", "", ""], correct: [] });
  function fix(s) {
    s.id = s.id || uid(); s.name = s.name || "Questions";
    s.settings = Object.assign(DEF(), s.settings || {});
    s.questions = (s.questions || []).map(q => ({ id: q.id || uid(), text: q.text || "", label: q.label || "", answers: (q.answers || []).slice(0, 6).map(a => String(a == null ? "" : a)), correct: (q.correct || []).filter(i => i < (q.answers || []).length) }));
    return s;
  }
  // a question's problems (red outline, and "Present" is blocked)
  function problems(q) {
    const p = [];
    if (!q.text.trim()) p.push("no question text");
    if (q.answers.length < 2 || q.answers.some(a => !a.trim())) p.push("an answer is empty");
    if (!q.correct.length) p.push("no correct answer marked");
    return p;
  }

  /* ---------- reading files ---------- */
  // accepts this tool's own file, a list of sets, or a simple { name, questions:[{question, answers, correct}] }
  function fromJSON(j) {
    const sets = Array.isArray(j) ? j : j && j.sets ? j.sets : j && j.set ? [j.set] : [j];
    return sets.filter(s => s && Array.isArray(s.questions)).map(s => fix({
      name: s.name || s.title || "Questions", settings: s.settings,
      questions: s.questions.map(q => {
        const answers = (q.answers || q.choices || q.options || []).map(a => typeof a === "object" && a ? (a.text || "") : a);
        const c = q.correct != null ? q.correct : q.answer;
        return { text: q.text || q.question || q.q || "", label: q.label || q.daf || q.topic || "", answers, correct: Array.isArray(c) ? c.map(x => typeof x === "number" ? x : parseCorrect(String(x), answers)[0]).filter(x => x != null) : c == null ? [] : typeof c === "number" ? [c] : parseCorrect(String(c), answers) };
      })
    }));
  }
  // "b" · "a, d" · "2" · "ב" · or the answer's own words → answer numbers (0-based)
  function parseCorrect(raw, answers) {
    const s = String(raw == null ? "" : raw).trim(); if (!s) return [];
    const norm = x => String(x).trim().toLowerCase().replace(/\s+/g, " ");
    const whole = answers.findIndex(a => a && norm(a) === norm(s));
    if (whole >= 0 && !(s.length === 1 && /[a-f1-6א-ו]/i.test(s))) return [whole];
    const toks = s.split(/\s*(?:,|;|\/|&|\band\b|\s)\s*/i).filter(Boolean), out = [];
    for (const t of toks) {
      const x = t.replace(/[().'"״׳]/g, "").toLowerCase();
      let i = -1;
      if (/^[a-f]$/.test(x)) i = LET.indexOf(x);
      else if (/^[1-6]$/.test(x)) i = +x - 1;
      else if (HEB.includes(x)) i = HEB.indexOf(x);
      if (i < 0 || i >= answers.length) { const w = answers.findIndex(a => a && norm(a) === norm(s)); return w >= 0 ? [w] : []; }
      if (!out.includes(i)) out.push(i);
    }
    return out.sort((a, b) => a - b);
  }
  // rows (arrays) from a sheet → questions.
  // Column 1 = the question, the next columns = the answers. Which is right: a "Correct" column
  // (b · a, d · 2 · ב · the answer's words), or a * on the right answer (e.g. "*10" or "10*").
  // A header row (Question, Answer A …, Correct, Daf / Label) is optional.
  const STAR = /^\s*\*+\s*|\s*\*+\s*$/g;
  function fromRows(rows) {
    const str = c => String(c == null ? "" : c).trim();
    rows = rows.filter(r => r && r.some(c => str(c)));
    if (!rows.length) return [];
    const head = rows[0].map(c => str(c).toLowerCase());
    const hasHead = head.some(c => /question|שאלה/.test(c)) || head.some(c => /^correct|^answer\b|^answer [a-f1-6]/.test(c));
    let qi = 0, ci = -1, li = -1, ai = [];
    if (hasHead) {
      let qSet = false;
      head.forEach((c, i) => {
        if (/correct|right answer|^key$|נכונ/.test(c)) ci = i;
        else if (/daf|label|topic|דף|נושא/.test(c)) li = i;
        else if (!qSet && /question|שאלה/.test(c)) { qi = i; qSet = true; }
        else if (qSet || i > 0) ai.push(i);                 // every other column is an answer
      });
      rows = rows.slice(1);
    } else {
      const w = Math.max(...rows.map(r => r.length));
      ai = Array.from({ length: w - 1 }, (_, i) => i + 1);
      // no header: the last column is the "correct" column if every filled cell in it reads like one (b · a, c · 2 · ב)
      const looks = v => !v || /^[\s,;/&]*(?:[a-fא-ו1-6][\s,;/&]*|and\s*)+$/i.test(v);
      if (w >= 4 && rows.every(r => looks(str(r[w - 1]))) && rows.some(r => str(r[w - 1])) && !rows.some(r => r.slice(1, w - 1).some(c => /\*/.test(str(c))))) { ci = w - 1; ai.pop(); }
    }
    return rows.map(r => {
      const cell = i => i >= 0 && r[i] != null ? str(r[i]) : "";
      let raw = ai.map(cell); while (raw.length > 2 && !raw[raw.length - 1]) raw.pop();
      raw = raw.slice(0, 6);
      const starred = raw.map((a, j) => /^\s*\*|\*\s*$/.test(a) ? j : -1).filter(j => j >= 0);
      const answers = raw.map(a => a.replace(STAR, ""));
      const correct = ci >= 0 && cell(ci) ? parseCorrect(cell(ci), answers) : starred;
      return { id: uid(), text: cell(qi), label: cell(li), answers, correct };
    }).filter(q => q.text || q.answers.some(Boolean));
  }
  function csvRows(txt) {
    const rows = [[]]; let cur = "", q = false;
    for (let i = 0; i < txt.length; i++) {
      const ch = txt[i];
      if (q) { if (ch === '"') { if (txt[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; continue; }
      if (ch === '"') q = true; else if (ch === ",") { rows[rows.length - 1].push(cur); cur = ""; }
      else if (ch === "\n" || ch === "\r") { if (ch === "\r" && txt[i + 1] === "\n") i++; rows[rows.length - 1].push(cur); cur = ""; rows.push([]); }
      else cur += ch;
    }
    rows[rows.length - 1].push(cur);
    return rows;
  }
  let xlsxPromise = null;
  function loadXLSX() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    if (!xlsxPromise) xlsxPromise = new Promise((res, rej) => {
      const s = document.createElement("script"); s.src = XLSX_URL; s.crossOrigin = "anonymous";
      s.onload = () => window.XLSX ? res(window.XLSX) : rej(new Error("no SheetJS"));
      s.onerror = () => { xlsxPromise = null; s.remove(); rej(new Error("Couldn't load the Excel reader — are you online? (A .csv file works without internet.)")); };
      document.head.appendChild(s);
    });
    return xlsxPromise;
  }
  function download(name, blob) {
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  const safeName = s => (s || "questions").replace(/[\\/:*?"<>|]/g, "").trim() || "questions";
  const TEMPLATE = [["Question", "Answer A", "Answer B", "Answer C", "Answer D", "Correct", "Daf / Label"],
    ["How many makkos did Mitzrayim get?", "7", "10", "12", "40", "b", "Makkos 2a"],
    ["Which of these are fruits? (more than one)", "Apple", "Carrot", "Grape", "Potato", "a, c", "Brachos"]];
  async function template() {
    try {
      const X = await loadXLSX(), wb = X.utils.book_new(), ws = X.utils.aoa_to_sheet(TEMPLATE);
      ws["!cols"] = [{ wch: 44 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 16 }, { wch: 10 }, { wch: 14 }];
      X.utils.book_append_sheet(wb, ws, "Questions");
      download("Question template.xlsx", new Blob([X.write(wb, { bookType: "xlsx", type: "array" })], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
    } catch {
      const csv = "﻿" + TEMPLATE.map(r => r.map(v => /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v).join(",")).join("\r\n");
      download("Question template.csv", new Blob([csv], { type: "text/csv" }));
    }
  }

  /* ================= the editor ================= */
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
  let root, draft = null, dirty = false, statusEl, saveBtn, presentBtn;
  const curSet = () => P.sets.find(s => s.id === P.cur) || null;
  window.addEventListener("beforeunload", e => { if (dirty) { e.preventDefault(); e.returnValue = ""; } });

  function open(container) {
    root = container; load();
    if (!draft) {
      if (!curSet() && P.sets.length) P.cur = P.sets[0].id;
      draft = curSet() ? clone(curSet()) : null;
    }
    draw();
  }
  function setDirty(v) {
    dirty = v;
    if (saveBtn) { saveBtn.textContent = v ? "💾 Save set •" : "💾 Saved"; saveBtn.classList.toggle("qp-unsaved", v); }
  }
  const okToLeave = () => !dirty || confirm("This set has changes that aren't saved. Leave without saving?");
  function startNew(name) {
    draft = fix({ id: uid(), name: name || "New questions", questions: [blankQ()] });
    P.cur = draft.id; setDirty(true); draw();
  }
  function saveSet() {
    if (!draft) return;
    draft.name = draft.name.trim() || "Questions";
    const i = P.sets.findIndex(s => s.id === draft.id);
    if (i >= 0) P.sets[i] = clone(draft); else P.sets.unshift(clone(draft));
    P.cur = draft.id;
    if (persist()) { setDirty(false); refreshSetSel(); say("✓ Saved.", "ok"); }
  }
  let setSel;
  function refreshSetSel() {
    if (!setSel) return;
    setSel.innerHTML = "";
    const list = P.sets.slice(); if (draft && !list.some(s => s.id === draft.id)) list.unshift(draft);
    list.forEach(s => setSel.appendChild(h("option", { value: s.id, selected: draft && s.id === draft.id ? true : null }, `${s.id === (draft && draft.id) ? draft.name : s.name} (${(s.id === (draft && draft.id) ? draft : s).questions.length})${P.sets.some(x => x.id === s.id) ? "" : " — not saved yet"}`)));
  }
  function say(t, cls) { if (statusEl) { statusEl.textContent = t; statusEl.className = "status " + (cls || ""); } }

  function draw() {
    root.innerHTML = "";
    root.appendChild(h("div", { class: "card cr-head" }, h("h1", { class: "page-title" }, "Quiz Presenter"),
      h("p", { class: "help", style: "margin:0" }, "Make multiple-choice questions, then present them to the class — tap an answer and it's checked right away. Saved only on this device.")));
    // sets + files
    const fileIn = h("input", { type: "file", accept: ".json,application/json", hidden: true, onchange: e => { openFile(e.target.files[0]); e.target.value = ""; } });
    const xlIn = h("input", { type: "file", accept: ".xlsx,.xls,.csv", hidden: true, onchange: e => { openExcel(e.target.files[0]); e.target.value = ""; } });
    setSel = h("select", { "aria-label": "Question set", onchange: e => {
      const id = e.target.value;
      if (!okToLeave()) { e.target.value = draft.id; return; }
      const s = P.sets.find(x => x.id === id); if (!s) return;
      P.cur = id; draft = clone(s); persist(); setDirty(false); draw();
    } });
    refreshSetSel();
    root.appendChild(h("div", { class: "card qp-bar" },
      P.sets.length || draft ? h("label", { class: "qp-field qp-grow" }, h("span", null, "Question set"), setSel) : null,
      h("div", { class: "qp-btns" },
        h("button", { type: "button", class: "small-btn", onclick: () => { if (okToLeave()) startNew(); } }, "＋ New set"),
        draft ? h("button", { type: "button", class: "small-btn danger", onclick: delSet }, "Delete set") : null,
        draft ? h("button", { type: "button", class: "small-btn", onclick: () => download(safeName(draft.name) + ".json", new Blob([JSON.stringify({ type: "quiz-presenter-set", version: 1, set: draft }, null, 1)], { type: "application/json" })) }, "⬇ Download as file") : null,
        h("button", { type: "button", class: "small-btn", onclick: () => { if (okToLeave()) fileIn.click(); } }, "📂 Open a file"),
        h("button", { type: "button", class: "small-btn", onclick: () => { if (okToLeave()) xlIn.click(); } }, "📊 Upload Excel sheet"),
        h("button", { type: "button", class: "small-btn", onclick: template }, "Excel template")),
      h("p", { class: "qp-xlhelp" }, "Excel: one question per row — column 1 the question, the next columns the answers. Show the right answer with a ", h("b", null, "Correct"), " column (b · a, d · 2 · ב) or put a ", h("b", null, "*"), " on it (like *10). An optional ", h("b", null, "Daf / Label"), " column works too."),
      fileIn, xlIn));
    if (!draft) {
      root.appendChild(h("div", { class: "card pl-empty" }, h("p", null, "No question sets yet."),
        h("div", { class: "qp-btns", style: "justify-content:center" }, h("button", { type: "button", class: "button", onclick: () => startNew() }, "＋ Make a question set"),
          h("button", { type: "button", class: "small-btn", onclick: () => xlIn.click() }, "📊 Upload Excel sheet"))));
      return;
    }
    root.appendChild(settingsCard());
    const list = h("div", { class: "qp-qs" });
    draft.questions.forEach((q, i) => list.appendChild(qCard(q, i)));
    root.appendChild(list);
    root.appendChild(h("button", { type: "button", class: "small-btn qp-addq", onclick: () => { draft.questions.push(blankQ()); setDirty(true); draw(); const all = root.querySelectorAll(".qp-q textarea"); const t = all[all.length - 1]; if (t) { t.focus(); t.scrollIntoView({ block: "center" }); } } }, "＋ Add a question"));
    // actions
    saveBtn = h("button", { type: "button", class: "button", onclick: saveSet });
    presentBtn = h("button", { type: "button", class: "button qp-go", onclick: () => present(0) }, "▶ Present this set");
    statusEl = h("p", { class: "status" });
    root.appendChild(h("div", { class: "qp-foot" }, saveBtn, presentBtn, statusEl));
    setDirty(dirty); check();
  }
  function delSet() {
    if (!confirm(`Delete the set "${draft.name}"?`)) return;
    P.sets = P.sets.filter(s => s.id !== draft.id); P.cur = P.sets[0] ? P.sets[0].id : null;
    draft = P.cur ? clone(P.sets[0]) : null; persist(); setDirty(false); draw();
  }
  // red outlines + block Present when something's missing
  function check() {
    let bad = 0;
    root.querySelectorAll(".qp-q").forEach((el, i) => {
      const q = draft.questions[i]; if (!q) return;
      const p = problems(q); el.classList.toggle("qp-bad", p.length > 0); if (p.length) bad++;
      const m = el.querySelector(".qp-qprob"); if (m) m.textContent = p.length ? "Needs: " + p.join(", ") : "";
    });
    if (!presentBtn) return;
    const none = !draft.questions.length;
    presentBtn.disabled = bad > 0 || none;
    presentBtn.title = none ? "Add a question first" : bad ? `${bad} question${bad === 1 ? "" : "s"} still need${bad === 1 ? "s" : ""} work (outlined in red)` : "";
    say(none ? "Add a question to present." : bad ? `${bad} question${bad === 1 ? " needs" : "s need"} work before you can present (outlined in red).` : dirty ? "Ready to present. Remember to save." : "Ready to present.", bad ? "err" : "");
  }
  function settingsCard() {
    const S = draft.settings, ch = () => { setDirty(true); };
    const seg = (key, opts) => { const w = h("div", { class: "pl-seg" }); opts.forEach(([v, l]) => w.appendChild(h("button", { type: "button", class: "pl-seg-btn", "aria-pressed": S[key] === v ? "true" : "false", onclick: e => { S[key] = v; w.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === e.currentTarget ? "true" : "false")); ch(); } }, l))); return w; };
    const sw = h("div", { class: "qp-themes" }, Object.entries(THEMES).map(([k, [l, c1, c2, light]]) => h("button", { type: "button", class: "qp-theme" + (light ? " qp-theme-light" : ""), title: l, "aria-label": l, "aria-pressed": S.theme === k ? "true" : "false", style: { background: `radial-gradient(ellipse at top, ${c2}, ${c1} 80%)` }, onclick: e => { S.theme = k; sw.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", b === e.currentTarget ? "true" : "false")); ch(); } }, h("span", null, l))));
    return h("details", { class: "card qp-settings", open: draft.questions.length <= 1 ? true : null },
      h("summary", null, h("strong", null, "Set name & settings"), h("span", { class: "qp-sum" }, ` — ${draft.name} · ${S.style === "bars" ? "wide bars" : "squares"} · ${(THEMES[S.theme] || THEMES.teal)[0]}`)),
      h("div", { class: "qp-grid" },
        h("label", { class: "qp-field" }, h("span", null, "Set name"), h("input", { type: "text", value: draft.name, oninput: e => { draft.name = e.target.value; ch(); refreshSetSel(); } })),
        h("div", { class: "qp-field" }, h("span", null, "Answer style"), seg("style", [["squares", "Squares"], ["bars", "Wide bars"]])),
        h("div", { class: "qp-field qp-wide" }, h("span", null, "Background color"), sw),
        h("label", { class: "qp-field" }, h("span", null, "Message when right"), h("input", { type: "text", value: S.right, placeholder: "Correct!", oninput: e => { S.right = e.target.value; ch(); } })),
        h("label", { class: "qp-field" }, h("span", null, "Message when wrong"), h("input", { type: "text", value: S.wrong, placeholder: "Not quite — try again", oninput: e => { S.wrong = e.target.value; ch(); } })),
        h("label", { class: "check-line qp-check" }, h("input", { type: "checkbox", checked: S.confetti ? true : null, onchange: e => { S.confetti = e.target.checked; ch(); } }), " 🎉 Confetti when right")));
  }
  function qCard(q, i) {
    const n = draft.questions.length;
    const move = d => { const j = i + d; if (j < 0 || j >= n) return; const a = draft.questions; [a[i], a[j]] = [a[j], a[i]]; setDirty(true); draw(); };
    const answers = h("div", { class: "qp-answers" }, q.answers.map((a, j) => h("div", { class: "qp-ans" },
      h("button", { type: "button", class: "qp-letter", style: { "--c": LCOL[j] }, "aria-pressed": q.correct.includes(j) ? "true" : "false", title: "Tap to mark as a correct answer", "aria-label": `Answer ${LET[j]} is correct`, onclick: e => {
        q.correct = q.correct.includes(j) ? q.correct.filter(x => x !== j) : q.correct.concat(j).sort((x, y) => x - y);
        e.currentTarget.setAttribute("aria-pressed", q.correct.includes(j) ? "true" : "false"); setDirty(true); check();
      } }, LET[j]),
      h("input", { type: "text", value: a, dir: "auto", placeholder: `Answer ${LET[j]}`, "aria-label": `Answer ${LET[j]}`, oninput: e => { q.answers[j] = e.target.value; setDirty(true); check(); } }),
      q.answers.length > 2 ? h("button", { type: "button", class: "small-btn qp-x", "aria-label": `Remove answer ${LET[j]}`, onclick: () => { q.answers.splice(j, 1); q.correct = q.correct.filter(x => x !== j).map(x => x > j ? x - 1 : x); setDirty(true); draw(); } }, "✕") : null)));
    return h("div", { class: "card qp-q" },
      h("div", { class: "qp-qhead" }, h("strong", null, `Question ${i + 1}`),
        h("span", { class: "qp-qprob" }),
        h("span", { class: "qp-qtools" },
          h("button", { type: "button", class: "small-btn", "aria-label": "Move up", disabled: i === 0 ? true : null, onclick: () => move(-1) }, "↑"),
          h("button", { type: "button", class: "small-btn", "aria-label": "Move down", disabled: i === n - 1 ? true : null, onclick: () => move(1) }, "↓"),
          h("button", { type: "button", class: "small-btn", title: "Present starting here", onclick: () => present(i) }, "▶"),
          h("button", { type: "button", class: "small-btn danger", "aria-label": "Remove question", onclick: () => { if ((q.text || q.answers.some(Boolean)) && !confirm(`Remove question ${i + 1}?`)) return; draft.questions.splice(i, 1); setDirty(true); draw(); } }, "✕"))),
      h("div", { class: "qp-row" },
        h("label", { class: "qp-field qp-grow" }, h("span", null, "Question"), h("textarea", { rows: "2", dir: "auto", placeholder: "Type the question…", oninput: e => { q.text = e.target.value; setDirty(true); check(); } }, q.text)),
        h("label", { class: "qp-field qp-lab" }, h("span", null, "Label (optional)"), h("input", { type: "text", dir: "auto", value: q.label, placeholder: "e.g. Makkos 5a", oninput: e => { q.label = e.target.value; setDirty(true); } }))),
      h("p", { class: "qp-tip" }, "Tap a letter to mark the right answer (you can mark more than one)."),
      answers,
      q.answers.length < 6 ? h("button", { type: "button", class: "small-btn", onclick: () => { q.answers.push(""); setDirty(true); draw(); } }, "＋ Add an answer") : null);
  }
  async function openFile(f) {
    if (!f) return;
    try {
      const sets = fromJSON(JSON.parse(await f.text()));
      if (!sets.length) { alert("That file doesn't have any question sets in it."); return; }
      sets.forEach(s => { s.id = uid(); P.sets.unshift(s); });
      P.cur = sets[0].id; draft = clone(sets[0]); persist(); setDirty(false); draw();
      say(`✓ Opened ${sets.length === 1 ? `"${sets[0].name}"` : sets.length + " sets"} and saved ${sets.length === 1 ? "it" : "them"}.`, "ok");
    } catch (e) { alert("Couldn't open that file — is it a question set (.json)?"); }
  }
  async function openExcel(f) {
    if (!f) return;
    try {
      let rows;
      if (/\.csv$/i.test(f.name)) rows = csvRows((await f.text()).replace(/^﻿/, ""));
      else { const X = await loadXLSX(), wb = X.read(new Uint8Array(await f.arrayBuffer()), { type: "array" }); rows = X.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: false, defval: "" }); }
      const qs = fromRows(rows);
      if (!qs.length) { alert("No questions found. Use one question per row: Question, Answer A, Answer B, …, Correct (and an optional Daf / Label column). The Excel template shows how."); return; }
      const name = f.name.replace(/\.(xlsx|xls|csv)$/i, "");
      draft = fix({ id: uid(), name, questions: qs }); P.cur = draft.id; setDirty(true); draw();
      const bad = qs.filter(q => problems(q).length).length;
      say(`✓ Loaded ${qs.length} question${qs.length === 1 ? "" : "s"} from ${f.name}.${bad ? ` ${bad} need${bad === 1 ? "s" : ""} a look (outlined in red).` : ""} Press Save set to keep it.`, bad ? "err" : "ok");
    } catch (e) { alert(e.message || "Couldn't read that sheet."); }
  }

  /* ================= presenting ================= */
  let ov = null, idx = 0, st = [], set = null, menuOpen = false, labelFilter = "", keyH = null, celebrateT = null;
  function present(from) {
    if (problems && draft.questions.some(q => problems(q).length)) { check(); alert("Some questions still need work (outlined in red)."); return; }
    set = clone(draft); idx = Math.max(0, Math.min(from || 0, set.questions.length - 1));
    st = set.questions.map(() => ({ wrong: [], got: [], done: false, revealed: false }));
    const [, c1, c2, light] = THEMES[set.settings.theme] || THEMES.teal;
    ov = h("div", { class: "qp-show" + (set.settings.style === "bars" ? " qp-bars" : "") + (light ? " qp-light" : ""), role: "dialog", "aria-modal": "true", "aria-label": "Presenting " + set.name, style: { "--bg1": c1, "--bg2": c2 } });
    document.body.appendChild(ov); document.body.classList.add("qp-presenting");
    keyH = e => {
      if (!ov || e.target.closest("input")) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); go(idx + 1); }
      else if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); go(idx - 1); }
      else if (e.key === "Escape") { if (menuOpen) { menuOpen = false; paint(); } else if (!document.fullscreenElement) close(); }
      else if (/^[a-f1-6]$/i.test(e.key)) { const j = /\d/.test(e.key) ? +e.key - 1 : LET.indexOf(e.key.toLowerCase()); if (j < set.questions[idx].answers.length) pick(j); }
    };
    document.addEventListener("keydown", keyH);
    document.addEventListener("fullscreenchange", fsChange);
    paint();
  }
  function close() {
    if (document.fullscreenElement) { try { document.exitFullscreen(); } catch {} }
    document.removeEventListener("keydown", keyH); document.removeEventListener("fullscreenchange", fsChange);
    stopConfetti(); if (ov) ov.remove(); ov = null; menuOpen = false; document.body.classList.remove("qp-presenting");
  }
  function fsChange() { if (ov) ov.classList.toggle("qp-fs", document.fullscreenElement === ov || ov.classList.contains("qp-fs-fake") && !!document.fullscreenElement); }
  function toggleFull() {
    if (!ov) return;
    if (ov.classList.contains("qp-fs")) {
      if (document.fullscreenElement) { try { document.exitFullscreen(); } catch {} }
      ov.classList.remove("qp-fs");
    } else {
      ov.classList.add("qp-fs");
      if (ov.requestFullscreen) ov.requestFullscreen().catch(() => {});
    }
  }
  function go(i) { if (!set || i < 0 || i >= set.questions.length) return; idx = i; menuOpen = false; stopConfetti(); paint(); }
  function resetQ(i) { st[i] = { wrong: [], got: [], done: false, revealed: false }; }
  function pick(j) {
    const q = set.questions[idx], s = st[idx];
    if (s.done || s.revealed || s.wrong.includes(j) || s.got.includes(j)) return;
    if (q.correct.includes(j)) {
      s.got.push(j);
      if (s.got.length >= q.correct.length) { s.done = true; paint(); msg(set.settings.right || "Correct!", "right"); if (set.settings.confetti) confetti(); }
      else { paint(); msg(`Yes! ${q.correct.length - s.got.length} more to find`, "part"); }
    } else {
      s.wrong.push(j); paint();
      const tile = ov.querySelector(`.qp-tile[data-i="${j}"]`); if (tile) { tile.classList.add("qp-pop"); setTimeout(() => tile.classList.remove("qp-pop"), 900); }
      msg(set.settings.wrong || "Not quite — try again", "wrong");
    }
  }
  function msg(t, cls) { const m = ov && ov.querySelector(".qp-msg"); if (!m) return; m.textContent = t; m.className = "qp-msg show " + cls; }
  function paint() {
    if (!ov) return;
    const q = set.questions[idx], s = st[idx], N = set.questions.length, multi = q.correct.length > 1;
    const long = q.answers.some(a => a.length > 34);
    const showAns = s.done || s.revealed;
    ov.innerHTML = "";
    const tiles = h("div", { class: "qp-tiles" + (long ? " qp-long" : "") + (q.answers.length > 4 && !long ? " qp-many" : ""), style: { "--n": Math.min(q.answers.length, long ? 2 : 4) } },
      q.answers.map((a, j) => {
        const right = q.correct.includes(j), wrong = s.wrong.includes(j), got = s.got.includes(j);
        const cls = ["qp-tile", wrong ? "qp-wrong" : "", got ? "qp-got" : "", showAns && right ? "qp-right" : "", showAns && !right ? "qp-fade" : ""].filter(Boolean).join(" ");
        return h("button", { type: "button", class: cls, "data-i": j, style: { "--c": LCOL[j] }, disabled: wrong || showAns || got ? true : null, "aria-label": `${LET[j]}: ${a}`, onclick: () => pick(j) },
          h("span", { class: "qp-tl" }, LET[j]), h("span", { class: "qp-tt", dir: "auto" }, a),
          wrong ? h("span", { class: "qp-mark", "aria-hidden": "true" }, "✗") : null,
          (showAns && right) || got ? h("span", { class: "qp-mark", "aria-hidden": "true" }, "✓") : null);
      }));
    const stage = h("div", { class: "qp-stage" },
      h("div", { class: "qp-top" }, h("span", { class: "qp-num" }, idx + 1), q.label ? h("span", { class: "qp-pill", dir: "auto" }, q.label) : null,
        multi ? h("span", { class: "qp-pill qp-multi" }, `Choose ${q.correct.length} answers`) : null),
      h("div", { class: "qp-text", dir: "auto" }, q.text),
      tiles,
      h("div", { class: "qp-msg", "aria-live": "polite" }));
    const revBtn = (cls) => h("button", { type: "button", class: cls, onclick: () => {
      if (s.done || s.revealed || s.wrong.length || s.got.length) { resetQ(idx); paint(); }
      else { s.revealed = true; paint(); msg("The answer: " + q.correct.map(i => LET[i]).join(", "), "part"); }
    } }, s.done || s.revealed || s.wrong.length || s.got.length ? "↺ Try again" : "👁 Reveal answer");
    const bar = h("div", { class: "qp-nav" },
      h("button", { type: "button", class: "qp-nbtn", disabled: idx === 0 ? true : null, onclick: () => go(idx - 1) }, "‹ Back"),
      revBtn("qp-nbtn qp-rev"),
      h("button", { type: "button", class: "qp-nbtn qp-count", "aria-expanded": menuOpen ? "true" : "false", onclick: () => { menuOpen = !menuOpen; paint(); } }, `${idx + 1} of ${N}`),
      h("button", { type: "button", class: "qp-nbtn", disabled: idx === N - 1 ? true : null, onclick: () => go(idx + 1) }, "Next ›"),
      h("span", { class: "qp-gap" }),
      h("button", { type: "button", class: "qp-nbtn qp-ico", title: "Full screen", "aria-label": "Full screen", onclick: toggleFull }, "⛶"),
      h("button", { type: "button", class: "qp-nbtn qp-ico", title: "Stop presenting", "aria-label": "Stop presenting", onclick: close }, "✕"));
    const floatBar = h("div", { class: "qp-float" },
      h("button", { type: "button", "aria-label": "Back", disabled: idx === 0 ? true : null, onclick: () => go(idx - 1) }, "‹"),
      revBtn("qp-frev"),
      h("span", { class: "qp-fcount" }, `${idx + 1}/${N}`),
      h("button", { type: "button", "aria-label": "Next", disabled: idx === N - 1 ? true : null, onclick: () => go(idx + 1) }, "›"),
      h("button", { type: "button", "aria-label": "Exit full screen", title: "Exit full screen", onclick: toggleFull }, "⤡"));
    ov.append(stage, bar, floatBar);
    if (menuOpen) ov.appendChild(menu());
  }
  function menu() {
    const labels = [...new Set(set.questions.map(q => q.label).filter(Boolean))];
    const goIn = h("input", { type: "number", min: "1", max: String(set.questions.length), placeholder: "#", "aria-label": "Go to question number", inputmode: "numeric" });
    const goNow = () => { const n = parseInt(goIn.value, 10); if (n >= 1 && n <= set.questions.length) go(n - 1); };
    goIn.addEventListener("keydown", e => { if (e.key === "Enter") goNow(); });
    const chips = h("div", { class: "qp-chips" }, set.questions.map((q, i) => {
      if (labelFilter && q.label !== labelFilter) return null;
      const s = st[i], cls = ["qp-chip", i === idx ? "now" : "", s.done ? "done" : s.revealed ? "seen" : s.wrong.length ? "tried" : ""].filter(Boolean).join(" ");
      return h("button", { type: "button", class: cls, title: q.label || "", onclick: () => go(i) }, i + 1);
    }));
    return h("div", { class: "qp-menu" },
      h("div", { class: "qp-menu-head" }, h("strong", null, "Questions"),
        labels.length ? h("select", { "aria-label": "Show label", onchange: e => { labelFilter = e.target.value; paint(); } }, h("option", { value: "" }, "All labels"), labels.map(l => h("option", { value: l, selected: l === labelFilter ? true : null }, l))) : null,
        h("span", { class: "qp-goto" }, "Go to ", goIn, h("button", { type: "button", onclick: goNow }, "Go")),
        h("button", { type: "button", onclick: () => { st = set.questions.map(() => ({ wrong: [], got: [], done: false, revealed: false })); paint(); } }, "Clear answer marks"),
        h("button", { type: "button", "aria-label": "Close", onclick: () => { menuOpen = false; paint(); } }, "✕")),
      chips,
      h("p", { class: "qp-legend" }, h("i", { class: "done" }), "answered ", h("i", { class: "seen" }), "revealed ", h("i", { class: "tried" }), "tried"));
  }
  // full-screen confetti shower (~3.5 s)
  let conf = null;
  function stopConfetti() { if (conf) { cancelAnimationFrame(conf.raf); conf.cv.remove(); conf = null; } }
  function confetti() {
    stopConfetti();
    if (matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const cv = h("canvas", { class: "qp-confetti", "aria-hidden": "true" }), ctx = cv.getContext("2d"), dpr = window.devicePixelRatio || 1;
    (ov || document.body).appendChild(cv);
    const W = cv.width = innerWidth * dpr, H = cv.height = innerHeight * dpr;
    const cols = ["#f5c542", "#ff5d73", "#4ade80", "#60a5fa", "#c084fc", "#fb923c", "#ffffff"];
    const ps = Array.from({ length: 260 }, () => ({ x: Math.random() * W, y: -Math.random() * H * 0.7, vx: (Math.random() - .5) * 3 * dpr, vy: (2 + Math.random() * 4) * dpr, w: (6 + Math.random() * 8) * dpr, h: (4 + Math.random() * 6) * dpr, r: Math.random() * 6, vr: (Math.random() - .5) * .3, c: cols[Math.floor(Math.random() * cols.length)] }));
    const t0 = performance.now();
    conf = { cv, raf: 0 };
    const step = t => {
      const el = t - t0; ctx.clearRect(0, 0, W, H);
      ctx.globalAlpha = el > 2800 ? Math.max(0, 1 - (el - 2800) / 700) : 1;
      ps.forEach(p => { p.x += p.vx + Math.sin((t + p.y) / 300) * dpr * .6; p.y += p.vy; p.vy += .04 * dpr; p.r += p.vr; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = p.c; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore(); });
      if (el < 3500 && conf) conf.raf = requestAnimationFrame(step); else stopConfetti();
    };
    conf.raf = requestAnimationFrame(step);
  }

  window.QuizPresenter = { open, _t: { parseCorrect, fromRows, fromJSON, csvRows, problems, get: () => ({ P, draft, dirty }) } };
})();
