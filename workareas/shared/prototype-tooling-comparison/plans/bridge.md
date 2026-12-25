# Plan: the bridge

How trade imports gets its own version of the Nature Restoration Fund (NRF) team's content-driven prototype, from one angle.

The angle: **one content format as the shared source.** Designers write NRF-style markdown pages and a `journey.yaml` in a light prototype. A generator reads the real service into that format, and an adapter carries designers' work back to engineering.

Written 10 December 2026. Built on the analysis in `workareas/shared/prototype-tooling-comparison/`: `their-setup.md`, `our-setup.md`, `feature-comparison.md` and `notes/`.

Path prefixes name the repo: `content-driven-prototype/`, `nrf-prototypes/`, `GB-notification-service/` (the Heroku prototype), `trade-imports-plants-prototype/`, `trade-imports-plants-frontend/`, `trade-imports-animals-frontend/`, `trade-imports-workspace/`.

## Summary

- **The bridge is realistic for words and page inventory, one-way for flow, and not realistic for behaviour.** Build a narrow bridge, not a round trip.
- **Words can go both ways mechanically.** Our copy modules are plain objects keyed by page, and their pages are plain text keyed by page. A recorded map between the two makes a words change a patch.
- **Flow goes one way only.** We can turn our obligation gates into their "next" rules. A designer's "next" rule cannot become an obligation gate without an engineer deciding what is owed.
- **So the designer's flow changes reach engineering as requirements, not code.** A plain-English flow diff feeds the build loop we already have.
- **The generator replaces the plants prototype's upstream sync.** An "as built" copy of the real journey is regenerated from the real app, so designers always start from today's service.
- **Their engine needs four page types we rely on:** date input, conditional reveal, task list and add-another. We build them once and offer them back to the NRF team.
- **The UCD team tries the light tool on its own first.** No bridge work starts until designers have chosen it over the Heroku prototype for one real research round.
- **7 increments.** Two pilot gates. The Heroku prototype freezes and the plants prototype retires only after the second gate.

### Is the bridge realistic?

| Part of a journey | Real app to content | Content to real app | Verdict |
|---|---|---|---|
| Page list and order | Mechanical, from `flow.js` and `page.js` | Needs a person: a new page needs an obligation and about 20 files | One way, plus a brief |
| Words (headings, hints, labels, errors) | Mechanical, from `copy.en.js` | Mechanical, with a recorded map | Both ways |
| Words that are functions or keyed by state | Partly: called with known arguments | No: stays code | One way, flagged |
| Welsh | Not shown to designers | Marked `[Welsh needed]` | Engineering only |
| Branching | Mechanical for `equalsGate` and `includesGate` | No: "next" rules do not say what is owed | One way, plus a diff |
| Validation | Partly: error words yes, Joi rules no | Error words only | Words only |
| Check your answers | Simple rows yes, cards no | Row labels only | Mostly one way |
| Address pickers, hub, dashboard, amend | No | No | Hand-written custom pages |
| Handoff state | Mechanical: `maturity` and openspec signed-off dates | Mechanical: a handoff date starts a story | Both ways |

Sources: `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/notes/ours-real-app.md`, sections "Generating a content-driven journey from the real app" and "Compiling content-driven files into the real app".

Measured on plants: 6 of the 13 flow pages generate cleanly today, 1 with work and 6 need custom pages (same notes file). Animals and germinal products are not measured yet. Increment 3 measures them first.

## Why this angle, and why narrow

The real app's journey platform decides flow by what a notification owes, not by "next" rules.

- Save and continue goes to the next page in one page order that sits in a task row and applies (`trade-imports-plants-frontend/src/server/app/flow/navigation.js`, `isStep`; `trade-imports-plants-frontend/src/server/app/flow/gates.js`, `pageAppliesTo`).
- "Potatoes skip arrival status" is the arrival status obligation being out of scope for potatoes (`trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/obligations/sections/arrival.js`).
- Gate helpers carry `.metadata`, so a tool can read the condition (`trade-imports-plants-frontend/src/server/app/model/obligations/helpers/equals-gate.js`).

Their flow is first-match "next" rules per page (`content-driven-prototype/content/apply-juggling-licence/journey.yaml`).

| Question | Answer |
|---|---|
| Can we write their rules from our gates? | Yes. Walk the page order; turn each later page's gate metadata into a `when:` |
| Can we write our gates from their rules? | No. A rule says where to go. A gate says what is owed and why |
| Can we diff two of their journeys? | Yes, mechanically. Both are the same YAML shape |
| So what crosses back? | A diff between the designer's journey and the "as built" one, in plain words, as a requirement |

A full round trip would mean rebuilding the platform around "next" rules. That throws away boot guards, reachability analysis and signed-off checks (`trade-imports-plants-frontend/src/server/app/analysis/`, `trade-imports-workspace/.claude/rules/signed-off-pages.md`). We do not do that.

## What we build or take

### The pieces

| Piece | What it is | Take or build | Where it lives |
|---|---|---|---|
| The light prototype | Their engine, tools and content format | Take `content-driven-prototype` (Kit 14), port chosen NRF fixes | A new repo, `DEFRA/trade-imports-design-prototype`, cloned to `repos/` with `dockerStack: null` |
| Our page types | Date input, conditional reveal, task list, add-another | Build, as engine extensions | The new repo, kept in their own files |
| Custom pages | Address picker, commodities list, hub, dashboard | Build once as `type: custom` templates and hooks | The new repo |
| Reference data | Commodity list and postcode addresses | Take from the Heroku prototype | The new repo, read by hooks |
| The as-built exporter | Reads one set in-process and writes `journey.yaml`, `pages/*.md` and a source map | Build, reusing the service map's set install | The journey platform in `trade-imports-animals-frontend`, carried to plants by the engine sync |
| Words back | Turns a words change into a patch to `copy.en.js`, with Welsh marked | Build | `tim prototype words` |
| Flow back | A plain-English diff between a design and the as-built journey | Build | `tim prototype flow-diff` |
| Handoff to a story | A handoff date and frozen URLs into a story draft | Build on `ticket-creator` and `theme-ticket` | Workspace skill |
| Agent guidance | A short `CLAUDE.md` and their copy guard hooks | Take, then trim | The new repo |

### NRF fixes to port into the fresh repo

The fresh repo is 32 engine commits behind NRF (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/notes/nrf-diff.md`). Port these; leave the rest.

| Fix | Why we need it | NRF source |
|---|---|---|
| Background git snapshot for handoff history | One homepage spawned 276 git processes | `nrf-prototypes/app/lib/journey-engine/history.js` |
| "Changed since handoff" compares file contents | A revert or reformat no longer counts as a change | same |
| Hand over again on the same day | Designers hand over in bursts | same |
| UK postcode checking and email format on form fields | Our journeys ask for both | `nrf-prototypes/app/lib/journey-engine/validation.js` |
| `includes` condition, `:::each`, `\| list` filter | Commodities are lists | `nrf-prototypes/app/lib/journey-engine/expressions.js`, `markdown.js` |
| Screen wall: aligned branch rows, lazy loading | Our journeys are long | `nrf-prototypes/app/assets/javascripts/tools/screen-wall.js` |
| JPG export waits and clears cookies per screen | Reliable pictures | `nrf-prototypes/app/lib/journey-engine/screenshots.js` |
| Latest-version guard hook | "Check your answers" is in every version | `nrf-prototypes/.claude/hooks/guard-latest-version.sh` |
| Survey links and journey-wide research links | Research sessions | `nrf-prototypes/app/views/layouts/main.html` |

### How the bridge works

```text
Real app (animals or plants frontend)
  │  as-built exporter: page order, gates, copy, examples, maturity
  ▼
content/<set>-as-built/        regenerated, read-only to designers
  │  designer copies it into a design release (their family and version)
  ▼
content/<set>-<release>/       designers edit words and flow here
  │
  ├─ words diff  ──►  patch to copy.en.js, Welsh marked  ──►  pull request through frontend-change
  ├─ flow diff   ──►  plain-English change list          ──►  requirements for the build loop
  └─ handoff date ─►  tag and frozen URLs                ──►  story draft
```

- **The source map.** The exporter writes `content/<set>-as-built/.source.json`: for each page, its feature folder, each string's copy leaf and the real app's commit. Designers never open it. Words back reads it.
- **A release remembers its base.** The design release's `homepage:` block records which as-built commit it was copied from. "Drift" is the as-built journey then against now, so designers see when the real service moved under them.
- **Unsupported pages fail loudly.** The exporter lists every page it wrote as `type: custom` and why. It never drops a page.

## Increments

7 increments. Each ends with something a designer can do.

| # | Increment | What a designer can do at the end | Scope | Risk |
|---|---|---|---|---|
| 1 | Stand up the light tool | Write a small germinal products slice in markdown and YAML, see it on save, use the screen wall, flow diagram, scenarios and handoff dates, on a hosted password-protected URL | New repo from the fresh one; port the fixes above; CDP service; trimmed `CLAUDE.md` and copy guard | Low. Their engine is proven at NRF |
| 2 | Our page types | Build date, conditional reveal, task list and add-another pages without code; use real commodity and postcode data | 4 engine extensions with loader checks and tests; reference data from the Heroku prototype | Medium. Add-another is the first list concept in their engine |
| **Pilot A** | **Does the UCD team choose the tool?** | See "The pilot" | — | — |
| 3 | As-built import | Open today's real germinal products, live animals or plants journey in the light tool, and start a design release from it | Exporter in the platform; `tim prototype export`; canary on plants, then germinal products, then live animals | Medium. Depends on gate metadata and task-row rules staying readable |
| 4 | Words back | Change words in a design release and see them land in the real service through a pull request they did not write | Source map; `tim prototype words`; `frontend-change` routes the patch | Low for strings. Function and state-keyed copy is flagged, not written |
| **Pilot B** | **Does the bridge pay?** | See "The pilot" | — | — |
| 5 | Flow and new pages back, handoff to a story | Hand a page over with a date and get a story with the flow change in plain words and frozen URLs | `tim prototype flow-diff`; handoff wired to `ticket-creator`; maturity and signed-off dates read in | Medium. The flow diff must read well to engineers |
| 6 | Our outputs | Send stakeholders a demo page with walkthrough videos, a status index and "as built" differences | Walkthroughs retargeted at the light tool's scenarios; offline flow diagram; status tags on the homepage | Low. Reuses proven code |
| 7 | Retire the old | Work in one place | Freeze the Heroku prototype; archive the plants prototype; cut the workspace `prototype` skill down | Low technically. Medium for people: habits change |

### 1. Stand up the light tool

- Create `DEFRA/trade-imports-design-prototype` from `content-driven-prototype` as a git remote called `upstream`, not a one-off copy.
- Port the NRF fixes in the table above.
- Write one germinal products slice by hand: the simple question pages from Design release 2.1 in the Heroku prototype (`GB-notification-service/app/views/design-release-2.1/`).
- Host it on CDP with basic auth, publishing on every push to `main`, as NRF does (`content-driven-prototype/.github/workflows/publish.yml`). Creating the CDP service is a Portal step for Sam; we write nothing to CDP platform repos.
- Add it to `repos.json` with `dockerStack: null`, like the plants prototype.
- Keep their 72-line `CLAUDE.md` style and the copy guard hook (`content-driven-prototype/.claude/hooks/`).

### 2. Our page types

| Type | What it renders | What the loader checks |
|---|---|---|
| `date` | `govukDateInput`, day, month, year; `min` and `max` as dates or "today" | Valid bounds; error keys `required`, `invalid`, `before`, `after` |
| Conditional reveal | `reveal:` under a radio or checkbox option, holding fields | Revealed fields have session keys; branch values still exist |
| `task-list` | `govukTaskList`, rows from `journey.yaml` with status from session keys | Every row points at a known page |
| `add-another` | A list page and an item page; items stored as an array | Item fields exist; `minItems`, `maxItems` |

- Each is a separate file beside their engine, so their upstream changes merge cleanly.
- Each gets Playwright tests that read copy from content, under their meta-test (`content-driven-prototype/tests/e2e/test-conventions.spec.js`).
- Commodity search and postcode lookup come from the Heroku prototype's data builds (`GB-notification-service/scripts/build-commodities/`, `GB-notification-service/scripts/build-postcode-addresses/`). The postcode data is 122 MB; load only what research needs.

### 3. As-built import

- The exporter installs one set in-process, as the service map already does (`trade-imports-plants-prototype/scripts/reports/service-map/`), then reads:

| Output | Source |
|---|---|
| Pages and order | `flow.js` sections and `page.js` identities |
| Page type | The template's GOV.UK macro, else `pattern` in `journey-spec.json` |
| Words | Each `copy/copy.en.js`, imported |
| Option values | The set's services in stub mode |
| `next` rules | Page order, task-row membership and gate `.metadata` |
| Check your answers rows | Check answers copy and `pageOfObligation` |
| `preview.data` and scenarios | The set's fixtures and seeded examples |
| `handoff:` | `maturity: agreed` or `readyForLive`, dated from the openspec `**Signed off**` line |

- Task-row membership must decide steps, not page order alone (`trade-imports-plants-frontend/src/server/app/flow/navigation.js`, `isStep`).
- Canary first (workspace rule 7): plants, because it is measured and smallest. Then germinal products, where the designers are. Then live animals, which has 11 agreed pages to bring in as handed over.
- A unit test in each frontend runs the exporter over its sets, so a platform change that breaks it fails in that repo's CI.
- `tim prototype export --repo <frontend> --set <set>` runs it and writes into the new repo on a branch.

### 4. Words back

- `tim prototype words --release <journey>` compares the release's pages with the as-built pages it was copied from.
- A changed string becomes a change to its copy leaf, found through `.source.json`.
- The Welsh leaf gets the `[Welsh needed]` marker the plants prototype already uses. The copy parity test stays green (`trade-imports-plants-frontend/src/server/app/copy-parity.test.js`).
- Function copy (`typeHints.potatoes(days)`) and state-keyed copy (`dateLabels`) are listed for an engineer, not written.
- The patch goes through `frontend-change` as one increment, so it gets the full verification ladder.

### 5. Flow and new pages back, handoff to a story

- `tim prototype flow-diff --release <journey>` diffs two `journey.yaml` files and writes the change in words: "Germinal products now skip transport", "New page: storage temperature, after origin".
- A new page becomes a brief naming the nearest recipe (`trade-imports-plants-frontend/src/server/app/sets/high-risk-plants/docs/add-a-page.md`).
- A handoff date tags and freezes the pages, as theirs does (`content-driven-prototype/scripts/handoff-tags.js`). The story draft carries the frozen URLs, the words patch and the flow diff.
- The story enters the build loop through `requirements-pipeline`. When the page reaches `agreed`, the next as-built import shows it as handed over.

### 6. Our outputs

- Walkthrough videos: point the walkthrough at the light tool's live scenarios (`?_scenario=`) instead of the plants prototype's examples. Pacing code comes as it is (`trade-imports-plants-prototype/scripts/designer/walkthrough/pace.js`).
- Flow diagram: vendor ELK so it works offline, and offer that fix upstream.
- Status index: add a status tag and "Last updated" to their homepage cards, as the Heroku index does (`GB-notification-service/app/views/index.html`).
- "As built" differences: generated from the flow diff and words diff between a release and the as-built journey. The Heroku prototype writes these by hand (`GB-notification-service/app/views/design-release-1-built/_build-differences.html`).
- Publish the demo page into the CDP image, not GitHub Pages, whose publishing has failed since 28 October.

### 7. Retire the old

See "What happens to our two prototypes".

## The pilot

Two gates. Each has a stop.

### Pilot A: the light tool alone, after increment 2

| | |
|---|---|
| Who | The three designers working in the Heroku prototype |
| What | One real research round on germinal products, run from the light tool |
| How we watch | Commits by person; commits with no Claude co-author; research sessions run; what they asked an engineer for |
| Pass | Designers ran the round from it and want the next round there; at least one designer changed words with no agent |
| Stop | They went back to the Heroku prototype. We keep the Heroku prototype and build no bridge. Increments 1 and 2 are the whole cost |

### Pilot B: the bridge, after increment 4

| | |
|---|---|
| What | One design release started from the as-built germinal products journey, with one words change taken into the real service |
| Pass | The words patch applied and passed the frontend's checks; designers did not need to know the real app's files |
| Stop | Keep the light tool. Drop the words-back adapter; hand words over as text, as today |

## What happens to our two prototypes

### The Heroku prototype

| When | What happens |
|---|---|
| Until Pilot A passes | Unchanged. Designers keep working in it |
| After Pilot A | Frozen. Past research rounds stay reachable at their URLs. No new versions |
| After increment 7 | Archived on GitHub. Heroku app kept read-only while research notes link to it |

- Old versions are not migrated, as NRF did not migrate theirs (`nrf-prototypes/app/config/shared/journeys.yaml`).
- Its data builds move to the new repo in increment 2.
- Its red `journey-demo/` CI is switched off at the freeze.
- Its ideas carry across: the status index, "as built" differences, two designs side by side (their copy variants and compare page), and demo start routes (their live scenarios).

### The plants prototype

| When | What happens |
|---|---|
| Until Pilot B passes | Unchanged, but no new designer features |
| After Pilot B | The weekly upstream sync stops. The as-built import does its job |
| After increment 7 | Archived. CDP deployments removed through the Portal by Sam |

- Engineers who need the real code on stubs run the real frontend in stub mode (`trade-imports-plants-frontend/src/server/common/services/mode.js`).
- The designer layer goes: 17 `designer:*` commands and about 59,200 lines of scripts, seeding and docs (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/our-setup.md`, section 4).
- The service map and walkthrough code move first (see below).

## Which of our features we keep

| Feature | Keep? | Its new home and role |
|---|---|---|
| Service map, the part that installs a set and asks the real navigation | **Yes** | The core of the as-built exporter (increment 3) |
| Service map drawing | **Partly** | Kept for engineers' "as built" map in the frontend docs. Designers use their flow diagram |
| Walkthrough videos and demo page | **Yes** | Retargeted at the light tool's scenarios (increment 6) |
| Examples made by replaying real pages | **Partly** | Their output becomes the as-built `preview.data` |
| Upstream sync | **No** | Replaced by regenerating the as-built journey, with drift from a release's base |
| Design releases as 163-file copies | **No** | Replaced by their family and version, a copy of text only |
| `designer:handoff` brief and `upstream.patch` | **Partly** | The words patch and story draft replace it |
| Mandates, patterns and design-gaps ceremony | **No** | Custom pages are a developer's `type: custom`, as at NRF |
| `designer:where` ownership check | **No** | As-built journeys are read-only by a guard hook instead |
| axe results | **Yes** | Added to the screen wall in increment 6 |
| Page maturity and signed-off checks | **Yes** | Unchanged in the real app; read into handoff state |
| The workspace `prototype` skill | **Partly** | Cut to routing plus the three bridge commands |

## How it stays maintained

### Our side

- **One owner for the engine fork.** An engineer, not a designer, reviews engine changes. NRF has no review on engine changes (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/their-setup.md`, "Maintenance risks").
- **Our extensions sit in their own files**, so an `upstream` merge touches little.
- **The exporter lives in the platform** with a test in each frontend. A platform change that breaks it fails where it was made.
- **A content format version** in the new repo. The exporter writes to one version and refuses another.
- **Designers push straight to `main`**, as NRF does, because a content designer pulling `main` cannot see a branch. Unlike NRF, publish waits for the tests.
- **Dependabot and the nightly jobs** cover the new repo like any other.

### With Henry's team

Sam said he would not add to Henry's load. So we lead, and offer.

| Offer | What it gives them |
|---|---|
| Our four page types, as pull requests to `content-driven-prototype` | Dates, reveals, task lists and add-another for every Defra team |
| The NRF fixes we port, so the fresh repo catches up | Their own "fresh" copy kept current, which Henry said he had no process for |
| Offline ELK | A flow diagram with no CDN |
| Co-owning a package | Their `content-driven-prototype/PLAN.md` chose a template repo for now and an npm package later. We offer to do the packaging |

- Talk to Henry before increment 2, so our page types match what he would accept.
- If he would rather not take them, we keep them in our fork. Nothing in the plan waits on him.

## Risks

| Risk | How likely | What we do |
|---|---|---|
| Designers stay in the Heroku prototype | Medium. They chose speed and a live URL before | Pilot A before any bridge work |
| Too many custom pages: our journeys are dates, lists, reveals and pickers | High without increment 2 | Build the four page types first; measure animals coverage at the start of increment 3 |
| Designers design flows that cannot be obligations | Medium | The flow diff says so at handoff; an engineer turns it into a requirement |
| Generated "next" rules read badly, so diffs are noisy | Medium | Normalise rule order; diff on meaning, not text |
| The platform changes under the exporter | Medium | Test in each frontend's CI |
| Gate metadata is missing for some gates | Low today | `branchedGate` without metadata is unused in plants; the exporter lists any it meets (`trade-imports-plants-frontend/src/server/app/model/obligations/helpers/branched-gate.js`) |
| Our fork drifts from NRF's engine | High, as theirs already drifted | `upstream` remote, separate extension files, pull requests back |
| One broken journey takes down every content page | Known engine bug | Fix it in increment 1 and send it upstream (`content-driven-prototype/app/lib/journey-engine/loader.js`, `answerLabels`) |
| No gate before live | Known at NRF | Publish waits for tests in our repo |
| Welsh falls behind | Certain for designers' words | `[Welsh needed]` markers and the parity test in the real app |

## What is lost

| What | Lost to whom | Why we accept it |
|---|---|---|
| Real code on stubs for designers: real validation, real Back links, real security headers | Designers | Designers have not used it: 5 commits by one designer, the last on 2 November |
| Bespoke styles and anything outside GOV.UK | Designers coming from the Heroku prototype (202 of 240 selectors are bespoke) | Custom pages remain, but need a developer |
| Welsh in the designer's view | Content designers | Welsh is a machine draft in the real app today, never shown |
| A flow model that matches the real one | Designers | Their "next" rules are easier to think in; engineers translate |
| Per-change pull request review | Everyone | Only for the prototype repo, as at NRF. The real app keeps full review |
| About 59,200 lines of plants prototype tooling | Sam | The useful parts move: set install, walkthroughs, pacing |
| A drop-in hand-off patch of a whole page | Engineers | Only words patch mechanically. Pages and flow arrive as requirements |
| Heroku's old versions as live, editable journeys | Designers | They stay viewable, frozen |

## Calls I made

- **Narrow bridge, not a round trip.** Only words and handoff state cross back mechanically. A round trip would mean rebuilding the platform's flow model.
- **Start from the fresh repo, not NRF's.** It is on Kit 14 with no project coupling. We port NRF's fixes ourselves.
- **A new repo, named `trade-imports-design-prototype`.** Not inside a frontend, because designers push to `main` and publish on every push.
- **Germinal products for the pilot.** The designers are working on it in the Heroku prototype now, and engineering is building it in the animals frontend.
- **Canary the exporter on plants.** It is measured and smallest.
- **Words go through `frontend-change`, not a direct commit.** The real app keeps its verification ladder.
- **No designer-facing Welsh.** Their format has none, and ours is all machine draft.
- **We lead the maintenance with Henry's team.** Nothing waits on them.
