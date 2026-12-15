// Injected into a scratch copy of the guide. Clicks through everything on the page and
// leaves a JSON report in <pre id="selftest"> for the runner to read from the dumped DOM.
window.addEventListener("load", function () {
  var out = {};
  var KEY = "cmpe249-final-guide-v2";
  function all(sel, scope) { return Array.from((scope || document).querySelectorAll(sel)); }
  function shown(n) { return getComputedStyle(n).display !== "none"; }
  function storeNow() { try { return JSON.parse(localStorage.getItem(KEY) || "{}"); } catch (e) { return {}; } }
  try {
    window.confirm = function () { return true; };
    var page = document.body.dataset.page || "";
    var exam = document.body.hasAttribute("data-exam") && /[?&]exam\b/.test(location.search);
    var qs = all(".q").filter(function (q) { return !q.closest("#missed-list"); });
    out.page = page; out.exam = exam; out.questions = qs.length;
    out.idsStamped = qs.every(function (q) { return q.dataset.id && q.id === "q-" + q.dataset.id; });
    out.layersOpenBefore = all("details.layer[open]").length;
    out.expect = {
      layers: all("details.layer").length, steppers: all(".stepper").length, compare: all(".compare").length,
      order: all(".drill.order").length, sortRows: all(".drill.sort .row").length, canvases: all("canvas").length
    };

    // Another tab saving a result while this page is open must not be lost (merge on save).
    if (page) {
      var s0 = storeNow(); s0.q = s0.q || {}; s0.q["othertab-" + page + "#x"] = { ok: 1 };
      localStorage.setItem(KEY, JSON.stringify(s0));
    }

    // Scenario "st=one": answer exactly one question (a saved miss if there is one), and in exam
    // mode submit with the rest blank. Every other saved result must stay as it was.
    if (/[?&]st=one\b/.test(location.search)) {
      var before = storeNow().q || {};
      var target = qs.find(function (q) { var r = before[page + "#" + q.dataset.id]; return q.dataset.correct && r && !r.ok; }) || qs.find(function (q) { return q.dataset.correct; });
      target.querySelector('[data-opt="' + target.dataset.correct + '"]').click();
      if (exam) all(".exam-bar button")[0].click();
      var after = storeNow().q || {};
      var changed = Object.keys(before).filter(function (k2) { return JSON.stringify(before[k2]) !== JSON.stringify(after[k2]); });
      out.one = {
        exam: exam, hash: location.hash, targetId: target.dataset.id,
        targetNowOk: !!(after[page + "#" + target.dataset.id] || {}).ok,
        othersChanged: changed.filter(function (k2) { return k2 !== page + "#" + target.dataset.id; }).length,
        okBefore: Object.keys(before).filter(function (k2) { return before[k2].ok; }).length,
        okAfter: Object.keys(after).filter(function (k2) { return after[k2].ok; }).length,
        blanksMarkedThisVisit: all(".q .fb").filter(function (f) { return /Left blank/.test(f.textContent); }).length
      };
      out.jsError = document.documentElement.getAttribute("data-js-error");
      var pre1 = document.createElement("pre"); pre1.id = "selftest"; pre1.textContent = JSON.stringify(out); document.body.appendChild(pre1);
      return;
    }
    function doWritten(q, k) {
      all("button", q).find(function (b) { return /Reveal/.test(b.textContent); }).click();
      all(".rubric input", q).forEach(function (c, i) { if (k % 2 === 0 || i === 0) c.checked = true; });
      all("button", q).find(function (b) { return /Save/.test(b.textContent); }).click();
    }
    var k = 0;
    qs.forEach(function (q) {
      if (q.classList.contains("written")) {
        all("textarea", q).forEach(function (t) { t.value = "this is my recalled answer text"; t.dispatchEvent(new Event("input", { bubbles: true })); });
        if (!exam) doWritten(q, k++);
      } else if (q.dataset.correct) {
        var corr = q.dataset.correct, opts = all("[data-opt]", q);
        (q === qs[0] ? opts.find(function (o) { return o.dataset.opt !== corr; }) : opts.find(function (o) { return o.dataset.opt === corr; })).click();
      }
    });
    if (exam) {
      out.examBeforeSubmit = {
        done: all(".q.done").length,
        feedbackShown: all(".q .fb").filter(function (f) { return f.textContent.trim(); }).length,
        explainShown: all(".q .explain").filter(shown).length,
        rubricShown: all(".q .rubric").filter(shown).length,
        revealButtonsShown: all(".q.written button").filter(function (b) { return /Reveal/.test(b.textContent) && shown(b); }).length,
        marked: all(".q .right, .q .wrong").length,
        picked: all(".q .picked").length,
        saved: Object.keys(storeNow().q || {}).filter(function (x) { return x.indexOf(page + "#") === 0; }).length,
        left: (document.querySelector(".exam-bar .prog") || {}).textContent,
        modeNote: !!(document.querySelector("[data-mode-note] a") || {}).href
      };
      all(".exam-bar button")[0].click();
      qs.filter(function (q) { return q.classList.contains("written"); }).forEach(function (q) { doWritten(q, k++); });
      out.examAfterSubmit = { done: all(".q.done").length, marked: all(".q .right, .q .wrong").length };
    }
    out.score = (document.querySelector(".score") || {}).textContent;
    out.layersOpenAfter = all("details.layer[open]").length;

    out.steppers = 0;
    all(".stepper").forEach(function (st) {
      var steps = all(".step", st), next = all(".nav button", st)[1];
      for (var i = 0; i < steps.length + 1; i++) next.click();
      var vis = steps.filter(function (s) { return !s.hidden; });
      if (vis.length === 1 && vis[0] === steps[steps.length - 1]) out.steppers++;
    });
    out.svgOn = all(".stepper svg [data-s].on").length;
    out.compare = 0; out.compareKeyboard = 0;
    all(".compare").forEach(function (c) {
      var sels = all("select", c);
      if (sels.length) { sels[0].selectedIndex = sels[0].options.length - 1; sels[0].dispatchEvent(new Event("change")); }
      var cb = c.querySelector("input[type=checkbox]"); cb.checked = true; cb.dispatchEvent(new Event("change"));
      var hid = all("td.hid", c);
      var focusable = hid.every(function (td) { return td.tabIndex === 0 && td.getAttribute("role") === "button"; });
      hid[0].dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      if (focusable && all("td.hid", c).length === hid.length - 1) out.compareKeyboard++;
      hid[1].click();
      if (all("td.hid", c).length === hid.length - 2) out.compare++;
    });
    out.order = 0;
    all(".drill.order").forEach(function (d) {
      d.dataset.answer.split("|").forEach(function (a) { all(".pool button", d).find(function (b) { return b.textContent === a; }).click(); });
      all("button", d).find(function (b) { return b.textContent === "Check"; }).click();
      if (d.querySelector(".fb").textContent === "Correct order.") out.order++;
    });
    out.sort = 0;
    all(".drill.sort .row").forEach(function (r) { r.querySelector("button").click(); if (r.classList.contains("done")) out.sort++; });
    out.seg = 0;
    all(".seg button").forEach(function (b) { b.click(); out.seg++; });
    all("input[type=range]").forEach(function (r) {
      r.value = r.max; r.dispatchEvent(new Event("input")); r.value = r.min; r.dispatchEvent(new Event("input"));
    });
    all(".demo .ctl button").forEach(function (b) { b.click(); });
    out.reads = all(".demo .read").map(function (r) { return r.textContent.slice(0, 60); });
    out.emptyReads = all(".demo .read").filter(function (r) { return !r.textContent.trim(); }).length;

    var st = storeNow(), keys = Object.keys(st.q || {});
    out.store = {
      mine: keys.filter(function (x) { return page && x.indexOf(page + "#") === 0; }).length,
      total: keys.filter(function (x) { return x.indexOf("othertab-") !== 0; }).length,
      missed: keys.filter(function (x) { return !st.q[x].ok; }).length,
      otherTabKept: page ? !!st.q["othertab-" + page + "#x"] : null,
      keysUseIds: keys.filter(function (x) { return page && x.indexOf(page + "#") === 0; }).every(function (x) { return /#[0-9a-f]{7}\d*$/.test(x); })
    };
    out.prog = all("[data-prog],[data-prog-all]").map(function (n) { return (n.dataset.prog || n.dataset.progAll + "*") + ": " + n.textContent + (n.classList.contains("done") ? " [green]" : ""); });

    var cards = all("#missed-list .q");
    if (document.getElementById("missed-list")) {
      out.missed = {
        cards: cards.length,
        examLinksUsePractice: all("#missed-list .where a").filter(function (a) { return /quiz\.html/.test(a.getAttribute("href")); })
          .every(function (a) { return /quiz\.html\?practice#q-/.test(a.getAttribute("href")); }),
        explainHiddenFirst: cards.every(function (c) { return !shown(c.querySelector(".explain")); }),
        links: [], anchors: all("#missed-list .where a").map(function (a) { return a.getAttribute("href"); })
      };
      cards.forEach(function (c) { c.querySelector("button").click(); });
      out.missed.explainShownAfter = cards.every(function (c) { return shown(c.querySelector(".explain")); });
      out.missed.links = all("#missed-list .explain a").map(function (a) { return a.getAttribute("href"); });
    }
    out.warn = !!document.querySelector(".warn");
    out.canvases = all("canvas").map(function (c) { return c.width + "x" + c.height; });
  } catch (e) { out.exception = String((e && e.stack) || e); }
  out.jsError = document.documentElement.getAttribute("data-js-error");
  var pre = document.createElement("pre"); pre.id = "selftest"; pre.textContent = JSON.stringify(out); document.body.appendChild(pre);
});
