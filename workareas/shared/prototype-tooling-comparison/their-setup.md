# The NRF team's prototype setup: a deep analysis

What the Nature Restoration Fund (NRF) team built, how it works, and how they actually use it.

Two repos:

- **nrf-prototypes**: the team's live project prototype on GOV.UK Prototype Kit 13. Read at commit `3e933c5` (10 December 2026).
- **content-driven-prototype** ("the fresh one"): a generic copy of the same engine, on Prototype Kit 14. Read at commit `9d3aba0` (23 October 2026).

Paths are repo-relative, prefixed `content-driven-prototype/` or `nrf-prototypes/`.

Neither app was run. The checkouts have no `node_modules`, and nothing was installed. Every claim comes from code, git history, GitHub and CDP's deployment records.

The working notes behind this page are in `workareas/shared/prototype-tooling-comparison/notes/`: `theirs-engine.md`, `theirs-tools.md`, `nrf-diff.md`, `nrf-ai.md` and `nrf-history.md`.

## Summary

- **Three ways to build a page, side by side.** Content pages in markdown and YAML; custom pages, a hand-written Nunjucks template plus per-journey hooks, with words still in markdown; and plain Kit pages beside them. So it can build any page the Prototype Kit can (see "Three ways to build a page").
- **Two roles.** The content designer edits markdown and YAML. The interaction designer builds custom templates and hooks with Claude Code: all 150 non-merge commits to NRF's hooks and custom views since 1 September 2026 are his.
- **It is the GOV.UK Prototype Kit.** NRF is on Kit 13.20.7, the same as our Heroku prototype; the fresh repo is on Kit 14.0.1.
- **A content journey is one folder of plain text.** `journey.yaml` holds the flow. One markdown file per page holds the words. There is no HTML, route file or registry entry to write.
- **A journey engine renders it live.** About 5,900 lines of JavaScript in the fresh repo, 6,650 in NRF. Save a file and the open browser tab reloads.
- **The loader is the product.** It refuses a broken journey and lists every problem in plain English. That is what makes it safe for designers to edit.
- **Every tool is generated from the same files.** The flow diagram, live screen wall, scenarios, JPG export and handoff state cannot drift from the running prototype.
- **Handoff to developers is a date per page.** CI turns it into a git tag and a frozen copy at a stable URL. No ticket or Figma file is in the loop.
- **It works for non-developers.** NRF's content designer has made 141 copy-only commits since September 2026. The interaction designer drives Claude Code for everything else.
- **Its content pages stop at simple transactional forms.** No date input, conditional reveal, add-another, task list or computed values as content pages. Each is a custom page with code, which NRF builds routinely. Our import notification journeys need most of them.
- **The fresh repo is already stale.** It was ported in one morning and has not changed since. NRF's engine has had 32 commits since.

| Measure | nrf-prototypes | content-driven-prototype |
| --- | --- | --- |
| Purpose | NRF's working prototype, used in research every week | A generic starting point for other teams |
| Commits | 906 (July 2025 to 10 December 2026) | 5, all on 23 October 2026 |
| Prototype Kit | 13.20.7 | 14.0.1 |
| Node | 22 | 24 |
| Content journeys | 6 | 3 juggling examples |
| Pages with a hand-written template | 24 `template:` entries in 5 journeys; 14 page files are `type: custom` | none |
| Per-journey hooks | 6 files, 642 to 2,321 lines each | 3 files, 11 to 36 lines each |
| Hand-built journeys | 19 | none |
| Engine size (JavaScript) | 6,653 lines | 5,933 lines |
| Copy files under `content/` | 205 | 42 |
| Playwright tests | 195 | 103 |
| Hosted | CDP ext-test, every push to `main` | CDP, published twice on its first day only |

Sources: `nrf-prototypes/package.json`, `content-driven-prototype/package.json`, `.nvmrc` in both, `nrf-prototypes/app/config/shared/journeys.yaml`, `gh run list` on both repos.

## The idea in one paragraph

Split copy from logic, and make both plain text the running prototype reads directly.
A content designer edits `pages/*.md` and sees the page change on save.
`journey.yaml` decides order, branching and what is remembered. It branches on stable option values, never on labels, so rewording cannot change the flow.
A strict loader checks the whole journey on every change and refuses anything broken.
Because the flow is data, not route code, the same definition feeds a flow diagram, a live wall of every screen, research scenarios, screenshot export and a git-based handoff.
Code is kept for what the format cannot say, in per-journey hooks and hand-written templates (`content-driven-prototype/CLAUDE.md`, "Architecture"; `content-driven-prototype/content/README.md`).
At NRF the interaction designer owns that code, through Claude Code; the fresh repo's guide calls it developer work.

## Three ways to build a page

The engine is not content-only. Three ways sit side by side in one prototype, so it can build any page the Kit can.

| Way | What is written | Who at NRF | Words | On the flow diagram and wall |
| --- | --- | --- | --- | --- |
| Content page | `content/<journey>/pages/<page>.md` and an entry in `journey.yaml` | Content designer, and the interaction designer | In the markdown | Yes |
| Custom page | `type: custom` in the page's `.md`, `template: <journey>/<view>` and `handler: custom` in `journey.yaml`; the view in `app/views/<journey>/`; behaviour in `app/lib/<journey>/hooks.js` | Interaction designer, with Claude Code | Still in the markdown: `hint`, `errors` and named strings under `text:` | Yes in NRF, once `links:` lists the pages its template links to |
| Plain Kit page | A view in `app/views/<id>/` and a route file, listed in `app/config/shared/journeys.yaml` | Developers, before the engine; now frozen | In the view | No |

- **Any page type can take its own template.** `template = entry.template || TEMPLATE_BY_TYPE[type]` in `content-driven-prototype/app/lib/journey-engine/loader.js`. A question page with its own view keeps the engine's validation for its type. The loader refuses a `custom` page with no `template`.
- **How much NRF uses custom pages.** 24 `template:` entries across 5 content journeys. 14 page files are `type: custom`; the rest keep a standard type, such as radios, checkboxes or document, with their own view.
- **They cover what content pages cannot.** A date input (`nrf-prototypes/app/views/lpa-manage-1/decision-commencement.html`), a reveal under a radio (`received-before-expiry.html`), a list of people (`content/assume-liability-1/pages/liable-people-check.md`) and the boundary map (`content/nrf-quote-7-1/pages/map.md`).
- **`links:` is NRF-only.** It tells the flow diagram and wall which pages a hand-written template links to, so custom pages join the flow (`buildLinks` in `nrf-prototypes/app/lib/journey-engine/loader.js`, `getEdges` in `flow.js`). The fresh repo's loader and `flow.js` have no `links:`.
- **Plain Kit pages win a clash.** Both repos mount hand-coded journeys before content journeys (`content-driven-prototype/app/routes.js`, `nrf-prototypes/app/routes.js`). NRF's 19 hand-built journeys still mount this way.
- **The fresh repo supports all three but shows only one.** Its guide documents `custom`, `template` and `handler: custom` ("Settings by page type", "For developers: journey.yaml"), but none of its 3 example journeys has a custom page, and its hand-coded journey list is empty.

### Who builds what

| Who | Role | Works in | Evidence |
| --- | --- | --- | --- |
| Helen Dickerson | Content designer | Markdown pages and `journey.yaml`, by hand from a desktop git client | 141 copy-only commits since September 2026 |
| Henry Neves-Charge | Interaction designer | Custom templates, hooks, the engine, tests and tools, through Claude Code | All 150 non-merge commits since 1 September 2026 to per-journey hooks (`app/lib/*/hooks.js`) and the content journeys' custom views are his; 124 of them touch hooks |

Source: `git log --since=2026-09-01 --no-merges` in `nrf-prototypes`, on `app/lib/*/hooks.js` and `app/views/` for `nrf-quote-7`, `nrf-quote-7-1`, `lpa-manage-1`, `assume-liability-1` and `nrf-request-to-use-1-1`.

### The same Prototype Kit as our Heroku prototype

| | nrf-prototypes | content-driven-prototype | Our Heroku prototype |
| --- | --- | --- | --- |
| Prototype Kit | 13.20.7 | 14.0.1 | 13.20.7 |
| govuk-frontend | 6.6.0 | 6.6.0 | 6.3.0 |
| Start | `npm run dev` | `npm run dev` | `npm run dev` |

- Views are Nunjucks, routes are Express, components are Design System macros, in all three.
- Kit 14 brings Express 5, which needs named wildcards. NRF's one Kit 14 attempt changed 6 lines of route code (see "Fresh versus NRF").
- Its end-to-end check failed because NRF's CI runs Node 20, which Kit 14 refuses. The Kit's web server would not start, so no test ran (run 44133868834).
- So that attempt tells us nothing about which routes break.

## How a page and a flow are written

### A page

One markdown file per screen: `content/<journey>/pages/<page-id>.md`. The file name is the page id and the URL.

YAML front matter sets the type, options, errors and button. The body is markdown. A leading `# Heading` becomes the page heading.

`content-driven-prototype/content/apply-juggling-licence/pages/how-many-balls.md`, in full:

```markdown
---
type: radios
options:
  - label: 3 or more
    value: three-or-more
  - label: 1 or 2
    value: one-or-two
  - label: None - I cannot juggle
    value: none
errors:
  required: Select how many balls you can juggle
button: Continue
---

# How many balls can you juggle?
```

A content page and a confirmation page with a placeholder, from `content-driven-prototype/content/apply-juggling-licence/pages/confirmation.md`:

```markdown
---
type: confirmation
title: Application complete
panel:
  title: Application complete
  body: 'Your reference number: **{{ applicationReference }}**'
---

We have sent you a confirmation email.

## What happens next

We will review your application and contact you within 5 working days.
```

A copy variant is a sibling file, `how-many-balls~b.md`. It adds `variant:` and `description:` and here a `hint:`. The loader refuses it if it changes the type, option values, fields or session key (`content-driven-prototype/content/apply-juggling-licence/pages/how-many-balls~b.md`; `buildCopyVariants` in `content-driven-prototype/app/lib/journey-engine/loader.js`).

### A flow

The page's entry in `content-driven-prototype/content/apply-juggling-licence/journey.yaml`:

```yaml
- id: how-many-balls
  handoff: 2026-10-23
  field: ball-count
  sessionKey: ballCount
  changeable: true
  next:
    - when: { key: ballCount, equals: none }
      goto: ineligible
    - when: { key: $navFromSummary, truthy: true }
      goto: $summary
    - goto: juggling-objects

- id: ineligible
```

- **First matching rule wins.** `next` must end with a rule that has no `when`.
- **Conditions are YAML objects**, evaluated by a fixed table: 12 operators (`equals`, `notEquals`, `in`, `notIn`, `gt`, `gte`, `lt`, `lte`, `between`, `truthy`, `falsy`, `isSet`) plus `all`, `any` and `not`. Nothing is evaluated as code (`content-driven-prototype/app/lib/journey-engine/expressions.js`).
- **`handoff:`** is the date the page was handed to development.
- **`changeable`** and the `$navFromSummary` rule make the check your answers Change link come back to the summary.

The same file also holds the journey's homepage card, every session key it writes (`session:`), sample answers for previews (`preview.data`) and extra Scenarios tab columns.

### What a page can be

| Kind | Types |
| --- | --- |
| Information | `start`, `content`, `confirmation`, `document` |
| One question | `radios`, `checkboxes`, `input`, `number`, `email`, `textarea`, `password`, `select`, `file-upload` |
| Several questions | `form` (a `fields:` list, stored as one object) |
| Summary | `check-answers` (rows, groups, Change links, optional declaration) |
| Anything else | `custom` (a developer's template; its words still come from the page file) |

Source: `TYPES` and `TEMPLATE_BY_TYPE` in `content-driven-prototype/app/lib/journey-engine/loader.js`. NRF adds `signature` (`nrf-prototypes/app/views/journey-engine/signature.html`).

### What the markdown body can hold

| Feature | Example |
| --- | --- |
| GOV.UK classes on every element | headings, lists, tables (with row headers and numeric columns), links |
| Blocks | `:::inset`, `:::details`, `:::warning`, `:::panel`, `:::button`, `:::notification`, `:::after-button` |
| Conditional copy | `:::if ballCount equals none` … `:::` (nests) |
| Answers in copy | `{{ applicantDetails.fullName }}`, `{{ email or "user@example.com" }}` |
| Filters | `lower`, `upper`, `capitalize`, `plural` (NRF adds `list`) |
| Links that follow the flow | `./$next`, `./page-id` |

Source: `content-driven-prototype/app/lib/journey-engine/markdown.js`. Markdown HTML is switched off.

## The engine

### How it runs

| Step | What happens | Where |
| --- | --- | --- |
| Boot | Finds every `content/<id>/journey.yaml` and mounts one dispatcher per journey | `content-driven-prototype/app/routes.js`, `app/config/shared/journeys.js` |
| Request | Reloads the journey (cached on file modification times), finds the page, renders its type's template | `content-driven-prototype/app/lib/journey-engine/router.js` |
| Submit | Validates, stores the option value, applies `set` and `clears`, follows the first matching `next` rule | `router.js` `handlePost` |
| Save a file | `fs.watch` pokes browser-sync, so the open tab reloads | `content-driven-prototype/app/lib/journey-engine/watch.js` |

The engine depends only on `js-yaml`, `markdown-it`, `markdown-it-container`, `multer` and `archiver`, plus Playwright for export (`content-driven-prototype/package.json`).

### What the loader refuses

The loader lists every problem at once, on the homepage card and in the error for any request to that journey (`loadJourney` in `content-driven-prototype/app/lib/journey-engine/loader.js`).

| Check | Catches |
| --- | --- |
| Targets | a `next`, `back` or `guard` pointing at an unknown page |
| Branch values | a condition on a value no option or `set:` can store (`validateChoiceValues`) |
| Copy variants | a `~b` file that changes type, option values, fields or session key |
| Back links | a Back link that leads to an email page |
| Shape | an unknown operator or missing key in `next`, `back`, `guard` and `signedIn` |
| Orphans | a page file `journey.yaml` does not list (warning) |

### What needs a restart

| Change | Restart? |
| --- | --- |
| Copy, options, errors, buttons | No |
| Rules, guards, session keys in `journey.yaml` | No |
| Adding a page or a copy variant | No |
| A new journey folder | Yes |
| A journey that was broken at boot, now fixed | Yes |
| `basePath` or hooks | Yes (nodemon restarts on hook edits in development) |

Source: `content-driven-prototype/app/lib/journey-engine/watch.js`, `loader.js`.

### Hooks: where code lives

Per-journey code goes in `app/lib/<id>/hooks.js`, keyed by page id (contract at the top of `content-driven-prototype/app/lib/journey-engine/router.js`).

| Level | Hooks |
| --- | --- |
| Per page | `routes`, `load`, `get`, `validate`, `process`, `getOnError` |
| Journey-wide | `context`, `routes`, `scenario`, `preview` |

- The fresh examples are tiny: 11 to 36 lines (`content-driven-prototype/app/lib/apply-juggling-licence/hooks.js`).
- NRF's real journeys are not: 642 to 2,321 lines each (`nrf-prototypes/app/lib/lpa-manage-1/hooks.js` is the largest).
- So "content-driven" does not mean "no code". Dashboards, tables, records and statuses are hooks plus custom templates (see "Three ways to build a page").

### Supporting pieces

| Piece | What it does | Where |
| --- | --- | --- |
| Mock sign-in | Working One Login and Government Gateway pages; any details accepted; one line in hooks (`...mockSignIn()`) | `content-driven-prototype/app/lib/mock-sign-in.js`, `content/shared/one-login/`, `content/shared/government-gateway/` |
| Layouts | `default`, `staff`, `one-login`, `government-gateway`, `document`, `email` | `LAYOUTS` in `loader.js` |
| Staff layout | Case-work header modelled on HMPPS; officer name from `data.officer` | `content-driven-prototype/app/views/includes/staff-header.html` |
| Shared pages | `shared: true` or `shared: one-login` reads one file several journeys use | `content-driven-prototype/content/shared/` |
| Borrowing | A Change link or exit to another journey's page returns with `?nav=` | `buildContext` in `router.js` |
| Session store patch | Atomic writes, so overlapping requests no longer log users out | `content-driven-prototype/app/lib/session-store.js` |

### Hosting on CDP

- Built from Defra's CDP prototype template. The Dockerfile carries `content/` into the image, because content is read at runtime (`content-driven-prototype/Dockerfile`).
- The Publish workflow runs on every push to `main`: tag new handoffs, bake git history into `app/data/`, then the CDP build action (`content-driven-prototype/.github/workflows/publish.yml`).
- Git history is baked because the deployed image has no `.git`.
- Basic auth is on by default; a `PASSWORD` secret is set in the CDP Portal (`content-driven-prototype/README.md`, "Hosting on CDP").

## The tools

Every tool reads the loaded journey. One hub page per journey, `/tools/journeys/<id>`, has three tabs: Screens, Flow and Scenarios (`content-driven-prototype/app/routes/tools.js`, `app/views/tools/journey.html`).

### Preview mode: the foundation

`?preview=1` renders any page with the journey's sample answers, without walking the journey. Guards are skipped.

| Parameter | Effect |
| --- | --- |
| `embed=1` | hides the research footer and participant box |
| `error=<key>` | shows that error state with no form post |
| `variant=<id>` | another set of sample answers for the same page |
| `_copy=<id>` | a copy variant, for this request only |
| `copy=<id>` | a copy variant on every page, for the rest of the session |
| `_scenario=<id>` | starts a `live: true` variant for real |

Source: `buildContext`, `previewData` and `copyVariantFor` in `content-driven-prototype/app/lib/journey-engine/router.js`.

The wall, compare page, JPG export and frozen copies are all built on these URLs.

### Research and review tools

| Tool | What the user sees | State | Where |
| --- | --- | --- | --- |
| Screen wall | Every screen as a live, scaled iframe; one row per step, branches captioned with how you reach them | Working | `content-driven-prototype/app/assets/javascripts/tools/screen-wall.js`, `flow.js` `layoutLevels` |
| Flow diagram | Left-to-right SVG; the default path stays on one row; edge labels say the condition in words | Working; needs the internet (ELK from a CDN) | `content-driven-prototype/app/assets/javascripts/tools/flow-diagram.js` |
| `flow.json`, `flow.mmd` | Exports of the same graph for other tools and Mermaid | Working | `toFlowJson`, `toMermaid` in `flow.js` |
| Compare side by side | Every copy of a page in columns, desktop or mobile, with error state | Working | `content-driven-prototype/app/views/tools/compare.html` |
| Scenarios | A table of sample states and copy variants; a live scenario starts the journey for real | Working | `journeyScenarios` in `flow.js`, `startScenario` in `router.js` |
| JPG export | One screen, a zip of all of them (desktop or mobile, error states, date stamp), or a CLI | Partial: local only, because the CDP image omits Playwright | `content-driven-prototype/app/lib/journey-engine/screenshots.js`, `scripts/export-screens.js` |
| Participant details | A footer dialog; the prototype uses the participant's name and organisation where it would invent one | Working (9 tests) | `content-driven-prototype/app/routes/research.js`, `app/lib/research.js` |
| Turn errors off | Continue without answering; blanks filled from sample data | No test in the fresh repo. NRF tests it on one journey | `errorsOff`, `lenientValue` in `content-driven-prototype/app/lib/journey-engine/router.js`; the footer link in `content-driven-prototype/app/views/layouts/main.html` |
| Errors-off test (NRF only) | Turns errors off from the footer, then submits a whole journey blank and checks blanks are filled from sample answers | Working | `nrf-prototypes/tests/e2e/nrf-request-to-use-1-1.spec.js`, "with errors switched off", line 920 |
| User research links | Per-page facilitator links in the footer, such as "View the confirmation email" | Working | `research:` in `journey.yaml`, `content-driven-prototype/app/views/layouts/main.html` |
| Live reload | The open tab reloads on save | Working in development only; no test | `content-driven-prototype/app/lib/journey-engine/watch.js` |

### Handoff: git as the database

One line marks a page as handed to development:

```yaml
- id: upload-redline
  handoff: 2026-09-17
```

| Step | What happens | Where |
| --- | --- | --- |
| Mark | The designer types the date, or picks "Mark ready for dev" on a wall card (local only). The line is edited as text, so YAML comments survive | `content-driven-prototype/app/lib/journey-engine/handoff-marks.js` |
| Track | Git blame finds the commit that wrote the line. A later commit to the page's markdown turns its tag yellow: "Changed since handoff" | `content-driven-prototype/app/lib/journey-engine/history.js` |
| Tag | On push to `main`, CI tags `handoff/<journey>/<date>` | `content-driven-prototype/scripts/handoff-tags.js` |
| Bake | CI writes a history manifest and extracts each handoff's `content/` into the image | `content-driven-prototype/scripts/content-history.js`, `scripts/handoff-snapshots.js` |
| Freeze | `/handoffs/<journey>/latest/<page>` serves the page as handed over, under a Frozen banner. Back and Continue stay inside the frozen copy | `content-driven-prototype/app/routes/handoffs.js`, `app/lib/journey-engine/snapshots.js` |
| Diff | Developers run `git diff handoff/<journey>/<a> handoff/<journey>/<b> -- content/` | `content-driven-prototype/content/README.md`, "Handing pages to development" |

The wall's "Ready for dev" table lists each handed-over page with its date, tag and links. Tick boxes copy the frozen URLs, one per line, to paste into a story.

In real use at NRF: 44 handoff tags and 69 `handoff:` lines. Request to use V1.1 was handed over on 28 different days (`git tag -l 'handoff/*'` in `nrf-prototypes`).

Weak points:

- **"Changed" watches one file.** Edits to the page's rules in `journey.yaml` or to its copy variants do not turn the tag yellow (`gitHistory` in `content-driven-prototype/app/lib/journey-engine/history.js`).
- **In the fresh repo, "changed" means a later commit, not different words.** A reformat or revert still counts. NRF now compares file contents.
- **Only content is frozen.** A later template or hook change shows in an old frozen copy.
- **The fresh repo's CI tagging has never created a tag.** Its one tag, `handoff/apply-juggling-licence/2026-10-23`, was pushed from outside CI after the first Publish run failed (`gh run view 39936269882`).
- **Four git calls per page in the fresh repo.** NRF measured 276 git processes for one homepage and replaced it with a background snapshot (`nrf-prototypes/app/lib/journey-engine/history.js`, 575 lines against 387).

### Tests built for designers' edits

- 11 Playwright specs, 103 tests, green in CI in about 56 seconds (`content-driven-prototype/tests/e2e/`, run `39947545576`).
- **Tests read copy from `content/`.** `copyOf(id)` gives `answer`, `submit`, `expectHeading` and `expectError`, driven by page ids and option values (`content-driven-prototype/tests/e2e/helpers/journey.js`).
- **A meta-test fails any spec that hard-codes a heading, an error or a label regex.** `// copy-ok` is the escape hatch (`content-driven-prototype/tests/e2e/test-conventions.spec.js`).
- A smoke spec picks up every new journey automatically (`content-driven-prototype/tests/e2e/smoke.spec.js`).
- Not tested in the fresh repo: turn errors off (NRF tests it), the bulk zip, the mark and undo post, the scripts and the Claude hook.

## The AI tooling

### Four layers, four sets of people

| Layer | When | Who | What | State now |
| --- | --- | --- | --- | --- |
| 1. Spec to code | October 2025 to July 2026 | Developers, mostly in Cursor | One markdown spec per journey version (`nrf-prototypes/prompts/implementation/`, 27 files) turned into routes and Nunjucks by slash commands | Dormant; does not understand the engine |
| 2. Shared rules | April to June 2026 | Developers | 10 `.cursor/rules/*.mdc` files; commands moved to `.ai/commands/`, symlinked into `.claude/` and `.cursor/` | Partly stale |
| 3. Figma to journey | August 2026 | An agency developer | `figma-journey` skill: 5 Node scripts that pull Figma frames, fingerprint them and audit the built page | Partial; cannot write engine journeys |
| 4. Engine guard rails | September to November 2026 | Henry (interaction designer) with Claude Code | A long `CLAUDE.md` and two hooks | In daily use |

Sources: `nrf-prototypes/.ai/commands/`, `nrf-prototypes/.cursor/rules/`, `nrf-prototypes/.claude/`, `git log` on each.

### What is in use today

| Item | What it does | Where |
| --- | --- | --- |
| Written-copy guard | Any Claude write to `content/shared/**/*.md` or `prompts/**/*.md` becomes a permission prompt, even in auto mode. It asks; it never denies | `nrf-prototypes/.claude/hooks/guard-written-copy.sh` |
| Latest-version guard | A write to an older version of a journey asks first, naming the latest | `nrf-prototypes/.claude/hooks/guard-latest-version.sh` |
| `CLAUDE.md` | Commit straight to `main`; ask before each push; change the latest version; never touch copy unasked; name every copy file changed; tests never hard-code copy | `nrf-prototypes/CLAUDE.md` |

- The copy guard was first wider (all of `content/`). It was narrowed on 5 October 2026 "because the prompts got in the way of changes the user had asked for" (`nrf-prototypes` commit `edcef0e`).
- The hooks only bind Claude Code. Cursor gets prose rules only, and the content designer's own edits never pass through either guard.
- The copy guard misses `node -e` and `python` writes, and checks only the first path in a command.

### The fresh repo keeps only the distilled part

| Item | nrf-prototypes | content-driven-prototype |
| --- | --- | --- |
| `CLAUDE.md` | 97 lines, NRF-specific | 72 lines, generic |
| Commands | 8, mostly for hand-coded journeys | 1: `/new-journey <id> <spec>` |
| Copy guard | shared copy and specs | shared copy only |
| Latest-version guard | Yes | No (added to NRF after the fork) |
| Cursor rules, `prompts/`, Figma skill | Yes | None |

`/new-journey` reads the guide, writes `journey.yaml` and pages, writes visible placeholders instead of inventing copy, checks the journey loads, runs the smoke spec, and reports what the engine could not express (`content-driven-prototype/.claude/commands/new-journey.md`). There is no evidence it has been used beyond the port.

### Worth noticing in the Figma skill

Even though it is out of date, two ideas in it are strong (`nrf-prototypes/.ai/commands/figma-journey/scripts/`):

- **A fingerprint per frame that ignores position.** A manifest records what was built, so a second run patches only the frames that changed.
- **A fidelity audit.** It checks every text string in the Figma frame appears on the built page.

## How the team actually works

### Three eras

| Era | Dates | Who | How a journey was built | Commits |
| --- | --- | --- | --- | --- |
| Prompt to prototype | October to December 2025 | Developers | A markdown spec turned into views and routes by an AI command | 219 |
| Quiet | February to August 2026 | Several developers in turn | Copy a journey folder, edit by hand | 61 |
| Content-driven engine | 7 September 2026 to now | Two designers | Markdown pages and `journey.yaml`, rendered live | 615 |

Source: `git log` in `nrf-prototypes`.

### Who does what now

| Person | Role | Commits since 7 September 2026 | What they change | AI |
| --- | --- | --- | --- | --- |
| Henry Neves-Charge | Interaction designer | 411 (406 without merges) | Journeys, engine, hooks and custom templates (all 150 commits to them since 1 September), tests, tools, some copy | 365 commits co-authored by Claude |
| Helen Dickerson | Content designer | 202 (163 without merges) | 141 commits change only markdown copy; she hands pages over herself | No Claude co-author lines |

- Helen commits from a desktop git client. 39 of her commits are `git pull` merges, made when Henry pushed first.
- A few of Helen's commits touch engine code (`nrf-prototypes` commits `6d24750`, `8a58de1`).
- About 10 commits a working day. Most are one small change after a crit or research round.
- Tests move with the work: 149 commits touch `tests/`.
- Tooling is a steady fifth of the work. The designer improves his own tools as he goes.

### How the engine arrived

- One spike: pull request 40, merged 9 September 2026 (144 files, +36,035 lines). It was opened and merged 27 seconds apart, with no review.
- Helen's first commit came the next day.
- **Old journeys were not migrated.** Quote V6 was rebuilt once as quote V7. The 19 hand-coded journeys were frozen where they stood and still mount beside the content journeys (`nrf-prototypes/app/config/shared/journeys.yaml`).

### Straight to main, published on every push

| Measure | Count |
| --- | --- |
| Pull requests since the engine arrived | 4 |
| Published builds | 509 |
| Automatic ext-test deployments | 451 |
| Test runs failed, of the last 200 | 17 |

- `nrf-prototypes/CLAUDE.md` says why: "The content designer pulls `main` and pushing it publishes the site, so work left on a branch is invisible to them."
- **Tests never block a deploy.** Test and Publish are separate workflows (`nrf-prototypes/.github/workflows/test.yml`, `publish.yml`).
- Most red runs follow Henry's own agent-built features. Copy edits sometimes break tests too: 9 October 2026 saw 7 red runs.
- The hosted prototype is `nrf-prototypes.ext-test.cdp.defra.gov.uk` (hard-coded in `nrf-prototypes/app/routes/tools.js`).

### Versions

- A new version is a full copy: content folder, hooks, custom views and route constants (`nrf-prototypes` commit `b378336`).
- The homepage shows the highest `version` in a `family`; older ones sit under "Previous versions".
- Cross-journey links are repointed by hand. The engine has no other version support.
- The latest-version guard exists because "check your answers" is in every version, so an agent easily edits the wrong one.

### Screenshots

| Generation | Dates | How |
| --- | --- | --- |
| AI command and script | October 2025 to July 2026 | Hand-listed pages, PNGs committed (63 still tracked) |
| Screen-wall export | September 2026 onwards | Playwright over preview URLs; JPGs, never committed |
| Mural board | 1 December 2026 onwards | Draws each screen on a Mural board with labelled arrows (`nrf-prototypes/scripts/mural-flow.js`); needs Mural credentials |

## Fresh versus NRF

The fresh repo was extracted by Henry in about three hours on 23 October 2026, following a written plan (`content-driven-prototype/PLAN.md`, `ISSUES.md`). It has not changed since.

### What NRF has that the fresh repo lacks

| Area | Additions |
| --- | --- |
| Page types and copy | `signature` type; `:::each` lists; `\| list` filter; `includes` condition; `legend:` and `rows:` on radios; `warning` button on question pages |
| Validation | UK postcode checking and formatting; email format on form fields |
| Research | Survey links (`feedbackUrl`, `./$feedback`); journey-wide research links; `?_nojs` view |
| Flow and layout | `links:` for custom templates; `ownRow`; `organisationBarPages`; `preview.signedOutAt`; Defra ID mock pages and layouts |
| Screen wall | Captions by sample answers; aligned branch rows; a main chain that survives a loop; lazy `srcdoc` card loading for Cursor's browser |
| JPG export | Waits for maps; clears cookies per screen; uses `load` not `networkidle` |
| Handoff | Background git snapshot; "changed" compares file contents; hand over again on the same day |
| Platform | Kit 13.20.7 security fixes; session store fixes; newer multer, archiver and Playwright |
| Outside the engine | Three generations of map code; Mural drawing; Figma scripts; prompt-era AI commands |

Source: `workareas/shared/prototype-tooling-comparison/notes/nrf-diff.md`, from `diff -u` of every shared file.

### What the fresh repo has that NRF lacks

| Area | Additions |
| --- | --- |
| Platform | Prototype Kit 14.0.1, Express 5, Node 24 |
| Generalisation | No NRF imports in the engine; repo and public URLs configurable; one generic `participant: staff` mode |
| Reusable helpers | `mockSignIn()`; `participantOf(data)`; a journey-wide `routes` hook |
| Fixes NRF still carries | Checkbox sample answers; list answers joined with commas; number pages as text inputs with `inputmode="numeric"`; a handoff test that passed by luck |
| CI and supply chain | Node from `.nvmrc`; format check; full-history checkout; `ignore-scripts=true`; `min-release-age=7` |
| Docs and AI | A 567-line content guide; three example journeys; `/new-journey`; `PLAN.md` and `ISSUES.md` |

`content-driven-prototype/ISSUES.md` is the best kit 14 upgrade guide that exists. NRF tried kit 14 once, in a pull request closed unmerged on 17 November 2026 (`gh pr view 43 --repo DEFRA/nrf-prototypes`). Henry says he plans to upgrade over Christmas.

- It moved Kit 13.17.0 to 14.0.2. Its code change was 6 lines in 3 route files: two `/*` wildcards to `/*splat` reading `req.params.splat`, and archiver 8's `ZipArchive`.
- Its one check, "Run E2E Tests", failed. It was opened and closed the same day, with no comment.

## Limits and risks

### What a content designer cannot express without code

Every row below is a limit of content pages, not of the tool. The tool builds each one as a custom page; it needs the interaction designer or a developer, not the content designer alone.

| Need | Status as a content page | Way round, as a custom page |
| --- | --- | --- |
| Date input | No `date` type | Custom template and `validate` hook |
| Conditional reveal under an option | Options have only label, value and hint | Custom template, or a separate page |
| Add another, repeating items | No list or loop concept | Hooks that manage arrays, custom templates |
| Task list, summary cards, tabs, pagination | No types or blocks | Custom templates |
| Tables from data | Hand-typed markdown only | Hook and custom template |
| Computed values (totals, dates, references) | 4 filters only | `context` or `process` hook |
| Validation beyond the built-ins | No pattern, date or cross-field checks (NRF adds postcode) | `validate` hook |
| Lookups and reference data | `select` options are fixed | Hook reading YAML beside `journey.yaml` |
| Back link that follows history | Static: the first page whose `next` leads here | `back` rules |

Source: `content-driven-prototype/app/lib/journey-engine/loader.js`, `validation.js`, `markdown.js`; `content-driven-prototype/content/README.md`, "Things that need a developer".

Our import notification journeys rely on dates, add-another commodities, conditional reveals, address lookups and task lists. Expect many custom pages at first. Engine extensions can later turn them into content pages, so the content designer can change them alone.

### Engine risks

- **One broken journey breaks them all.** `answerLabels()` loads every journey with no `try`. A half-saved `journey.yaml` in one folder takes down every content page until fixed (`content-driven-prototype/app/lib/journey-engine/loader.js`).
- **Some condition typos fail open.** Only rule, guard and `signedIn` conditions are shape-checked. A typo in a check-answers row or a `:::if` line (`equal` for `equals`) always shows (`evaluate` in `expressions.js`).
- **A journey broken at boot needs a restart,** though its card says only "fix and refresh" (`content-driven-prototype/app/views/includes/journey-card.html`).
- **A single-input page redraws the last saved answer,** not the invalid text just typed (`content-driven-prototype/app/views/journey-engine/input.html`).
- **Preview is not fully session-free.** Opening a shared check your answers preview link copies sample answers over the visitor's own (`keepSampleAnswers` in `router.js`).

### Maintenance risks

- **The fresh repo is a copy, not a package.** Fixes made in NRF never reach it. It is 32 engine commits behind, and 12 of 13 engine files differ (`diff -rq`).
- **Henry says so himself.** The "fresh" version has not been touched for a while and lacks bells, whistles and fixes. He has no process for keeping it up to date.
- **An npm package is planned, not started.** `content-driven-prototype/PLAN.md`, "Distribution decision", chose a template repo for now.
- **One person holds the engine.** Henry made nearly every engine commit, through Claude Code. There is no review on any engine change.
- **NRF's docs are drifting.** Its `CLAUDE.md` says govuk-frontend 5.11 while 6.6.0 is pinned, and still calls `prompts/` the source of truth. The Cursor rules show Jest; the repo uses Playwright.
- **NRF is on an old kit.** Prototype Kit 13 needs `npm ci --force` in its Dockerfile and workflows.

### Process risks

- **No gate before live.** Push to `main` publishes to ext-test whether tests pass or not.
- **Versions are full copies.** NRF's request to use V1 and V1.1 already differ in 23 pages and 373 lines of hooks.
- **The screen wall gets heavy.** NRF added a troubleshooting guide on 10 December 2026 for when it stops loading (`nrf-prototypes/docs/troubleshooting-screen-wall.md`).
- **JPG export and handoff marking are local only.** The hosted copy cannot make them.
- **The flow diagram needs the internet.** ELK loads from jsDelivr at runtime.

## Calls I made

- I used `content-driven-prototype` for every code example, because it is the cleaner, documented copy. NRF-only features are named as such.
- I gave commit counts from `git log` as the notes recorded them. Henry's total is 411 with merges and 406 without; Helen's is 202 and 163.
- I counted NRF's engine drift as 32 commits, the figure for the engine folder alone. Counting tools views and the screen-wall script gives 33.
- I counted the interaction designer's custom-page work as non-merge commits since 1 September 2026 to `app/lib/*/hooks.js` and the five content journeys' view folders: 150, all his. Helen's one commit to `app/views` (`6d24750`) is to the engine's shared templates, not a custom view.
- I counted custom pages from `template:` lines in each `journey.yaml` (24, 21 distinct page ids, versions counted twice) and `type: custom` page files (14).
