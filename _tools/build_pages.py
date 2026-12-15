#!/usr/bin/env python3
"""Build the cross-module pages from the pieces each module supplies.

    python3 -I _tools/build_pages.py        (then: python3 -I _tools/stamp.py)

Writes, at the guide root:
  compare.html   one compare table per family, from every mN/_compare*.json
  mock-a.html    a full-format mock exam (12 true/false, 12 multiple choice, 10 short answers)
  mock-b.html    a second one, with different questions
The mock questions come from every mN/_mock*.html fragment. These three pages are generated:
edit the fragments, not the pages.
"""
import html
import random
import json
import posixpath
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MODULES = [
    ("m1", "Module 1", "Modern 2D detection and transformer detectors"),
    ("m2", "Module 2", "LiDAR sensing, segmentation and panoptic perception"),
    ("m3", "Module 3", "3D LiDAR detection and benchmarks"),
    ("m4", "Module 4", "Depth estimation"),
    ("m5", "Module 5", "Multi-camera 3D perception and occupancy"),
    ("m6", "Module 6", "End-to-end driving and VLA models"),
]
# Short answers per module in each mock: 10 in total, following the exam's weights
# (Modules 1 and 6 about 20% each, the others about 15%).
SA_PLAN = {"a": {"m1": 2, "m2": 1, "m3": 2, "m4": 1, "m5": 2, "m6": 2},
           "b": {"m1": 2, "m2": 2, "m3": 1, "m4": 2, "m5": 1, "m6": 2}}
Q_BLOCK = re.compile(r'<div class="q[ "].*?\n</div>', re.S)


def rebase(fragment, folder):
    """Links in a fragment are written relative to its module folder; make them root-relative."""
    def fix(m):
        url = m.group(2)
        if url.startswith("#") or re.match(r"^[a-z][a-z0-9+.-]*:", url, re.I):
            return m.group(0)
        return f'{m.group(1)}="{posixpath.normpath(posixpath.join(folder, url))}"'
    return re.sub(r'(href)="([^"]+)"', fix, fragment)


def tag_module(block, label):
    """Name the module inside the explanation, which stays hidden until the exam is graded."""
    i = block.rfind('<div class="explain">')
    if i < 0:
        return block
    j = i + len('<div class="explain">')
    return block[:j] + f'<span class="tag">{label}</span> ' + block[j:]


def load_questions():
    pool, problems = {}, []
    for folder, label, _ in MODULES:
        kinds = {"TF": [], "MCQ": [], "SA": []}
        files = sorted((ROOT / folder).glob("_mock*.html"))
        if not files:
            problems.append(f"{folder}: no _mock*.html yet")
        for f in files:
            text = f.read_text(encoding="utf-8")
            parts = re.split(r"<!--\s*(TF|MCQ|SA)\s*-->", text)
            for kind, chunk in zip(parts[1::2], parts[2::2]):
                for b in Q_BLOCK.findall(chunk):
                    b = re.sub(r'\sdata-id="[^"]*"', "", b)
                    kinds[kind].append(tag_module(rebase(b, folder), label))
        pool[folder] = kinds
    return pool, problems


def pick(items, which, n):
    """Mock A takes items 0, 2, ...; mock B takes 1, 3, ... so a split module's two halves both appear."""
    start = 0 if which == "a" else 1
    return items[start::2][:n]


def key_of(block):
    return re.search(r'data-correct="(\w)"', block).group(1)


def pick_tf(items, which):
    """Two true/false statements per module and mock, one true and one false where the module allows it.

    Items 0, 1 come from a split module's first half and 2, 3 from its second, so both splits tried
    here give each mock one statement from each half."""
    for a, b in (((0, 2), (1, 3)), ((0, 3), (1, 2))):
        if len(items) >= 4 and all(len({key_of(items[i]) for i in pair}) == 2 for pair in (a, b)):
            return [items[i] for i in (a if which == "a" else b)]
    return pick(items, which, 2)


def arrange(blocks, max_run, seed):
    """Mix the modules within a part, in a fixed order whose keys never repeat more than max_run times."""
    for attempt in range(500):
        order = blocks[:]
        random.Random(seed * 1000 + attempt).shuffle(order)
        keys_ = [key_of(b) for b in order]
        runs_ok = all(len(set(keys_[i:i + max_run + 1])) > 1 for i in range(len(keys_) - max_run))
        # no five answers in a row that strictly alternate (t f t f t), which is as guessable as a run
        zigzag = any(all(keys_[i + j] != keys_[i + j + 1] for j in range(4)) and len(set(keys_[i:i + 5])) == 2
                     for i in range(len(keys_) - 4))
        if runs_ok and not zigzag:
            return order
    return blocks


def build_mock(which, pool):
    tf, mc, sa, short = [], [], [], []
    for folder, label, _ in MODULES:
        k = pool[folder]
        got = (pick_tf(k["TF"], which), pick(k["MCQ"], which, 2), pick(k["SA"], which, SA_PLAN[which][folder]))
        want = (2, 2, SA_PLAN[which][folder])
        if tuple(len(g) for g in got) != want:
            short.append(f"{label}: has {tuple(len(g) for g in got)} of {want} (true/false, multiple choice, short answer)")
        tf += got[0]; mc += got[1]; sa += got[2]
    # Parts A and B mix the modules so that neither the topic nor the key follows a pattern.
    tf = arrange(tf, 3, 1 if which == "a" else 2)
    mc = arrange(mc, 2, 3 if which == "a" else 4)
    name = which.upper()
    other = "b" if which == "a" else "a"
    page = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mock exam {name}</title>
<link rel="stylesheet" href="assets/style.css">
<script src="assets/guide.js" defer></script>
</head>
<!-- Generated by _tools/build_pages.py from the mN/_mock*.html fragments. Do not edit by hand. -->
<body data-page="mock-{which}" data-path="mock-{which}.html" data-root="" data-exam data-timer="120">
<main>

<p class="crumbs"><a href="index.html">Guide</a> › Mock exam {name}</p>
<p class="kicker">All six modules · {len(tf)} true/false · {len(mc)} multiple choice · {len(sa)} short answers · 2 hours</p>
<h1>Mock exam {name}</h1>
<p class="subtitle">The real format, the real length, closed book. Do it in one sitting.</p>

<div class="win">
<strong>How to sit it:</strong> close the slides and every other page. Each true/false and multiple-choice answer is marked as soon as you pick it, and the explanation appears straight away: read it before you move on, right or wrong. For each short answer, write first, then reveal the rubric and tick only the points you actually wrote. For a timed run with nothing marked until you submit, use the exam-mode link below. Everything you miss goes to the <a href="missed.html">review page</a>, and each explanation names its module so you know where to go back.
</div>
<div class="aside">Questions follow the exam's weights: Modules 1 and 6 about 20% each, the other four about 15% each. <a href="mock-{other}.html">Mock exam {other.upper()}</a> has different questions; leave a day between the two.</div>
<p class="note" data-mode-note></p>
<p class="score"></p>

<h2>Part A: True / False</h2>

{chr(10).join(b + chr(10) for b in tf)}
<h2>Part B: Multiple choice</h2>

{chr(10).join(b + chr(10) for b in mc)}
<h2>Part C: Short answer</h2>
<p>Each question has parts. Write in full sentences, as you would on paper.</p>

{chr(10).join(b + chr(10) for b in sa)}
<p class="score"></p>
<nav class="lessons"><a href="index.html">← Guide home</a><a href="missed.html">Review missed questions →</a></nav>

</main>
</body>
</html>
'''
    (ROOT / f"mock-{which}.html").write_text(page, encoding="utf-8")
    return (len(tf), len(mc), len(sa)), short


def build_compare():
    sections, count = [], 0
    for folder, label, title in MODULES:
        fams = []
        for f in sorted((ROOT / folder).glob("_compare*.json")):
            data = json.loads(f.read_text(encoding="utf-8"))
            fams += data if isinstance(data, list) else [data]
        if not fams:
            continue
        out = [f'<h2 id="{folder}">{label}: {html.escape(title)}</h2>']
        for fam in fams:
            names = list(fam["items"])
            if len(names) < 2:
                sys.exit(f"{folder}: compare family '{fam['family']}' needs at least two items")
            for n, cells in fam["items"].items():
                if len(cells) != len(fam["axes"]):
                    sys.exit(f"{folder}: '{fam['family']}' item '{n}' has {len(cells)} cells for {len(fam['axes'])} axes")
            body = json.dumps({"axes": fam["axes"], "items": fam["items"]}, ensure_ascii=False).replace("</", "<\\/")
            out.append(f'<div class="compare" data-title="{html.escape(fam["family"], quote=True)}" '
                       f'data-a="{html.escape(names[0], quote=True)}" data-b="{html.escape(names[1], quote=True)}">\n'
                       f'<script type="application/json">\n{body}\n</script>\n</div>')
            count += 1
        out.append(f'<p class="note">From <a href="{folder}/index.html">{label}</a>.</p>')
        sections.append("\n".join(out))
    jump = " · ".join(f'<a href="#{folder}">{label}</a>' for folder, label, _ in MODULES if (ROOT / folder).exists() and list((ROOT / folder).glob("_compare*.json")))
    page = f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Compare any two methods</title>
<link rel="stylesheet" href="assets/style.css">
<script src="assets/guide.js" defer></script>
</head>
<!-- Generated by _tools/build_pages.py from the mN/_compare*.json files. Do not edit by hand. -->
<body data-root="">
<main>

<p class="crumbs"><a href="index.html">Guide</a> › Compare</p>
<p class="kicker">Every comparison table in the course, in one place</p>
<h1>Compare any two methods</h1>
<p class="subtitle">The short answers on the exam are mostly "compare A and B". This page is practice for exactly that.</p>

<div class="win">
<strong>How to use it:</strong> pick two methods in a table. Turn on <em>recall mode</em>, say each cell aloud or write it down, then tap the cell to check. If you can fill a row from memory for both methods, you can write that paragraph on the exam.
</div>
<p class="note">Jump to: {jump}</p>
<p class="note">A cell marked ★ is this guide's inference from the other rows, not the slide's wording.</p>

{chr(10).join(sections)}

<nav class="lessons"><a href="index.html">← Guide home</a><a href="threads.html">Threads →</a></nav>

</main>
</body>
</html>
'''
    (ROOT / "compare.html").write_text(page, encoding="utf-8")
    return count


def main():
    pool, problems = load_questions()
    for which in ("a", "b"):
        counts, short = build_mock(which, pool)
        print(f"mock-{which}.html: {counts[0]} true/false, {counts[1]} multiple choice, {counts[2]} short answers")
        problems += [f"mock {which}: {s}" for s in short]
    print(f"compare.html: {build_compare()} tables")
    for p in problems:
        print("  NOTE", p)


if __name__ == "__main__":
    main()
