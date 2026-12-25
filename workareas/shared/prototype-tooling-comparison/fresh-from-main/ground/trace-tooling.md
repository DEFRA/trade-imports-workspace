# Trace and capture tooling: can traces seed a fresh prototype, and catch an impossible one?

Ground notes for the "fresh from main" question.

Read from the code on 10 December 2026. One trace was unzipped and read by hand in the scratchpad. Nothing was run against a live app.

## Summary

- **Traces can give the pages, not the flow.** A trace holds every page's full rendered DOM and every form post. It only holds the paths a test walked, so a flow built from it is a lower bound.
- **The real flow is already data elsewhere.** The plants prototype's service map asks the real journey engine for every page and every branch. That is a better source of flow than navigation in a trace.
- **The answers are already data too.** Each real app's `happy-path.json` lists, per scenario, the page slugs in order and the field values entered. The real FIT suite and the prototype's walkthroughs both drive from it.
- **Diffing prototype against real was built once, then retired.** The `parity` skill captured a structural page model per screen on two sides and paired the screens. It was deleted in September 2026 as "requirements work".
- **`tim capture` does not reach a light tool yet.** It needs a JavaScript flow module exporting `sections`. A light-tool `journey.yaml` has none. Nobody has a `capture.json` today.
- **The Heroku prototype's "as built" copy is a hand-written diff.** A trace or page-model diff could generate its "build differences" list instead.

## What each tool records

| Tool | Input | What it records | Where |
|---|---|---|---|
| `tim capture` | A workarea's `capture.json`: repo, FIT script, Playwright projects, flow module, page path ending `{slug}` | One trace zip per test, `manifest.json` (app, repo, commit, command, pass or fail), `coverage.json` (each flow page reached or not, and by which trace) | `workspace:tim/src/capture/` |
| `tim distil trace` | A distil source of kind `trace` | Runs one `playwright trace` subcommand in the source's own working folder, with a Playwright new enough to read it | `workspace:tim/src/distil/trace.js` |
| DISTIL trace extractor | A trace corpus, or an already-mined `pages/` set | Claims: one per page, field, option list, validation message, heading, condition, outbound call, non-GOV.UK pattern, and gap | `workspace:.claude/skills/requirements-pipeline/references/TRACE_EXTRACTOR.md` |
| Walkthroughs | The prototype's sets and their examples | Video, a picture per page named by its heading, a trace, annotations (story, example link, answers fixture) | `trade-imports-plants-prototype:fit/walkthroughs/walkthroughs.walkthrough.spec.js`, `scripts/designer/walkthrough/` |
| Service map | One set, installed in-process | Every page, every arrow with its condition in plain words, task-list lanes, obligations per page, as deterministic JSON | `trade-imports-plants-prototype:scripts/reports/service-map/graph.js` |
| Real FIT suites | `happy-path.json` scenarios | `journeys` project: video and trace on every run. `features` project: trace only on failure | `trade-imports-plants-frontend:playwright.config.js`, `fit/journey-smoke.fit.spec.js` |

## `tim capture` in detail

- Runs `npm run <fitScript> -- --trace on --reporter=list --output <temp>`. The repo's own config and specs are never edited (`fit-run.js`).
- Keeps traces under `workareas/<workarea>/traces/<app>/<commit sha>/`. One folder per commit, never overwritten (`traces.js`, `config.js`).
- Reads the page list by importing the repo's flow module and reading `sections[].pages[].{id, slug}` (`inventory.js`). This is the only place tim runs repo code.
- Marks a page reached when the trace has a `GET` with status 200 to that page's URL. Placeholders such as `{journeyId}` match one path segment (`coverage.js`).
- The unreached pages are reported as gaps: "the ones still needing a spec".
- It is not designer-facing and no workarea uses it (`workspace:workareas/shared/prototype-tooling-comparison/notes/ours-tooling.md`).

## What a trace actually holds

Read from one walkthrough trace: `trade-imports-plants-prototype:.cache/designer/walkthrough/test-results/walkthroughs.walkthrough-T-93df0-potatoes-arrived-yesterday--walkthroughs/trace.zip`.

| Content | Count in one 4-minute story | Use for a fresh prototype |
|---|---|---|
| `frame-snapshot` events | 630 | Full DOM of each page, before and after each action. Later snapshots point back to earlier subtrees (`[[2,954]]`), so Playwright's renderer must rebuild them |
| Page URLs in order | 16 distinct | The one path this story walked |
| Form `POST`s with `postData` | 12 | Field names and values entered on each page |
| Network calls | 82 | Which stub or API each page reads |
| Screencast frames | 1,058 | Pictures, not structure |

The snapshot keeps the rendered `govuk-*` markup, labels, hints, option lists and error summaries. The extractor already reads these with `snapshot <id> -- eval` (`TRACE_EXTRACTOR.md`, step 4).

What a trace cannot hold:

- a page or branch no test walked
- an error state no test triggered
- the rule behind a branch: only that this answer went there
- conditional reveals and add-another states the test did not open

## Could a real-app trace set generate a prototype journey?

| Piece | From a trace | Better source already in the code | Verdict |
|---|---|---|---|
| Page words and structure | Rendered `main` from a snapshot | The feature's `copy/copy.en.js` for words. The snapshot for structure | Feasible. Rendered HTML becomes a static page or a `type: custom` template, not a Nunjucks macro call |
| Field names and options | `POST` bodies and the snapshot's inputs | Controller and copy files | Feasible |
| Page order | Navigation sequence | Service map graph, or the flow module's `sections` | Use the service map. A trace walks one path |
| Branches and conditions | Only which answer went where | Service map edges with conditions in plain words | Service map only |
| Realistic answers | `POST` bodies | `happy-path.json` (slug plus fields per step) | Use `happy-path.json` |
| Reference and stub data | Network responses | `services/_capture/fixtures/*.json`, address-book stub | Use the fixtures |

So a trace set is a good source of **page bodies**, a poor source of **flow**, and a redundant source of **answers and data**.

The service map runs the engine in-process, with a `root` option (`install-set.js`, `graph.js`). Pointing it at the real frontend's checkout rather than the prototype's copy looks possible but is untested. It imports three prototype-only helpers (`scripts/designer/lib/repo.js`, `lib/sets.js`, `release/orders.js`).

The animals frontend has no `happy-path.json` for germinal products on `main`. `main` has only the `live-animals` set; `germinal-products` exists only on `feat/EUDPA-854-design-release-2-1-germinal-products`.

## Could prototype and real traces be diffed?

Yes, and this was built before.

- The retired `parity` skill had a browser-side `EXTRACTOR` producing a "normalised, diffable structural model of a rendered GDS page": url, title, h1, headings, every field with label, hint and options, summary rows, task items, links.
- Its schema was "additive-tolerant, subtractive-strict", so two codebases' models stayed comparable.
- It paired screens across the two sides and treated a screen only one side has as "the largest kind of gap there is".
- Read it at `git show a3529044^:tim/src/parity/capture/page-model.js` and `.../page-model-schema.js`. Retired by commit `a3529044`, "Retire parity: comparing two built things is requirements work".

What a diff of the two can find:

| Finding | How it shows | Catches "impossible in the real world"? |
|---|---|---|
| A page the prototype has and the real service has not | Unpaired screen on the prototype side | Yes |
| A different heading, label, hint or option | Field-level diff on a paired screen | Yes, for words |
| A different page order on the same answers | Navigation sequence diff, driven by the same `happy-path.json` scenario on both | Yes, for flow on walked paths |
| A rule the prototype breaks, such as a date the backend refuses | Only if a test sends that answer to both | Partly: needs the scenario |
| A field the real API cannot store | Not visible in the DOM. Compare `POST` field names against the backend | Partly |

Pairing is easy for the plants prototype: it keeps the real URLs, `/high-risk-plants/notifications/{journeyId}/{slug}`. A light tool has its own URLs, so pairing needs a slug map or heading match.

## Prior art: the Heroku "as built" copy

- `GB-notification-service:app/lib/design-release-1-built-version.js` mounts "Design release 1 (as built)", a copy of the designed release changed to match the build.
- `GB-notification-service:app/views/design-release-1-built/_build-differences.html` lists, per page, what changed, how it was built and how it was designed. It is hand-written.
- A page-model diff of real against designed would produce that list.

## Gaps and risks

| Gap | Effect | Size |
|---|---|---|
| `tim capture` needs a JS flow module | Cannot inventory a light-tool journey | One adapter reading `journey.yaml` pages, or a `--pages` list |
| No page-model extractor live in tim | Diffing needs `parity`'s extractor back, cut down | One increment: extractor, schema, pair-and-diff command |
| Walkthroughs and real FIT drive different code | A light tool would need its own driver | The answers format (`happy-path.json`) can be shared. The driver cannot |
| Traces from newer Playwright | Older Playwright cannot read them | Already handled by `playwrightForTrace` in `distil/trace.js` |
| Traces carry CSRF tokens and fill values | Must not leak into a committed prototype | Already a rule in `TRACE_EXTRACTOR.md` |
| Snapshot rendering needs Playwright's renderer | Raw `frame-snapshot` JSON has back-references | Use `playwright trace snapshot`, as the extractor does |

## Calls I made

- Read one walkthrough trace by hand rather than through `tim distil trace`, which needs a distil workarea. The Playwright trace CLI was blocked in this session.
- Did not run the service map against the real frontend. The "possible but untested" claim rests on its `root` option.
