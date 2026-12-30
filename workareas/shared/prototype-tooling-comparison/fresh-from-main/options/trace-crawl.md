# Option: a runtime crawler

What this is: one option for the "fresh from main" problem. It runs the real service in stub mode, walks it with Playwright, and writes a light-tool prototype from what the service actually rendered.

It also covers the second half: how engineering reality gets back into a prototype, including one already in progress.

Written 10 December 2026, after a working probe on the real plants and germinal products frontends. Every claim cites a file path, prefixed with its repo's name.

## Corrected after review

`../options.md` overturned these. Where the body below disagrees, this block is right.

- **It reached 40 screens, not 37.** Its own fidelity table gives 44, less 2 not reached and 2 with no screen.
- **The spider found 4 plants screens, not 6:** delete, amend, hub and party-edit.
- **Seed data caused all 6 false findings,** not some of them: 5 on the dashboard, and cancel-amend, reached only through a seeded example. `PROTOTYPE_SEED=false` fixes that.
- **The diff could not tell engineering drift from designer edits,** because it compared main with the prototype's own copy.
- **One real finding went unexamined.** The origin list differs because main's country fixture has 34 countries and the prototype's 40 (`d5af2bc`).
- **Only the page-model diff is kept**, as a "changed since you took it" list. The classifier and frozen HTML pages are dropped.

## Summary

1. **It works, and needs no change to the real repos.** The probe ran the real FIT specs unchanged against a stub-mode server and got the server's own HTML for every page they reached.
2. **It reaches 37 of 44 screens unaided.** 18 of 20 in plants, 19 of 24 in germinal products. A generic spider found 6 screens the FIT walks missed.
3. **Fidelity is the same ceiling as copying templates.** 13 screens come across as editable markdown pages; 27 only as frozen rendered HTML. The pages designers change most are all in the frozen group.
4. **Flow comes across as edges, not rules.** The crawl sees that origin sometimes goes to arrival status and sometimes to arrival details. It cannot see why.
5. **Reality back is its strong half.** A re-crawl, diffed page by page, found 3 of the 5 screens that changed on plants `main` since the plants prototype's last sync. It also gives a base for a three-way merge into a prototype already in progress.
6. **"Impossible" is only caught where a test walks.** A prototype page, field or option the real service lacks shows up. A rule the backend refuses does not, unless a scenario sends that answer.
7. **Germinal products needs one thing first.** It has no journey smoke or `happy-path.json`, so its crawl is 317 feature tests that seed and jump. Pages come across; one connected journey does not.

Recommendation: take the crawler as the **"reality back" half** of the bridge (a re-crawl diff and an "as built" list). Do not use it alone as the source of a fresh prototype's pages. Pair it with a source that knows the rules, such as the service map, for flow.

## How a designer starts a fresh prototype from main

What it would look like once built. The probe proved steps 2 to 5 by hand.

| Step | Who or what | What happens |
|---|---|---|
| 1 | Designer | Asks for a new prototype of a journey from `main`, for example "new germinal products prototype from main" |
| 2 | tim | Makes a read-only shallow clone of the real repo's `origin/main` in a scratch folder, installs and builds it. Never touches `repos/` |
| 3 | tim | Starts the clone in stub mode on a free port, runs its FIT journey specs with traces on, then stops it |
| 4 | tim | Spiders every journey link the FIT walk did not follow, and submits each question page empty to record its error state |
| 5 | tim | Reads each page's server HTML, builds a page model, and writes a markdown page or a frozen custom page |
| 6 | tim | Writes `journey.yaml` from the navigation edges, and `crawl.json` with the commit, scenario answers and a hash per page |
| 7 | Designer | Opens the new prototype in the light tool and changes only the pages they care about |

The output is a new versioned prototype folder, in NRF's shape (`content/<journey>-<version>/`, `homepage: {family, version}`). See `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/fresh-from-main/ground/nrf-versioning.md`.

## How engineering reality gets back

### Into a fresh prototype

Free: a fresh crawl is what `main` renders today, with real stub data.

### Into a prototype already in progress

| Step | What happens |
|---|---|
| 1 | On each merge to the real repo's `main` (or nightly), tim re-crawls with the same scenarios |
| 2 | It pairs pages with the prototype's base crawl by slug and diffs their page models |
| 3 | It writes a "changed since your copy" list per page, in the Heroku "what / built / designed" shape |
| 4 | For each page the designer has not touched, it replaces the page |
| 5 | For a page the designer has edited, it offers a three-way merge: base crawl, designer's page, new crawl |

The three-way merge is new. The plants prototype has no merge base for its copied pages; it replays commits through UUID maps instead (`trade-imports-plants-prototype/scripts/designer/release/carry.js`). A crawl's own output is the base.

### Detecting an impossible design

| Check | How | What it catches | What it misses |
|---|---|---|---|
| Prototype against real crawl | Walk the prototype with the same scenario answers, pair by slug map, diff page models | A page, field, option or button only the prototype has. A different heading, label or hint | Anything no scenario walks |
| Flow against real crawl | Compare submit edges walked with the same answers | A page order the real service does not follow | Branches no scenario takes |
| Posted fields against real | Compare `POST` field names on paired pages | A field the real service never accepts | A field it accepts but the backend refuses |
| DISTIL | Feed both trace sets to `requirements-pipeline` DISTIL as sources | Requirements the prototype implies that the real service lacks | Same reach limit |

A rule the backend refuses (a date window, a cross-field check) is only caught if a scenario sends that answer to both sides.

## The probe

Scratch: `/private/tmp/claude-501/s/197246073109/scratchpad/fresh-from-main/trace-crawl/`. Nothing under `repos/` was written, switched or committed.

### What I ran

| # | What | Result |
|---|---|---|
| 1 | Started real plants (`trade-imports-plants-frontend`, `main` at `af97af0`) in stub mode on port 3401 | Started; stopped afterwards |
| 2 | Ran its 5 `happy-path.json` scenarios from `fit/journey-smoke.fit.spec.js`, unchanged, through my own Playwright config with `recordHar` and bodies embedded (`crawl.config.mjs`) | 5 passed. Each HAR holds the server HTML of every page |
| 3 | Read each page's HTML into a blank page with the network blocked, built a page model, classified it by the NRF engine's page types, and wrote `.md` or `.frozen.html` (`extract.spec.mjs`, stage 2) | 15 page shapes, 17 flow edges |
| 4 | Spidered the live server from those pages, and submitted each question page empty (stage 3) | 35 URLs visited, 6 new screens, 13 error states |
| 5 | Started the plants prototype (`trade-imports-plants-prototype` at `2a34ca0`, the 27 November sync) on port 3402 and crawled its copy of the real journey the same way | Journeys completed; its final axe check failed on prototype-only header links |
| 6 | Paired and diffed the two crawls by slug (`diff.spec.mjs`) | 14 findings: 6 real drift, 2 not checked, 6 noise |
| 7 | Started the animals frontend on port 3403 (already on `feat/EUDPA-854-design-release-2-1-germinal-products`) and ran all 23 germinal feature FIT files with traces on (`germinal/crawl.config.mjs`) | 317 passed |
| 8 | Unzipped the traces and read the HTML from them (`germinal/tohar.spec.mjs`), then ran the same extractor and spider | 25 page shapes, 32 submit edges, 4 more screens from the spider |

All three servers were stopped and ports 3401 to 3403 are free.

### Mechanisms the probe proved

- **No repo edits needed.** A scratch Playwright config can point `testDir` at a repo's FIT folder and add `contextOptions.recordHar`. The spec runs as written.
- **Traces already hold plain HTML.** A trace's `*.network` log points each response at `resources/<sha1>.html`, the server's raw HTML. This corrects the trace-tooling note: only the DOM snapshots need Playwright's renderer, not the server pages (`trade-imports-workspace/workareas/shared/prototype-tooling-comparison/fresh-from-main/ground/trace-tooling.md`, "Snapshots can't be read as plain HTML"). So `tim capture`'s trace output is enough; no HAR step is needed.
- **The page model and classifier run in a blank browser page**, from a cut-down rewrite of the retired parity extractor (`git show a3529044^:tim/src/parity/capture/page-model.js`).
- **Markdown pages come out in NRF's format**, with options, hints, caption, button, `:::warning` and lists. Example from the probe, `out/pages/commodity-type.md`:

  ```markdown
  ---
  type: radios
  caption: "About the consignment"
  field: commodityType
  hint: "Select the type of goods this notification is for. ..."
  options:
    - label: "Potatoes (seed or ware)"
      value: "potatoes"
      hint: "You must notify at least 2 days before the expected date of arrival."
  ...
  errors:
    required: "Select what you are importing"
  ---

  # What are you importing?

  :::warning
  Changing your answer will remove the commodities you have already added.
  :::
  ```

- **The real error message comes for free** from the empty submit.

## Fidelity, page by page

Counted against the 44-screen inventory in `trade-imports-workspace/workareas/shared/prototype-tooling-comparison/fresh-from-main/ground/real-app-shape.md`.

| Fidelity | Plants | Germinal products | Total | What it means |
|---|---|---|---|---|
| Markdown page, editable | 7 | 6 | 13 | A designer can change words, options and order in plain text |
| Frozen HTML, `type: custom` | 11 | 16 | 27 | Looks exact. Editing means editing raw GOV.UK markup. Does not react to answers |
| Not reached | 1 | 1 | 2 | Plants cancel amend; germinal declaration |
| No screen | 1 | 1 | 2 | `notification-actions`, a POST handler |
| **Total** | **20** | **24** | **44** | |

### Plants

| Screen | Crawl gives | Why | Found by |
|---|---|---|---|
| commodity-type | Markdown, radios | Radios with hints, a warning | FIT |
| arrival-status | Markdown, radios | Radios | FIT |
| identification-numbers | Markdown, form | Text inputs only. 3 shapes, by commodity | FIT |
| declaration | Markdown, checkboxes | Checkbox and bullet list. The date is frozen | FIT |
| confirmation | Markdown, confirmation | Panel | FIT |
| delete | Markdown, check-answers | Summary list only | Spider |
| amend | Markdown, content | Content and a button | Spider |
| dashboard | Frozen | Search, sort, cards | FIT |
| hub | Frozen | Task list | Spider |
| commodities (list) | Frozen | Data table | FIT |
| commodity details | Frozen | Autocomplete. Its first step (category radios) alone would be markdown. 3 shapes | FIT |
| origin | Frozen | Autocomplete | FIT |
| arrival-details | Frozen | MoJ date picker. 2 shapes | FIT |
| place of destination, consignor, contact (3 pickers) | Frozen | Search, paged table | FIT |
| party-edit | Frozen | Inputs plus a country `select`, which NRF's `form` cannot hold | Spider |
| notification-view | Frozen | Summary cards | FIT |
| cancel-amend | Not reached | Shown only during an amendment the spider did not start | — |

### Germinal products

| Screen | Crawl gives | Why |
|---|---|---|
| transporter-add | Markdown, radios | One standard question |
| addresses | Markdown, content | Classifier miss: the party summary is not a summary list, so it came out as plain text. Wrong |
| confirmation | Markdown, confirmation | Panel |
| amend, delete | Markdown, check-answers | Summary list only |
| cancel-amend | Markdown, content | Content and a button |
| dashboard, hub, notification-view | Frozen | Cards, task list. Dashboard has 21 shapes, check answers 19 |
| origin | Frozen | Autocomplete, conditional reveal, region-code prefix |
| commodities | Frozen | Multi-select search |
| import-reason | Frozen | Conditional reveal, autocomplete |
| consignment-details, identification | Frozen | Tables, cards, date picker |
| port-of-entry, transit-countries | Frozen | Autocomplete, date picker |
| transporters | Frozen | Filtered table |
| commercial and private transporter | Frozen | A country `select` inside a form |
| accompanying-documents | Frozen | File upload, scan status, documents table |
| party-picker (5 URLs) | Frozen | Search, table |
| party-edit (4 URLs) | Frozen | As plants |
| declaration | Not reached | No germinal feature spec posts to it, and the spider follows links, not buttons |

### Where the crawler and the hand count disagree

The hand count is in `real-app-shape.md`.

| Screen | Hand count | Crawl | Reason |
|---|---|---|---|
| Plants and germinal party-edit | Markdown | Frozen | NRF `form` fields allow no `select` |
| Germinal commercial and private transporter | Markdown | Frozen | Same |
| Plants delete, germinal amend | Custom | Markdown check-answers | A static summary list fits `check-answers` |
| Germinal addresses | Custom | Markdown content | Classifier miss |

## What a crawl cannot carry

| Gap | Effect | Size |
|---|---|---|
| Rules behind a branch | `journey.yaml` gets edges with no conditions. Plants shows 2 branch points; the cause, commodity type, is several pages earlier | Large. Needs the service map or obligations for conditions |
| Pages whose shape depends on answers | 5 plants pages showed 2 to 5 shapes. Germinal dashboard 21. One frozen copy shows one of them | Medium. Keep one frozen copy per shape and pick by answer, or accept one |
| Computed values | Declaration date, references, commodity tables and totals are frozen text | Medium. A hook per value |
| Behaviour in client JS | Autocomplete, date picker, multi-select search and the region-code prefix need the real app's built JS and CSS | Medium. Ship the real assets beside the frozen pages, pinned to the crawl commit |
| Hidden inputs | `crumb`, `concurrencyToken` and form actions point at the real app | Small. Strip and re-point when writing |
| Error states not on the page | Plants arrival-details and the 3 pickers showed no error summary when submitted empty | Small. Add scenarios |
| Feature specs that jump | Germinal's 317 tests seed state and open pages directly, so edges do not form one journey | Medium. A germinal journey smoke and `happy-path.json` in the real repo |

## Re-crawl diff: what it found

Prototype copy (`trade-imports-plants-prototype` at `2a34ca0`) against real plants `main` (`af97af0`). The two set folders differ in 79 files; the screens with visible changes are amend (new), cancel-amend, check-answers, dashboard and delete.

| Finding | Real drift? |
|---|---|
| Amend page exists only on `main` | Yes |
| Check answers gained a "Copy as new" button | Yes |
| Delete: buttons now "Yes, delete"; old words gone; new question and warning words | Yes, 4 findings |
| Origin country list 41 against 35 | Not checked. Origin's controller changed by 9 lines |
| Hub task list 7 rows against 8 | Not checked. May be state |
| Dashboard: cards, buttons, "No Results" | No. The prototype seeds example notifications; the real crawl starts empty. 5 findings |
| Cancel-amend only on the older side | No. Reached on the prototype through a seeded example, not on the real side |

So: 3 of 5 changed screens caught cleanly, 1 hidden by seed data, 1 missed for reach.

The lesson: a diff is only as good as giving both sides the same state. Both sides must start from the same seed and the same scenario answers.

## Cost

No time estimates. Scope in increments, smallest first.

| # | Increment | Scope | Risk |
|---|---|---|---|
| 0 | Germinal journey smoke and `happy-path.json` in `trade-imports-animals-frontend` | Real repo, real tests. Also useful to engineering | Low |
| 1 | `tim capture` reads page HTML from its traces, and runs from a scratch clone of `origin/main` on a free port | Extends what exists (`trade-imports-workspace/tim/src/capture/`) | Low |
| 2 | Page model, classifier and writer: markdown pages, frozen custom pages with hidden inputs stripped, `journey.yaml` from edges, `crawl.json` | Main build. The probe's `extract.spec.mjs` is the sketch | Medium: the classifier is a guess about NRF's types |
| 3 | Spider and error states | Small | Low |
| 4 | Pair-and-diff, "changed since your copy" list, three-way merge into a prototype in progress | The parity extractor's shape, brought back narrow | Medium: needs matched seeds |
| 5 | Prototype-against-real check and DISTIL wiring | Needs a slug map and a light-tool walkthrough driver | Medium |

That is 5 increments in tim and the light tool, plus 1 in the animals frontend.

### Ongoing upkeep

- The classifier follows every new GOV.UK or app component (`app-multi-select-search`, `app-region-code-prefix` and so on).
- The frozen pages need the real client assets at the crawl's commit.
- The crawl breaks when the FIT specs break. That is also a signal: the real `main` is red.
- Seeds must match on both sides of every diff.

## Risks

- Designers get frozen HTML for the pages they change most. They may not edit raw GOV.UK markup, so in practice they fall back to a developer or to Heroku.
- Flow without conditions means a designer can break a branch rule and see nothing wrong.
- Reach is set by the tests. A screen no spec walks is missing from the prototype and from every diff. Today that is 2 of 44.
- State-dependent pages carry one shape. A designer may design against a shape the user would rarely see.
- Diffs give noise unless both sides use the same seed. The probe had 6 false findings out of 14, from seed data and uneven reach.
- Backend rules stay invisible. The "impossible" check catches what pages show, not what the backend refuses.
- Germinal products is on a branch, not `main`. Until it merges, "from main" means "from that branch". My germinal crawl also ran against a working tree with another session's uncommitted transporter changes.
- Stub data in the crawl is a snapshot. It goes stale between re-crawls in the same way frozen pages do.

## What it is like for a designer

- **Starting:** one command, a full journey that looks exactly like the real service, with realistic stub data. That is as good as the plants prototype's copy, and cheaper to keep fresh.
- **Words and simple questions:** about 1 in 3 screens are plain markdown. Editing those is the NRF experience.
- **Everything else:** 6 in 10 screens are frozen HTML. Moving a label is easy. Adding a field to an autocomplete page or a table is a developer job.
- **Keeping up:** a "changed since your copy" list per page, with untouched pages refreshed for them. A three-way merge offer for pages they changed.
- **Walkthroughs:** the same scenario answers drive the real app and the prototype, so the videos and traces line up page for page for DISTIL.

## Calls I made

- Read page HTML from HAR files for plants and from trace resources for germinal, to prove both routes. The trace route is the one to build on.
- Classified against the NRF fresh engine's page types (`content-driven-prototype/app/lib/journey-engine/loader.js` `TYPES`). A `select` in a `form` counts as custom, because that engine does not support it.
- Counted plants party-edit once, though the spider found it at 3 URLs. Counted germinal party-picker and party-edit once each, though they sit at 5 and 4 URLs.
- Started the animals frontend on the branch it was already on. I did not switch it.
- Used the plants prototype's copy of the real journey as the "older main" for the diff, rather than checking out an older commit.
