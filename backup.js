/* ============================================================
   BACK UP EVERYTHING / RESTORE
   One file with all your Teacher Area records (class list, grades,
   calls, attendance, seating, student info, support, raffle, prizes…).
   Used in Settings on the website and in the offline copy, so work
   can move between them. The file stays on your computer.
   ============================================================ */
(function () {
  const KEYS = ["classroom_students_v1", "classroom_raffle_v1", "teacher_prizes_v1", "teacher_phone_log_v1", "teacher_gradebook_v1",
    "teacher_student_info_v1", "teacher_support_v1", "teacher_behavior_v1", "teacher_attendance_v1", "teacher_seating_v1", "teacher_birthdays_v1",
    "teacher_home_v1", "teacher_sections_v1", "teacher_timer_v1", "teacher_reports_v1", "teacher_bubbles_v1", "teacher_presenter_v1", "teacher_lessons_v1"];
  const NAMES = { classroom_students_v1: "Class list", classroom_raffle_v1: "Raffle", teacher_prizes_v1: "Prize boxes", teacher_phone_log_v1: "Phone log",
    teacher_gradebook_v1: "Gradebook", teacher_student_info_v1: "Student info", teacher_support_v1: "Student support", teacher_behavior_v1: "Behavior & notes", teacher_attendance_v1: "Attendance",
    teacher_seating_v1: "Seating charts", teacher_lessons_v1: "Lesson plans & tasks", teacher_birthdays_v1: "Birthdays", teacher_home_v1: "Home page choices", teacher_sections_v1: "Section choices", teacher_timer_v1: "Timer", teacher_reports_v1: "Report settings & comments", teacher_bubbles_v1: "Bubble sheets & marks", teacher_presenter_v1: "Quiz Presenter question sets" };
  const h = (tag, attrs, ...kids) => { const e = document.createElement(tag); if (attrs) Object.entries(attrs).forEach(([k, v]) => { if (v == null || v === false) return; if (k === "class") e.className = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? "" : v); }); kids.flat().forEach(k => { if (k != null && k !== false) e.appendChild(typeof k === "string" ? document.createTextNode(k) : k); }); return e; };

  function pack(title) {
    const data = {}; KEYS.forEach(k => { const v = localStorage.getItem(k); if (v != null) data[k] = v; });
    const o = { kind: "teacher-area-backup", saved: new Date().toISOString(), from: window.OFFLINE_COPY ? "offline" : "website", data };
    if (title) { o.archive = true; o.title = title; }
    return { text: JSON.stringify(o, null, 1), count: Object.keys(data).length };
  }
  function saveFile(text, name) {
    const blob = new Blob([text], { type: "application/json" });
    const a = h("a", { href: URL.createObjectURL(blob), download: name }); document.body.appendChild(a); a.click(); a.remove();
  }
  function download() {
    const p = pack(); saveFile(p.text, `Teacher Area backup ${new Date().toISOString().slice(0, 10)}.json`); return p.count;
  }
  async function restore(file, msg) { return restoreText(await file.text(), msg); }
  function restoreText(text, msg) {
    let b; try { b = JSON.parse(text); } catch { b = null; }
    if (!b || b.kind !== "teacher-area-backup" || !b.data) { msg.className = "status err"; msg.textContent = "That isn't a Teacher Area backup file."; return; }
    const keys = Object.keys(b.data).filter(k => KEYS.includes(k));
    const when = new Date(b.saved).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
    if (!confirm(`Restore the backup from ${when}?\n\nThis replaces on this ${window.OFFLINE_COPY ? "computer's offline copy" : "device"}:\n• ${keys.map(k => NAMES[k]).join("\n• ")}`)) return;
    keys.forEach(k => localStorage.setItem(k, b.data[k]));
    msg.className = "status ok"; msg.textContent = `✓ Restored ${keys.length} item${keys.length === 1 ? "" : "s"}. Reloading…`;
    setTimeout(() => location.reload(), 900);
  }
  function card() {
    const msg = h("p", { class: "status" });
    const file = h("input", { type: "file", accept: ".json,application/json", class: "hidden", onchange: e => { const f = e.target.files[0]; e.target.value = ""; if (f) restore(f, msg); } });
    return h("div", { class: "card", id: "backup-card" },
      h("h2", { class: "section-title" }, "Back Up Everything"),
      h("p", { class: "help" }, "All your records in one file. Has student information — keep it private."),
      h("div", { class: "actions" },
        h("button", { type: "button", class: "button", onclick: () => { const n = download(); msg.className = "status ok"; msg.textContent = `✓ Downloaded a backup of ${n} item${n === 1 ? "" : "s"}.`; } }, "Download a backup"),
        h("button", { type: "button", class: "button secondary", onclick: () => file.click() }, "Restore from a backup…"), file),
      msg);
  }
  /* ---------- end of the year: archive the whole class, or erase it ---------- */
  // everything that holds student information (Erase removes these; settings like home-page choices, the timer and quiz sets stay)
  const ERASE = ["classroom_students_v1", "classroom_raffle_v1", "teacher_attendance_v1", "teacher_behavior_v1", "teacher_birthdays_v1", "teacher_bubbles_v1",
    "teacher_gradebook_v1", "teacher_master_v1", "teacher_phone_log_v1", "teacher_profile_last", "teacher_reports_v1", "teacher_seating_v1", "teacher_student_info_v1",
    "teacher_support_last", "teacher_support_v1", "teacher_sync_conflicts", "teacher_sync_undo", "teacher_undo_v1", "teacher_undo_flash"];
  const classCount = () => { try { const s = JSON.parse(localStorage.getItem("classroom_students_v1") || "null"); return s && Array.isArray(s.names) ? s.names.length : 0; } catch { return 0; } };
  const yearName = () => { const d = new Date(), y = d.getMonth() >= 6 ? d.getFullYear() : d.getFullYear() - 1; return `Class of ${y}-${y + 1}`; };
  const fmt = t => new Date(t).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
  function archiveCard() {
    const msg = h("p", { class: "status" }), list = h("div", { class: "arc-list" });
    const title = h("input", { type: "text", class: "arc-title", value: yearName(), "aria-label": "Archive name" });
    const Sync = () => window.TeacherSync && TeacherSync.archives;
    const say = (t, ok) => { msg.className = "status " + (ok ? "ok" : "err"); msg.textContent = t; };
    const name = () => title.value.replace(/[\\/:*?"<>|]+/g, " ").trim() || "Class archive";
    async function drawList() {
      list.innerHTML = "";
      if (!Sync() || window.OFFLINE_COPY) return;
      if (!Sync().available()) { list.appendChild(h("p", { class: "help" }, "Turn on Sync to keep archives on the site too.")); return; }
      list.appendChild(h("p", { class: "help" }, "Loading…"));
      let items; try { items = await Sync().list(); } catch (e) { list.innerHTML = ""; list.appendChild(h("p", { class: "status err" }, e.message || "Couldn't reach the site.")); return; }
      list.innerHTML = "";
      list.appendChild(h("h3", { class: "arc-h" }, "Archives on the site"));
      if (!items.length) { list.appendChild(h("p", { class: "help" }, "None yet.")); return; }
      list.appendChild(h("ul", { class: "arc-items" }, items.map(it => h("li", null,
        h("div", null, h("strong", null, it.title), h("small", null, " · saved " + fmt(it.updated))),
        h("div", { class: "arc-btns" },
          dropMenu("Options", [
            ["Download", async () => { say("Loading…", true); try { saveFile(await Sync().load(it.id), it.title + ".json"); say("Downloaded “" + it.title + "”.", true); } catch (er) { say(er.message, false); } }],
            ["Bring back", async () => { say("Loading…", true); try { msg.textContent = ""; restoreText(await Sync().load(it.id), msg); } catch (er) { say(er.message, false); } }],
            ["Delete", async () => { if (!confirm(`Delete “${it.title}” from the site? This can't be undone.`)) return; try { await Sync().remove(it.id); say("Archive deleted.", true); drawList(); } catch (er) { say(er.message, false); } }, "danger"]
          ], { right: true }))))));
    }
    const onSite = window.OFFLINE_COPY ? null : h("button", { type: "button", class: "button secondary", onclick: async e => {
      if (!Sync() || !Sync().available()) { say("Turn on Sync first.", false); return; }
      const b = e.currentTarget; b.disabled = true; say("Saving the archive on the site…", true);
      try { await Sync().save(name(), pack(name()).text); say(`Saved “${name()}” on the site.`, true); drawList(); } catch (er) { say(er.message || "Couldn't save it on the site.", false); }
      b.disabled = false; } }, "Save archive on the site");
    const card = h("div", { class: "card", id: "archive-card" },
      h("h2", { class: "section-title" }, "End of the Year: Archive or Erase the Class"),
      h("p", { class: "help" }, "Saves the whole class in one file. Has student information — keep it private."),
      h("label", { class: "arc-name" }, "Archive name ", title),
      h("div", { class: "actions" },
        h("button", { type: "button", class: "button", onclick: () => { const p = pack(name()); saveFile(p.text, name() + ".json"); say(`Downloaded “${name()}.json”.`, true); } }, "Download archive file"),
        onSite),
      h("div", { class: "arc-erase" },
        h("h3", { class: "arc-h" }, "Start a new year"),
        h("p", { class: "help" }, "Clears all student data" + (window.OFFLINE_COPY ? "" : " (on synced devices too)") + ". Settings stay."),
        h("div", { class: "actions" },
          h("button", { type: "button", class: "button", onclick: async e => {
            const n = classCount();
            if (!confirm(`Start a new year?\n\nThe class${n ? ` (${n} students)` : ""} is saved as “${name()}”${Sync() && Sync().available() && !window.OFFLINE_COPY ? " (downloaded and on the site)" : ""}, then all class data is cleared.`)) return;
            const b = e.currentTarget; b.disabled = true;
            const p = pack(name()); saveFile(p.text, name() + ".json");
            if (Sync() && Sync().available() && !window.OFFLINE_COPY) {
              say("Saving the archive on the site…", true);
              try { await Sync().save(name(), p.text); } catch (er) { b.disabled = false; say("The file was downloaded, but saving on the site didn't work (" + (er.message || "no connection") + "). Nothing was cleared.", false); return; }
            }
            b.disabled = false;
            erase(`“${name()}” was ${Sync() && Sync().available() && !window.OFFLINE_COPY ? "downloaded and saved on the site" : "downloaded"}.\n\nNow clear all class data?`);
          } }, "Archive and start a new year"),
          h("button", { type: "button", class: "button danger", onclick: () => {
            const n = classCount();
            erase(`Erase the whole class${n ? ` (${n} students)` : ""} and ALL their data? No archive will be saved.`);
          } }, "Erase without archiving…"))),
      msg, list);
    function erase(question) {
      if (!confirm(question)) { say("Nothing was erased.", false); return; }
      const typed = prompt("To clear everything, type ERASE");
      if (!typed || typed.trim().toUpperCase() !== "ERASE") { say("Nothing was erased.", false); return; }
      ERASE.forEach(k => { try { localStorage.removeItem(k); } catch {} });
      say("Class cleared. Reloading…", true);
      if (window.TeacherSync && TeacherSync.status() === "on") TeacherSync.syncNow({ noReload: true }).finally(() => setTimeout(() => location.reload(), 600));
      else setTimeout(() => location.reload(), 900);
    }
    setTimeout(drawList, 0);
    return card;
  }
  window.TeacherBackup = { card: () => h("div", null, card(), archiveCard()), download, KEYS };
})();
