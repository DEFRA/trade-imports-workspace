# Option: shared definitions

What this is: one option for getting "fresh from main" into the light tool.

The real frontend publishes its journey definition as data on each merge. The light tool loads that data, so starting a prototype from main, or catching one up, is an update of that artefact.

Written 10 December 2026 for the fresh-from-main study. It builds on the ground notes in `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/fresh-from-main/ground/`.

Path prefixes name the repo, as in the rest of this folder.

## Corrected after review

`../options.md` overturned these. Where the body below disagrees, this block is right.

- **Copy is 89% and 90% plain strings,** not 96% and 97%. The probe's `copy-counts-*.tsv` give plants 360 strings, 32 functions turned into Nunjucks and 13 unread; germinal 511, 38 and 16.
- **96% and 97% is "readable with template functions".** 13 plants and 16 germinal leaves were not read at all.
- **13 to 15 screens become markdown, not 15.** An NRF `form` cannot hold a `select`, so party-edit and the transporter pages are custom.
- **Recorded view models are not recommended.** They show one walkthrough's answers on the pages designers change most.
- **Kept:** the words, fields and options export for taken pages, the per-page base and hash, the key-by-key merge, and obligation checks worded "needs engineering".

## Summary

- **Export, do not re-platform.** The words, page order, branching and field-to-obligation bindings are already data held in JS. Publishing them is cheap. Templates and view models are code and should stay code.
- **The probe read the real journey without running it.** 96% of plants copy leaves and 97% of germinal leaves came out as data from a static reader. Every function leaf that is one template literal became a Nunjucks string.
- **Words and flow refresh by themselves. Screens do not.** 15 of 44 screens (34%) refresh in full from the artefact. 27 custom screens (61%) refresh only their words, unless a second layer records each screen's view model.
- **The view model is still the gap.** In plants, 61 of 134 keys the controllers pass to templates are computed. In germinal it is 102 of 183. Every screen has at least one.
- **Recorded views close most of it, with one small change to each real app.** A test-only hook that saves each `(template, context)` pair during a stub-mode walkthrough would let the light tool show the real template with real data. It covers only the states a walkthrough reaches.
- **The artefact also catches the impossible.** Both sides share one schema, so a page diff can say "this field has no obligation" or "this branch is on an answer the service does not ask". That replaces the hand-written "built against designed" list.
- **openspec cannot be the shared source.** Only 24% of plants copy strings appear word for word in the page specs. They describe behaviour, not screens. They serve well as the reason a design is impossible.
- **Cost: 7 increments, plus 1 not recommended.** The real repos carry an exporter, a contract test and a test-only view recorder each. Engineering pays a little on every platform change.

## How it works

| Part | What moves | Who owns it |
| --- | --- | --- |
| Exporter | Loads one set in-process and writes `journey-definition.json`: pages, flow, task rows, gates, copy, field bindings, option lists, fixtures | Each real frontend, with a contract test |
| View recorder | Saves each `(template, context)` pair while the FIT walkthrough runs in stub mode | Each real frontend, test mode only |
| Upstream workflow | Runs the exporter and recorder on the real repo's `main` and opens a pull request that vendors the artefact into `upstream/<set>/<sha>/` | The light tool repo |
| Generator | Turns an artefact into `content/<id>/journey.yaml`, `pages/*.md`, custom pages, hooks and data | The light tool repo |
| Update and check | Compares a prototype with a newer artefact, page by page | The light tool repo |

The upstream workflow pulls from the light tool side, so the real repos need no token to write elsewhere.

The artefact can be built from any ref. Germinal products can pilot from its pull request branch before it merges.

## Fresh from main: what a designer does

1. They ask for "a new prototype from today's germinal products", in the `prototype` skill or with `npm run new -- germinal-products <name>`.
2. The tool takes the newest vendored artefact in `upstream/germinal-products/`. If it is older than `main`, it says how many merges behind it is and offers to pull first.
3. The generator writes the journey:
   - `journey.yaml` with page order, `next` rules from gates, session keys and a `source: { repo, commit }` block
   - a markdown page for each simple screen, with options and errors filled in
   - a custom page for each other screen, with the real template ported and its words under `text:`
   - a generated hook per custom page that serves the recorded view model
   - the real stub data under `app/data/<id>/`
   - the `homepage: { family, version }` block and the latest-version guard from NRF
4. Each generated page records the artefact commit and a hash of the slice it came from.
5. The tool writes a Playwright walkthrough from the real `happy-path.json` scenarios (5 in plants), since page ids and fields are known. It gives the demo video and traces at once.
6. The designer changes only the pages they care about. Any page whose hash no longer matches is "theirs" from then on. No overrides list is kept by hand.

## Engineering reality coming back

### Updating a prototype in progress

`npm run upstream:update` compares 3 versions of each page: the artefact it came from, the newest artefact, and the page now.

| The designer changed it | The real service changed it | What happens |
| --- | --- | --- |
| No | No | Nothing |
| No | Yes | Updated without asking, listed in the report |
| Yes | No | Kept. Listed as a design change (see the next table) |
| Yes | Yes | Merged key by key in the page's front matter and words. A clash is shown with both values, never guessed |

Keyed data merges well: a changed hint and a changed label on one page do not clash. NRF and the plants prototype both copy whole folders, so neither can do this.

Custom templates are the exception. A designer's edited Nunjucks file is merged as text, and a clash goes to a person.

### Detecting an impossible design

The check runs on every design change the update finds:

| Design change | How the artefact tells | Verdict |
| --- | --- | --- |
| New or reworded words | Copy key exists | Possible. Words-back can patch it |
| New option or value | Not in the field's option list or fixture | Check: the backend or reference data must accept it |
| New field | No obligation in the field bindings (`evaluation.js`) | Needs engineering: a new obligation and backend field |
| Field removed | The real field's obligation is `mandatory` | Impossible as drawn, unless the rule changes |
| New branch | `when` is on a key no gate reads | Check: the service does not branch there today |
| Page dropped | The page's obligations still apply | Impossible as drawn |
| An answer the service refuses | The constraint's error key exists in the copy (`errors.*`), so the refusal is known | Shown with its message |

Each verdict names the openspec requirement that governs the page, such as `REQ-PLANTS-COMMODITY-TYPE-004`.

The same check produces the Heroku prototype's "what was built and what was designed" list on demand, instead of writing it by hand (`GB-notification-service/app/views/design-release-1-built/_build-differences.html`).

### What it cannot see

- Backend rules no screen shows, such as a field the backend cannot store
- Validation inside code. Only constraints with an error key show
- Engineering's 13 invariants and 26 rulings in `trade-imports-workspace/workareas/shared/design-release-2-1/`. These could ride in the artefact as a list later, but nothing checks them today

## Fidelity: what comes across

Counts are screens across both journeys, from `real-app-shape.md` and checked against the probe.

| Layer | Plants (20) | Germinal (24) | Total (44) | What refreshes from main |
| --- | --- | --- | --- | --- |
| Markdown page, nothing lost | 6 | 6 | 12 | Words, options, errors, order |
| Markdown page, one thing lost | 2 | 1 | 3 | As above. Plants identification numbers loses its per-commodity fields; both confirmations lose computed late or outstanding notes |
| Custom page, real template, recorded view model | 11 | 15 | 26 | Words, template, view model for every walked state |
| Custom page, degraded | 0 | 1 | 1 | Germinal accompanying documents: the upload and scan polling are faked |
| No screen | 1 | 1 | 2 | Nothing: `notification-actions` handles a post only |

Without the view recorder, the 27 custom screens refresh only their words. Their templates and hooks need a person after each upstream change.

### What each layer gives up

- **Markdown pages** bake options and function copy at export time. A form page has no per-field condition, so a field that varies by an answer needs 2 pages or a custom page.
- **Recorded view models** cover only the states the walkthrough reaches. Error states and branches no scenario walks are missing, as `trace-tooling.md` found for traces.
- **Welsh** does not come across. `copyFor` always picks English, and most Welsh is machine draft.

## The probe

Everything below is in `/private/tmp/claude-501/s/197246073109/scratchpad/fresh-from-main/shared-definitions/`.

I read plants at `origin/main` `05cad0c` and germinal products at its branch head `617c5adb`, both extracted with `git archive`. Nothing under `repos/` was switched or written.

`node` is refused in this session, so the exporter was written as `awk` and shell scripts. A static reader is a harder test than the in-process import the real exporter would use.

### What I did

| Step | Script or output | Result |
| --- | --- | --- |
| Read copy as data | `probe/copy-to-yaml.awk` over all 36 `copy.en.js` files | Plants: 360 strings, 32 functions made Nunjucks strings, 13 not read. Germinal: 511, 38 and 16 |
| Read flow and page identity | `out/flow-pages.tsv` from `flow.js` and `page.js` | All 14 plants flow pages in order, with ids, slugs and maturity |
| Read view-model keys | `probe/view-keys.awk` over every `h.view(` call | Plants: 17 call sites, 61 of 134 keys computed. Germinal: 22 sites, 102 of 183 |
| Read gates | `obligations/sections/*.js` | Plants: 8 `applyTo` gates, all `equalsGate` or `includesGate`. Germinal: 7 of 8; 1 `allowListed` over a service list |
| Check openspec as a source | `out/openspec-verbatim.tsv` | 61 of 250 plants copy strings (24%) appear word for word in the page specs |
| Generate light-tool pages | `out/export/` | 4 pages: 2 radios, 1 form, 1 custom with a ported template and a hook, plus a 14-page `journey.yaml` and the countries fixture |
| Prove templates render outside Hapi | The repo's own tests: `npm --prefix repos/trade-imports-plants-frontend run test:high-risk-plants -- src/server/app/shared/layout.test.js` | 72 test files and 1,173 tests passed, including `layout.test.js` and `address-book-picker/results.test.js`, which render with the bare Nunjucks environment. Log in `out/render-tests.log` |

### What it showed

- **Copy is data.** All 13 unread plants leaves bar 1 are limits of a static reader: arrays, imported constants and inline objects. An in-process import reads them.
- **Only 2 function leaves hold logic**, one in each journey (`removed.body(count, typeLabel)` in plants commodities, which picks singular or plural, and `removeHidden(country)` in germinal transport). Every other function leaf is one template literal.
- **The artefact must keep argument names.** My converter turned `(days) => \`...${days}...\`` into `{{ days }}` but a template that calls the function needs to know the order. 9 template lines call copy functions directly, such as `copy.late.warning(` in plants check answers.
- **Even simple pages need values from code.** Commodity type's hints need `POTATO_DAYS_BEFORE_ARRIVAL = 2` and `PLANTS_WOOD_DAYS_AFTER_ARRIVAL = 4` from `timing-windows.js`. Its options come from `commodities.commodityTypes()`, a service.
- **Most gates shape fields, not pages.** In plants, 2 gates decide whether a page applies (arrival status, consignor). The rest pick fields inside a page, plus 8 per-line gates on the commodity category. NRF's `next` rules express the first kind only.
- **The light tool's loader is strict.** It refuses a `journey.yaml` that names a page with no markdown file (`content-driven-prototype/app/lib/journey-engine/loader.js`, "missing content file"). So the generator must write every page, even as a placeholder.
- **The real "Save and return to overview" control does not map** to the light tool's single button. It needs an `actions:` link.

### What I did not do

- Load the generated pages in the light tool. That needs `node`.
- Record `(template, context)` pairs from a running app. That needs a change to the app, and this study does not write to `repos/`.

## What the real app would have to change

| Change | Scope | Risk |
| --- | --- | --- |
| An exporter script that imports the set and writes the artefact | 1 new script and its schema, in each of 2 frontends | Low. The service map already loads a set this way (`trade-imports-plants-prototype/scripts/reports/service-map/`) |
| A contract test that loads the set as the exporter does | 1 test per frontend | Low. It fails where a platform change breaks the export |
| A lint rule: a function copy leaf is one template literal | 1 rule, 2 leaves rewritten | Low |
| A test-only view recorder | 1 Hapi extension, active only under an env var in stub mode | Medium. It must never load in production |
| Option values exported with each field | Read from the services the controllers call | Medium. Some option lists depend on earlier answers |

Not recommended: making every controller's view model a pure function. That is 39 controllers (17 plants, 22 germinal), each mixing the request into its context through `kit.base` and `kit.trailBackLink`. The recorder gets most of the benefit for one file per app.

Also not recommended: making the real app itself content-driven, with pages as markdown. It would re-platform 44 screens against the house recipes, for words that are already data.

### Why the two frontends each need one

The engines are copies, not a shared package (`trade-imports-workspace/docs/repos/trade-imports-plants-frontend.md`). An exporter in one does not reach the other.

The plan's increment 9 puts the exporter in tim for that reason. This option puts it in each frontend instead, so a breaking change fails in the repo that made it. A shared npm package for both is possible once the engines converge.

## Increments

| # | Increment | Repos | Risk |
| --- | --- | --- | --- |
| 1 | Exporter and contract test, canary on germinal products (on its branch), then plants | `trade-imports-animals-frontend`, `trade-imports-plants-frontend` | Medium |
| 2 | Copy lint rule and the 2 logic leaves rewritten | Both frontends | Low |
| 3 | Generator and `new` command, with base commit and page hashes | Light tool | Medium |
| 4 | Upstream workflow that vendors the artefact on each merge | Light tool | Low |
| 5 | View recorder, the light tool's real-render support (5 search paths, 3 macros, MoJ date picker, 2 globals) and recorded-model hooks | Both frontends, light tool | High |
| 6 | Update: 3-way page merge and report | Light tool | Medium |
| 7 | Reality check: the design-change table above, with openspec requirement ids, and the generated "built against designed" page | Light tool, workspace (openspec read only) | Medium |
| — | Pure view-model refactor of 39 controllers | Both frontends | High. Not recommended |

Increments 1 to 4 give "fresh from main" for words and flow. Increment 5 gives full fidelity on custom screens. Increments 6 and 7 bring engineering reality back.

### Ongoing maintenance

- Main changes often: about 1 screen-changing merge a week in plants and 5 in live animals. The workflow batches them into 1 pull request a day.
- Every change to the artefact's schema is a 3-repo change on one branch name.
- The light tool must keep a real-render environment in step with the frontends' Nunjucks, govuk-frontend and macros.

## Risks

- **Engineering pays first.** The contract test adds a step to every platform refactor in both frontends, for a tool designers have not yet chosen. The plan's Pilot A should pass first.
- **Most screens are custom.** Without the recorder (increment 5), 61% of screens refresh only their words.
- **Recorded views cover only walked states.** Plants has 5 happy-path scenarios. Errors and rare branches are missing unless someone adds scenarios.
- **The recorder must stay out of production.** A test-only flag in a Hapi app is a security and privacy risk if it leaks.
- **The light tool gets heavier.** Hosting the real templates pulls in the real chrome, macros and client JS, which can drift from the Kit's own versions.
- **Germinal products is not on `main`.** Its artefact comes from a branch until pull request #529 merges.
- **Edited custom templates merge as text.** A designer who reworks a custom page's markup takes on manual catch-up for that page.
- **The impossibility check knows only what is exported.** Backend storage, validation in code and engineering's rulings stay invisible unless added.

## Calls I made

- I treated the openspec specs as a source of reasons, not of pages, because only 24% of copy appears in them.
- I put the exporter in each frontend rather than in tim, so a breaking change fails where it was made. The plan chose tim; this is the main difference from its increment 9.
- I proposed recording view models rather than refactoring controllers, because one file per app beats 39 controllers.
- I ran the plants frontend's own tests to prove off-Hapi rendering, since `node` was refused for the probe itself. The run left the checkout clean.
