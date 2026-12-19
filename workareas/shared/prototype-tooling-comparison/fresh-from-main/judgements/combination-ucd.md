# UCD judgement: the recommended combination, plants prototype lite and the plan's bridge

What this is: a UCD lead's scores for three ways to give designers a fresh prototype from the real service's main, with engineering reality coming back into it.

Written 10 December 2026. Judged against `../options.md`, `../options/`, `../ground/` and `../../plan.md` as they stand today.

## Scores

| Way | UCD score | In one line |
|---|---|---|
| **Recommended combination** (`../options.md`) | **6.5 of 10** | Best on trust and a fresh start. Loses on the pages designers actually change, and on running two things |
| Plants prototype lite (`../options/plants-prototype-lite.md`) | 4 of 10 | Real pages, but real JavaScript, plants only, and in a tool designers have walked away from |
| The plan's bridge (`../../plan.md`, increments 9 to 11 and Pilot B) | 5 of 10 | Familiar Kit editing, but a lossy export designers cannot trust, and frozen on the day it is made |

**Verdict:** the combination is the right direction for designers, ahead of both others. Go ahead with the spike, but add designer-facing pass checks before any row moves into `plan.md`.

Lite drops from the earlier UCD score of 6. That score judged fidelity. This one also asks whether designers would edit it the Kit way and choose it over Heroku, and lite fails both.

## The five questions

| Question | Combination | Plants prototype lite | Plan's bridge |
|---|---|---|---|
| Can a designer start fresh from the real journey themselves? | Yes, by asking Claude. But the real frontend must run beside the light tool | Yes, `release new`. Plants only; germinal needs an animals twin (Large, high risk) | Yes, one command. Waits for germinal products to merge to main |
| Can they change only their part, the Kit way? | Partly. 13 to 15 markdown pages and 8 to 10 custom pages. The 19 live-data pages are not takeable at first | No. Every change is real JavaScript and Nunjucks through Claude, about 9 files per new page | Yes. Everything is markdown, YAML or Kit pages |
| Can they run research rounds on it? | Partly. Pins hold a round steady and each participant gets their own organisation. Data is in memory, hosting two containers on CDP is unknown, and taken pages' new questions do not reach check answers | Weak. No freeze for a round; data resets on every deploy | Yes. Self-contained, like Heroku today |
| Can they trust untouched pages are real? | Yes. They are the real pages at a pinned commit | Yes. They are the real pages, live from the weekly sync | No. 27 of 42 screens become ported templates with guessed data; "exact words" failed on 4 probed pages |
| Will they choose it over Heroku? | Likely, because it lives inside the light tool that already holds lifted Heroku. Only if setup is one command | Unlikely. 5 designer commits in the plants prototype against 86 in Heroku since 1 October | Likely, for the same reason. The export adds little they would not redraw by hand |

## Claims I checked

| Claim | Where | Holds? |
|---|---|---|
| Untouched pages are 44 of 44 real | `../options.md`, Getting started | Only if the spike passes. No live proxy has run (`../judgements/README.md`; `../options/proxy-overlay.md`, "Calls I made") |
| Taken pages: 13 to 15 markdown, 8 to 10 custom, 19 live-data not takeable | `../options.md`; `../ground/real-app-shape.md` | Yes. 15 markdown and 27 custom of 42 screens; 27 less 19 live-data leaves 8 |
| "The pages designers change most are all in the frozen group" | `../options.md`, "Why a combination"; `../backlog-changes.json` `inc-022` | Overstated. The evidence is engineering churn (check answers: 62 file changes, all commits), not designer edits (`../ground/real-app-shape.md`, "How often main changes") |
| Designers do change live-data pages | `../ground/plants-release.md`, "What is proven by a real designer"; `../options/plants-prototype-lite.md`, "What the copy costs today" | Yes, on thin evidence: both real plants design rounds rebuilt the dashboard, a live-data page |
| The Heroku team wants "start from what was built" | `../ground/heroku-as-built.md`, section 5 | Yes. They made `/design-release-1-built` by hand in one commit |
| Designers work through Claude Code on the web | `../../plan.md`, "Who does what" | Yes, the most active one. Nothing in the options or ground notes shows the real frontend running in that setting |
| Hosting needs Docker or Node 26 with a full real-repo build | `../options/proxy-overlay.md`, "Hosting" | Yes, as written. "One `npm run dev` starts both" in `../options.md` has no evidence behind it yet |
| Lite's "take" renders the real template | `../options/plants-prototype-lite.md`, "Corrected after review" | Not re-checked here. It is a fixable bug, not a design flaw |
| The bridge's export: 2 of 13 germinal flow pages clean, 8 custom | `../../plan.md`, increment 9 and Pilot B | Yes, as the plan cites. The static-export probe found the flow a straight line with no hub (`../options.md`, "Static export") |

## Why the combination scores 6.5

What designers gain:

- **Trust.** An untouched page is the real page, so a stakeholder walking a prototype sees what is built.
- **A fresh start in one sentence**, at real URLs, for germinal products on its branch pin before it merges.
- **Kit pages for what they change.** Taken pages are markdown or GOV.UK-macro pages, written once by Claude.
- **Reality arrives without asking.** Pin bumps, a key-by-key word merge and a "changed since you took it" list. A ledger that separates "not built yet" from "refused by the real service".
- **It sits inside the light tool.** Designers do not leave the tool Pilot A asks them to choose.

What holds it back:

- **The pages designers redesign are not takeable at first.** Check answers, the task list hub, the dashboard and the pickers stay real until a data source passes spike step 9, which is not a pass condition.
- **Research rounds can show the seams.** A new question on a taken page does not appear on the real check answers page. A removed required question shows a placeholder answer. A participant may see either.
- **Two processes.** The plants prototype's low uptake is blamed on this kind of setup. Docker on a designer's Mac or in Claude Code on the web is unproven.
- **Flow changes are what designers most want, and reordering real pages is not planned.** A designer must take the pages around a change. When those are live-data pages, they cannot.
- **New ideas to learn:** pin, take, let go, adopt, the ledger's two headings. Each is plain on its own, but together they are a mental model Heroku never asked for.
- **Nothing is proven live.** Every figure is "if the spike passes".

## Conditions before the combination goes into the plan

1. **A designer, not Sam, runs the spike's fresh start** from their own tool, Claude Code on the web included. If that cannot run the real image, a hosted base per designer is part of the base increment, not a fallback.
2. **Spike step 9, or the answers mirror, becomes a pass condition** for any research round. Live-data pages are the ones designers have actually redesigned.
3. **No participant sees a placeholder or a missing answer.** A research round on the base passes only when every question a participant answered appears on check answers.
4. **Pilot B includes a research round on the base**, not only one taken page and one words change.
5. **Pilot A measures setup:** one command to start, no Docker install asked of a designer, and the hosted copy running both processes behind one password.
6. **The pin bump report and the ledger are read by a designer** in the spike, and they can say what to do next without help.
7. **A designer can add a new page between two real pages** without taking a live-data page.
8. **Taken pages match the real app's chrome and govuk-frontend version**, so a participant cannot spot which pages are prototype.

## Calls I made

- **Lite is scored lower than the earlier UCD judge's 6.** This brief weighs Kit editing and choosing it over Heroku; the earlier score weighed fidelity.
- **The bridge is scored on increments 9 to 11 and Pilot B only**, not on the whole plan, which the earlier judge scored 8.
- **I treated "pages designers change most" as unproven** and used the dashboard evidence instead. It still supports the same concern.
- **I did not update `README.md`'s scores table.** The engineering judge has not scored the combination yet; add both scores together.
