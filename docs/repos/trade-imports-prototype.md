# trade-imports-prototype

**Repo:** DEFRA/trade-imports-prototype

## Purpose

The design prototype: the repo designers work in to make and trial design changes. It is cloned at `repos/trade-imports-prototype`.

## Responsibilities

Owns:

- The `content/` folder: the designers' words, markdown page files and `journey.yaml`.
- A journey's own custom templates, hooks and plain Kit pages.
- The engine, tools, tests, CI and dependencies that run the prototype.
- The lifted Heroku journey (`/heroku`): `npm run lift:heroku` copies it from `defra-design/GB-notification-service`, and `heroku.json` and `docs/heroku-lift.md` in the prototype record its commit and every difference from Heroku.
- Two converted journeys, Sign-in to dashboard (`/entry`) and Cross-journey dashboard (`/cross-journey`): the pages around the notification journey as content journeys, with their words in `content/`, templates in `app/views/<id>/` and hooks in `app/lib/<id>/` that call Heroku's own handlers. Sign-in to dashboard signs in through the shared mock One Login, Government Gateway and Defra ID registration pages (`content/shared/defra-id/`, from `DEFRA/nrf-prototypes`).

Does NOT own:

- Any real service behaviour. The prototype runs no real frontend and is not a system of record for anything.

## Integrations

None. The prototype is one Kit app behind one password, and it calls no real service.

## Taken pages and snapshots

The prototype runs no real frontend. `tim prototype snapshot <journey> --at <commit>` (or the Take a snapshot page under the prototype's tools) writes a real journey at a commit as an ordinary content journey (filling `preview.data` and `next:` rules from the test traces), and `snapshots/<journey>/snapshot.json` records its source, page map, requirement ids, whether each page was laid out from the tests (`laidOutFromTrace`), written-file blob ids, rules the engine cannot say, the picture the tests rendered of each page and the error states they showed (each with a picture under `snapshots/<journey>/pictures/` when a frame of its page fits), pages not seen rendered and the capture of the frontend's own test suite that the take ran once at the commit. The registry in `app/config/real-frontends.json` lists the real journeys a snapshot can be taken from, the name the take writes as the journey's name and card title, and the full commit each is pinned at. High-risk plants, live animals and germinal products are snapshots in the prototype, and the lifted Heroku pages read the newest animals snapshot's data. A snapshot carries its reference data and styles: the frontend's stub data at the commit in `app/data/<journey>/`, and its own stylesheet and images in `app/assets/<journey>/`, each with its blob id in the record. The engine's handoff-dated copies are called frozen copies.

A page the tests rendered that is not a question the engine draws itself is laid out as the real page drew it. It is a custom page: its words are in its page file `text:` (keyed by their copy keys in the record), its other text is sample view data in the page entry's `preview.data` (`sampleView`), and its journey links are listed in `links:`. Its answers and, on the hub and the dashboard, its statuses are worked out from the participant's own answers by the hook the take's `app/lib/<journey>/hooks.js` hands the journey: in preview and before any answer is given they show the sample, and after that the participant's answers and the statuses they give. The record holds each page's status cells. A hub row's page that stores nothing, or that a branch rule skips, is counted as done through a `set:` of a done key on its entry and on the rule. Pages the tests rendered outside the flow (the hub, the pickers) are written too, after the flow pages, as custom pages that list their links.

Three tim commands serve the snapshot work:

- `tim prototype snapshot` takes the snapshot.
- `tim prototype handoff` brings a handed-over page together with the real app. It names the walkthrough set with its page map, the capture and the real-page state as sources, and writes what the real pages say into the prototype's handoff state. It asks for no running prototype.
- `tim prototype words` reads the words a designer changed on pages taken into `overlays/<overlay>`, against each page's base record, and turns them into a copy patch for the real frontend. The design prototype has no `overlays/` folder, so it refuses every overlay. The patch reaches a real frontend only through `frontend-change`.

The commands and their refusals are in the [`tim prototype snapshot` section of the tim README](../../tim/README.md#tim-prototype-snapshot--a-real-journey-at-a-commit-as-a-content-journey), the [`tim prototype handoff` section of the tim README](../../tim/README.md#tim-prototype-handoff--bring-a-handed-over-page-and-the-real-app-together) and its [`tim prototype words` section](../../tim/README.md#tim-prototype-words--changed-words-as-a-copy-patch).

## Stack

A Node.js GOV.UK Prototype Kit with CDP running capabilities, built on `DEFRA/cdp-node-prototype-template`. It runs the engine from `DEFRA/content-driven-prototype`, with its extensions in their own files and the commit taken recorded, so later upstream changes can be taken.

## How to run

- It is not in the Docker stack (`dockerStack: null` in `repos.json`) and has no branch-tagged image.
- `workspaceBranchSync: false` keeps `tim workspace reset|branch|update` away from it unless it is named.
- It is not in the default npm upgrade sweep (`npmUpgradeDefault: false`).
- A nightly job never changes its `content/` folder.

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
