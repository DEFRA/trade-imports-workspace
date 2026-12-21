# trade-imports-prototype

**Repo:** DEFRA/trade-imports-prototype

## Purpose

The design prototype for the trade imports services. It is the [GOV.UK Prototype Kit](https://prototype-kit.service.gov.uk/docs/) on the CDP prototype template, with a content engine: each journey is Markdown pages and a `journey.yaml` flow under `content/`. Behind its password it also runs the real plants and animals frontends in stub mode, each pinned at a commit, so a designer can put a content-driven journey next to the real one.

It is a different repo from `trade-imports-plants-prototype`, which is a copy of `trade-imports-plants-frontend` kept in step by an upstream sync. See [`trade-imports-plants-prototype.md`](trade-imports-plants-prototype.md).

## Responsibilities

Owns:

- The content engine in `app/` and the journeys in `content/`, with a designer guide in `DESIGNERS.md` and the engine's own notes in `content/README.md`.
- The overlays in `overlays/` (today `germinal-products`, `high-risk-plants` and `live-animals`): each pins a real frontend at a commit. `npm run overlay:new -- <set>` writes or re-pins one.
- The scripts that prepare, start and proxy to each pinned frontend (`scripts/launch.js`, `scripts/prepare-real-frontends.js`), and the hand-off tools (`handoff:manifest`, `handoff:tags`, `handoff:snapshots`).
- Its own `Dockerfile`, `package.json`, `package-lock.json` and CI workflows.

Does NOT own:

- The engine's source of truth. `app/` comes from `DEFRA/content-driven-prototype`, outside this workspace, and `npm run sync:upstream` takes its changes. `upstream.json` records the commit last taken and the paths the sync leaves alone.
- The real frontends it runs. Each overlay runs `trade-imports-plants-frontend` or `trade-imports-animals-frontend` at its pinned commit, in stub mode, unchanged.
- Any real data. Every journey, answer and notification it holds is prototype data.

## Integrations

| Direction | System | Mechanism | Purpose |
|-----------|--------|-----------|---------|
| Inbound | DEFRA/content-driven-prototype | `npm run sync:upstream`, a three-way merge from the commit `upstream.json` records | Takes the content engine's changes. It is not a repo in `repos.json`, so this repo has no `upstream` there |
| Outbound | trade-imports-plants-frontend, trade-imports-animals-frontend | Each overlay's pinned commit, fetched, installed and built by `real-frontends:prepare`, then started in stub mode on a loopback port; paths under the overlay's base pass through to it | Shows the real journey behind the prototype password |
| None | Docker stack, backends, Defra ID | — | Not part of the stack (`dockerStack: null` in `repos.json`). The real frontends run in stub mode, so nothing behind them is called |

## Stack

- **Runtime:** Node.js and npm, pinned in the repo (`.nvmrc`, and `ARG PARENT_VERSION` in the `Dockerfile`). The Node set covers it: `tim deps node status` reads those pins, and `tim deps node move` moves them. The `Dockerfile` also pins the Node the real frontends run on in the image, in two lines tim does not read: `ARG FRONTEND_NODE_VERSION` and `ARG FRONTEND_PARENT_VERSION`, whose image release (`3.2.8` in `3.2.8-node${FRONTEND_NODE_VERSION}`) is written out. Move both by hand to the tag in `trade-imports-plants-frontend`'s `ARG PARENT_VERSION` (`3.2.13-node26.15.1` today). Locally each overlay's frontend runs on the Node its own `.nvmrc` names, downloaded into `.real-frontends/node/`.
- **Web framework:** GOV.UK Prototype Kit (Express), govuk-frontend, markdown-it.
- **Tests:** Vitest for the engine (`npm test`), Playwright for the pages (`test:fit`, `test:base`, `test:image`, `test:production`).
- **CI:** `.github/workflows/check-pull-request.yml`. The `main` ruleset requires its `Run Pull Request Checks` check (`config/main-branch-rules.json`).
- **Dependencies:** its own `.github/dependabot.yml`. `npmUpgradeDefault` is false in `repos.json`, so the dependency sets, `tim deps dependabot` and `tim deps drift` leave it out.

## Infrastructure dependencies

None. `git` and network access are needed once, on the first `npm run dev`, to fetch each pinned frontend and its Node.

## How to run

Standalone, never on the workspace stack. `workspaceBranchSync` is false in `repos.json`, so `tim workspace reset|branch|update` leave it alone unless `--include trade-imports-prototype` names it.

```bash
npm --prefix repos/trade-imports-prototype install
npm --prefix repos/trade-imports-prototype run dev           # each pinned real frontend, then the prototype on http://localhost:3000
npm --prefix repos/trade-imports-prototype run dev:kit-only  # the prototype alone, with no real frontends
npm --prefix repos/trade-imports-prototype test              # the engine's unit tests
```

The first `npm run dev` prepares each pin (fetch, `npm ci`, build), which takes several minutes.
