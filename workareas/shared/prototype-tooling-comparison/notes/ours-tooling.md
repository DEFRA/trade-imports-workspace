# Our prototype tooling: how it works, what works, what it costs

Notes on the workspace-side tooling we built for designers working on the
high-risk plants prototype. Written 10 December 2026 from the code on
`origin/main` of both repos, CI logs and the `gh-pages` branch.

Path prefixes:

- `workspace:` is this repo (`trade-imports-workspace`)
- `prototype:` is `repos/trade-imports-plants-prototype`, read from `origin/main`

## Summary

- The tooling is large and genuinely clever. The two features Sam singles out — the auto-generated service map and the auto-generated demo videos — are real, built from the running engine, and still pass in CI today.
- **But the shared output is broken.** The published demo page and service map have not updated since 27 October 2026.
- Every publish to the site root since 28 October has failed with an HTTP 500 on `git push`, and the job still reports success. Pull request publishes fail the same way.
- The 27 October publish was the last to walk only the real journey. The first run to walk all three walked sets failed.
- **Designers are not using it.** One designer made 5 commits to the plants prototype's releases (13 October to 2 November).
- Three designers made 86 commits to the old Heroku prototype since 1 October, and committed there on every working day of December so far but the 1st.
- **It is heavy.** About 14,700 lines in the workspace skill and about 59,000 lines of prototype-owned scripts, docs and seeding, with 17 `designer:*` npm scripts and 4 multi-agent workflows.
- **A designer's set-up cost is high.** The workspace clone, Node 26, `tim`, Claude Code, GitHub write access, and a Claude session opened at the workspace root. Every change goes through an agent following long reference files.
- **What is worth keeping** is the generation idea: a journey's examples become walked videos and a stakeholder page, and its flow becomes a map, with no one writing a test or drawing a diagram.

## Contents

1. The shape of it
2. Feature by feature
3. The auto-generated service map, in depth
4. The auto-generated demo videos and demo page, in depth
5. Publishing to GitHub Pages, and why it is stale
6. Adoption evidence
7. What it costs a designer
8. Sizes
9. Stale or wrong statements in our own docs

## 1. The shape of it

| Layer | What it is | Where |
| --- | --- | --- |
| Front door | One workspace skill, `prototype`, that only routes | `workspace:.claude/skills/prototype/SKILL.md` |
| Routing | Outcomes table, phrases table, branches, how every change ends | `workspace:.claude/skills/prototype/references/ROUTING.md` |
| Procedures | 19 top-level reference files (`ROUTING.md` and `house-conventions.md` among them) plus 5 subfolders, one per kind of request | `workspace:.claude/skills/prototype/references/` |
| Multi-agent workflows | 4 Workflow scripts (haiku runners, sonnet builders, opus judge) | `workspace:.claude/skills/prototype/workflow/` |
| Workspace command | `tim prototype setup` only | `workspace:tim/src/commands/prototype/setup.js` |
| Prototype scripts | 17 `designer:*` npm scripts, plus `new:set`, `reports:*`, `sync:upstream` | `prototype:package.json`, `prototype:scripts/designer/`, `prototype:scripts/reports/` |
| Example data | Examples made by replaying the real pages | `prototype:src/server/prototype-seed/` |
| CI and publishing | PR checks, walkthroughs, demo page, service maps, `gh-pages` | `prototype:.github/workflows/check-pull-request.yml`, `prune-reports.yml` |
| Designer docs | 14 guides plus recipes and GOV.UK notes | `prototype:docs/designers/` |
| History and proofs | Analysis, plan, trials, proofs of each feature | `workspace:workareas/shared/designer-prototyping/` |

The premise, in `workspace:.claude/skills/prototype/SKILL.md`:

- The prototype **runs** on its own, on stubs, at `http://localhost:3103` (`npm --prefix repos/trade-imports-plants-prototype run dev`).
- The workspace is where things are **built**: every reference reads the real `trade-imports-plants-frontend`, its recipes, `openspec/` and `docs/best-practices/`, so a designer's change comes out in house style.
- The designer never names a skill, a file or a command. Claude runs everything.

The core data model, in `prototype:` (see `docs/repos/trade-imports-plants-prototype.md`):

- A **set** is a folder under `src/server/app/sets/<id>/`.
- `high-risk-plants` is the real journey, synced weekly from plants-frontend.
- There are four sets on `main`: `high-risk-plants`, `plants-working`, `routing` and `sample-journey` (a placeholder template).
- A **design release** is a copy of every file the journey runs: `new:set` follows relative imports from the set's gateway and leaves tests and test-only files behind (`prototype:scripts/new-set/copy-set.js`, `reachableFrom`).
- `plants-working` started at 145 files (`676329e`) and has 163 now. The real set has 294, 71 of them tests (`prototype:src/server/app/sets/`).
- Each release records where it came from in `release.json`: `from`, `fromCommit`, `purpose` (working, research, frozen), and a `uuidMap` of question ids (`prototype:src/server/app/sets/plants-working/release.json`).
- `overrides.json` (170 lines) says which files are the prototype's own (`ours`), which upstream files it drops (`deleted`) and which it patches. The weekly sync obeys it (`prototype:overrides.json`, `prototype:scripts/sync-upstream/`).

## 2. Feature by feature

Columns: what it produces, how it is built, whether it works today, what it costs a designer.

| Feature | What it produces | How | Works today? | Cost to a designer |
| --- | --- | --- | --- | --- |
| `tim prototype setup` | A routing note in `CLAUDE.local.md`, a fetch-only `upstream` remote, an install of the prototype, a Jira and Confluence readiness line | `workspace:tim/src/commands/prototype/setup.js` (`upsertDesignerNote`, `ensureUpstreamRemote`, `installAll`, `probeAll`) | Yes. Tested in `setup.test.js` | Needs the workspace cloned and `npm --prefix tim link` first |
| Routing skill | Picks the right procedure from the designer's own words | `workspace:.claude/skills/prototype/SKILL.md` (155 lines, 12 rules) and `references/ROUTING.md` (292 lines) | Yes, as instructions. No automated test of routing | None directly. Slow: every request loads long reference files |
| Run the prototype | Pre-flight checks, the dev server, example links, a welcome table | `references/run-the-prototype.md`; `designer:preflight` (`prototype:scripts/designer/preflight/`) checks Node, packages, browser, port 3103 | Yes | Node 26 and a Playwright browser install |
| Design releases | Start, freeze, carry a change between, catch up with the real journey, retire | `references/design-release.md`; `new:set` (`prototype:scripts/new-set/`, 1,702 lines); `designer:release` (`prototype:scripts/designer/release/`) with `list`, `drift`, `orders`, `changes`, `freeze`, `carry`, `retire`, `remount` | Yes. Used by a real designer twice (`plants-working`, `routing`) | Each release is a full copy of the journey's code, so it drifts from the real journey |
| Whose file is it | "Yours" or "Belongs to the real service", per path | `designer:where` (`prototype:scripts/designer/where/`) reading `overrides.json` | Yes | None |
| Change the words | English and Welsh edited together; `[Welsh needed]` markers | `references/change-the-words.md` (560 lines); `designer:words` (find, page, Welsh report); `workflow/wording-sweep.js` (605 lines) for more than 5 pages | Script yes. Workflow never run for real (see 6) | Words live in `copy.en.js`/`copy.cy.js` JavaScript files, not in a content file a designer edits |
| Match the design | A page rebuilt from a Figma frame with GOV.UK parts, plus a design-gaps log | `references/match-the-design.md` and 7 subfiles; `match-the-design/scripts/components-we-have.js` (381 lines) lists what the prototype has wired up | Yes. Used once by a designer (dashboard, `prototype:` commit `ce34385`) | Designer exports a PNG; the agent edits Nunjucks |
| Custom patterns | A release's own Sass and scripts, only after the designer's recorded words | `references/custom-pattern.md`; `designer:mandate` writes `mandates.md`; `designer:check` enforces `app-<release>-` classes and quotes | Yes. Used once (4 patterns, mandate `m-2026-11-02-1` in `ce34385`) | Heavy ceremony: mandate, patterns.md, design-gaps.md for every non-GOV.UK element |
| Change the journey | New questions, pages, branches, moves, task-list changes | `references/change-the-journey.md` (344 lines) following the real repo's recipes | Yes in trials | Changes are to the obligation model, controllers and flow files: developer-grade code |
| Fake a service | Prototype-owned services (transporters, templates, address book, notification search) in the real `index.js`/`client.js`/`stub.js` shape | `references/fake-a-service.md` and 8 subfiles (`fake-a-service/fake-a-service.md` alone is 831 lines); `designer:service` | Yes. 4 services listed in `overrides.json` `ours` | High: every "what if" becomes a stub service, a client and a controller |
| Example data | Example notifications on the dashboard, with stable links | `references/example-data.md`; `prototype:src/server/prototype-seed/` replays the real pages with fixtures (`scenarios/high-risk-plants.js`) | Yes | Examples are JavaScript objects; good grammar (`label`, `slug`, `fixture`, `through`, `submit`, `amend`, `featured`, `story`) |
| Research sessions | A research release, errors off in one revertible commit, a participant sheet with one link per task | `references/research-session.md`; `designer:research` | Worked in trials (T5) | None beyond the agent's time |
| Check my change | A pass or fail table with plain causes and fixes | `references/check-my-change.md`; `designer:check` (`--quick`, `--full`, `--walk`) | Yes. CI runs `--full` on a throwaway release every PR | `--full` runs the whole unit suite (about 3,500 tests); `--walk` adds a browser walk |
| Show my change | A local gallery: before and after, error states, phone width, Figma beside it, axe results, video | `references/show-my-change.md`; `designer:show` (`prototype:scripts/designer/show/`, 13 modules) runs its own copy on port 3203+, writes to `.cache/designer/show/` | Yes | Local only; minutes for `--pages all` |
| **Walkthrough videos** | Every example walked page by page at a person's pace: video, a picture per page, trace, Playwright report | `designer:walkthrough` (`prototype:scripts/designer/walkthrough/`); spec generated at run time (`prototype:fit/walkthroughs/walkthroughs.walkthrough.spec.js`) | Yes. CI walks 22 stories in about 14 minutes; all pass (run 47768810565) | None to make. About 4 minutes locally for the real journey |
| **Demo page** | A GOV.UK-styled stakeholder page: featured journeys first, each with video and page strip | `prototype:scripts/reports/demo/` (`model.js`, `render.js`, `template.njk`, `demo.scss`) | Built in CI every run. **Published copy stale since 27 October** (section 5) | None to make; nothing to send that is current |
| **Service map** | Every page as a card with its picture, arrows with branch conditions in words, task-list groups as lanes; JSON too | `designer:service-map` and `reports:service-map` (`prototype:scripts/reports/service-map/`, 9 modules, about 3,100 lines) | Built in CI every run. **Published copy stale** (section 5) | None to make |
| Save and share | Format, check, commit message written from the change, optional PR, safe undo | `references/share-my-change.md` (534 lines); `designer:format`, `designer:save` | Yes | Git still underneath; pre-commit hook runs the full suite |
| Hand-off | A folder: `brief.md`, Jira-ready text, `ticket.json` for `tim jira create`, `upstream.patch`, screenshots | `references/hand-off.md` (400 lines), `raise-the-story.md`; `designer:handoff` (`prototype:scripts/designer/handoff/`, 13 modules) | Worked in trials. **Never used for real**: `prototype:handoffs/` holds only its README | Long: dry run, pictures, criteria, story, Jira dry run |
| Build it for real | Route C1 builds in plants-frontend through `frontend-change`; C2 writes a DISTIL request | `references/build-it-for-real.md`; `workflow/prepare-handoff.js` (554 lines) | Unproven: never run for real | Not designer work |
| Port a Kit page | An old Prototype Kit page rebuilt in a release with a fidelity grade | `references/port-a-kit-page.md`; `designer:kit`; `workflow/port-kit-page.js` (755 lines) | Trial T4 by hand only | None |
| Crit notes | A list of notes worked through: split, build, check, park, one gallery, one commit each | `workflow/design-session.js` (1,030 lines) | Unproven. The handover says the workflow scripts "have never run for real" (`workspace:workareas/shared/designer-prototyping/README.md`, section 3) | Needs the Workflow tool in the designer's Claude Code |
| Password | One shared password in front of the deployed prototype | `prototype:src/server/prototype-password/`; checked in CI's production boot check | Code yes | Maintainer sets a CDP secret |
| `tim capture` | Runs an app's FIT suite with tracing and lists pages it did not reach | `workspace:tim/src/capture/`, `tim/src/commands/capture/index.js` | Works, but **not part of the prototype tooling**: it serves requirements DISTIL, and no workarea has a `capture.json` today | Not designer-facing |

## 3. The auto-generated service map, in depth

### What it produces

- A page per set: `service-map/<set>/index.html`, plus `service-map.json` (the graph) and `screens.json` (which picture shows which page).
- An index of every set's map: `service-map/index.html`.
- Locally at `prototype:.cache/designer/walkthrough/site/service-map/<set>/`.
- Published at `service-map/<set>/` on the site root for `main`, `reports/pr-<n>/service-map/<set>/` for a pull request.
- What it looks like (from `workspace:workareas/shared/designer-prototyping/service-map/screens/high-risk-plants-diagram.png`): five lanes (Start, then the four task-list groups), a thumbnail card per page, a solid first-pass spine, orange numbered branch arrows, a blue task-list bus from the Overview, "↩ Overview" tags, "Sometimes asked" tags, dashed arrows from check your answers to declaration to confirmation.
- Below the diagram, a list per page: picture, address, when it is shown, why, what must be answered first, where it goes next (numbered to match), what reaches it, its questions with conditions in plain words, which stories reach it.

### How it is built

It asks the real engine, never parses source and never guesses (`prototype:scripts/reports/service-map/README.md`).

1. **Install the set in-process.** `install-set.js` (220 lines) imports a set's own files by path (`set.js`, `obligations/index.js`, `journeys/linear/flow/{flow,task-rows,run,entry-guard,section-captions}.js`, the hub controller, `config.js`) and calls the same `configure*`/`buildDispatch` seams the real composition root calls. No server, no session, no records. Any set, including a fresh design release, installs the same way.
2. **Enumerate the answer states.** `states.js` (369 lines) finds every obligation another obligation's `applyTo` gate names (a "decision"), separates routing decisions from field decisions, and makes one state per combination. It refuses past 256 states rather than draw an unreadable map.
3. **Ask the real navigation where each state goes.** `graph.js` (1,030 lines) calls `nextRunTarget`, `nextInSection`, `rowEntry` and the gate functions, then groups states that share a target into one minimised condition per decision.
4. **Read opaque gates.** A hand-written `gate: (scope) => …` is run against a recording `Proxy` (`probe-scope.js`). Known reads get fixed words ("when every task is complete", "when 'X' is answered"). Anything else is marked `condition.kind: "opaque"` and shown as "a rule in the page's code allows it".
5. **Name things from copy.** `titles.js` takes page titles from the owning controller's `copy.en.js`, and option labels from the page's own copy. A guessed title is flagged.
6. **Pick pictures from the walkthrough.** `screens.js` takes the walkthrough report and picks the best step picture per page, dropping one whose heading does not match the copy title. Pages no story reaches get a grey placeholder and a note naming the state that would reach them.
7. **Lay out and render.** `layout.js` (558 lines) lays out its own SVG on a fixed grid: lanes as columns, orthogonal arrows in gutters and buses. No Mermaid, dagre or ELK. `render.js`, `template.njk`, `service-map.scss` use real govuk-frontend macros and compiled Sass; no client JavaScript.

### Determinism

- `service-map.json` holds no timestamp, commit, absolute path or picture URL. Arrays have a fixed order.
- A test builds the same set twice and asserts byte-identical output (`prototype:scripts/reports/service-map/graph.test.js`, described in its README).
- The proof (`workspace:workareas/shared/designer-prototyping/service-map/proof.md`) built it twice and diffed: identical, including `index.html`.

### Proof it follows a designer's change

From the same proof file:

- A new release made with `new:set` mapped with no code change; its JSON differed from the real journey's only in the set name.
- Adding a page gate `(scope) => scope.answered('consignor')` produced new numbered branches with the right words, and no "rule the map cannot read".

### Uses for the agent, not just the designer

- `designer:service-map -- --set <id> --json-only` prints the graph so the agent can answer "what happens if they say no" or "which pages does potatoes skip" in words (`workspace:.claude/skills/prototype/references/show-my-change.md`, "Show the service map").
- `ROUTING.md` step 4 uses it to check what already holds before making a journey change.
- Hand-offs include the map link and the changed pages' conditions (`workspace:workareas/shared/designer-prototyping/service-map/IMPLEMENTATION.md`).

### Does it work today?

| Check | Result |
| --- | --- |
| CI builds every set's map | Yes: "Build the service maps" step in `prototype:.github/workflows/check-pull-request.yml`; the 7 December run built `plants-working` and `routing` maps |
| The canary maps a throwaway release on every PR | Yes: `designer:service-map -- --set ci-canary --no-open` in the "Design release canary" job |
| Published maps are current | **No.** The live `gh-pages` has maps for `high-risk-plants` and `sample-journey` only. `plants-working` and `routing` maps were built on 7 December but never reached the site (section 5) |

### Limits

- It depends on the obligation model and journey engine of the real plants frontend. It cannot map a plain Prototype Kit `routes.js`.
- Pictures need a walkthrough run first. Without one, every card is a placeholder.
- Opaque closure gates beyond the known-reads table show as unlabelled rules.

## 4. The auto-generated demo videos and demo page, in depth

### What they produce

- **Walkthrough stories.** One per labelled example in a set, plus one "What each page says when something is missing" story (`ERROR_STORY_NAME` in `prototype:scripts/designer/walkthrough/plan.js`) that sends each page empty first.
- Each story has a video (`.webm`), a JPEG per page named by the page's heading, a trace, and annotations: story text, example link, which fixture its answers came from, featured position.
- **The demo page.** "The plants prototype, walked through". Per set: up to 4 featured journeys in order, each with a one-line story, an embedded video, its length and page count, and a collapsed strip of page pictures. Then "Other journeys in this release", then "For the development team" (links to the service maps and the full Playwright report under `tests/`).
- Seen at `workspace:workareas/shared/designer-prototyping/stakeholder-walkthroughs/screens/demo-desktop-first-screen.png`.

### How the stories are generated

- Nothing is written per set. `prototype:scripts/designer/walkthrough/plan.js` reads every set's examples (`prototype:src/server/prototype-seed/scenarios/<set>.js`, else `scenarios/default.js`, else the set's happy-path scenarios) and turns each into a story.
- The spec `prototype:fit/walkthroughs/walkthroughs.walkthrough.spec.js` asks for that plan every run and makes one `describe` per set and one `test` per story. A new release or a new example appears in the next run with no test written.
- Each example is driven through the real pages with the fixture's answers. A page that will not move on from the screen has its answers sent directly, and the story says "Sent directly".
- Stories are documentation, not a gate. A story only fails when a page refuses its answers.
- The examples' grammar does the curation: `featured: <1-4>` and `headline` choose what leads the demo page; `story` is the sentence under it (`prototype:src/server/prototype-seed/scenarios/high-risk-plants.js`). With nothing featured, the first submitting example becomes "Send a notification from start to finish".

### Human pacing

- `prototype:scripts/designer/walkthrough/pace.js` and `human-pace.js`.
- Human pace (default): a reading pause of 1.5 s plus 60 ms per visible word, clamped to 2–6 s (4–8 s on final pages); a visible cursor glides to each control; typing at 70 ms a key, capped at 2.5 s per value; 400 ms after each choice; 500 ms on a button before pressing.
- Fast pace (`--fast`): every pause zero, for checking stories reach the end.
- Measured: 10 of 10 real-journey stories in 3 min 50 s locally; featured videos 1.5 to 2.7 minutes long (`workspace:workareas/shared/designer-prototyping/stakeholder-walkthroughs/proof.md`).

### How the demo page is built

- `prototype:scripts/reports/demo/` reads the walkthrough report (videos, pictures) and the merged report (for `tests/#?testId=` links).
- Nunjucks with real govuk-frontend macros and a Sass build in Arial (GDS Transport is not allowed off gov.uk).
- The poster image is the story's last page, so each video shows its outcome.
- On a pull request, `--changed-files` puts that PR's own release first.

### Locally

- `npm --prefix repos/trade-imports-plants-prototype run designer:walkthrough -- --set <id> --no-open`, then the designer runs `-- --show` themselves.
- Output at `prototype:.cache/designer/walkthrough/site/index.html`, with `site/tests/` holding the full report.
- The zipped `site/` folder works offline, except the trace viewer.

### Does it work today?

| Check | Result |
| --- | --- |
| CI walks every set | Yes. 7 December main run: "22 passed (13.9m)"; real journey 10 of 10, Working release 6 of 6, Routing 6 of 6 |
| CI builds the demo page | Yes, in "Merge the Playwright report" |
| The published demo page is current | **No.** It says "Updated 27 October 2026 (commit 01ac7cd)" |
| A pull request gets a working demo link | **No.** PR folders go by `peaceiris/actions-gh-pages`, a different push path, but it fails the same way: the 6 December run for pull request 41 pushed 1,768 files, got `HTTP 500` and `DEPLOYED: false` (run 47595517624). GitHub Pages' own build status is `errored` and the 10 December Pages build failed |
| Anyone has watched the videos | Only by person. The agent cannot view video (trial T8, `workspace:workareas/shared/designer-prototyping/README.md`) |

## 5. Publishing to GitHub Pages, and why it is stale

### How it is meant to work

From `prototype:.github/workflows/check-pull-request.yml`:

1. Triggers: every PR to `main`, every push to `main`, Mondays 07:00, and manual runs.
2. **FIT Tests** (gate) and **Walkthroughs** (documentation) run in parallel and upload blob reports.
3. **Merge the Playwright report** merges both, builds `site/` (demo page at the root, report under `tests/`, service maps under `service-map/`).
4. **Publish the Playwright report**:
   - A PR goes to `reports/pr-<n>/` through `peaceiris/actions-gh-pages`.
   - `main` checks out `gh-pages`, swaps the root content by hand in one commit, and `git push`es. Old `reports/main/` links redirect to the root.
   - A PR comment gives the link.
5. **Prune** (`prototype:.github/workflows/prune-reports.yml`, nightly at 03:17): removes PR folders older than 21 days, then **orphan-resets `gh-pages`** to one commit so old videos leave history.

### What actually happens

- The root publish step is `continue-on-error: true`. Its push fails, and the job still succeeds.
- The last root publish that worked was 27 October, 11:41 (run 40498039341, commit `01ac7cd`, `DEPLOYED: true`).
- Every `main` run since that reached the publish step has the same failure: 28 October, 2, 9, 16, 18, 20, 26, 27 and 30 November, 4, 6 and 7 December.
  - "2115" to "2671 files changed" (videos, pictures and traces)
  - `error: RPC failed; HTTP 500 curl 22 The requested URL returned error: 500`
  - `fatal: the remote end hung up unexpectedly`
  - then `DEPLOYED: false` and "GitHub Pages is not on (or publishing failed)"
- Runs checked: 40697861673, 41432320318, 42576729422, 43821512977, 44380714078, 44645554525, 45827988633, 45989184830, 46370978829, 47307970230, 47600902124, 47768810565 (`gh run view <id> --repo DEFRA/trade-imports-plants-prototype --log`).
- The nightly prune then force-pushes the old content as a fresh orphan commit, so `gh-pages` today is one commit (`70f0805`, 10 December) holding the 27 October site.
- GitHub reports the Pages site's status as `errored` (`gh api repos/DEFRA/trade-imports-plants-prototype/pages`), and the 10 December Pages build failed.

### Likely cause

- The root swap pushes every video, picture and trace of every walked set in one commit.
- The last success (27 October) walked the real journey only: 10 stories, 1,678 files changed.
- The first failure (28 October) was the first run to walk all three releases with journeys: 22 stories, 2,115 files changed. `sample-journey` is not walked.
- So the pack grew past what GitHub accepts once the two design releases were walked. This is still an inference: nobody has measured the pack size.

### Effect

- The link our own skill `README.md` and `ROUTING.md` give designers and stakeholders shows the prototype as it was on 27 October.
- The `plants-working` and `routing` releases (the designer's own work) have never appeared on the published site.
- Nothing alerts anyone, because the job is green.

## 6. Adoption evidence

| Measure | Plants prototype (ours) | Old Heroku prototype |
| --- | --- | --- |
| Designer commits since 1 October 2026 | 5 to releases on `main`, all by one designer (`theboypayne`), 13 October to 2 November. 2 more on an unmerged branch (see "Added by the checker") | 86, by three designers (54 `nmcw-ee`, 22 `MrMister-88`, 10 `theboypayne`), 34 of them merge commits, up to 9 December. Sam made 21 more |
| Last designer commit | 2 November 2026 (`prototype:` `ce34385`) | 9 December 2026 |
| Real hand-offs written | 0 (`prototype:handoffs/` holds only `README.md`) | Not applicable |

Sources:

- `git -C repos/trade-imports-plants-prototype log origin/main -- src/server/app/sets/ ':!src/server/app/sets/high-risk-plants'`
- `git -C <scratchpad>/repos/GB-notification-service log --since=2026-10-01 --format='%an'` (`main`; `--merges` for the merge count)
- `git shortlog -sn origin/main` in the prototype: 251 of 320 commits are Sam's.

What the 5 designer commits show:

- The suite did work for a designer when used. The dashboard commit (`ce34385`) has the commit message the suite writes: `Pages:`, `Recipe: match-the-design`, `Design gaps: 7 added, 5 closed`, `Patterns: 4 added`, `Welsh needed: 59 strings`, `Asked by: m-2026-11-02-1`.
- The `routing` release (`a6e4a59`) is a conversational "find" journey: 306 lines of controller and 100 of conversation logic, written by an agent for a designer exploring an idea.
- Two of the five are just "start a design release", each copying the journey's runtime files (145 files for `plants-working`).

## 7. What it costs a designer

### Once

From `workspace:.claude/skills/prototype/README.md` and `references/run-the-prototype.md`:

1. A GitHub account in DEFRA with write access to the prototype.
2. The workspace cloned (by default `~/git/defra/trade-imports-workspace`), and the prototype cloned under `repos/`. The house-conventions step also reads `repos/trade-imports-plants-frontend`.
3. Node.js 26 (the `.nvmrc` major).
4. Claude Code.
5. `npm --prefix tim link`, then `tim prototype setup`.
6. A Playwright browser (`npm run playwright:install`) for pictures and walkthroughs.
7. Git name and email and `gh` auth to save and share.

### Every change

- Open Claude Code at the **workspace root**, never in the prototype folder (rule 9 in `SKILL.md`; a bare `git` acts on the workspace repo).
- Say what you want. The agent loads `SKILL.md`, then `ROUTING.md`, then one or more references of 150–830 lines each, then `house-conventions.md`.
- Every change ends the same way (`ROUTING.md`, "How every change ends"): a before picture, `designer:check`, `designer:show`, the agent reads the pictures, then the hand-off line.
- Saving runs `designer:format` and the pre-commit hook, which runs format, lint and the full unit suite.
- The designer cannot edit the real journey's files, `engine/`, `model/`, `flow/`, `shared/` or `layout.njk` (rule 10). Everything goes in their release folder.

### Where the weight comes from

| Source of weight | Example |
| --- | --- |
| The prototype is the real app's code | Changing a question means editing the obligation model, controllers and `copy.en.js`/`copy.cy.js`, not a template and a route |
| Each release copies the journey's runtime code | `plants-working` is 163 files; drift and carry need `designer:release drift` and `carry` |
| Ownership rules to protect the weekly sync | `overrides.json` (170 lines), `designer:where`, frozen releases, `handoff/*` branches |
| Governance of non-GOV.UK patterns | Mandates, `patterns.md`, `design-gaps.md`, `app-<release>-` class checks |
| House conventions on throwaway code | Every stub service follows the real `index.js`/`client.js`/`stub.js` shape and doc comment rules |
| Agent instructions | About 11,000 lines of skill Markdown the agent may load |

### Speed

- `designer:walkthrough` on the real journey: about 4 minutes locally (`stakeholder-walkthroughs/proof.md`).
- CI end to end for a demo link: about 28 minutes on the 7 December run (07:04 to 07:32).
- `designer:check --full` runs about 3,500 unit tests (`stakeholder-walkthroughs/proof.md` reports 3,513 passed).

## 8. Sizes

Lines counted on `origin/main` of each repo, tests included.

| Part | Files | Of which tests | Lines |
| --- | --- | --- | --- |
| `workspace:.claude/skills/prototype/` (tracked) | 55 | 1 | about 14,700 |
| of which `workflow/*.js` | 4 | 0 | 2,944 |
| `prototype:scripts/designer/` | 193 | 81 | 36,905 |
| `prototype:scripts/reports/` (demo, service map) | 33 | 13 | 7,125 |
| `prototype:scripts/new-set/` | 16 | 6 | 1,702 |
| `prototype:scripts/sync-upstream/` | 13 | 7 | 1,824 |
| `prototype:src/server/prototype-seed/` | 26 | 11 | 3,811 |
| `prototype:src/server/prototype-support/` | 25 | 11 | 2,564 |
| `prototype:docs/designers/` | 28 | 0 | 5,311 |
| `workspace:tim/src/commands/prototype/` | 4 | 2 | small |
| **Prototype-owned total** (the seven `prototype:` rows) | 334 | 129 | about 59,200 |

## 9. Stale or wrong statements in our own docs

| Statement | Where | Reality |
| --- | --- | --- |
| The demo videos "update after the checks run" | `workspace:.claude/skills/prototype/README.md`, "Sharing your work" | The root publish has failed silently on every `main` run since 28 October; the site shows 27 October |
| "it never touches the root report" | `docs/repos/trade-imports-plants-prototype.md`, CI section; `prune-reports.yml` header | Prune orphan-resets the whole branch every night. It keeps the root's content, but that content is the stale copy |
| "deployedUrl: null" — the prototype is not deployed yet | `prototype:scripts/designer/prototype.json`; `README.md` decision 5 | CDP dev deploys it on every merge (latest `0.30.0`, 6 December, in `DEFRA/cdp-app-deployments` `environments/dev/public/trade-imports-plants-prototype.json`). The address was never recorded. An open pull request (number 26) would keep it out of the public repo on purpose and send it to each designer privately |
| Skills live in the prototype repo | `workspace:workareas/shared/designer-prototyping/README.md` (28 September) | They moved to `workspace:.claude/skills/prototype/`; the prototype keeps only `.claude/rules/` and `settings.json` |
| The workflow scripts "have never run for real" | Same README, section 3 | Still no evidence of a real run in any workarea log |

## Added by the checker

### The publish has been broken for six weeks, not two

- No root publish has worked since the one that made the live site (27 October, run 40498039341).
- Runs from 2 to 16 November also had a red FIT Tests job, but their publish step still ran and failed with the same HTTP 500.
- Nobody noticed for six weeks because every publish step is `continue-on-error: true` (`prototype:.github/workflows/check-pull-request.yml`, steps "Publish the root report to gh-pages" and "Publish to gh-pages").

### The designer tried to cut the video wait and keep the address private

The designer (`theboypayne`) wrote two more commits on 28 October, on `chore/NO_JIRA-designer-push-without-video`. They are in open pull request 26 and not on `main`.

| Commit | What it does | Why, in the designer's words |
| --- | --- | --- |
| `6e5a563` | A push to `main` with `[no video]` in its message skips the walkthroughs | "The walkthroughs take 25 to 50 minutes. A designer pushing to main wants the deployed prototype to share with colleagues" |
| `ca38ec8` | Keeps the deployed address out of `PROTOTYPE.md` and `deployedUrl` | "The deployed prototype uses stub sign-in, and its password is optional, so the address now goes to each designer privately" |

- So `deployedUrl: null` is partly a choice, not only something forgotten. `main`'s `PROTOTYPE.md` and `README.md` still ask the maintainer to fill it in.
- The video wait was a real pain point for the one designer who used it. Their pull request has sat unmerged since 28 October.

### Who commits to the plants prototype

- Sam made 251 of the 320 commits on `main` (`git shortlog -sn origin/main`: 174 as "Sam Farrington", 77 as "samfarrington").
- Across every branch, `theboypayne` is the only designer: 7 commits, the last on 2 November.

### Small facts checked and confirmed

- The live `gh-pages` holds `index.html`, `demo.css`, `tests/`, `service-map/` (maps for `high-risk-plants` and `sample-journey` only) and `reports/main/` (the redirect). No pull request folders.
- The determinism test is `prototype:scripts/reports/service-map/graph.test.js` line 183: it builds the real set again and compares the serialised bytes.
- `tim prototype` has one subcommand, `setup` (`tim prototype --help`).
- `.nvmrc` is `v26.13.1`; `overrides.json` is 170 lines; `docs/designers/` has 14 guides plus `gov-uk/` and `recipes/`.
