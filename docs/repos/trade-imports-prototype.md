# trade-imports-prototype

**Repo:** DEFRA/trade-imports-prototype

## Purpose

The design prototype for the trade imports services: the repo designers work in to make and trial design changes. It is cloned at `repos/trade-imports-prototype`. It is the [GOV.UK Prototype Kit](https://prototype-kit.service.gov.uk/docs/) on the CDP prototype template, with a content engine: each journey is Markdown pages and a `journey.yaml` flow under `content/`. It also holds the Heroku prototype (`defra-design/GB-notification-service`), lifted in as one hand-coded journey, and a record of each real journey under `snapshots/`, so a designer can put a content-driven journey next to what is built.

This page describes the repo as it is on `feat/NO_JIRA-design-prototype`, which replaces `main` once it merges. Until then `main` still runs the real plants and animals frontends behind the prototype at pinned commits (`overlays/`), with a second Node runtime for them in its `Dockerfile`. That runtime's pins, `FRONTEND_NODE_VERSION` and `FRONTEND_PARENT_VERSION`, are outside the Node set: `tim deps node status` does not read them and no nightly job moves them. Until the branch lands, a person moves them by hand to the Node the pinned overlay commits run, and re-pins the overlays when that Node is vulnerable.

It is a different repo from `trade-imports-plants-prototype`, which is a copy of `trade-imports-plants-frontend` kept in step by an upstream sync. See [`trade-imports-plants-prototype.md`](trade-imports-plants-prototype.md).

## Responsibilities

Owns:

- The `content/` folder: the designers' words, markdown page files and `journey.yaml`.
- A journey's own custom templates, hooks and plain Kit pages.
- The engine, tools, tests, CI and dependencies that run the prototype: the content engine in `app/`, with a designer guide in `DESIGNERS.md` and the engine's own notes in `content/README.md`, and its own `Dockerfile`, `package.json`, `package-lock.json` and CI workflows.
- The lifted Heroku journey (`/heroku`): `npm run lift:heroku` copied it from `defra-design/GB-notification-service`, and `heroku.json` and `docs/heroku-lift.md` in the prototype record its commit and every difference from Heroku. Heroku is frozen at that commit and the lift is not run again to follow it; `npm run lift:heroku` only copies it in again from a clone at the recorded commit, and `npm run heroku-data:prepare` fetches Heroku's postcode files at that commit. `npm run walkthrough -- --compare` checks each converted journey against its lifted version, and a person settles the pages that fail on the wall at `/tools/conversion-check`.
- Sign-in to dashboard (`/sign-in-to-dashboard`) is a content journey on the converted layout that calls nothing of the lift. It signs in through the shared mock One Login, Government Gateway and Defra ID registration pages (`content/shared/defra-id/`, from `DEFRA/nrf-prototypes`). Its amend, copy as new, make template and template actions are its own pages.
- Cross-journey dashboard (`/cross-journey-dashboard`) is a content journey on the converted layout, with its words in `content/` and hooks in `app/lib/<id>/` over the shared converted-heroku modules. It calls nothing of the lift. Its amend, copy as new, make template and template actions are its own pages, and nothing in it opens the lifted version.
- The newest version (`/import-notification`) is a content journey on the converted layout, from its dashboard to the submitted page, over the shared converted-heroku modules. It calls nothing of the lift, and nothing of it, its three experiments included (the address book without tabs and with a transporters tab, and address types added as you use them), opens the lifted version. Its design switches (`?transporter-design=`, `?address-book-design=` and `?address-types=`) are queries the journey applies.
- Round 2 live animals (`/live-animals-research-round-2`) is a content journey on the converted layout over the shared converted-heroku modules, for its dashboards, the lists of tasks, changes and inspections, deleting, amending, cancelling an amend on its own page and copying a notification as new, and its pages from the notification type to the submitted page, with its notification overview, and with its draft reference in the CHED format, `GB.2026.<7 digits> - CHED<type>`: `CHEDP` for germinal products, `CHEDA` for live animals and while no notification type is chosen. It also holds its templates, listing the CHED templates saved in either research round, and its address book. It calls nothing of the lift, opens no lifted page and opens nothing of the newest version's journey at `/import-notification`.
- Round 1 germinal products (`/germinal-products-research-round-1`) is a content journey on the converted layout over the shared converted-heroku modules, for its dashboards, its notification actions (delete, amend, cancel amend and copy as new) and its pages from the notification type to the submitted page, with its notification overview and its draft reference in the CHED format. It also holds its templates, listing the CHED templates saved in either research round, with Create template starting a germinal products template, and its address book. It is a content journey for every page of the version, calls nothing of the lift, opens no lifted page and opens nothing of Round 2's journey.
- Design release 1 as built (`/first-notification-as-built`) is a content journey on the converted layout for every page of the as-built version, from the origin of the import to the submitted page, with the overview, the dashboard, its address book and the postcode lookup, in the built words, each page but the permanent address page, the dashboard, the address book list, view and delete pages and the postcode lookup with a note on how it was built, from its page file. Its pages, its address book pages included, come from the page hooks it shares with the root version's notification pages (`firstNotificationPageHooksOf`). Its postcode lookup is the one Heroku's index journey uses, and it shares its dashboard with the root version. It calls nothing of the lift.
- Round 1 live animals (`/live-animals-research-round-1`) is a content journey on the converted layout for its pages from the origin of the import to the submitted page, with its overview and its own IPAFFS-style dashboard, over the page hooks it shares with the root version's notification pages (`firstNotificationPageHooksOf`), with its draft reference in the CHED format. It calls nothing of the lift. Its address book controls open the root version's converted address book.
- Converted journeys on the `converted-heroku` layout: the intro and checker pages, Heroku's index of versions and the root version's notification pages (`/heroku-first-notification`) are content journeys. They call nothing of the lift, and their words are in `content/`.
- The journey records in `snapshots/`, which `npm run data:read-snapshot` reads from a frontend tree.
- The walkthroughs (`npm run walkthrough`), which walk every journey and build the demo page served at `/walkthroughs`, and the hand-off tools (`handoff:manifest`, `handoff:tags`, `handoff:frozen-copies`).

Does NOT own:

- Any real service behaviour. The prototype runs no real frontend and is not a system of record for anything: a journey record is read from a frontend tree, not served from it.
- The engine's source of truth. `app/` comes from `DEFRA/content-driven-prototype`, outside this workspace, and `npm run sync:upstream` takes its changes. `upstream.json` records the commit last taken and the paths the sync leaves alone.
- Any real data. Every journey, answer and notification it holds is prototype data.

## Integrations

The prototype is one Kit app behind one password, and it calls no real service.

| Direction | System | Mechanism | Purpose |
|-----------|--------|-----------|---------|
| Inbound | DEFRA/content-driven-prototype | `npm run sync:upstream`, a three-way merge from the commit `upstream.json` records | Takes the content engine's changes. It is not a repo in `repos.json`, so this repo has no `upstream` there |
| Inbound | defra-design/GB-notification-service | `npm run lift:heroku` and `npm run heroku-data:prepare`, at the commit `heroku.json` records | The lifted Heroku journey and its postcode files |
| None | Docker stack, backends, Defra ID | — | Not part of the stack (`dockerStack: null` in `repos.json`). Nothing in the stack calls it, and it calls no backend |

## Taken pages and snapshots

The prototype runs no real frontend. `tim prototype snapshot <journey> --at <commit>` (or the Take a snapshot page under the prototype's tools) writes a real journey at a commit as an ordinary content journey (filling `preview.data` and `next:` rules from the test traces), and `snapshots/<journey>/snapshot.json` records its source, page map, requirement ids, whether each page was laid out from the tests (`laidOutFromTrace`), written-file blob ids, rules the engine cannot say, the picture the tests rendered of each page and the error states they showed (each with a picture under `snapshots/<journey>/pictures/` when a frame of its page fits), pages not seen rendered and the capture of the frontend's own test suite that the take ran once at the commit. The registry in `app/config/real-frontends.json` lists the real journeys a snapshot can be taken from, the name the take writes as the journey's name and card title, and the full commit each is pinned at. High-risk plants, live animals and germinal products are snapshots in the prototype, and the lifted Heroku pages read the newest animals snapshot's data. A snapshot carries its reference data and styles: the frontend's stub data at the commit in `app/data/<journey>/`, and its own stylesheet and images in `app/assets/<journey>/`, each with its blob id in the record. The engine's handoff-dated copies are called frozen copies.

A page the tests rendered that is not a question the engine draws itself is laid out as the real page drew it. It is a custom page: its words are in its page file `text:` (keyed by their copy keys in the record), its other text is sample view data in the page entry's `preview.data` (`sampleView`), and its journey links are listed in `links:`. Its answers and, on the hub and the dashboard, its statuses are worked out from the participant's own answers by the hook the take's `app/lib/<journey>/hooks.js` hands the journey: in preview and before any answer is given they show the sample, and after that the participant's answers and the statuses they give. The record holds each page's status cells. A hub row's page that stores nothing, or that a branch rule skips, is counted as done through a `set:` of a done key on its entry and on the rule. Pages the tests rendered outside the flow (the hub, the pickers) are written too, after the flow pages, as custom pages that list their links.

These tim commands serve the snapshot work:

- `tim prototype snapshot` takes the snapshot.
- `tim prototype handoff` brings a handed-over page together with the real app. It names the walkthrough set with its page map, the capture and the real-page state as sources, and writes what the real pages say into the prototype's handoff state. For a journey with a record, it pairs each page with its recorded real page (or the real page of the recorded page it follows), and carries each page's Not built yet items and requirement ids. It asks for no running prototype.
- `tim prototype words <journey>` lists the strings a designer changed on a snapshot journey against the real copy at the journey's recorded commit, by copy file and key, and turns them into a copy patch for the real frontend with Welsh marked `[Welsh needed]`. The patch reaches a real frontend only through `frontend-change`.
- `tim prototype copy <journey> <name>` copies a journey to its own address with its own record, which names the same source commit and the journey it was copied from. A copy is never the newest snapshot, so the lifted Heroku pages never read it. The tools page for a journey has a button for it.
- `tim prototype move <journey> [--to <commit>]` moves a journey onto a newer commit of its real frontend, page by page and string by string, keeping the designer's own words. It lists each clash with both versions, lists what engineering removed that the designer changed as gone from the real journey, and joins a page the designer added after the page it followed. It works the Not built yet list out again, so items the new snapshot now has are Built and clashes are Built differently. It writes the journey, its record, the list and a report of the move in one commit that git can undo. The prototype shows each report at `/tools/journeys/<journey>/move`, with the old, the new and the designer's page side by side.
- `tim prototype take-theirs <journey> <place...> [--page <page>]` takes engineering's version of one place a move listed as a clash, in place of the designer's, and commits nothing. The move prints the exact command.
- `tim prototype not-built-yet <journey>` writes `snapshots/<journey>/not-built-yet.json`: every new page, field and option, changed string, removed page or field and changed view, each with the requirement ids of its real page, worked out against the real frontend at the recorded commit. A removed field is marked for a person to check. After a move the list also holds the move's Built and Built differently entries, which this command keeps while the journey is at that move's commit. The tools page for a journey shows the list with those entries, and the homepage cards and the tools page show each journey's source commit.
- `tim prototype real-changes <journey>` writes `snapshots/<journey>/real-changes/`: a report, in data and in words, of what engineering changed on the real frontend between the journey's recorded commit and the tip of its branch, page by page, with a picture of each changed page before and after, and how many commits behind the journey is. It moves nothing. A move removes the report and a copy does not take it. The prototype shows it at `/tools/journeys/<journey>/real-changes`, and the journey's tools page says how far behind it is.

The commands and their refusals are in the [`tim prototype snapshot` section of the tim README](../../tim/README.md#tim-prototype-snapshot--a-real-journey-at-a-commit-as-a-content-journey), the [`tim prototype handoff` section of the tim README](../../tim/README.md#tim-prototype-handoff--bring-a-handed-over-page-and-the-real-app-together), its [`tim prototype words` section](../../tim/README.md#tim-prototype-words--changed-words-as-a-copy-patch), its [`tim prototype copy` section](../../tim/README.md#tim-prototype-copy--a-journey-copied-to-its-own-address), its [`tim prototype move` section](../../tim/README.md#tim-prototype-move--a-journey-moved-onto-a-newer-commit), its [`tim prototype take-theirs` section](../../tim/README.md#tim-prototype-take-theirs--engineerings-version-of-one-clash), its [`tim prototype not-built-yet` section](../../tim/README.md#tim-prototype-not-built-yet--what-the-real-service-does-not-have-yet) and its [`tim prototype real-changes` section](../../tim/README.md#tim-prototype-real-changes--what-engineering-changed-since-a-snapshot).

## Stack

A Node.js GOV.UK Prototype Kit with CDP running capabilities, built on `DEFRA/cdp-node-prototype-template`. It runs the engine from `DEFRA/content-driven-prototype`, with its extensions in their own files and the commit taken recorded, so later upstream changes can be taken.

- **Runtime:** one Node.js and npm, pinned in the repo (`.nvmrc`, and `ARG PARENT_VERSION` in the `Dockerfile`, used by both image stages). The Node set covers it: `tim deps node status` reads those pins, and `tim deps node move` moves them.
- **Web framework:** GOV.UK Prototype Kit (Express), govuk-frontend, markdown-it.
- **Tests:** Vitest for the engine (`npm test`), Playwright for the pages (`test:fit`, `test:production`, `test:image`).
- **CI:** `.github/workflows/check-pull-request.yml`. The `main` ruleset requires its `Run Pull Request Checks` check (`config/main-branch-rules.json`).
- **Dependencies:** kept up to date like the other repos. `npmUpgradeDefault` is true in `repos.json`, so the dependency sets cover it, the cross-repo Playwright and govuk-frontend sets included. `tim deps dependabot trade-imports-prototype --write` generates its `.github/dependabot.yml`, and `tim deps drift` lists what it could move to. Dependabot and `tim deps drift` read `main`, not a feature branch.

## Infrastructure dependencies

None. `npm run heroku-data:prepare` and the Docker build need network access to github.com, to fetch Heroku's postcode files.

## How to run

Standalone, never on the workspace stack.

- It is not in the Docker stack (`dockerStack: null` in `repos.json`) and has no branch-tagged image.
- `workspaceBranchSync: false` keeps `tim workspace reset|branch|update` away from it unless `--include trade-imports-prototype` names it.
- It is not in the default npm upgrade sweep (`npmUpgradeDefault: false`).
- A nightly job never changes its `content/` folder.

```bash
npm --prefix repos/trade-imports-prototype install
npm --prefix repos/trade-imports-prototype run heroku-data:prepare   # once: Heroku's postcode files
npm --prefix repos/trade-imports-prototype run dev                   # the prototype on http://localhost:3000
npm --prefix repos/trade-imports-prototype test                      # the engine's unit tests
```

## Deploying (CDP)

- It is hosted on CDP and deployed from the CDP Portal.
- Basic auth is on, as CDP does by default for prototypes.
- The password is a CDP secret (`PASSWORD`), set in the CDP Portal.
- The image sets `USE_HTTPS=false`, because CDP ends HTTPS in front of the app.
- Nothing is written to a CDP platform repo (`CLAUDE.md` rule 3).
- The hosted address and the password are never written in a public repo, this workspace included. They are given to each designer directly.
- No CDP test suite runs after its deployment. See [`docs/testing/e2e-tests-cdp.md`](../testing/e2e-tests-cdp.md).

## Who does what, and who merges what

| Change                                                                | Branch                                                                                                                                                                   | Merge                                                  |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| Content, plus a journey's custom templates, hooks and plain Kit pages | The designer's own daily branch                                                                                                                                          | Self-merged on a green check, no go                    |
| Engine (the engine, tools, tests, CI, dependencies)                   | A branch named as `CLAUDE.md` rule 2 says (`feat/`, `chore/` or `fix/EUDPA-N-<slug>`, or `feat/NO_JIRA-<slug>` without a ticket), the same name in every repo it touches | A reviewed pull request under the workspace merge rule |

The rule is in `CLAUDE.md` rules 2 and 3.
