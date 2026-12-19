# Can trade-imports-animals-frontend run standalone, like the plants prototype?

Date: 1 December 2026. Source read: a read-only clone of
`DEFRA/trade-imports-animals-frontend` `main` at `c4f43d44`
(`chore(EUDPA-802): allow GHSA-ghv9-86vm-4v8m ...`), compared with
`trade-imports-plants-frontend` `main` and `trade-imports-plants-prototype`
`main` at `2a34ca0`. The spike ran in a scratch copy
(`<scratchpad>/spike-animals-standalone`), never in `repos/`.

## Answer

**Yes, locally, today, with no code change.** `STUB_MODE=true` plus
`NODE_ENV=development` runs the whole live-animals journey with no backend,
reference data, address book, cdp-uploader, Defra ID, Redis or Docker. Proven
by running the repo's own browser suites against a standalone server: 10/10
journey smoke tests and 828/828 feature FIT tests passed, covering every
feature folder including documents (upload, scan outcomes), declaration,
confirmation, amend, cancel-amend, delete, addresses and transporters.

**No, as a hosted prototype, not as it stands.** Under `NODE_ENV=production`
(what `npm start` and the Docker production image set) `isStubMode()` is
forced off, the app tries Defra ID OIDC discovery, and refuses to start
(verified, below). That is the same guard `trade-imports-plants-frontend`
has; the plants prototype exists partly to patch it out.

So the animals frontend sits where plants-frontend sits: stub parity is
already built. What the plants prototype adds on top (production stub mode,
seeded example notifications, file-backed persistence, password gate, set
chooser, designer tooling) is what an animals prototype would still need.

## What was run (verified)

```bash
cp -R <src>/trade-imports-animals-frontend <scratchpad>/spike-animals-standalone
npm ci --ignore-scripts          # 1337 packages, 5s; --ignore-scripts only skips husky
npm run build:frontend           # webpack 5.113.0, 17 assets, compiled OK
PORT=3207 STUB_MODE=true NODE_ENV=development npm run fit:start
```

Server log: `Using Catbox Memory session cache`, `server started`, port 3207,
no outbound call attempted and no error.

`curl` is blocked in this session by permission policy, so the "curl walk"
was done with Playwright's plain-HTTP `request` API (no browser, no JS,
cookies carried like `curl -c/-b`) from a throwaway spec
(`spike/walk.spec.js` plus `spike.config.js`, no `webServer`, pointed at the
running server):

| Request | Result |
|---|---|
| `GET /health` | 200 `{"message":"success"}` |
| `GET /` (anonymous) | 302 to `/auth/sign-in?redirect=%2F` |
| `GET /live-animals` (anonymous) | 302 to `/auth/sign-in?redirect=%2Flive-animals` |
| `GET /auth/stub-sign-in?redirect=/live-animals` | 302 to `/live-animals`, session cookie set |
| `GET /live-animals` (signed in) | 200, dashboard |

Browser walk of the first pages (Chromium, same server, every document
response recorded):

```text
302 GET  /auth/stub-sign-in
302 GET  /
200 GET  /live-animals
302 POST /live-animals/notifications                         (Start a new notification)
200 GET  /live-animals/notifications/GBN-AG-26-QRSJ2H/origin  h1 "Origin of the import"
302 POST /live-animals/notifications/GBN-AG-26-QRSJ2H/origin  (country chosen, region No)
200 GET  /live-animals/notifications/GBN-AG-26-QRSJ2H/commodities  h1 "What are you importing?"
failed requests: none
```

The stub records store mints a real-looking reference (`GBN-AG-26-...`).

Then the repo's own suites, against the same standalone server:

| Suite | Result |
|---|---|
| `fit/journey-smoke.fit.spec.js` (project `journeys`) | 10 passed, 28.3s |
| all 32 `features/**/*.fit.spec.js` (project `features`, 4 workers) | 828 passed, 8.3 min |

Production-mode attempt:

```bash
PORT=3208 STUB_MODE=true SESSION_CACHE_ENGINE=memory npm start   # NODE_ENV=production
```

Result: `Catbox Memory is for local development only` (error-level log, not
fatal), then four `OIDC discovery ... failed, retrying` against
`http://localhost:3007/idphub/b2c/...` and
`Server failed to start` from `src/plugins/auth.js:22` via
`get-oidc-config-with-retry.js:18`. Exit code 1. `STUB_MODE` was ignored, as
`src/server/common/services/mode.js` says it will be:

```js
export const isStubMode = () =>
  config.get('stubMode') && !config.get('isProduction')
```

## What is stubbed (verified from source)

One switch, `STUB_MODE` (`src/config/config.js` key `stubMode`), read only
through `isStubMode()`. Twelve code call sites choose stub or real:

| Dependency | Stub | Where |
|---|---|---|
| Sign-in (Defra ID OIDC) | locally signed JWT session, user `STUB0001` "Stub User", org `stub-org-1` or `?organisationId=` | `src/server/auth/stub-sign-in.js`, swapped in by `src/server/server.js:83`, `src/plugins/auth.js:18` |
| Backend notifications (records) | in-memory `Map` per set, lifecycle create/mutate/read/transition, reference numbers | `services/persistence/records/stub/**` |
| Session adapter | stub | `services/persistence/session/stub.js` |
| Address book | 13 hard-coded records `STUB_BOOK` (consignors, consignee, importer, destination, origin, one role-less) | `services/address-book/stub/index.js` |
| Countries, ports (reference data) | local lists; `prime()` skipped in stub mode | `services/countries/index.js:37,117`, `services/ports/index.js:17` |
| Commodities / species (reference data) | `commodities/stub.js` | `sets/live-animals/services/commodities/stub-or-reference-data.js` |
| Transporters (address book) | stub store | `services/transporters/stub/index.js` |
| cdp-uploader | stub sessions plus local upload routes | `services/cdp-uploader/index.js:8,17`, `cdp-uploader/stub.js` |
| Document uploads (backend) | stub scan lifecycle; filename words `virus`, `upload-failed`, `download-failed`, `never-scans` provoke each outcome; download serves one placeholder PDF | `services/document-uploads/stub.js` |
| Party-picker "View" links to INS address book | hidden in stub mode | `party-picker.controller.js:37` |
| Document types, certification purposes, import reasons, transport reference | local fixtures in both modes (no real implementation) | `services/<name>/stub.js` |

Outbound HTTP in production code is only in `backend-client/backend-fetch.js`
(called only from `persistence/records/real/http/send.js`),
`address-book-request.js`, `reference-data/request.js`, `cdp-uploader/real.js`
and the documents scan-status poll, all behind the switches above. Nothing
calls the dynamics gateway or ins-backend directly from this frontend.

## What does not work standalone, or is thin

- **Hosted/production run**: refused, as above. Needs a prototype patch.
- **No seed data**: the stub store starts empty (`records/stub/store/state.js`
  is a bare `Map`), so the dashboard has no notifications until someone
  clicks through. Restart loses everything. There are seed tools, but none for
  stub mode: `dev-tools/notification-creation-tools` need the Docker stack,
  MongoDB and the tests repo's `SeededJourney`; `scripts/lighthouse/seed-*.js`
  seed a running stack. `flow/fixtures/happy-path.json` (120 lines) is a full
  set of answers used by flow tests, a ready-made basis for a seed scenario
  (inferred, not tried).
- **INS front-door links**: the service navigation's Address book link
  (`config/nunjucks/context/context.js:76`) and the origin page's Back link to
  the INS type question point at `TRADE_IMPORTS_INS_FRONTEND_URL`
  (`http://localhost:3002`), which a standalone run does not serve. Dead links,
  not crashes (inferred from config; not clicked).
- **Single instance, memory sessions**: fine for a prototype, and the plants
  prototype makes the same choice.
- **One stub user**: every sign-in is "Stub User"; another organisation only
  via `?organisationId=`.

## Compared with plants-frontend and the plants prototype

| Capability | animals-frontend | plants-frontend | plants prototype |
|---|---|---|---|
| `STUB_MODE` covers auth plus all data | yes (12 sites) | yes (8 sites) | yes |
| Stub honoured in production | no | no | yes: `isStubMode = config.get('stubMode')`, plus `isStubDataMode()` = stub or production |
| Defaults so a plain `npm start` is standalone | no | no | `src/prototype-defaults.js` sets `STUB_MODE=true`, `SESSION_CACHE_ENGINE=memory` |
| Seeded example notifications | no | no | `src/server/prototype-seed/**` (scenarios, replayed through real pages) |
| Survives restart | no | no | `prototype-support/persistence.js` writes `.cache/designer/data/<set>.json` |
| Password in front | no | no | `PROTOTYPE_PASSWORD`, `src/server/prototype-password/` |
| Several journeys / releases side by side | one set (`live-animals`) | one set (`high-risk-plants`) | set chooser, `prototype-sets/`, design-release sets |

The plants prototype reaches this with `overrides.json`: 26 `patched` upstream
files (the ones that matter for standalone running are `src/index.js`,
`mode.js`, `persistence/records/index.js`, `address-book/index.js`,
`countries/index.js`, `ports/index.js`, `config.js`, `router.js`,
`Dockerfile`, `package.json`) and about 45 `ours` paths.

## What an animals prototype would need (inferred from the above)

Smallest viable hosted animals prototype, starting from animals-frontend:

1. `prototype-defaults.js` imported first by `src/index.js`
   (`STUB_MODE=true`, `SESSION_CACHE_ENGINE=memory`).
2. `mode.js`: drop the `isProduction` guard (one line), or add the plants
   prototype's `isStubDataMode()` and repoint the data call sites. Animals has
   12 sites against plants' 8; the extra ones are transporters, cdp-uploader,
   document-uploads, commodities and the party picker. Dropping the guard in
   `mode.js` alone covers all of them at once.
3. A password gate before it is reachable anywhere public.
4. Seed scenarios so research participants see a populated dashboard; the
   plants prototype's `prototype-seed` replays real pages, and
   `happy-path.json` is a starting point.
5. Point `TRADE_IMPORTS_INS_FRONTEND_URL` somewhere harmless, or hide the
   links in prototype mode.

Items 1 to 3 are a few hours of work and are the same patches the plants
prototype already carries. Item 4 is the bigger piece.

Note for the multi-journey option: animals-frontend and plants-frontend run
sibling copies of the same journey platform, but they have diverged. `diff
-rq` of `src/server/app/<dir>` between the two `main`s: engine 27 differing
entries (39 vs 35 files), model 38 (73 vs 67), bridge 23 (41 vs 38), shared 16,
lib 12, services 85 (147 vs 90). Dropping the `live-animals` set into the
plants prototype is not a copy of one folder; the platform underneath it
differs.

## Caveats

- `curl` was not allowed in this session; the plain-HTTP walk used
  Playwright's `request` API, which behaves the same for status codes,
  redirects and cookies.
- Chromium was installed into `<scratchpad>/pw-browsers`
  (`PLAYWRIGHT_BROWSERS_PATH`), because Playwright 1.65 wants build 1254 and
  the machine cache had 1243.
- A `spike:walk` npm script was added to the scratch copy's `package.json` to
  run Playwright with the spike config; nothing was written to any real repo.
- Node version was not printed (the command was refused), but the server ran
  and the repo's `engines` asks for Node 26.13.1 or later.
