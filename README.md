# CMPE 249 final exam study guide

An interactive study guide for the CMPE 249 final: perception for autonomous driving, from 2D detection and LiDAR to bird's-eye view, occupancy and end-to-end driving.

**Open it here: https://bhagyeshrathi07.github.io/cmpe-249-final-study/** (original: https://ron5474.github.io/cmpe-249-final-study/)

## About this fork

This is a fork of [Ron5474/cmpe-249-final-study](https://github.com/Ron5474/cmpe-249-final-study). Everything in the original is kept. Added here, from lecture material the original did not cover:

- **Module 0**: pre-midterm detector foundations (Faster R-CNN and RPN, YOLOv3 head and decoding, YOLOv4/v5 recipe, box losses, mAP, DFL), with its own quiz.
- **4.5** the depth model ladder (MiDaS, DPT, ZoeDepth, Metric3D, UniDepth, Depth Pro).
- **5.8** PETRv2 and BEVFusion, **5.9** Tesla's occupancy network and production stacks.
- **6.4** world models and industry systems.
- `_tools/check-mac.sh`, a macOS version of the page checker.

- **Mock exam I**, on the pre-midterm material and the added pages, which mock exams A to H do not test.
- Quizzes and mock exams open in **instant feedback**: a true/false or multiple-choice answer is marked on the first pick and its explanation is shown. Add `?exam` to a page address (or use the link on the page) for the original exam mode, where nothing is marked until you submit.

New pages are tagged "added in this fork". The questions of mock exams A to H are unchanged.

## What is in it

- Six modules that follow the exam outline, plus a pre-midterm Module 0, 36 topic pages in all. Each page starts with the big picture, then how the method works, then exam detail, with check questions at every step.
- Demos, step-through pipelines and comparison tables with a recall mode (cells stay hidden until you have said the answer).
- A quiz per module, and eight full mock exams in the real format: 12 true/false, 12 multiple choice, 10 short answers with sub-parts, with a 2-hour clock.
- A page that collects every question you miss, a page that compares any two methods, and a page that follows ten recurring ideas across the modules.

## Using it offline

Download the repository as a zip (Code → Download ZIP), unzip it, and open `index.html`. Nothing needs to be installed and nothing is loaded from the internet.

Scores are saved only in your own browser. From an unzipped folder, Chrome and Edge share them across pages; other browsers may not, in which case use the link above.

## Accuracy

This is an unofficial, student-made guide. It is built from the lecture slides and cites the lecture and page for each claim (for example "L19 p7"). Anything added for intuition is tagged as added. The slides themselves are not included. A few topics on the exam outline are only named on the slides (Panoptic Quality, fully sparse and state-space 3D backbones, Sparse Occupancy). Those have a short section taken from the original papers, marked "not in slides", and no scored question depends on them. If the guide and the slides disagree, trust the slides, and please open an issue.

## Editing

The pages are plain HTML, CSS and JavaScript. `_tools/README.md` explains the page format and the checks. The mock exams and the compare page are generated from the `_mock*.html` and `_compare*.json` files in each module folder by `_tools/build_pages.py`.
