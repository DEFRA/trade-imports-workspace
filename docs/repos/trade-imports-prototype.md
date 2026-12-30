# trade-imports-prototype

**Repo:** DEFRA/trade-imports-prototype

## Purpose

The design prototype for the trade imports services. It is the [GOV.UK Prototype Kit](https://prototype-kit.service.gov.uk/docs/) on the CDP prototype template, with a content engine: each journey is Markdown pages and a `journey.yaml` flow under `content/`. It also holds the Heroku prototype (`defra-design/GB-notification-service`), lifted in as one hand-coded journey, and a record of each real journey under `snapshots/`, so a designer can put a content-driven journey next to what is built.

This page describes the repo as it is on `feat/NO_JIRA-design-prototype`, which replaces `main` once it merges. Until then `main` still runs the real plants and animals frontends behind the prototype at pinned commits (`overlays/`), with a second Node runtime for them in its `Dockerfile`. That runtime's pins, `FRONTEND_NODE_VERSION` and `FRONTEND_PARENT_VERSION`, are outside the Node set: `tim deps node status` does not read them and no nightly job moves them. Until the branch lands, a person moves them by hand to the Node the pinned overlay commits run, and re-pins the overlays when that Node is vulnerable.

It is a different repo from `trade-imports-plants-prototype`, which is a copy of `trade-imports-plants-frontend` kept in step by an upstream sync. See [`trade-imports-plants-prototype.md`](trade-imports-plants-prototype.md).

## Responsibilities

Owns:

- The content engine in `app/` and the journeys in `content/`, with a designer guide in `DESIGNERS.md` and the engine's own notes in `content/README.md`.
- The lifted Heroku journey and its lift record, `heroku.json`. `npm run lift:heroku` copies it in again from a clone at the recorded commit, and `npm run heroku-data:prepare` fetches Heroku's postcode files at that commit.
- The journey records in `snapshots/`, which `npm run data:read-snapshot` reads from a frontend tree.
- The walkthroughs (`npm run walkthrough`), which walk every journey and build the demo page served at `/walkthroughs`, and the hand-off tools (`handoff:manifest`, `handoff:tags`, `handoff:frozen-copies`).
- Its own `Dockerfile`, `package.json`, `package-lock.json` and CI workflows.

Does NOT own:

- The engine's source of truth. `app/` comes from `DEFRA/content-driven-prototype`, outside this workspace, and `npm run sync:upstream` takes its changes. `upstream.json` records the commit last taken and the paths the sync leaves alone.
- The real frontends. It runs neither of them: a journey record is read from a frontend tree, not served from it.
- Any real data. Every journey, answer and notification it holds is prototype data.

## Integrations

| Direction | System | Mechanism | Purpose |
|-----------|--------|-----------|---------|
| Inbound | DEFRA/content-driven-prototype | `npm run sync:upstream`, a three-way merge from the commit `upstream.json` records | Takes the content engine's changes. It is not a repo in `repos.json`, so this repo has no `upstream` there |
| Inbound | defra-design/GB-notification-service | `npm run lift:heroku` and `npm run heroku-data:prepare`, at the commit `heroku.json` records | The lifted Heroku journey and its postcode files |
| None | Docker stack, backends, Defra ID | — | Not part of the stack (`dockerStack: null` in `repos.json`). Nothing in the stack calls it, and it calls no backend |

## Stack

- **Runtime:** one Node.js and npm, pinned in the repo (`.nvmrc`, and `ARG PARENT_VERSION` in the `Dockerfile`, used by both image stages). The Node set covers it: `tim deps node status` reads those pins, and `tim deps node move` moves them.
- **Web framework:** GOV.UK Prototype Kit (Express), govuk-frontend, markdown-it.
- **Tests:** Vitest for the engine (`npm test`), Playwright for the pages (`test:fit`, `test:production`, `test:image`).
- **CI:** `.github/workflows/check-pull-request.yml`. The `main` ruleset requires its `Run Pull Request Checks` check (`config/main-branch-rules.json`).
- **Dependencies:** kept up to date like the other repos. `npmUpgradeDefault` is true in `repos.json`, so the dependency sets cover it, the cross-repo Playwright and govuk-frontend sets included. `tim deps dependabot trade-imports-prototype --write` generates its `.github/dependabot.yml`, and `tim deps drift` lists what it could move to. Dependabot and `tim deps drift` read `main`, not a feature branch.

## Infrastructure dependencies

None. `npm run heroku-data:prepare` and the Docker build need network access to github.com, to fetch Heroku's postcode files.

## How to run

Standalone, never on the workspace stack. `workspaceBranchSync` is false in `repos.json`, so `tim workspace reset|branch|update` leave it alone unless `--include trade-imports-prototype` names it.

```bash
npm --prefix repos/trade-imports-prototype install
npm --prefix repos/trade-imports-prototype run heroku-data:prepare   # once: Heroku's postcode files
npm --prefix repos/trade-imports-prototype run dev                   # the prototype on http://localhost:3000
npm --prefix repos/trade-imports-prototype test                      # the engine's unit tests
```
