# trade-imports-prototype

**Repo:** DEFRA/trade-imports-prototype

## Purpose

The design prototype: the repo designers work in to make and trial design changes. It is cloned at `repos/trade-imports-prototype`.

## Responsibilities

Owns:

- The `content/` folder: the designers' words, markdown page files and `journey.yaml`.
- A journey's own custom templates, hooks, plain Kit pages and taken pages.
- The engine, tools, tests, CI and dependencies that run the prototype.
- The lifted Heroku journey (`/heroku`): `npm run lift:heroku` copies it from `defra-design/GB-notification-service`, and `heroku.json` and `docs/heroku-lift.md` in the prototype record its commit and every difference from Heroku.
- Two converted journeys, Sign-in to dashboard (`/entry`) and Cross-journey dashboard (`/cross-journey`): the pages around the notification journey as content journeys, with their words in `content/`, templates in `app/views/<id>/` and hooks in `app/lib/<id>/` that call Heroku's own handlers. Sign-in to dashboard signs in through the shared mock One Login, Government Gateway and Defra ID registration pages (`content/shared/defra-id/`, from `DEFRA/nrf-prototypes`).

Does NOT own:

- Any real service behaviour. The real frontends run inside the prototype's own container, in stub mode, and the prototype is not a system of record for anything.

## Integrations

The real frontends run in stub mode inside the prototype's own container. They listen on loopback only, so the only way to reach them is through the prototype and its password.

Stub mode hands a session to any caller. The password is the only gate.

## Taking a page

`tim prototype take` writes a real page into an overlay, and the page answers at the real URL. It also writes `overlays/<set>/requirements.json`, and the base record it keeps holds the export that `pin-bump` merges against.

`tim prototype adopt` moves a content journey made before the base onto an overlay. It matches each content page to a real page by heading and fields, writes a list of every page and what happens to it, and removes the old journey only when run again with `--confirm <list id>`. It refuses a journey whose research round is open.

- The taken page posts the real form's answers to the real URL and relays the real 302 and cookies.
- Answers with no real field stay in the Kit session.
- A removed required answer is committed as a stated placeholder, unless an `applyTo` gate reads it. Then the page needs a person.
- Live-data pages are taken as custom pages fed by the view-model read, or by the answers mirror where the pinned frontend has no read. Research mode hides placeholder rows on check answers.
- `tim prototype let-go` returns the real page.
- A taken page keeps the real header, Back link, footer and error messages.
- `tim prototype pin-bump` moves an overlay to a newer real commit while the prototype runs, merges the real page's changes into each taken page key by key, and writes a plain-words report.
- `tim prototype words` turns the words a designer changed on taken pages into a copy patch for the real frontend, read offline against each page's base record. It lists what an engineer or a person must place, and the patch reaches a real frontend only through `frontend-change`.
- `/tools/real-journeys/<overlay>/ledger` lists what the real service refused, guard redirects, placeholders and answers with no real field, with the pages, fields and options the real service lacks. It cites openspec requirement ids as "Needs engineering" checks and cannot see backend, PIMS or IPAFFS rules the stub accepts.

The commands and their refusals are in the [`tim prototype adopt` section of the tim README](../../tim/README.md#tim-prototype-adopt--move-a-content-journey-onto-an-overlay), the [`tim prototype take` section of the tim README](../../tim/README.md#tim-prototype-take--take-a-real-page-into-the-design-prototype), its [`tim prototype pin-bump` section](../../tim/README.md#tim-prototype-pin-bump--move-an-overlay-to-a-newer-real-commit) and its [`tim prototype words` section](../../tim/README.md#tim-prototype-words--changed-words-as-a-copy-patch).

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

| Change | Branch | Merge |
|---|---|---|
| Content, plus a journey's custom templates, hooks, plain Kit pages and taken pages | The designer's own daily branch | Self-merged on a green check, no go |
| Engine (the engine, tools, tests, CI, dependencies) | A branch named as `CLAUDE.md` rule 2 says (`feat/`, `chore/` or `fix/EUDPA-N-<slug>`, or `feat/NO_JIRA-<slug>` without a ticket), the same name in every repo it touches | A reviewed pull request under the workspace merge rule |

The rule is in `CLAUDE.md` rules 2 and 3.
