// Shared script for the CMPE 249 final study guide.
// Plain classic script, no dependencies: works from file://, from a zip, or from a web host.
//
// Page setup: <body data-page="m2-1" data-path="m2/1-time-of-flight.html" data-root="../">
//   data-exam on <body> marks a quiz or mock-exam page. It opens in instant feedback: a true/false
//   or multiple-choice answer is marked on the first pick and its explanation is shown.
//   data-timer="120" (with data-exam) adds a 120-minute countdown the reader starts by hand.
//   Adding ?exam to the address turns such a page into an exam: nothing is marked until
//   "Submit and grade".
//   Adding ?all to any address opens every layer at once (handy for printing).
//
// After adding or removing questions run:  python3 -I _tools/stamp.py
//   It gives every .q a permanent data-id and rewrites assets/manifest.js, which the home and
//   hub pages load (before this file) to know how many questions each page has.
//
// Components (all optional on a page):
//   .q[data-correct]            true/false (inside .opts.tf) or multiple choice
//   .q.written                  short answer with .part blocks, each with a textarea and ul.rubric
//   details.layer               depth layers; the next one opens when this one's checks are answered
//   .stepper > .step[data-label]   step-through pipeline; svg [data-s="2"] parts light up on step 2
//   .compare > script[type=application/json]   {"axes":[...],"items":{"name":[...]}}
//   .drill.order[data-answer="a|b|c"]          put chips in order
//   .drill.sort[data-bins="X|Y"] > span[data-bin][data-why]   sort items into bins
//   [data-prog="m2-1"], [data-prog-all="m2-"]  progress readouts (need manifest.js)
//   [data-mode-note]                           filled with the exam/practice switch
//   #missed-list                               review page
(function () {
  "use strict";

  window.addEventListener("error", function (e) {
    document.documentElement.setAttribute("data-js-error", (e.message || "error") + " @" + (e.lineno || 0));
  });

  var body = document.body;
  var page = body.dataset.page || "";
  var path = body.dataset.path || "";
  var root = body.dataset.root || "";

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined) n.textContent = text;
    return n;
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }
  function list(sel, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(sel)); }

  // ---------- saved results ----------
  // One localStorage entry holds every result. It is re-read before each write, so two open
  // tabs add to each other's results instead of overwriting them.
  var KEY = "cmpe249-final-guide-v2";
  var storageOK = true;
  function readStore() {
    var raw = null, s = {};
    try { raw = localStorage.getItem(KEY); } catch (e) { storageOK = false; }
    if (raw) { try { s = JSON.parse(raw) || {}; } catch (e) { s = {}; } }
    s.q = s.q || {};
    return s;
  }
  var store = readStore();
  function warnStorage() {
    if (document.querySelector(".warn")) return;
    var w = el("p", "warn", "Scores cannot be saved in this browser (private window, or storage is blocked). " +
      "You can still study, but progress will not carry between pages.");
    var main = document.querySelector("main");
    if (main) main.insertBefore(w, main.firstChild);
  }
  function put(id, rec) {
    var latest = readStore();
    latest.q[id] = rec;
    store = latest;
    try { localStorage.setItem(KEY, JSON.stringify(latest)); } catch (e) { storageOK = false; }
    if (!storageOK) warnStorage();
  }
  if (!storageOK) warnStorage();

  // Explanations are copied to the review page, which lives in another folder, so their
  // relative links are rewritten to start from the guide's root.
  function rebase(html) {
    var box = el("div");
    box.innerHTML = html;
    var dir = path.replace(/[^\/]*$/, "");
    list("a[href]", box).forEach(function (a) {
      var h = a.getAttribute("href");
      if (/^(#|[a-z][a-z0-9+.-]*:|\/)/i.test(h)) return;
      var out = [];
      (dir + h).split("/").forEach(function (seg) {
        if (seg === "..") out.pop(); else if (seg !== "." && seg !== "") out.push(seg);
      });
      a.setAttribute("href", out.join("/"));
      a.setAttribute("data-rr", "");
    });
    return box.innerHTML;
  }

  // ---------- helpers for page demos ----------
  var FG = (window.FG = {});
  FG.css = function (name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); };
  // Keeps a canvas sharp on any screen and redraws on resize or theme change.
  // draw(ctx, widthPx, heightPx) is called in CSS pixels. aspect is height/width, or a function returning it.
  // Returns a function that forces a redraw.
  FG.canvas = function (cv, draw, aspect) {
    function fit() {
      var w = cv.clientWidth || 600;
      var h = Math.round(w * (typeof aspect === "function" ? aspect(w) : aspect));
      var dpr = window.devicePixelRatio || 1;
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
      cv.style.height = h + "px";
      var ctx = cv.getContext("2d");
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      draw(ctx, w, h);
    }
    window.addEventListener("resize", fit);
    if (window.matchMedia) {
      var mq = window.matchMedia("(prefers-color-scheme: dark)");
      if (mq.addEventListener) mq.addEventListener("change", fit);
    }
    // A canvas inside a closed <details> has no width yet; redraw when it opens.
    var d = cv.closest("details");
    while (d) { d.addEventListener("toggle", fit); d = d.parentElement && d.parentElement.closest("details"); }
    fit();
    return fit;
  };
  // Blend two "#rrggbb" colours: t = 0 gives a, t = 1 gives b.
  FG.mix = function (a, b, t) {
    function rgb(c) {
      c = c.replace("#", "");
      if (c.length === 3) c = c[0] + c[0] + c[1] + c[1] + c[2] + c[2];
      return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)];
    }
    var x = rgb(a), y = rgb(b);
    return "rgb(" + [0, 1, 2].map(function (i) { return Math.round(x[i] + (y[i] - x[i]) * t); }).join(",") + ")";
  };
  // Turns a row of buttons into a one-of-many switch. onPick(value) fires on change and once at start.
  FG.seg = function (box, onPick) {
    var btns = list("button", box);
    function pick(b) {
      btns.forEach(function (x) { x.classList.toggle("on", x === b); });
      onPick(b.dataset.v);
    }
    btns.forEach(function (b) { b.addEventListener("click", function () { pick(b); }); });
    pick(box.querySelector("button.on") || btns[0]);
  };

  // ---------- questions ----------
  var qs = list(".q");
  var firstTry = new Map();
  // Quiz and mock pages teach as you go by default; ?exam holds all marking until submission.
  var examPage = body.hasAttribute("data-exam");
  var exam = examPage && /[?&]exam\b/.test(location.search);
  var submitted = false;
  var graders = [];
  var updateLeft = function () {};

  function updateScore() {
    var right = 0;
    firstTry.forEach(function (ok) { if (ok) right++; });
    var left = qs.length - firstTry.size;
    var text = exam && !submitted
      ? "Exam mode: " + qs.length + " questions. Nothing is marked until you submit."
      : "This visit: " + right + " / " + qs.length + " right" + (left ? "  (" + left + " left)" : "");
    list(".score").forEach(function (s) { s.textContent = text; });
  }

  // noSave: count the question for this visit's score but leave its saved result untouched.
  // Used for questions left blank in exam mode: a blank says nothing about what you know, and
  // it must never overwrite an earlier right answer.
  function record(q, ok, miss, noSave) {
    if (firstTry.has(q)) return;
    firstTry.set(q, ok);
    if (page && !noSave) {
      var id = page + "#" + (q.dataset.id || "i" + qs.indexOf(q));
      put(id, ok ? { ok: 1 } : {
        ok: 0, path: path, title: document.title, n: qs.indexOf(q) + 1, a: q.id,
        x: body.hasAttribute("data-exam") ? 1 : 0,
        prompt: miss.prompt, explain: rebase(miss.explain), o: miss.opts || undefined
      });
    }
    updateScore();
    unlockNext(q);
  }

  function unlockNext(q) {
    var layer = q.closest("details.layer");
    if (!layer) return;
    var mine = qs.filter(function (x) { return x.closest("details.layer") === layer; });
    if (!mine.every(function (x) { return firstTry.has(x); })) return;
    var nx = layer.nextElementSibling;
    while (nx && !(nx.matches && nx.matches("details.layer"))) nx = nx.nextElementSibling;
    if (nx && !nx.open) {
      nx.open = true;
      mine[mine.length - 1].after(el("p", "fb ok", "Checks done. The next layer is open below."));
    }
  }

  if (/[?&]all\b/.test(location.search)) list("details.layer").forEach(function (d) { d.open = true; });
  list("details.layer:not([open]) > summary").forEach(function (s) {
    s.appendChild(el("span", "hint", "answer the checks above to unlock, or tap to open"));
  });

  qs.forEach(function (q, i) {
    q.id = "q-" + (q.dataset.id || "i" + i);
    var prompt = q.querySelector(".prompt");
    var promptText = prompt ? prompt.textContent.trim() : "";
    if (prompt) prompt.insertAdjacentHTML("afterbegin", '<span class="n">Q' + (i + 1) + "</span>");
    var fb = q.querySelector(".fb");
    if (!fb) { fb = el("p", "fb"); (q.querySelector(".explain") || q.lastElementChild).before(fb); }
    var explain = q.querySelector(".explain");

    if (q.classList.contains("written")) {
      var parts = list(".part", q);
      var tas = list("textarea", q);
      var items = list(".rubric li", q);
      var rubrics = list(".rubric", q);
      // <ul class="rubric" data-need="2"> lists alternatives ("name two ..."): the part is worth
      // 2 points, any 2 ticks are full marks, and further ticks add nothing. Without data-need
      // every line is a point.
      var worth = function (r) {
        var n = r.children.length, need = parseInt(r.dataset.need, 10);
        return need > 0 && need < n ? need : n;
      };
      var anyOf = function (r) {
        return r && worth(r) < r.children.length ? "Any " + worth(r) + " of these " + r.children.length + " earn full marks for this part." : "";
      };
      var nagged = false;
      var show = el("button", "", "Reveal rubric and score myself");
      var saveBtn = el("button", "", "Save my score");
      saveBtn.hidden = true;
      show.hidden = exam;
      var missInfo = {
        prompt: promptText + " " + parts.map(function (p) { var pp = p.querySelector(".pp"); return pp ? pp.textContent.trim() : ""; }).join(" "),
        explain: parts.map(function (p) {
          var pp = p.querySelector(".pp"), r = p.querySelector(".rubric");
          return "<p><b>" + esc(pp ? pp.textContent.trim() : "") + "</b>" + (anyOf(r) ? " <i>" + anyOf(r) + "</i>" : "") + "</p><ul>" +
            Array.prototype.map.call(r ? r.children : [], function (li) { return "<li>" + li.innerHTML + "</li>"; }).join("") + "</ul>";
        }).join("") + (explain ? explain.innerHTML : "")
      };
      show.addEventListener("click", function () {
        if (exam && !submitted) return;
        var thin = tas.some(function (t) { return t.value.trim().length < 15; });
        if (!exam && thin && !nagged) {
          nagged = true;
          fb.className = "fb no";
          fb.textContent = "Write something for every part first: pulling it from memory is the practice. Click again to reveal anyway.";
          return;
        }
        fb.textContent = "";
        fb.className = "fb";
        q.classList.add("done");
        tas.forEach(function (t) { t.readOnly = true; });
        items.forEach(function (li) {
          var label = el("label");
          var cb = el("input");
          cb.type = "checkbox";
          var span = el("span");
          span.innerHTML = li.innerHTML;
          label.appendChild(cb);
          label.appendChild(span);
          li.innerHTML = "";
          li.appendChild(label);
        });
        rubrics.forEach(function (r) { if (anyOf(r)) r.before(el("p", "need", anyOf(r))); });
        show.remove();
        saveBtn.hidden = false;
      });
      saveBtn.addEventListener("click", function () {
        var got = 0, max = 0, ticks = 0;
        rubrics.forEach(function (r) {
          var c = list("input:checked", r).length, w = worth(r);
          ticks += c; got += Math.min(c, w); max += w;
        });
        // Nothing written and nothing ticked says nothing about what you know: count it for this
        // visit but do not let it overwrite an earlier saved result.
        var blank = !ticks && tas.every(function (t) { return !t.value.trim(); });
        var ok = max > 0 && got / max >= 0.7;
        record(q, ok, missInfo, blank);
        list(".rubric input", q).forEach(function (c) { c.disabled = true; });
        saveBtn.disabled = true;
        fb.className = "fb " + (ok ? "ok" : "no");
        fb.textContent = blank ? "Left blank, so nothing was saved for it."
          : got + " of " + max + " rubric points. " +
            (ok ? "Counted as right." : "Counted as a miss (under 70%). It will wait for you on the review page.");
      });
      (explain || q.lastElementChild).after(show);
      show.after(saveBtn);
      saveBtn.after(fb);
      if (exam) graders.push(function () {
        tas.forEach(function (t) { t.readOnly = true; });
        show.hidden = false;
      });
    } else if (q.dataset.correct !== undefined) {
      var isTF = !!q.querySelector(".opts.tf");
      var wrongs = 0;
      var opts = list("[data-opt]", q);
      var missMC = {
        prompt: promptText, explain: explain ? explain.innerHTML : "",
        opts: isTF ? ["True or false?"] : opts.map(function (o) { return o.dataset.opt + ") " + o.textContent.trim(); })
      };
      var markAnswer = function () {
        opts.forEach(function (o) { if (o.dataset.opt === q.dataset.correct) o.classList.add("right"); });
        q.classList.add("done");
      };
      if (exam) {
        opts.forEach(function (b) {
          b.addEventListener("click", function () {
            if (submitted) return;
            opts.forEach(function (o) { o.classList.remove("picked"); });
            b.classList.add("picked");
            updateLeft();
          });
        });
        graders.push(function () {
          var pick = q.querySelector(".picked");
          var ok = !!pick && pick.dataset.opt === q.dataset.correct;
          record(q, ok, missMC, !pick);
          if (pick) { pick.classList.remove("picked"); pick.classList.add(ok ? "right" : "wrong"); }
          fb.className = "fb " + (ok ? "ok" : "no");
          fb.textContent = ok ? "Correct." : pick ? "Not quite. The answer is marked." : "Left blank, so nothing was saved for it. The answer is marked.";
          markAnswer();
        });
      } else {
        opts.forEach(function (b) {
          b.addEventListener("click", function () {
            if (q.classList.contains("done")) return;
            var ok = b.dataset.opt === q.dataset.correct;
            record(q, ok, missMC);
            b.classList.add(ok ? "right" : "wrong");
            if (ok) {
              fb.className = "fb ok";
              fb.textContent = examPage ? "Correct. Read why below before you move on." : "Correct.";
              q.classList.add("done");
            } else {
              wrongs++;
              fb.className = "fb no";
              // On a quiz or mock page the first pick is final: the answer and its explanation
              // show at once, so the miss is counted honestly and the reason is read while it matters.
              if (examPage) {
                fb.textContent = "Not quite. " + (isTF
                  ? "The statement is " + (q.dataset.correct === "t" ? "true" : "false") + "."
                  : "The right option is marked.") + " Read why below, and it will wait for you on the review page.";
                markAnswer();
              }
              else if (isTF || wrongs >= 2) { fb.textContent = "Not quite. The answer is marked."; markAnswer(); }
              else fb.textContent = "Not that one. One more try.";
            }
          });
        });
      }
    }
  });

  // ---------- exam mode: hold all marking until submission ----------
  list("[data-mode-note]").forEach(function (n) {
    var self = location.pathname.split("/").pop() || "";
    n.innerHTML = exam
      ? "<strong>Exam mode.</strong> Nothing is marked until you press <em>Submit and grade</em> at the bottom, so earlier " +
        "answers cannot help with later ones. Questions you leave blank are not saved. " +
        '<a href="' + esc(self) + '">Switch to instant feedback</a>.'
      : "<strong>Instant feedback.</strong> Each true/false and multiple-choice answer is marked as soon as you pick it, and " +
        "the explanation appears straight away. Your first pick is the one that counts. " +
        '<a href="' + esc(self) + '?exam">Switch to exam mode</a>' +
        (parseFloat(body.dataset.timer) > 0 ? " for a timed run where nothing is marked until you submit." : " to hold all marking until you submit.");
  });
  if (exam && qs.length) {
    var bar = el("div", "tools exam-bar");
    var submit = el("button", "", "Submit and grade");
    var leftNote = el("span", "prog");
    bar.appendChild(submit);
    bar.appendChild(leftNote);
    var before = document.querySelector("nav.lessons");
    if (before) before.before(bar); else document.querySelector("main").appendChild(bar);
    var unanswered = function () {
      return qs.filter(function (q) {
        if (q.classList.contains("written")) return list("textarea", q).some(function (t) { return !t.value.trim(); });
        return !q.querySelector(".picked");
      }).length;
    };
    updateLeft = function () {
      if (submitted) return;
      var n = unanswered();
      leftNote.textContent = n ? n + " of " + qs.length + " still blank" : "all answered";
    };
    document.addEventListener("input", updateLeft);
    updateLeft();

    // Optional countdown: <body data-exam data-timer="120"> gives a 120-minute clock that the
    // reader starts by hand. It only informs; it never submits for them.
    var minutes = parseFloat(body.dataset.timer), stopClock = function () {};
    if (minutes > 0) {
      var clock = el("div", "tools clock");
      var startBtn = el("button", "", "Start the " + minutes + "-minute clock");
      var timeNote = el("span", "time", "The real exam is " + minutes + " minutes. Start the clock when you begin.");
      clock.appendChild(startBtn);
      clock.appendChild(timeNote);
      var anchor = document.querySelector("main h2") || qs[0];
      anchor.before(clock);
      var endAt = 0, startedAt = 0, timerId = 0;
      var two = function (n) { return (n < 10 ? "0" : "") + n; };
      var showTime = function () {
        var left = Math.max(0, endAt - Date.now());
        var total = Math.ceil(left / 1000);
        timeNote.textContent = left
          ? Math.floor(total / 3600) + ":" + two(Math.floor(total % 3600 / 60)) + ":" + two(total % 60) + " left"
          : "Time is up. Finish your sentence and submit.";
        clock.classList.toggle("low", left < 10 * 60000);
        if (!left) clearInterval(timerId);
      };
      startBtn.addEventListener("click", function () {
        startedAt = Date.now();
        endAt = startedAt + minutes * 60000;
        startBtn.remove();
        timerId = setInterval(showTime, 1000);
        showTime();
      });
      stopClock = function () {
        clearInterval(timerId);
        if (startedAt) timeNote.textContent = "Submitted after " + Math.max(1, Math.round((Date.now() - startedAt) / 60000)) + " of " + minutes + " minutes.";
        else timeNote.textContent = "";
        startBtn.remove();
        clock.classList.remove("low");
      };
    }

    submit.addEventListener("click", function () {
      var n = unanswered();
      if (n && !window.confirm(n + " question" + (n > 1 ? "s are" : " is") + " still blank. Submit anyway?")) return;
      submitted = true;
      stopClock();
      graders.forEach(function (g) { g(); });
      submit.disabled = true;
      leftNote.textContent = "Graded. Now reveal each short answer's rubric and score yourself.";
      updateScore();
      var first = qs[0];
      if (first && first.scrollIntoView) first.scrollIntoView();
    });
  }
  updateScore();

  // ---------- step-through pipelines ----------
  list(".stepper").forEach(function (st) {
    var steps = Array.prototype.slice.call(st.children).filter(function (c) { return c.classList.contains("step"); });
    if (!steps.length) return;
    var rail = el("div", "rail");
    var nav = el("div", "nav");
    var back = el("button", "", "Back");
    var next = el("button", "", "Next");
    var count = el("span");
    nav.appendChild(back); nav.appendChild(next); nav.appendChild(count);
    var chips = steps.map(function (s, i) {
      var b = el("button", "", (i + 1) + " " + (s.dataset.label || ""));
      b.addEventListener("click", function () { go(i); });
      rail.appendChild(b);
      return b;
    });
    steps[0].before(rail);
    steps[steps.length - 1].after(nav);
    var cur = 0;
    function go(i) {
      cur = Math.max(0, Math.min(steps.length - 1, i));
      steps.forEach(function (s, j) { s.hidden = j !== cur; });
      chips.forEach(function (c, j) { c.classList.toggle("on", j === cur); });
      list("[data-s]", st).forEach(function (g) {
        g.classList.toggle("on", g.getAttribute("data-s").split(",").indexOf(String(cur + 1)) >= 0);
      });
      back.disabled = cur === 0;
      next.disabled = cur === steps.length - 1;
      count.textContent = "step " + (cur + 1) + " of " + steps.length;
    }
    back.addEventListener("click", function () { go(cur - 1); });
    next.addEventListener("click", function () { go(cur + 1); });
    go(0);
  });

  // ---------- compare tool ----------
  list(".compare").forEach(function (c) {
    var src = c.querySelector('script[type="application/json"]');
    if (!src) return;
    var data = JSON.parse(src.textContent);
    var names = Object.keys(data.items);
    var sel = [c.dataset.a || names[0], c.dataset.b || names[1]];
    var recall = false;
    if (c.dataset.title) c.appendChild(el("b", "hd", c.dataset.title));
    var wrap = el("div", "scroll");
    var table = el("table");
    wrap.appendChild(table);
    c.appendChild(wrap);
    var opt = el("label", "opt");
    var cb = el("input");
    cb.type = "checkbox";
    opt.appendChild(cb);
    opt.appendChild(el("span", "", "Recall mode: hide the cells, say the answer, then tap to check"));
    c.appendChild(opt);
    cb.addEventListener("change", function () { recall = cb.checked; render(); });
    function render() {
      table.innerHTML = "";
      var tr = table.insertRow();
      tr.appendChild(el("th", "ax", ""));
      [0, 1].forEach(function (k) {
        var th = el("th");
        if (names.length > 2) {
          var s = el("select");
          names.forEach(function (nm) {
            var o = el("option", "", nm);
            o.value = nm;
            if (nm === sel[k]) o.selected = true;
            s.appendChild(o);
          });
          s.addEventListener("change", function () { sel[k] = s.value; render(); });
          th.appendChild(s);
        } else th.textContent = sel[k];
        tr.appendChild(th);
      });
      data.axes.forEach(function (ax, r) {
        var row = table.insertRow();
        row.appendChild(el("th", "ax", ax));
        [0, 1].forEach(function (k) {
          var td = el("td", recall ? "hid" : "", data.items[sel[k]][r]);
          var reveal = function () { td.classList.remove("hid"); td.removeAttribute("tabindex"); td.removeAttribute("role"); td.removeAttribute("aria-label"); };
          if (recall) {
            td.tabIndex = 0;
            td.setAttribute("role", "button");
            td.setAttribute("aria-label", "Hidden answer for " + ax + ", " + sel[k] + ". Press Enter to reveal.");
            td.addEventListener("keydown", function (e) {
              if (e.key === "Enter" || e.key === " ") { e.preventDefault(); reveal(); }
            });
          }
          td.addEventListener("click", reveal);
          row.appendChild(td);
        });
      });
    }
    render();
  });

  // ---------- drill: put in order ----------
  list(".drill.order").forEach(function (d) {
    var ans = d.dataset.answer.split("|");
    var placed = [];
    var shuffled = ans.slice().sort(function () { return Math.random() - 0.5; });
    if (shuffled.join("|") === ans.join("|")) shuffled.reverse();
    var slots = el("div", "slots");
    var pool = el("div", "pool");
    var bar = el("div", "pool");
    var check = el("button", "", "Check");
    var reset = el("button", "", "Reset");
    var fb = el("p", "fb");
    bar.appendChild(check); bar.appendChild(reset);
    d.appendChild(slots); d.appendChild(pool); d.appendChild(bar); d.appendChild(fb);
    function render(mark) {
      slots.innerHTML = "";
      pool.innerHTML = "";
      placed.forEach(function (name, i) {
        var b = el("button", mark ? (name === ans[i] ? "right" : "wrong") : "", (i + 1) + ". " + name);
        b.addEventListener("click", function () { placed.splice(i, 1); fb.textContent = ""; render(false); });
        slots.appendChild(b);
      });
      if (placed.length < ans.length) slots.appendChild(el("span", "ph", placed.length ? "…" : "tap the pieces below in order"));
      shuffled.filter(function (n) { return placed.indexOf(n) < 0; }).forEach(function (name) {
        var b = el("button", "", name);
        b.addEventListener("click", function () { placed.push(name); fb.textContent = ""; render(false); });
        pool.appendChild(b);
      });
    }
    check.addEventListener("click", function () {
      if (placed.length < ans.length) { fb.className = "fb no"; fb.textContent = "Place every piece first."; return; }
      var ok = placed.every(function (n, i) { return n === ans[i]; });
      render(true);
      fb.className = "fb " + (ok ? "ok" : "no");
      fb.textContent = ok ? "Correct order." : "Red pieces are out of place. Tap one to take it back.";
    });
    reset.addEventListener("click", function () { placed = []; fb.textContent = ""; render(false); });
    render(false);
  });

  // ---------- drill: sort into bins ----------
  list(".drill.sort").forEach(function (d) {
    var bins = d.dataset.bins.split("|");
    list("span[data-bin]", d).forEach(function (item) {
      var row = el("div", "row");
      row.appendChild(el("span", "nm", item.textContent));
      bins.forEach(function (bin) {
        var b = el("button", "", bin);
        b.addEventListener("click", function () {
          if (row.classList.contains("done")) return;
          var ok = bin === item.dataset.bin;
          b.classList.add(ok ? "right" : "wrong");
          if (!ok) list("button", row).forEach(function (x) { if (x.textContent === item.dataset.bin) x.classList.add("right"); });
          row.classList.add("done");
        });
        row.appendChild(b);
      });
      row.appendChild(el("span", "why", item.dataset.why || ""));
      item.replaceWith(row);
    });
  });

  // ---------- progress readouts ----------
  // Totals come from the manifest, so pages nobody has opened yet still count.
  function renderProgress() {
    var pages = (window.FG_MANIFEST && window.FG_MANIFEST.pages) || null;
    function tally(match) {
      var t = { total: 0, answered: 0, right: 0 };
      Object.keys(pages).filter(match).forEach(function (p) {
        pages[p].ids.forEach(function (id) {
          t.total++;
          var r = store.q[p + "#" + id];
          if (r) { t.answered++; if (r.ok) t.right++; }
        });
      });
      return t;
    }
    function show(node, t) {
      node.classList.remove("done");
      if (!t) { node.textContent = ""; return; }
      if (!t.answered) { node.textContent = "not started · " + t.total + " questions"; return; }
      node.textContent = t.right + " / " + t.total + " right" + (t.answered < t.total ? " · " + (t.total - t.answered) + " left" : "");
      if (t.right === t.total) node.classList.add("done");
    }
    list("[data-prog]").forEach(function (n) { show(n, pages ? tally(function (p) { return p === n.dataset.prog; }) : null); });
    list("[data-prog-all]").forEach(function (n) { show(n, pages ? tally(function (p) { return p.indexOf(n.dataset.progAll) === 0; }) : null); });
  }
  renderProgress();
  window.addEventListener("storage", function (e) {
    if (e.key === KEY) { store = readStore(); renderProgress(); }
  });

  // ---------- review page ----------
  var missedList = document.getElementById("missed-list");
  if (missedList) {
    var miss = Object.keys(store.q).filter(function (k) { return !store.q[k].ok; }).sort();
    if (!miss.length) {
      missedList.appendChild(el("p", "", "Nothing here yet. Questions you miss on any page collect here, and leave once you get them right on a later visit."));
    } else {
      miss.forEach(function (k) {
        var m = store.q[k];
        var card = el("div", "q");
        // Exam pages open in instant feedback unless ?exam is given; ?practice is kept so old links still read clearly.
        card.innerHTML = '<p class="where"><a href="' + esc(root + m.path) + (m.x ? "?practice" : "") + "#" + esc(m.a || "") + '">' + esc(m.title) + " · Q" + m.n +
          '</a></p><p class="prompt">' + esc(m.prompt) + "</p>" +
          (m.o && m.o.length ? '<ul class="mopts">' + m.o.map(function (o) { return "<li>" + esc(o) + "</li>"; }).join("") + "</ul>" : "") +
          '<div class="explain">' + m.explain + "</div>";
        list("a[data-rr]", card).forEach(function (a) { a.setAttribute("href", root + a.getAttribute("href")); });
        var showBtn = el("button", "", "I have answered it in my head. Show the explanation");
        showBtn.addEventListener("click", function () { card.classList.add("open"); showBtn.remove(); });
        card.querySelector(".explain").before(showBtn);
        missedList.appendChild(card);
      });
    }
  }
  list("[data-reset]").forEach(function (b) {
    b.addEventListener("click", function () {
      if (!window.confirm("Erase all saved scores and missed questions on this device?")) return;
      try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
      location.reload();
    });
  });
})();
