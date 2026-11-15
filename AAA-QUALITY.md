# SALVO quality program

This is the iteration and evaluation plan for the user's request to improve
SALVO's feel and appearance to compete with commercial shooters. Revision 99
is the starting implementation inventory, not a visual-quality or preference
baseline. No competitive blind test has been conducted by this plan. Passing
the existing automated suites does not establish that players prefer SALVO.

## Work in order of player impact

| Order | Domain | First inspection | Evidence needed to close a defect |
| --- | --- | --- | --- |
| 0 | Reliability | Boot, deploy, input capture, pause/resume, death, retry, reconnect and exit in each mode family | Reproduction before the fix; focused regression after it; no new console errors or state leakage |
| 1 | Combat response | ADS, recoil recovery, weapon switching, reload stages, sprint/stop, hit and damage feedback | Timed traces at different render cadences; side-by-side gameplay capture; native/prediction tests when rules change |
| 2 | Character presentation | First-person grip, fingers, wrist alignment, shoulder/weapon contact, locomotion and reload transitions | Front/side/first-person captures for each affected weapon class; transitions in motion; no visible clipping or pose discontinuity in the reviewed cases |
| 3 | Frame pacing and loading | Sustained combat, dense effects, low battery/mobile thermal behavior, first deployment and repeated sessions | Physical-device captures at fixed settings; percentile frame times, slow-frame counts, loading duration and memory trend |
| 4 | Combat readability and sound | Target separation, muzzle/impact effects, directional threats, near/far sound, overlapping fire and footsteps | Matched visual/audio tasks with people; clipping/voice/lifecycle checks; optional captions/cues remain off by default |
| 5 | Front-end finish | Start screen, mode choice, loadout, settings, results and return flow | Desktop/portrait/landscape screenshots, input navigation, truncation and focus checks; timed human tasks |
| 6 | Mode and encounter quality | Spawn exposure, objective routes, bot reactions, survival pacing and difficulty | Repeated real matches, death/route evidence, player observations and mode-specific outcome measures |

Fix crashes, lost input, broken rules and progression before preference tuning.
Otherwise prioritize the most frequent, most visible problems in the first
minute of play. Feature count is not a quality score. New modes and libraries
are not substitutes for correcting awkward weapon motion or unclear combat.

For each issue record a short reproduction, build hash, mode/map/weapon,
settings, input device, expected behavior, observed behavior and evidence path.
Label it **confirmed**, **suspected** or **preference**. Choose one coherent
repair, verify the cause, and compare the same situation before and after.
Keep rejected experiments and the reason for rejection in the development
record; do not silently bless a regression as a new baseline.

## Four separate evidence gates

1. **Correctness:** build integrity, targeted automated regressions, deterministic
   native/WASM parity where affected, progression boundaries and session cleanup.
2. **Presentation:** rendered frames and real-time transitions reviewed for the
   affected views. A numerical test cannot establish convincing hands or animation.
3. **Hardware experience:** sustained frame pacing, loading, input response and
   listening checks on declared physical devices. Software-rendered browser tests
   cannot pass this gate.
4. **Player preference:** a controlled comparison with real participants. No code
   review, generated score or agent playthrough can pass this gate.

`tests/playtest/aaa-scorecard.json` is the development record for this program.
It is not a runner scenario and is not imported by the game. Its unset measurements and
pending gates are intentional. Attach evidence before changing any gate to
passed. Keep correctness failures visible instead of averaging them into a
combined score.

## Repeatable build checks

Use the existing workflow in [PLAYTESTING.md](PLAYTESTING.md). Rebuild the
standalone and modular targets after browser source changes:

```sh
python3 make.py
python3 tools/build_web.py
node tests_syntax.mjs
python3 tools/playtest.py --assets-only --output ../aaa-assets-pass-100
python3 tools/playtest.py --output ../aaa-smoke-pass-100
```

Output paths must be new; use the actual pass identifier for subsequent runs.
The default smoke matrix covers menus, native combat and Zombies across both
builds and desktop/mobile layouts, sequentially. Run the additional existing
tests appropriate to the changed system. A client presentation fix does not
require changing the native simulation; a simulation fix does require the
relevant native/WASM and real-server checks. Never run a `.cpp` test with Python.

The current engineering size targets are 20,000,000 bytes standalone HTML,
16,000,000 bytes manifest-listed web assets, 2,000,000 bytes menu artwork and
6,000,000 bytes per web asset. These are deployed uncompressed budgets, not ZIP
sizes. They are reviewable project targets, not browser/platform limits or a
user-specified maximum game size. Do not reduce useful visual detail solely to
pass a byte threshold. Keep original authoring assets outside runtime payloads;
record intentional budget changes with their measured benefit and download cost.

Retain SALVO's existing typography, charcoal/olive palette and measured desktop
geometry: 84 px rail, content at x=144, equipment at x=425 with 420 px width at
1920×1080. Review 1920×1080, 390×844, 844×390 and 568×320 when changing responsive
UI. New controls must work with keyboard, controller and touch where supported.

## Physical-device capture procedure

For each target cohort record CPU, GPU, RAM, OS/browser version, renderer,
display resolution/refresh, input device, power state, graphics preset, render
scale, FOV, sensitivity and audio output. Fix those settings for before/after
runs. Record dynamic-resolution behavior separately; a higher frame rate bought
by a lower resolution is a tradeoff, not a free improvement.

Warm up for two minutes. Capture three ten-minute runs of the same route and
encounter conditions, with loading measured separately. Include five
deploy→play→pause→exit cycles. Export the game's **Start fresh capture** /
**Download report** diagnostics for each run and keep an external recording or
timeline for the sustained run: the in-game sample buffers are bounded and do
not represent every frame in ten minutes. Record p50/p95/p99 frame time, frames
over 33.3/50/100 ms, render resolution, draw calls and memory before/after.
Record thermal/power changes rather than discarding the slowest run.

Initial engineering target for a declared 60 Hz device/preset is p95 at or below
18.3 ms, p99 at or below 25 ms, and no gameplay frame over 100 ms after warm-up.
These are proposed acceptance targets, not current measured results. Set a
separate budget before testing a 120 Hz target. A failed target prompts a scoped
performance fix or an honestly documented lower device tier.

Input-to-visible-response needs a physical measurement method, such as a
high-speed camera showing the control and display. Record that method and its
time resolution; JavaScript event timing alone is not display latency. Use
matched repeated actions and report distribution, not the best single result.

For presentation, capture hip fire, ADS in/out, empty and partial reload,
switch/cancel, sprint/stop, crouch, damage, death and respawn. Review frame pacing
and contacts in motion at normal speed before examining individual frames.
Compare 30/60/120 render cadences where feasible while keeping the simulation
clock unchanged. A pose that looks correct in one screenshot is insufficient.

## Masked competitor comparison

### Define a claim before collecting results

Select one specific competitor build, mode, input cohort and primary task for
each experiment. Record the exact version and settings. For example, compare
the preference for a matched five-minute infantry combat task on desktop with
mouse and keyboard. Do not generalize its result to every mode, mobile input or
every competitor. Use legally available builds and ordinary supported controls.

Commercial games are often recognizable from weapons, audio or environments.
Call the test **masked** unless participants truly cannot identify the products.
Use neutral A/B labels and hide titles, logos and marketing in the test
instructions/capture framing without changing gameplay. Ask participants which
game they believed each sample was and their confidence. Publish recognition
rates and results by familiarity; do not remove recognizers after seeing votes.
If recognition is high, report a masked preference test, not a fully blind one.

### Match the experience

- Use the same physical hardware, display, headset, network conditions and input
  device. Match measured FOV and mouse cm/360 or equivalent controller tuning,
  frame cap, output resolution, accessibility preferences and overall loudness.
  Record unavoidable differences; do not reduce a competitor's quality to make
  SALVO win. Also retain a separate comparison of recommended/default settings.
- Give equal familiarization time, then allow each participant to meet the same
  basic control tasks. Record extra familiarization rather than coaching only
  one game. Recruit within a declared experience cohort and record prior use.
- Use comparable actions and encounter intensity, not an empty SALVO range
  against a difficult ranked competitor match. Separate offline combat feel,
  online reliability, menus, visuals and survival tests when equivalent tasks
  are not available. Do not combine these into one unexplained score.
- Counterbalance A→B and B→A evenly. Randomize neutral labels independently of
  order, preserve the allocation seed, and rotate task order with a balanced
  schedule. Provide the same break between samples. An operator should follow
  a fixed script without telling participants which game was changed.

### Gather votes and observations

After each pair ask one primary question: **“Which would you choose to keep
playing for this task?”** Offer A, B and no preference. Then collect independent
1–7 ratings for control response, weapon motion, visual readability, sound,
navigation and overall finish, plus the most distracting defect and its time.
Ask game-recognition questions after the ratings. Capture completion time,
errors, unintended actions, dropouts and discomfort as secondary outcomes.
Use participant codes; do not put names or contact details in source control.
Obtain agreement before recording or retaining participant footage.

Use a small formative pilot to find defects and improve the procedure. Pilot
participants and tuning data do not count as the final confirmation. Fix the
build and protocol before the held-out comparison; register sample size,
exclusions, primary endpoint and analysis in the scorecard. A provisional
planning size is 100 independent participants for one competitor/input cohort;
confirm the power calculation using the expected effect and tie rate before
recruitment. Repeated sessions from one person are not independent participants.

For a conservative primary endpoint count a SALVO choice as a win and every
other completed choice, including ties, as not a win. Report all three counts,
the win proportion and its two-sided 95% Wilson interval. A proposed success
rule is at least 60% SALVO choices with the interval's lower bound above 50%,
plus no unresolved correctness blocker or failed declared hardware target.
Missing outcomes remain reported with a predeclared sensitivity analysis that
counts them as not wins; never silently drop dissatisfied participants.

Do not stop early when a favorable result appears or continue sampling only
until a threshold is crossed. Use the fixed sample or a preregistered sequential
design. If testing multiple competitors or repeatedly running confirmatory
tests, predeclare a multiple-testing/alpha-spending method and disclose all
attempts. Secondary ratings explain improvement areas; they cannot replace a
failed primary endpoint. A later build needs a new versioned evaluation.

## Iteration record and completion rule

Every pass ends with the defect addressed, exact files/build hashes, before and
after evidence, executed checks, measured costs and remaining limits. The next
pass takes the highest-impact unresolved issue from the scorecard and
[CURRENT-BACKLOG.md](CURRENT-BACKLOG.md). Keep the broader queue active while
physical-device or participant evidence is pending.

Report technical fixes as technical fixes. Report a preference win only for the
registered build, comparator, task and cohort that actually passed. “AAA” is a
quality ambition, not a status awarded by an automated test suite. The full
competitor claim remains open until the declared human comparisons succeed.
