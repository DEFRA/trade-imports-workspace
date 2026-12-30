# Our old Heroku prototype, as it is in December 2026

What this is: notes on `defra-design/GB-notification-service`, the GOV.UK Prototype Kit prototype our designers use today for live animals and germinal products.

It is read at HEAD `4c889cf` (9 December 2026), 182 commits.

The baseline is the September study: `workareas/shared/designer-prototyping/analysis.md` and `notes/usage.md`, written at 74 commits (HEAD `fcf7d7f`, 24 September 2026).

Paths below start with the repo name, `GB-notification-service/`, unless they are workspace paths.

## Summary

- **The way the team works has changed more than the code has.** Since 17 November a third designer, Neil McWhinnie, does most of the work in one long Claude Code on the web session. Each change is a branch, a pull request and, usually, a self-merge within a minute.
- **The commit messages are now good.** 25 of Neil's 31 commits carry a GDS-style body that says what changed, in which versions, and what stayed the same. In September, messages were "text" and "updates".
- **The architecture is the same, only bigger.** One `app/routes.js` (16,925 lines, was 13,001), one `application.scss` (10,441, was 9,666), and a version mount that copies the journey under a URL prefix.
- **There are now 9 copies of the journey, not 4.** Seven are mounted versions under a prefix, plus the root and a concept folder. 29 to 43 of the shared pages in each copy are identical to Design release 2.1 once the URL prefix is normalised.
- **The AI does the copy-to-every-version work.** Several commits change 5 version folders at once and the message lists each version touched. The duplication is still there; the cost of it has moved from the designer to the agent.
- **`journey-demo/` is now a test suite, not just a demo.** It records 4 walk videos and also runs commodity search, postcode lookup and find-address checks. CI has been red on 65 of its 74 runs ever, green only in July and from 16 to 26 November (last run: 92 failed, 34 passed). Nobody has changed the tests since 25 November.
- **`scripts/` holds two data builds Sam wrote.** One checks the commodity list against a baseline. One turns the Companies House company register into a postcode-to-address lookup, committed as 3,468 JSON files (122 MB).
- **The `dash_*.png` files are stray screenshots.** They were committed by mistake in a 23 October commit and nothing uses them.
- **Heroku deploys every push to `main`** through the GitHub integration (110 deployments recorded, June to 9 December). No branch protection, no review, no gate.
- **New design-communication ideas worth stealing:** a version index with status tags and "Last updated" dates, a "Design release 1 (as built)" copy with a "Differences from the design" note on each page, and query-string switches that show two designs of one feature side by side.

## 1. What changed since the September study

### Headline numbers

| Measure | September (`fcf7d7f`) | December (`4c889cf`) | Where |
|---|---|---|---|
| Commits | 74 | 182 | `git log` |
| People committing product work | 1 designer | 3 designers and Sam | `git log --since=2026-09-20` |
| `app/routes.js` lines | 13,001 | 16,925 | `GB-notification-service/app/routes.js` |
| Route registrations | 92 | 133 | `grep router.(get\|post)` in `app/routes.js` |
| Top-level functions in routes | 508 | 616 | `app/routes.js` |
| `application.scss` lines | 9,666 | 10,441 | `GB-notification-service/app/assets/sass/application.scss` |
| View files | 170 | 451 | `GB-notification-service/app/views/` |
| Mounted versions (not counting root) | 3 | 7 | `GB-notification-service/app/lib/*-version.js` |
| Pull requests | 1 | 34 | `gh pr list` |
| Heroku deployments recorded on GitHub | not checked | 110 in all: 11 in June, 34 in July, 5 in August, 12 in September, 8 in October, 25 in November, 15 so far in December | GitHub deployments API, environment `gb-notification-service` |
| Prototype Kit | 13.20.2 | 13.20.7 | `GB-notification-service/package.json` |

### Who did what since 20 September

| Person | GitHub | Commits (non-merge) | Lines added / removed | Dates | How they work |
|---|---|---|---|---|---|
| Michael Doran, the original designer | `MrMister-88` | 17 | 9,182 / 6,106 | 22 Sep to 12 Nov | Straight to `main` until 3 November, then one branch (`testing3-updates`) with 6 self-merged PRs. One commit co-authored by Claude Opus, one by Cursor. Messages still one or two words: "changes", "tweaks". |
| A second designer | `theboypayne` | 9 | 12,384 / 395 | 2 Oct to 9 Nov | Straight to `main`, no PRs. Built the `intro/` concept folder and the first germinals research copy. Messages short: "content updates", "Update index.html". |
| Neil McWhinnie, a third designer | `nmcw-ee` | 31 | 46,796 / 6,448 | 17 Nov to 9 Dec | Claude Code on the web. 25 commits co-authored by Claude (Fable 5.2), all from one session (`Claude-Session: https://claude.ai/code/session_01H4Kw9...`). A branch a day (`prototype-updates-dec-09`, `-2`, `-3`), a PR, self-merged within a minute. First few PRs came from a fork. |
| Sam | `samfarrington` | 16 | 28,548 / 1,381 | 16 to 25 Nov | Engineering features on `feat/NO_JIRA-*` branches: the full commodity list, commodity search, Playwright checks, the Companies House postcode lookup. |

Line counts include generated data and lock files. The two 13,510-line commits on 2 December are `package-lock.json` from the kit update.

### Timeline

| Dates | Who | What happened | Example commits |
|---|---|---|---|
| 22 to 30 Sep | Michael | New service home with a plants section, content and validation tweaks. The end of the September study's window. | `7467690`, `e423563` |
| 2 to 5 Oct | Second designer | `app/views/intro/`: a "Product introduction" concept journey (42 views) from a Mural board, with guidance pages for other import types (weapons, drugs, waste) and four dated dashboard variants. Not linked from the index. | `597c9ca` |
| 9 to 13 Oct | Michael | Germinals changes, search box updates, content. | `085d885`, `c3ca339` |
| 23 to 28 Oct | Second designer | `/testing2`: a copy for germinals user research. Also commits the three `dash_*.png` screenshots at the repo root by mistake. | `fe772a8`, `ca5cf96` |
| 3 Nov | Michael (with Claude Opus) | `/testing3`: a copy of Design release 2.1 for the second round of live animals research. First designer commit with a proper body (Sam's July demo commits already had bodies). | `879b685` |
| 5 to 12 Nov | Michael, second designer | Research fixes, then **Design release 2 deleted** (its folder and lib file) on 6 November, and `/testing2` renamed `/testing4` on 12 November. "Urgent content updates for user testing sessions" on 9 November. | `c229911`, `646f958`, `7a85a03` |
| 16 to 18 Nov | Sam | Full commodity list (48 live commodities, 856 species), search by synonym, tariff code and everyday name, a baseline check and Playwright tests. The journey walks brought up to date. One PR left open: animal identifiers per commodity. | `a056222`, `26af624`, `14d48fb`, `af58592` |
| 17 to 20 Nov | Neil | Content updates through a fork, then "Testing 3: identification fields, templates, addresses and dashboard updates" carried to Design release 2.1 and Testing 4 by Claude. | `77487f3`, `a1bad20` |
| 23 to 27 Nov | Neil, Sam | Design release 2 home simplified, dashboard filters and status labels. Sam's Companies House postcode lookup; Neil swaps the type-ahead address search for it. `/entry`: "Sign-in to dashboard". | `d52b209`, `ae45efe`, `62fde36`, `b6783d4` |
| 2 to 4 Dec | Neil | Prototype Kit 13.20.7, `/cross-journey` (keeps the old cross-type home page as its own version), index page rebuilt as a compact task list, templates fixes. | `6aebddf`, `655a300`, `9bce545`, `52735d1` |
| 7 to 9 Dec | Neil | `/design-release-1-built` with "Differences from the design" notes, "Build" section on the index, service updates banner, two experimental address book designs, address search without JavaScript. | `f5c33f4`, `f669e3e`, `22f635a` |

## 2. How it works now

### The stack

| Part | What | Where |
|---|---|---|
| Framework | GOV.UK Prototype Kit 13.20.7, govuk-frontend 6.3.0 with the rebrand on, MoJ Frontend 9, `moment` | `GB-notification-service/package.json`, `GB-notification-service/app/config.json` |
| Routes | One Express router file, CommonJS, no semicolons | `GB-notification-service/app/routes.js` |
| Versions | A mount library plus one 42 to 52 line file per version | `GB-notification-service/app/lib/version-mount.js` (385 lines), `app/lib/*-version.js` |
| Views | Nunjucks `.html` files, one folder per version | `GB-notification-service/app/views/` |
| Styles | One Sass file, 202 of 240 top-level selectors are `.app-*` | `GB-notification-service/app/assets/sass/application.scss` |
| Client JavaScript | 22 vanilla modules imported from one entry file | `GB-notification-service/app/assets/javascripts/application.js` |
| Example data | 40 hand-written JS modules, plus generated JSON | `GB-notification-service/app/data/`, `app/data/generated/` |
| Filters | None added | `GB-notification-service/app/filters.js` (10 lines, kit default) |
| Tests and demo | Playwright, all inside one folder | `GB-notification-service/journey-demo/` |
| Data builds | Node scripts | `GB-notification-service/scripts/` |
| Editor preview | Claude Code launch config: `npm run dev` on port 3000 | `GB-notification-service/.claude/launch.json` |
| Hosting | Heroku app `gb-notification-service`, deployed by GitHub integration on every push to `main` | GitHub deployments, environment URL `gb-notification-service-ca0bf4d22c75.herokuapp.com` |

There is still no README, no Procfile, no `app.json` and no CLAUDE.md or agent instructions in the repo.

### The versions

The index page lists every version in GOV.UK task list rows, grouped in sections (Latest design, Build, Testing, Experimental versions), each with a status tag and a "Last updated" date (`GB-notification-service/app/views/index.html`, 244 lines).

| Index name | Section and tag | URL | Views folder | Copied from | Session |
|---|---|---|---|---|---|
| Design release 2 | Latest design, In design | `/design-release-2.1` | `app/views/design-release-2.1/` (45 files) | Design release 2 (deleted 6 Nov) | Own, shares address book and submitted notifications |
| Design release 1 (as designed) | Build, In production | `/` (root) | `app/views/*.html` (35 files) | none | Root |
| Design release 1 (as built) | Build, In production | `/design-release-1-built` | `app/views/design-release-1-built/` (34) | Root | Own, own address book |
| Round 2 (Live animals) | Testing | `/testing3` | `app/views/testing3/` (39) | Design release 2.1 | Own, shares |
| Round 1 (Germinals) | Testing | `/testing4` | `app/views/testing4/` (39) | Design release 2.1, made as `/testing2` on 23 October (`fe772a8`) and renamed on 12 November (`646f958`) | Own, shares |
| Round 1 (Live animals) | Testing, Tested | `/testing` | `app/views/testing/` (24) | Root | Own, shares |
| Sign-in to dashboard | Experimental | `/entry` | `app/views/entry/` (46) | Design release 2.1 | Own, shares nothing |
| Service updates on the dashboard | Experimental | `/entry/service-updates-demo` | inside `entry/` | Sign-in to dashboard | Cookie switch |
| Address book without tabs | Experimental | `/design-release-2.1/address-book?address-book-design=combined` | inside `design-release-2.1/` and root | Design release 2.1 | Cookie switch |
| Address book with a transporters tab | Experimental | `...?address-book-design=transporters-tab` | as above | Design release 2.1 | Cookie switch |
| Cross-journey dashboard | Experimental | `/cross-journey` | `app/views/cross-journey/` (45) | Design release 2.1 | Own, shares |
| Commercial transporter redesign | Experimental | `/design-release-2.1/transporter-redesign-start` | inside `design-release-2.1/` | Design release 2.1 | Session switch |
| Product introduction (not on the index) | none | `/intro/...` | `app/views/intro/` (42) | none | Kit auto-routes |

Naming is confusing.
The index calls `/design-release-2.1` "Design release 2", because the real Design release 2 folder was deleted on 6 November (`c229911`).
`testing3` is "Round 2 (Live animals)" and `testing4` is "Round 1 (Germinals)".
`app/routes.js` still has 17 references to the deleted `testing2`, and a function `isDesignRelease2SessionData` that only checks the 2.1 flag.

### How a version is mounted

The mechanism is unchanged from September (`GB-notification-service/app/lib/version-mount.js`):

1. `createVersionMount({ basePath, sessionKey, versionFlag, viewFolder, ... })` builds a middleware.
2. `mountVersion` makes a new kit router at the base path and copies every route of the root router into it (`copyRouterStack`).
3. On each request the middleware swaps `req.session.data` for a nested object under the version's key, so each version has its own answers.
4. Two keys are shared across versions by property accessors: `addressBookAddedAddresses` and `submittedNotifications`.
5. It patches `res.redirect` to add the prefix to journey paths, from a hard-coded list of 35 path prefixes (`JOURNEY_PATH_PREFIXES`).
6. It patches `res.render` so a view comes from the version's folder if a file of the same name is there, and from the root otherwise. It also walks every string in the render options and prefixes paths.
7. It sets a flag on the session (`_isTesting3Version`) and locals (`journeyBasePath`, `serviceName`, nav links).

Two options are new since September:

| Option | What it does | Added in |
|---|---|---|
| `shareSessionKeys: false` | The version keeps its own address book and submitted notifications | `b6783d4` (Sign-in to dashboard) |
| `ownAddressBook: true` | Address book URLs are prefixed too, so the version has its own address book pages | `f5c33f4` (Design release 1 as built) |

Behaviour differences between versions live in `app/routes.js` as flag checks.
Testing 3, Testing 4, Sign-in to dashboard and Cross-journey all set `_isDesignRelease21Version` in `setupSession`, so they inherit 2.1 behaviour and then branch further.

| Function or session flag in `app/routes.js` (the `is...Version` names are session flags such as `_isTesting3Version`) | Mentions |
|---|---|
| `isDesignRelease2SessionData` | 40 |
| `isDesignRelease21SessionData` | 32 |
| `isEntryVersion` | 29 |
| `isRound2TestingSessionData` | 13 |
| `isDesignRelease2Version` | 13 |
| `isTestingSessionData` | 11 |
| `isTesting3Version`, `isTesting4Version`, `isDesignRelease21Version` | 10 each |
| `isTesting2Version` (deleted version) | 9 |
| `isCrossJourneyVersion` | 8 |
| `isDesignRelease1BuiltVersion` | 7 |

Helpers combine them: `omitsContactAddressQuestion` is true for Round 2, 2.1 alone and Design release 1 as built (`app/routes.js` around line 350). `getDesignReleaseBasePath` is a chain of `if` statements, one per version.

### What a new version costs

Creating `/cross-journey` (`655a300`) touched:

- a new 50-line `app/lib/cross-journey-version.js`
- one mount line at the foot of `app/routes.js` (lines 16910 to 16925)
- 57 added lines of `app/routes.js` for its own behaviour
- 62 copied view and partial files (45 views, 17 partials)
- the index page entry and its "What each version includes" text

Each version file also lists the other versions in `otherVersionBases`, by hand. These lists are out of step: `testing3-version.js` names 3 others, `design-release-1-built-version.js` names 6.

### How much the copies duplicate each other

Measured by comparing each version's shared view files with `design-release-2.1/`, after replacing the URL prefix:

| Version folder | Files it shares with 2.1 | Identical once the prefix is normalised | Lines that differ in total |
|---|---|---|---|
| `cross-journey/` | 45 | 43 | 157 |
| `entry/` | 39 | 36 | 189 |
| `testing3/` | 38 | 29 | 235 |
| `testing4/` | 38 | 29 | 237 |

So about 24,000 lines of page views in 2.1 and these four copies (29,000 with their per-version partials) carry about 800 lines of difference.
The per-version partials are near-copies too: each copy's partials differ from 2.1's by 10 to 17 lines (`app/views/partials/<version>/`).

The September study said a cross-version change is made by hand up to 4 times.
Now it is up to 5 times, and Claude does it.
Three of Neil's commits change 5 version folders each (`7a95bc3`, `655a300`, `11a361b`), and the messages list the versions touched, for example "Tabbed address book (Design release 2, Round 2 (Live animals), Round 1 (Germinals), Cross-journey dashboard and Sign-in to dashboard)".
"Apply the Testing 3 updates to Design release 2.1 and Testing 4" (`a1bad20`) is a carry between versions done by the agent.

### Showing two designs of one feature

Five ways to switch exist, all new since September:

| Style | Example | How | Where |
|---|---|---|---|
| Query string kept in the session | `?transporter-design=new` | `applyTransporterDesignChoice` stores it on `req.session.data`, only when `journeyBasePath` is `/design-release-2.1` | `app/routes.js` around line 3836 |
| Query string kept in a cookie | `?address-book-design=combined` or `transporters-tab` | `getAddressBookDesign` sets a cookie on the `/design-release-2.1` path, because saved data is cleared when a notification starts | `app/routes.js` around line 12012 |
| Demo start route | `/entry/service-updates-demo` sets a cookie that turns on the banner | `ENTRY_SERVICE_UPDATES_COOKIE` | `app/routes.js` around line 14135 |
| Jump into a state | `/design-release-2.1/transporter-redesign-start` loads example notification `GBN-AG-26-7K8M2S` as a draft, clears its transporter, turns the redesign on and opens the overview | `loadDraftSnapshotIntoSession` | `app/routes.js` around line 14788 |
| Numbered layouts | `/entry/choose`, `/entry/choose-2` to `choose-6`: six layouts of "choose import type", linked from the index row | separate view files | `app/views/entry/`, `app/views/index.html` |

### "Design release 1 (as built)"

A copy of the root journey changed to match what developers built in the test environment (`f5c33f4`, 8 December).

Each compared page includes `app/views/design-release-1-built/_build-differences.html`.
It holds a dictionary keyed by page, each entry a "what", "built" and "designed" line.
Wide screens show it as a side panel tagged "Prototype note". Narrow screens show a closed details component, "Prototype note: differences from the design (N)".
An empty list prints "This page was built as designed."

The contact address step is removed here because it was de-scoped in the build (`omitsContactAddressQuestion` in `app/routes.js`).

### Example data

- Hand-written modules in `GB-notification-service/app/data/`: 16 dashboard notifications, address book (420 lines), consignment addresses, transporters, templates per version (`dashboard-templates.js`, `-germinal.js`, `-testing3.js`).
- `app/data/dashboard-notification-snapshots.js` builds a full notification from a dashboard row, so "View" and "Amend" open something coherent. Every snapshot uses the same five addresses.
- `app/data/generated/commodities-live.json` (48 commodities, 856 species) and `commodities-germinal.json` (18, 29), built outside the repo by Sam. Documented in `app/data/generated/README.md`, with a `Source` flag on every generated name.
- `app/data/generated/postcode-addresses/`: 3,468 committed JSON files, one per outward code, from the 1 November 2026 Companies House snapshot.
- `app/assets/data/common-names-live.json`: English names from ITIS so "polar bear" finds Other Carnivora. Fetched by the browser on first search.
- `app/data/session-data-defaults.js` is empty.

### Styles and client code

- 202 of 240 top-level selectors in `application.scss` are `.app-*`. 36 are `.step-*` from the `intro/` concept work. The bespoke-over-toolbox habit from September continues.
- Neil's work leans more on GOV.UK components: the index uses `govukTaskList` and `govukDetails`, the service updates page uses the notification banner, and "Address book: search and filter that work without JavaScript" (`22f635a`) adds progressive enhancement.
- `app/assets/javascripts/commodity-search.js` (766 lines), `address-book-lookup-search.js` (482), `address-book.js` (401), `transit-country-search.js` (377) and `country-search.js` (319) are the biggest client modules.
- `copy-text-button.js` was never loaded until `655a300` fixed it: "the script was never loaded, so the button did nothing".

### Dead and stray files

| File | What it is | Evidence |
|---|---|---|
| `GB-notification-service/dash_design_release_2_1.png`, `dash_testing.png`, `dash_testing2.png` | Full-page screenshots of a dashboard (the cross-type home and the IPAFFS-style testing dashboard). The two testing files are byte-identical. | Added in `fe772a8` (23 Oct, "testing folder for germinals user testing"). Not referenced anywhere in `app/` or `journey-demo/`. |
| `GB-notification-service/app/views/intro/routes.js` (494 lines) | Route code placed in the views folder. The kit never loads it. | Not required by `app/routes.js` or any lib file. |
| `testing2` branches in `app/routes.js` | 17 references to a version renamed `testing4` on 12 Nov | `isTesting2SessionData`, `getDesignReleaseBasePath` |
| `.github/workflows/journey-demo.yml` branch list | Still runs on `feat/playwright-demo-flow` with a "TEMPORARY ... revert before merging" comment from July | `GB-notification-service/.github/workflows/journey-demo.yml` |

## 3. `journey-demo/`: demo videos and checks

Everything lives in `GB-notification-service/journey-demo/` so it stays out of the designers' way (`journey-demo/README.md`).

### What it is

| File | Lines | What it does |
|---|---|---|
| `playwright.config.js` | 62 | Records video and trace for every test at 1280 by 1200, 4 workers, HTML report to `journey-demo/playwright-report/`. Boots the kit itself. |
| `serve-prototype.js` | 31 | Answers the kit's usage-data prompt, then runs `npm run dev` (not `serve`: production mode forces HTTPS and secure cookies). |
| `atomic-session-store.js` | 22 | Patches the kit's file session store to write through a temp file and rename, so parallel walks do not delete each other's half-written sessions. |
| `e2e/journey.js` | 380 | Page helpers and the `JOURNEYS` data: cattle by air, poultry by rail, pet cat by air. Types at 80 ms a character and pauses 1.4 s on each page so the video is watchable. |
| `e2e/walk.spec.js` | 133 | One walk per journey, plus a "save to the task list and submit" walk. Asserts each branch appeared or did not, and that the confirmation page shows. Walks Design release 1 at the root only. |
| `e2e/commodity-search.spec.js` and `commodity-search-page.js` | 454 and 40 | Runs a fixed list of searches on each version and compares results with recorded baselines in `e2e/fixtures/commodity-search/*.json`. Also checks hint examples, chips, Escape, render time and template species. |
| `e2e/postcode-lookup.spec.js` | 68 | The Companies House postcode page. Skips itself if the files are not built. |
| `e2e/find-address.spec.js` | 145 | Adding an address by postcode inside the journey and the address book. |
| `screens/commodity-manual-checks.screens.js` and `playwright.screens.config.js` | 55 and 9 | Full-page screenshots of the commodity picker for a person to check by eye ("cow", "Bos taurus", "0102", "semen", "horse", "Amazon parrot"). No video. |
| `README.md` | 134 | How to run it, what each walk shows, and a paste-ready prompt for a coding agent to update the walks after prototype changes. |

### How it is run

| Script | Does |
|---|---|
| `npm run test:prototype` | All specs, with video and trace |
| `npm run test:prototype:report` | Opens the HTML report with videos inline |
| `npm run test:commodity-search` and `:record` | Compare with, or re-record, the commodity baseline |
| `npm run screenshots:commodity-checks` | The manual-check screenshots |
| `DEMO_SLOWMO=400 npm run test:prototype` | Slower video |

CI (`GB-notification-service/.github/workflows/journey-demo.yml`) runs the whole suite on every push to `main`, uploads the report as an artefact called `journey-demo-report` for 30 days, and deletes older report artefacts.

### Is it working

No.
Of the last 25 runs, 5 passed, all before 27 November.
Of all 74 runs, 9 passed: 2 in July and 7 between 16 and 26 November.
Every run from 23 October to 12 November failed too.
The latest run (9 December) had 92 failures and 34 passes: 81 in commodity search, 7 in find-address, 4 in the walks.
The failures are tests out of step with the pages, for example a URL that is now `/address-book/add` where the test expects `/address-book/add/find-address`, and a hidden field the search no longer fills.
Nobody is blocked by red CI, because Heroku deploys from the push, not from the check.

It does not produce flow maps.
It produces videos of Design release 1 only, which the "as designed" version, now under "Build", still matches.
The September study said the demo "has not followed the prototype since July"; Sam updated the walks on 16 November (`af58592`), and they have drifted again since.

## 4. `scripts/`: data builds

| Script | Lines | npm script | What it does |
|---|---|---|---|
| `scripts/build-commodities/dump-baseline.js` | 27 | `commodities:baseline` | Writes `baseline/prototype-baseline.json`: the commodity list before the merge, so nothing earlier is lost |
| `scripts/build-commodities/check.js` | 469 | `check:commodities` | Checks every earlier commodity and species still exists unchanged, fixed ids resolve, no finfish codes, only known fields, no `&<>"` in text, unique names, and every generated name is flagged |
| `scripts/build-postcode-addresses/build.js` | 310 | `build:postcode-addresses` | Downloads the latest Companies House "BasicCompanyDataAsOneFile" zip, streams the CSV, writes one JSON file per outward code into `app/data/generated/postcode-addresses/` |
| `scripts/build-postcode-addresses/address.js` | 1,505 | (used by build) | 24 fixed rules (R01 to R24) that merge different spellings of the same premises within one postcode. N1 7GU goes from 299 entries to 124. |
| `scripts/build-postcode-addresses/build.test.js` | 579 | `test:postcode-addresses` | 257 Node unit tests from real must-merge and must-not-merge pairs |
| `scripts/build-postcode-addresses/README.md` | 154 | none | The rules, what is kept and what is not merged |

The commodity data itself is built outside the repo; these scripts only check it.
Both builds are Sam's, from his two November bursts. No designer has touched `scripts/`.

The postcode lookup is used in the journey: "Add an address" asks for a postcode, then "Select an address" lists matches (`app/utils/postcode-address-lookup.js`, `app/views/find-address.html`, `find-address-select.html`, `postcode-lookup.html`).

## 5. How designers work in it now

### Day to day

| Habit | Then (September) | Now (December) | Evidence |
|---|---|---|---|
| Who | One designer | Three designers in turn, rarely overlapping | Author dates in section 1 |
| Editor | Cursor | Claude Code on the web for Neil; Cursor and Claude Code desktop for Michael | `Co-Authored-By` trailers; `.claude/launch.json` created 3 Nov |
| Where changes go | Straight to `main` | A branch per day, a PR, self-merge in under a minute (Neil, Michael). The second designer still pushes to `main`. | `gh pr list`: 30 of 33 merged PRs merged by their author, 1 review in total |
| Commit messages | "text", "updates" | Neil: a title, a body listing changes by version, and "unchanged" lines. Michael: still "changes". | `git log --format=%B` |
| Same change in several versions | By hand, often missed | Asked of the agent, which lists the versions it touched | `655a300`, `11a361b`, `a1bad20` |
| Index page | Four cards | Task list in sections (Latest design, Build, Testing, Experimental) with status tags, a "Last updated" date per version and "What each version includes" | `app/views/index.html` |
| Keeping "Last updated" current | n/a | A dictionary at the top of the index, updated by hand (by the agent) in each commit | `lastUpdated` in `app/views/index.html`; "Index: last updated dates set to 9 December" in `9463892` |
| Research rounds | One testing copy | A copy per round, named "Round N (type)", tagged Testing then Tested | `/testing`, `/testing3`, `/testing4` |
| Retiring a version | Never | Design release 2 deleted, Testing 2 renamed | `c229911`, `646f958` |
| Checks before merge | None | None in practice; CI runs after merge and is red | Actions history |
| Deploy | Push to `main` | Same; Heroku GitHub integration | 110 deployment records |

### The shape of a Neil session

One Claude Code on the web session (`session_01H4Kw9uUMeU3fRVv1rkj5Hk`) is linked from 26 commit messages over 3 weeks.
Each working day gets a branch named after the date, with `-2`, `-3` or `b` for a second or third change that day.
Every PR body is the commit body, ending with the session link.
A typical day is 1 to 4 PRs between 10:00 and 16:00.

The messages read like release notes for the rest of the team.
They name each version by its index name, say what is unchanged, and explain fixes in user terms ("Templates: save the answers that were being dropped", `52735d1`).

### What the work is about

From commit titles since 17 November, in rough order of frequency:

1. Address book: tabs, search across tabs, filters, two experimental layouts, postcode lookup.
2. Templates: create, use, review, button wording, answers being dropped.
3. Dashboards: filters, status labels, cross-type home, service updates banner, Messages.
4. Front door: start page, sign-in, "choose import type" in 6 layouts, placeholder dashboards for plants and fish.
5. Research copies for germinals and live animals.
6. Showing the build: Design release 1 as built, with its differences.

The work is now mostly around the journey (dashboards, address book, templates, sign-in) rather than inside it.

## 6. Strengths for a designer

| Strength | Why it matters | Evidence |
|---|---|---|
| Anything can be tried in a day | No model, no obligations, no tests in the way. Neil shipped a new version with 62 copied view and partial files in one PR. | `655a300`, `b6783d4` |
| Every push is live | Stakeholders and researchers see the change minutes after merge on a stable Heroku URL | GitHub deployments |
| One index for everyone | Status tags, sections and dates tell a visitor which version to open and how fresh it is | `app/views/index.html` |
| Versions are frozen by copying | Research rounds and releases keep working while design moves on | `/testing`, `/testing3`, `/testing4` |
| Side-by-side designs by URL | A link on the index opens the same page in a different design, no copy needed | `?address-book-design=`, `?transporter-design=`, `/entry/choose-2` to `-6` |
| Jump straight to the interesting page | Demo start routes load an example and open the page under test | `/transporter-redesign-start`, `/service-updates-demo` |
| The build gap is visible | "As built" with per-page differences tells the team where the service drifted from the design | `app/views/design-release-1-built/_build-differences.html` |
| Realistic data | Full commodity list with everyday names, real company addresses by postcode | `app/data/generated/`, `scripts/` |
| AI writes the paper trail | Neil's commit and PR bodies are good release notes without extra effort | `git log --author=nmcw-ee` |
| Video of the journey exists | When green, CI uploads a report with a video per walk | `journey-demo/`, `.github/workflows/journey-demo.yml` |

## 7. Pains for a designer

| Pain | Effect | Evidence |
|---|---|---|
| One 16,925-line routes file | Behaviour for 9 copies is threaded through flag checks; only an agent can find its way round | `app/routes.js`; flag table in section 2 |
| Copies drift | A change meant for "every version" needs the agent to remember each one; versions left out must be listed by hand | Commit bodies saying "Design release 1 ... and Round 1 (Live animals) are unchanged" |
| Hand-kept lists | `otherVersionBases`, `JOURNEY_PATH_PREFIXES`, `getDesignReleaseBasePath`, `lastUpdated` and the mount lines must all be edited for a new version, and already disagree | `app/lib/*-version.js`, `app/lib/version-mount.js`, `app/routes.js` |
| Confusing names | "Design release 2" is `/design-release-2.1`; `testing4` is Round 1 | `app/views/index.html` |
| Nothing checks before deploy | No branch protection, no reviews, no gate. A broken push is live straight away. | GitHub branch protection 404; 1 review in 34 PRs |
| The test suite is ignored | Red on most runs since 20 November, so it no longer says anything | Actions history |
| Demo videos cover only Design release 1 | The current design has no video and no flow map | `journey-demo/e2e/walk.spec.js` |
| Far from the real service | Bespoke `.app-*` styles and custom JavaScript; developers rebuild everything. "As built" exists because the gap is large. | `application.scss`; `_build-differences.html` |
| Repo weight | 122 MB of committed postcode files and stray screenshots | `app/data/generated/postcode-addresses/`, `dash_*.png` |
| Dead code | `testing2` branches, `intro/routes.js`, a TEMPORARY CI branch from July | Section 2, "Dead and stray files" |
| Session collisions | Most versions share the address book and submitted notifications across versions | `SHARED_SESSION_KEYS` in `app/lib/version-mount.js` |

## 8. Branches

15 branches on GitHub, including `main`. Every branch but one is fully merged.

| Branch | Ahead of `main` / behind | Last commit | Status |
|---|---|---|---|
| `main` | 0 / 0 | 9 Dec, Neil | Deployed |
| `prototype-updates-dec-02` | 0 / 30 | 2 Dec, Neil | Merged (PR #23), not deleted |
| `prototype-updates-dec-03` | 0 / 22 | 3 Dec, Neil | Merged (#24, #25) |
| `prototype-updates-dec-03b` | 0 / 17 | 4 Dec, Neil | Merged (#26, #27) |
| `prototype-updates-dec-04` | 0 / 14 | 4 Dec, Neil | Merged (#28) |
| `prototype-updates-dec-07` | 0 / 12 | 7 Dec, Neil | Merged (#29) |
| `prototype-updates-dec-07-2` | 0 / 9 | 8 Dec, Neil | Merged (#30) |
| `prototype-updates-dec-08` | 0 / 7 | 9 Dec, Neil | Merged (#31) |
| `prototype-updates-dec-09` | 0 / 5 | 9 Dec, Neil | Merged (#32) |
| `prototype-updates-dec-09-2` | 0 / 3 | 9 Dec, Neil | Merged (#33) |
| `prototype-updates-dec-09-3` | 0 / 1 | 9 Dec, Neil | Merged (#34) |
| `update-prototype-kit` | 0 / 31 | 2 Dec, Neil | Merged (#22, "Add files via upload": the lock file uploaded through the GitHub web page) |
| `testing3-updates` | 0 / 78 | 12 Nov, Michael | Merged (#2 to #7) |
| `feat/playwright-demo-flow` | 0 / 136 | 16 Jul, Sam | Merged (#1) |
| `feat/NO_JIRA-animal-identifiers` | 1 / 54 | 18 Nov, Sam | **Open, PR #13.** Every live animal gets the identification page, with the fields the Live Animal Identifiers table lists per commodity. The PR body hands 5 layout questions to the designer. Touches 17 files across 4 versions. |

PRs #14 to #21 came from branches on Neil's fork (`nmcw-ee/prototype-updates-nov-18` and others), so they are not in this list.

Branches are used as a save button, not for review or parallel work.
No branch is deployed on its own; there is no preview environment.

## 9. What this means for our tooling

Facts that matter for the comparison, not recommendations:

- Our designers have moved to an AI agent as their main way of changing the prototype, unprompted. Any replacement has to work well when driven by Claude Code on the web, not only by a person.
- The agent already does the "same change in every version" chore. A tool that removes the need for it saves agent time and drift, not designer time.
- The index page, status tags, "Last updated", "as built with differences" and URL switches are design-communication features our UCD team invented. The plants prototype has none of them.
- Video and flow maps are wanted but not maintained by designers. The only video tooling here is engineering-built and has decayed twice.
- There is no review step and no wish for one. Merge-to-live in under a minute is the working norm.

## Added by the checker

### Who merged what

| Pull requests | Merged by | Note |
|---|---|---|
| 30 of the 33 merged | Their own author | 24 of the 33 merged within 60 seconds of opening, 28 within 5 minutes |
| #9 and #10, Neil's first content updates from his fork | Sam | #9 is the only pull request with a review |
| #14, Neil's first Testing 3 changes from his fork | Michael | Merged 7 minutes after opening |
| #13, Sam's animal identifiers | Not merged | Still open, 1 commit ahead and 54 behind `main` |

Source: `gh pr list --repo defra-design/GB-notification-service --state all`.

`main` is not protected: `gh api repos/defra-design/GB-notification-service/branches/main` gives `protected: false`, and there are no rulesets.

### The test suite has been red for most of its life, not just since 20 November

- 9 of 74 Journey demo runs have passed: 2 in July, 7 between 16 and 26 November.
- Every run from 23 October to 12 November failed, before Neil started.
- Of the 92 failures in the latest run, 80 are one assertion: the commodity search's hidden `app-commodity-search__species-value` field is now empty where the test expects `[]`.
- 7 failures expect `/address-book/add/find-address` and get `/address-book/add`.
- 4 walk failures are on Design release 1 at the root: the journey now goes to `/additional-animal-details` where the walk expects `/animal-identification-details`. The "as designed" journey has drifted from the walks too.
- Source: `gh run list` and `gh run view 48340185944 --log-failed`.

### Neil's agent did touch the tests once

On 20 November Neil's Claude session changed `journey-demo/` in 4 commits (`77487f3`, `a1bad20`, `de248a1`, `d07630f`), including `e2e/walk.spec.js`.
Sam's postcode work on 25 November (`ae45efe`) is the last change to `journey-demo/`.
So the agent will keep tests in step when the change it is making breaks them in front of it, but nothing asks it to.

### Video exists for more than Design release 1

`journey-demo/playwright.config.js` records video and a trace for every test (`video: { mode: 'on' }`, `trace: 'on'`).
The commodity search and find-address specs run on `/design-release-2.1`, `/testing3` and `/testing4`, so the CI report holds videos of those pages too.
They are check videos, not paced walk-throughs: only the walks in `e2e/journey.js` type slowly and pause on each page.

### Deployments

- The Heroku integration is owned by a GitHub account outside the three designers and Sam (`matthewsolle` is the creator on every deployment record).
- The latest deployment is `4c889cf` (9 December), status `success`, log at `dashboard.heroku.com/apps/gb-notification-service`.
- Heroku deploys even when the Journey demo check is red, so there is no "wait for CI" setting in use.

### Smaller facts checked

| Fact | Evidence |
|---|---|
| Neil's 31 non-merge commits: 25 carry `Co-Authored-By: Claude Fable 5.2`; the 6 without are 2 fork commits on 17 November ("Content updates", "Update routes.js"), a lock file update on 26 November, and 3 on 2 December ("Dash and conduit updates", "Update prototype kit", "Add files via upload") | `git log --author=nmcw-ee --no-merges` with trailers |
| The session link appears in 26 commit messages: Neil's 25, plus his merge commit `f93def4` | `git log --grep=session_01H4Kw9uUMeU3fRVv1rkj5Hk` |
| Michael's Testing 3 commit `879b685` is co-authored by Claude Opus 5.5; `89c26dd` by Cursor | trailers |
| `testing2` was a copy of Design release 2.1 for germinals research, not of Testing 3, which did not exist until 3 November | `git show fe772a8:app/lib/testing2-version.js` |
| The postcode build's 257 unit tests come from the commit message; the file has 17 `test(` calls, most inside loops over `MUST_MERGE`, `MUST_NOT_MERGE` and `SHOWN` lists. Not run here | `GB-notification-service/scripts/build-postcode-addresses/build.test.js`, commit `ae45efe` |
| The postcode files are 122 MB on disk (`du`) and 114 MiB as git blobs | `git ls-files -s` with `git cat-file --batch-check` |
| `app/data/session-data-defaults.js` is the kit's 5-line empty template | file |
| `.claude/launch.json` was added by Michael on 3 November (`06841fd`, "Create launch.json") | `git log` |
