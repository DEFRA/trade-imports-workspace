# Plan: graft the NRF team's best ideas onto the plants prototype

What this is: one of the plans for giving our user-centred design (UCD) team its own version of the Nature Restoration Fund (NRF) team's content-driven prototype setup.

This plan's angle is **engineering-aligned**.

- Keep `trade-imports-plants-prototype` (a copy of the real plants frontend running on stubs) as the base.
- Graft the NRF team's best ideas into it: words as files, flow diagram, screen wall, scenarios, preview, research aids and handoff dates.
- The prototype and the real service stay close, because the prototype keeps running the real service's code.

It builds on three write-ups in `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/`: `their-setup.md`, `our-setup.md` and `feature-comparison.md`.

Path prefixes name the repo:

| Prefix | Repo |
| --- | --- |
| `trade-imports-plants-prototype/` | Our engineering-aligned prototype, read at `origin/main` |
| `trade-imports-plants-frontend/` | The real high-risk plants service |
| `GB-notification-service/` | The old Heroku prototype the designers use today |
| `content-driven-prototype/` | The NRF team's "fresh", generic version |
| `nrf-prototypes/` | The NRF team's live project prototype |
| `trade-imports-workspace/` | This workspace |

## Summary

- **Three decisions lead this plan, and each changes scope.**
  - The real plants frontend's words move from JavaScript into markdown files. That is a change to an engineering repo, not only the prototype.
  - The pilot covers plants only. Live animals, germinal products and the cross-journey dashboard stay on the Heroku prototype until an animals prototype exists.
  - Designers still cannot change flow or add pages without Claude and code. That is the main thing lost against the NRF setup.
- **9 increments.** 7 committed, 1 after the pilot and 1 that depends on the NRF team.
- **Repair comes first.** The sync is 52 commits behind, the published demo page is six weeks stale and the agent settings are wrong. Designers will not adopt a base that is visibly broken.
- **Preview is the foundation.** Their screen wall, compare page and picture export all rest on "open any page in any state from a URL". We build that first, on our examples.
- **Words become files that anyone can edit.** One markdown file per page, English and Welsh, loaded into the same shape the code uses today. The weekly sync then carries word changes both ways.
- **A word-only design release stops copying code.** It is a folder of markdown files laid over the live real journey. The sync cannot break it, and it never drifts in code.
- **We keep our generated outputs.** The service map becomes the live flow diagram inside the prototype. Walkthrough videos stay, for featured examples only.
- **The UCD team pilots before anything is retired.** One plants design round, run end to end on the grafted prototype, with the Heroku prototype untouched beside it.
- **We share back.** Talk to Henry Neves-Charge's team early, offer our fixes, and propose one shared package for the tools that do not depend on either engine.

## What we take, keep and leave

### From the NRF setup

| Their idea | We take it? | How it lands here | Increment |
| --- | --- | --- | --- |
| Words in one markdown file per page (`content-driven-prototype/content/<id>/pages/<page>.md`) | **Yes, adapted** | `copy.en.md` and `copy.cy.md` beside each real page, loaded into today's copy shape | 4 |
| Flow as YAML (`journey.yaml`) | **No** | Our flow is obligations plus one page order (`trade-imports-plants-frontend/src/server/app/flow/gates.js`). We draw it; we do not author it | — |
| Flow diagram (`content-driven-prototype/app/assets/javascripts/tools/flow-diagram.js`) | **Yes, as our own** | Our service map served live, with no CDN | 3 |
| Live screen wall (`content-driven-prototype/app/assets/javascripts/tools/screen-wall.js`) | **Yes** | One live card per page, ordered by the service map's rows | 3 |
| Compare side by side (`content-driven-prototype/app/views/tools/compare.html`) | **Yes** | A release against the real journey, desktop or mobile, with errors | 3 |
| Preview any page in any state (`buildContext` in `content-driven-prototype/app/lib/journey-engine/router.js`) | **Yes** | `?preview=<example>` plus `error`, `copy` and `embed` | 2 |
| Live scenarios (`?_scenario=`) | **Already have** | Our examples, with stable links (`trade-imports-plants-prototype/src/server/sets-index/examples-controller.js`). We add a Scenarios tab | 2 |
| Copy variants (`page~b.md`) | **Yes** | `copy.en~b.md`, refused if its keys differ from the original | 4 |
| Live reload on save (`content-driven-prototype/app/lib/journey-engine/watch.js`) | **Yes, for words** | Markdown changes reload the tab with no server restart | 4 |
| Picture export (`content-driven-prototype/app/lib/journey-engine/screenshots.js`) | **Yes** | Zip from the wall: mobile, errors, date stamp. Local and CI | 3 |
| Research footer: participant details, errors off, facilitator and survey links (`content-driven-prototype/app/routes/research.js`) | **Yes** | A footer on research releases; errors off becomes a session switch, not a commit | 6 |
| Mock sign-in pages (`content-driven-prototype/app/lib/mock-sign-in.js`; `nrf-prototypes` Defra ID pages) | **Partly** | A Defra ID look-alike page for research sessions only | 6 |
| Handoff date per page, git tags, "changed since handoff" (`content-driven-prototype/app/lib/journey-engine/history.js`) | **Yes, adapted** | A date per page in a release, a tag per handoff, and "changed" that also watches flow and obligations | 7 |
| Frozen live copy of a handed-over page (`content-driven-prototype/app/routes/handoffs.js`) | **Not at first** | Frozen pictures plus the tag. Live frozen copies only if the pilot asks for them | 7 |
| Agent guards: shared copy, latest version (`nrf-prototypes/.claude/hooks/`) | **Yes** | Wire our existing edit guard, and add an ask-first rule for shared copy | 1, 4 |
| Tests that read copy from content (`content-driven-prototype/tests/e2e/test-conventions.spec.js`) | **Partly** | Our copy tests already read the copy source. We add the "no hard-coded copy" check to prototype browser specs | 4 |
| Generated homepage with "Design changes" bullets | **Yes** | Added to our set chooser, with the Heroku index's status groups and dates | 3 |
| Their journey engine | **No** | It cannot express dates, add-another, task lists or obligation gates without code (`their-setup.md`, "Limits and risks") | — |

Their code is under the Open Government Licence 3 and MIT (`content-driven-prototype/LICENSES/`). We may copy it with attribution.

### From our own tooling

| Feature | Keep? | What changes |
| --- | --- | --- |
| Service map from the real engine (`trade-imports-plants-prototype/scripts/reports/service-map/`) | **Keep** | Served live at the tools hub. It becomes the flow diagram and orders the screen wall |
| Auto flow maps on GitHub Pages | **Keep the map, drop the Pages copy** | The live map replaces it, behind the prototype's password |
| Walkthrough videos and demo page (`trade-imports-plants-prototype/scripts/designer/walkthrough/`, `scripts/reports/demo/`) | **Keep, smaller** | Featured examples only, built nightly or on request, not on every push |
| Weekly upstream sync (`trade-imports-plants-prototype/scripts/sync-upstream/sync.js`) | **Keep and fix** | It also carries markdown words. Word-only releases cannot be broken by it |
| Examples made by replaying real pages (`trade-imports-plants-prototype/src/server/prototype-seed/`) | **Keep** | They become the preview states and scenarios |
| Code design releases and their drift measure (`trade-imports-plants-prototype/scripts/designer/release/`) | **Keep, for page and flow changes** | Word-only changes use the lighter word-only release |
| Ownership check, plain-English checks (`designer:where`, `designer:check`) | **Keep** | — |
| Hand-off as a Jira story plus a patch (`designer:handoff`) | **Keep** | It reads handoff dates instead of asking which pages |
| Research mode as a revertable commit (`designer:research`) | **Replace** | A session switch in the research footer |
| Local gallery (`designer:show`) | **Keep for accessibility and Figma** | Day-to-day viewing moves to the wall |
| 4 multi-agent workflows, Kit page port | **Decide after the pilot** | None has run for real (`our-setup.md`, "What has never run for real") |

### From the Heroku prototype

| Idea | Where it lands |
| --- | --- |
| Index grouped by status with "Last updated" (`GB-notification-service/app/views/index.html`) | Set chooser, increment 3 |
| "As built" differences per page (`GB-notification-service/app/views/design-release-1-built/_build-differences.html`) | Compare page and drift, increment 3 |
| Two designs of one feature by query string | Copy variants for words (increment 4); code releases for layout |
| Demo start routes | Already our example links |
| Realistic commodity and postcode data (`GB-notification-service/scripts/build-postcode-addresses/`) | A small subset into prototype data, increment 6 |

## The increments

Each increment ends with something a designer can do that they could not before.

| # | Increment | A designer can, at the end | Scope | Risk |
| --- | --- | --- | --- | --- |
| 1 | Repair the base | Open a deployed prototype that matches today's real service, with a current demo page | Small | Low |
| 2 | Any page, any state, from a URL | Send a link to any page, filled from an example, in an error state | Medium | Medium |
| 3 | Tools hub | See every screen and the live flow on one page, compare a release with the real journey, export pictures | Large | Medium |
| 4 | Words as markdown | Change a page's words in a text file, without Claude, and see it on save | Large | High |
| 5 | Word-only releases | Make a design release that changes only words, with no code copied | Medium | Medium |
| — | **Pilot gate** | One real plants design round on the grafted prototype | — | — |
| 6 | Research aids | Run a research session from the prototype: participant name, errors off, facilitator links, survey | Medium | Low |
| 7 | Handoff dates | Mark a page ready for development, and see when it changed since | Medium | Medium |
| 8 | Slim down | Work with a shorter skill and fewer commands | Medium | Low |
| 9 | Share back with the NRF team | Use tools that both teams maintain | Large | High, depends on another team |

Increments 1 to 5 come before the pilot. Increments 6 and 7 can start once 2 has landed, in parallel with 4 and 5, so the pilot has them if it is ready.

### 1. Repair the base

What we build or fix:

- Merge the waiting weekly sync, so `main` is current (`trade-imports-plants-prototype` pull request 42; 52 upstream commits behind).
- Make the sync's own failure name the failing test (`trade-imports-plants-prototype/scripts/sync-upstream/summary.js`).
- Fix GitHub Pages publishing, which has failed since 28 October behind `continue-on-error: true` (`trade-imports-plants-prototype/.github/workflows/check-pull-request.yml`). Publish one orphan commit per run, and featured videos only.
- Settle the designer's open pull request that skips videos on push and keeps the deployed address private (pull request 26).
- Wire the prototype's own `.claude/settings.json`: remove the deleted Sonar hooks and wire the edit guard (`trade-imports-plants-prototype/scripts/designer/hooks/guard-edit.js`).
- Correct the stale docs: "It is not deployed yet" in `trade-imports-plants-prototype/PROTOTYPE.md`, and the handover in `trade-imports-workspace/workareas/shared/designer-prototyping/README.md`.
- Confirm the shared password is set on CDP (`trade-imports-workspace/workareas/shared/designer-prototyping/password/cdp.md`). CDP is a platform repo, so Sam sets it in the Portal.

A designer can, at the end: open the deployed prototype, see today's real journey, and send a demo page that is current.

### 2. Any page, any state, from a URL

What we build:

- A prototype-owned preview layer in `trade-imports-plants-prototype/src/server/prototype-preview/`, listed as `ours` in `trade-imports-plants-prototype/overrides.json`.
- `?preview=<example-slug>` loads that example into a throwaway session and renders the page. The visitor's own answers are never overwritten. That fixes a weakness in theirs (`keepSampleAnswers` in `content-driven-prototype/app/lib/journey-engine/router.js`).
- `&error=1` renders the page as if submitted blank, through the real validation. No error state is hand-written.
- `&embed=1` hides the header, footer and banners, for the wall.
- A Scenarios tab per set: every example, the page it stops at, and a "start here" link that opens it for real.
- One `patched` line in `trade-imports-plants-prototype/src/server/router.js` to mount it.

Why first: their wall, compare page and picture export are all built on preview URLs (`their-setup.md`, "Preview mode: the foundation").

A designer can, at the end: paste a link in a crit or a ticket that opens one page, filled with a realistic example, in its error state if they want.

### 3. Tools hub

What we build, at `/tools/<set>` inside the running prototype, behind its password:

| Tab | What it shows | Built from |
| --- | --- | --- |
| Flow | The service map, drawn live, branch conditions in words | `trade-imports-plants-prototype/scripts/reports/service-map/graph.js`, run in-process |
| Screens | Every page as a live, scaled card; one row per step; branches captioned by how you reach them | Preview URLs, ordered by the service map's rows |
| Scenarios | From increment 2 | Examples |
| Compare | A release beside the real journey, or two copy variants: desktop or mobile, with or without errors | Preview URLs on two sets |

Also in this increment:

- **Picture export.** One page, or a zip of all of them: desktop or mobile, error states, a date stamp. Runs locally and in CI, reusing the walkthrough's Playwright set-up. CDP's image has no browser, so the hosted copy links to the latest CI zip.
- **A better set chooser.** Status groups and "Last updated" from the Heroku index. A "Design changes" list per release, written in `release.json`.
- **Lazy loading on the wall** from the start, because NRF's wall became heavy enough to need a troubleshooting guide (`nrf-prototypes/docs/troubleshooting-screen-wall.md`).
- **No CDN.** Our map lays out its own SVG, so it works offline. Theirs needs ELK from jsDelivr.

A cheap check with the UCD team happens here: show them the hub on the real journey and on `plants-working`, and note what they ask for.

A designer can, at the end: see every screen and the whole flow of a release on one page, compare it with the real journey, and export pictures for a deck.

### 4. Words as markdown

This is the biggest and riskiest increment. It changes the real service, so it follows the engineering rules: a branch of the same name in each repo it touches, and canary first on one page.

What we build, in `trade-imports-plants-frontend` first:

- Each page's words move from `copy/copy.en.js` to `copy/copy.en.md`, and Welsh to `copy/copy.cy.md`.
- Front matter holds the short strings (title, legend, hint, option labels, errors). The body holds longer prose, with GOV.UK classes.
- A small loader turns the file into the same object today's code reads. Every controller keeps calling `copyFor({ en, cy })` (`trade-imports-plants-frontend/src/server/app/shared/copy.js`). About 100 files use it; none needs to change.
- Words that hold a number, such as `typeHints: (days) => ...` in `commodity-type/copy/copy.en.js`, become `{{ days }}` placeholders that the loader turns back into functions.
- The existing copy tests keep running against the loaded objects: same keys and shape in English and Welsh (`trade-imports-plants-frontend/src/server/app/copy-parity.test.js`, `copy-convention.test.js`).
- Canary: `commodity-type`, the smallest page. Then the rest of the plants pages.

Then in the prototype:

- The weekly sync brings the markdown files in.
- In development, a change to a `.md` file reloads the open tab with no server restart. Nodemon ignores `*.md`, as it already ignores release assets.
- **Copy variants.** `copy.en~b.md` beside the original, chosen with `?copy=b` or on the compare page. The loader refuses a variant whose keys differ, the same rule as their loader (`buildCopyVariants` in `content-driven-prototype/app/lib/journey-engine/loader.js`).
- **Agent guard.** Claude asks before it writes to shared words (`src/server/app/shared/copy*`), as NRF's hook does (`nrf-prototypes/.claude/hooks/guard-written-copy.sh`).
- A "no hard-coded copy" check for the prototype's browser specs, after `content-driven-prototype/tests/e2e/test-conventions.spec.js`.

Why in the real app and not only the prototype:

- A prototype-only format would make every copy file a `patched` file. Each sync would conflict on words the real team changes.
- With one format, a word change made in the prototype can move to the real service as a file, not a rewrite.
- Content designers can review and edit the real service's words in the same format.
- The animals frontend runs the same platform (`ours-real-app.md` notes, "The animals twin"), so the loader serves animals and germinal products later.

A designer can, at the end: open a page's words in a text file, in GitHub's web editor or locally, change them without Claude, and see the change on save.

### 5. Word-only releases

What we build:

- A new kind of design release that copies no code. It is a folder of markdown files, `src/server/app/sets/<release>/words/<page>/copy.en.md`, laid over the live real journey.
- The release mounts at `/<release>` and runs the real journey's code with its own words.
- `designer:release` lists it with its kind, and `new:set` gains a `--words-only` option (`trade-imports-plants-prototype/scripts/new-set/`).
- The loader refuses a word-only release whose keys no longer match the real page, and names the page. That is the only way the sync can affect it.
- Moving its words to the real service is copying the files. `designer:handoff` writes that as the patch.

Why: a code release copies 163 files and drifts from the day it is made (`trade-imports-plants-prototype/src/server/app/sets/plants-working/`). One sync broke both releases and took a 568-file pull request to fix. Most crit and research changes are words.

A designer can, at the end: start a design release for a content round with one command, knowing a sync cannot break it.

### Pilot gate

See "How the UCD team tries it", below. Increments 8 and 9 wait for the pilot's result.

### 6. Research aids

What we build, shown only on releases marked for research:

| Aid | What it does | Ours today |
| --- | --- | --- |
| Participant details | A footer dialog. The prototype uses the participant's name and business where it would otherwise show stub data | None |
| Errors off | A session switch: Continue without answering, blanks filled from the release's example | A revertable commit (`trade-imports-plants-prototype/scripts/designer/research/`) |
| Facilitator links | Per-task links in the footer, from the research sheet | An HTML sheet (`designer:research sheet`) |
| Survey link | A feedback link on every page | None |
| Defra ID look-alike sign-in | A page that looks like the real sign-in, any details accepted | Stub sign-in skips straight through (`trade-imports-plants-prototype/src/server/auth/stub-sign-in.js`) |
| Realistic data | A subset of the Heroku prototype's commodities and Companies House addresses | Stub services plus small JSON files |

Errors off needs one seam in the shared validation, so it is a `patched` file with a `why` in `overrides.json`.

A designer can, at the end: run a research session from the deployed prototype, with the participant's own name read back and no engineer on hand.

### 7. Handoff dates

What we build:

- A page in a release carries `handedOver: <date>` in its `page.js`. The wall's card menu writes it locally, or the designer types it.
- On push to `main`, CI tags `handoff/<release>/<date>`. The Publish workflow fetches full history, as theirs does (`content-driven-prototype/.github/workflows/publish.yml`).
- **"Changed since handoff" watches more than words.** It compares the page's feature folder, its flow entry and its obligations at the tag with today. Theirs watches only the page's markdown file (`gitHistory` in `content-driven-prototype/app/lib/journey-engine/history.js`). It compares contents, not commits, as NRF now does.
- The wall gains a "Ready for development" table: page, date, tag, changed or not, and frozen pictures from the export.
- `designer:handoff` reads the dates and writes one story for every page handed over on that date.
- In the real service, a page built from a handoff gets `maturity: 'agreed'` and openspec sign-off dates through the existing promotion (`trade-imports-workspace/.claude/rules/signed-off-pages.md`). The build loop's signed-off check then notices any later change.

A live frozen copy of a handed-over page is left out at first. Our pages are code, so freezing one means keeping old code running on a moving platform. The pilot decides whether pictures plus the tag are enough.

A designer can, at the end: mark a page ready for development, send developers its tag and pictures, and see when it changed after that.

### 8. Slim down, after the pilot

What we do, guided by what the pilot used:

- Retire commands and workflows the pilot did not use. Candidates: the 4 multi-agent workflows and the Kit page port (`trade-imports-workspace/.claude/skills/prototype/workflow/`, `trade-imports-plants-prototype/scripts/designer/kit/`).
- Shorten the `prototype` skill's references to match. Today a request loads long instructions (about 14,700 lines with references).
- Write a one-page designer guide in the shape of their content guide (`content-driven-prototype/content/README.md`): how to change words, start a word-only release, use the hub, hand over.

A designer can, at the end: learn the setup from one short guide.

### 9. Share back with the NRF team

Depends on Henry Neves-Charge's team agreeing. If they do not, we keep our copies and watch theirs (see "How it stays maintained").

What we propose:

- One shared package for the tools that do not depend on either engine: screen wall, compare page, picture export, research footer, handoff tags and history.
- Each engine supplies a small adapter: a list of pages, the flow as a graph, and a preview URL per page and state. Their engine already exposes these (`toFlowJson` in `content-driven-prototype/app/lib/journey-engine/flow.js`); ours comes from the service map.
- Their `content-driven-prototype/PLAN.md`, "Distribution decision", already plans a package later. This would be the first part of it.

A designer can, at the end: get fixes the NRF team makes to the wall or export, without us copying them by hand.

## What happens to each prototype

### The Heroku prototype

| When | What happens |
| --- | --- |
| Now to the pilot | Untouched. The designers keep using it for everything (`GB-notification-service`) |
| During the pilot | Plants pilot work happens in the plants prototype. Live animals, germinal products and cross-journey work stays on Heroku |
| After a successful pilot | New plants design work starts in the plants prototype. Heroku stays live for its other journeys |
| Later, a separate decision | An animals prototype, built the same way against `trade-imports-animals-frontend`. Only then can Heroku be retired |

We take its ideas, not its code: the status index, "as built" notes and realistic data.

The design release 2.1 programme takes the Heroku prototype as its source (`trade-imports-workspace/workareas/shared/design-release-2-1/sources.json`). Nothing in this plan changes that.

### The plants prototype

- It stays the base. Every graft lands in it, as prototype-owned files listed in `overrides.json`, plus the few `patched` seams each increment names.
- Its code design releases stay for changes to pages and flow. Word-only releases take over word changes.
- `plants-working` and `routing` stay as they are. A designer may move their word changes into a word-only release later.
- The `sample-journey` placeholder can go once word-only releases prove more than one journey is served.

## How the UCD team tries it before committing

### Who

- The designer who made `plants-working` and `routing`. They have used both prototypes.
- A content designer, to test editing words without Claude.
- One more designer from the Heroku team, as a fresh pair of eyes.

### What they do, in one plants design round

| Task | Proves |
| --- | --- |
| Make a word-only release and change words on 3 pages by hand | Words as files work for a non-engineer |
| Run a crit from the tools hub: wall, flow, compare | The hub replaces screenshots and Figma for review |
| Ask Claude to change one page's layout or flow in a code release | Agent-driven change still works on the grafted base |
| Run one research session with real participants on the deployed prototype | Research aids are enough |
| Hand two pages to the plants frontend team | Handoff dates and stories reach real developers |

### How we judge it

| Measure | Pass |
| --- | --- |
| Word changes without an engineer or Claude | The content designer makes them unaided |
| Research | One session runs with real participants, without falling back to Heroku |
| Handoff | The plants frontend team builds from it and says what was missing |
| Preference | The pilot designers would start their next plants round here, not on Heroku |
| Breakage | No weekly sync breaks a word-only release |

If it fails:

- We stop after increment 7 and do not slim down or retire anything.
- The tools hub and markdown words still help engineers and content designers working on the real service.
- We record what failed in this workarea, and compare it with the other plans' angles.

## How it stays maintained

### Ours

| What | How |
| --- | --- |
| The weekly sync | Opens a pull request every Monday. A failure names the test. A person merges with a merge commit, never a squash (`trade-imports-workspace/docs/repos/trade-imports-plants-prototype.md`, "Merging a sync pull request") |
| The new tools | Each tool has unit tests and one browser test. The CI design release canary also runs the hub and a word-only release (`trade-imports-plants-prototype/.github/workflows/check-pull-request.yml`) |
| Markdown words | The real frontend's copy tests own the format. A format change is a real-app change, with its own checks |
| Silent failures | No publishing step keeps `continue-on-error: true`. A failed publish fails the run |
| Ownership | Sam owns the prototype. Name one plants frontend engineer as second owner of the markdown loader, because it lives in their repo |

### Theirs: talking to Henry's team

Henry said the fresh repo is out of date and he has no process to keep it current. He also said other teams are interested. So we offer help, not demands.

What we bring to a first conversation:

- What we took, and what we changed. For example, "changed since handoff" that watches rules too.
- Fixes we found reading their code, as pull requests to `DEFRA/content-driven-prototype`. Candidates from `their-setup.md`, "Engine risks": one broken journey takes down every journey; some condition typos fail open; preview overwrites the visitor's answers.
- Our two generated outputs, which they lack: human-paced walkthrough videos and a flow map with no CDN.
- The shared tool package idea, from increment 9.

What we ask:

- Whether they plan to keep the fresh repo up to date after their Prototype Kit 14 upgrade.
- Whether a shared package for the tools is welcome, and who would own it.
- How their content designer works day to day: what she edits, and what makes her ask for help.

### Watching their repos

- A scheduled agent run compares their tool files with our copies each month: `content-driven-prototype/app/assets/javascripts/tools/`, `screenshots.js`, `history.js`, `handoff-marks.js` and `research.js`, and the same in `nrf-prototypes`.
- It writes a short note to this workarea: what changed, and whether we want it.
- We copy fixes by hand until a shared package exists.
- We credit their work in each copied file's header, as the licence asks.

## Risks

| Risk | Likelihood | What we do |
| --- | --- | --- |
| The plants frontend team does not want words in markdown | Medium | Canary on one page and show them the copy tests still pass. Fallback: the loader lives in the prototype only, and we accept sync conflicts on words |
| The copy loader changes behaviour subtly, for example placeholder functions or Welsh shape | Medium | The existing copy tests run on the loaded objects. Canary first |
| Designers still do not adopt the plants prototype | High: one designer, 5 commits, last on 2 November | The pilot decides before anything is retired. Increments 1 to 5 still help engineers |
| A sync breaks a code release again | Medium | Word-only releases avoid it. The canary catches release machinery breaks. Drift is shown on the chooser |
| "Submit blank" does not give a useful error state on every page | Medium | Fall back to a named example with an error state for those pages, and list them |
| The screen wall gets slow | Medium | Lazy loading from the start, and one row per step |
| One person maintains it, as with Henry and his engine | High | A second owner for the loader. Tests on every tool. Slim down after the pilot |
| CDP runs one instance with memory sessions, so data resets on every deploy | Certain | Preview and examples make a reset harmless. Say so on the chooser |
| Their code and ours diverge after we copy | Certain | Monthly comparison; shared package if they agree |
| Work in this plan touches the real service, so it follows the workspace merge rule | Certain | Real-app pull requests wait for Sam's go. Prototype pull requests follow the same rule |

## What is lost

Against adopting the NRF setup more fully:

- **Designers cannot change flow by editing a file.** Branching and page order stay code, changed through Claude. Their `journey.yaml` has no equivalent here.
- **Designers cannot add a page without code.** A new page is still about 9 files (`trade-imports-plants-prototype/src/server/app/sets/high-risk-plants/docs/add-a-page.md`, 526 lines).
- **Set-up stays heavier than the Prototype Kit.** Node 26 and the workspace are still needed to run it locally. Editing words in GitHub's web editor is the only light path.
- **Quick, wild experiments stay costly.** Anything outside the real service's model is a code release, not a day's work as on Heroku.
- **We do not get their engine fixes for free.** We take tool ideas, not their engine, so only the tools can be shared.
- **No live frozen copies of handed-over pages at first.** Pictures and a tag only.
- **Animals, germinal products and cross-journey work are not covered** until an animals prototype exists.

Against what we have today:

- The GitHub Pages service maps go. The live map replaces them, behind the password.
- Walkthrough videos shrink to featured examples, built nightly or on request.
- Research mode as a commit goes, replaced by a session switch.
- Commands and workflows the pilot does not use are retired in increment 8.
- Engineers on the real plants frontend change words in markdown, not JavaScript.

## Calls I made

- I put the markdown loader in the real plants frontend, not only the prototype. Otherwise every copy file becomes a sync conflict, and words could not move back as files.
- I did not adopt their `journey.yaml`. Our flow is defined by what is owed, and a "next" rule cannot be turned back into obligation gates (`ours-real-app.md` notes, "Compiling content-driven files into the real app").
- I made "word-only releases" a separate increment. It is not an NRF feature, but it is what makes words as files pay off for our releases.
- I kept the pilot to plants, because the plants prototype is the only engineering-aligned base we have. That leaves the designers' animals work on Heroku.
- I counted 9 increments: 7 committed, increment 8 after the pilot and increment 9 dependent on the NRF team.
- I left live frozen copies out of the first handoff increment, because freezing code on a moving platform repeats the sync risk.
- I chose a monthly comparison of their repos rather than a nightly job, because their tools change in bursts.
