# Option: one prototype repo, several upstreams

Written 1 December 2026. This option makes `DEFRA/trade-imports-plants-prototype`
(prototype main at `2a34ca0`, 27 Nov) the prototype repo for every journey:
plants, animals and any later ones. It reads from more than one upstream git repo.
I wrote it as this option's advocate and kept the costs honest.

Sources: the eight notes beside this one, and read-only clones of
`GB-notification-service` (`f256564`), `trade-imports-plants-prototype`
(`2a34ca0`) and the plants and animals frontends (`3ae5090`, `c4f43d44`). I
booted nothing for this note. Anything marked **verified** I read in the code or
in another note's command output. Anything marked **inferred** still needs the
day-1 canary.

## 1. In short

The readers and spikes treat "upstream" as one thing: a git parent whose tree
merges into the prototype's tree. That fails for animals. There are 282 add/add
conflicts (`git-multi-upstream.md`, `spike-multi-upstream.md`), and the live-animals
set does not link on the plants platform because 28 named exports are missing
(`spike-animals-in-proto.md`, attempt A).

This option instead treats each upstream according to what it is. There are
three kinds:

| Kind | Parent | How it syncs | What runs | When |
|---|---|---|---|---|
| **platform** | `trade-imports-plants-frontend` | `git merge upstream/main` with `overrides.json`, as it does today | the prototype's own hapi app | now (unchanged) |
| **app** | `defra-design/GB-notification-service` (the Heroku Kit) | a mirror pinned to one SHA, copied whole into `apps/animals-kit/` | the Kit as a second process behind the prototype's hapi server, at the same URLs it had on Heroku | **phase 1, before research** |
| **app** | `trade-imports-animals-frontend` | a pinned-SHA copy into `src/vendor/animals-frontend/` with about 10 patches (spike B) | in the same process, at `/live-animals` | phase 2 |
| **set** | any frontend on a converged platform | a path-scoped import of `sets/<id>/**` | a set on the shared platform | phase 3, after the platforms converge |

The main point: **the Heroku Kit is itself a git parent**. Making it the first
animals upstream gives the booked research every Heroku version (`/testing3`,
`/testing4`, `/entry`, `/design-release-2.1`, `/testing`, `/`, `/intro`)
unchanged. It goes on the plants prototype's existing CDP service, URL and
password. There is no new repo and no new CDP service. The designers keep
committing to `defra-design/GB-notification-service` as they do now.

## 2. Why the Kit can sit behind the hapi server without rewriting URLs

`hosting.md` ruled out mounting the Kit under a path such as `/animals-kit/`.
That would need 236 absolute `href`/`action` values and 116 redirects
rewritten. This design does not move the Kit, so none of that is needed. The
Kit keeps its own root-relative URLs, and hapi sends it every path that no
prototype route claims.

- hapi always picks the most specific route. A catch-all `/{any*}` therefore
  receives only requests that no real route matches. **Verified** from hapi's
  routing rules.
- The prototype's root routes are pinned by its own test,
  `src/server/app/co-residency.test.js:160-170`. **Verified**:
  `/`, the OIDC sign-in path, `/call-counts`, `/examples/{setId}/{example}`,
  `/favicon.ico`, `/health`, `/public/{param*}` and `/reset/{setId}`. The sets add
  `/high-risk-plants`, `/plants-working`, `/routing` and `/sample-journey`.
- The Kit's top-level paths come from `app/routes.js` and the 42 entries in
  `app/views/`. **Verified**: `/index`, `/start`, `/sign-in`, `/templates`,
  `/address-book`, `/notifications`, `/dashboard`, `/live-animals`,
  `/germinal-products`, `/postcode-lookup`, the journey pages, and the version
  roots `/design-release-2.1`, `/entry`, `/testing`, `/testing3`, `/testing4`
  and `/intro`. The Kit also auto-routes any view path, plus `/plugin-assets/`
  and `/manage-prototype`.

Where the two sets of paths overlap:

| Path | Prototype | Kit | Resolution |
|---|---|---|---|
| `/` | set chooser | Kit index | The prototype keeps `/`. Its chooser gets an "Animals (design releases)" card that links to `/index`, which the Kit still serves because the prototype has no `/index` route. Kit links to `/` land on the chooser, one click from `/index`. |
| `/public/*` | plants webpack output (`/public/` is hard-coded in `webpack.config.js:48`) | Kit assets (`/public/javascripts/*.js` and so on) | The prototype keeps the route. A prototype-owned `onPreResponse` hook sends a `/public/*` 404 on to the Kit. Production plants filenames are content-hashed (`webpack.config.js:37-40`, `[name].[contenthash:7].min.js`), so the names do not clash. **Inferred**: check in the canary. |
| `/health` | hapi | none | The prototype's. It reports the Kit child process as well. |
| `/live-animals` | none until phase 2 | Design release 1 page (`routes.js:13419`) | No clash in phase 1. In phase 2 the vendored animals-frontend set takes it, and DR1's `/live-animals` (P3) is hidden. Accept that, or patch the vendored set's id. |

Settings the proxy route needs (**verified** that each plugin is present in
the prototype):

- `auth: false`. `src/plugins/auth.js:16` sets `server.auth.default('session')`.
- `plugins: { crumb: false }`. `@hapi/crumb` is registered (`package.json:88`),
  and Kit forms carry no crumb token.
- `plugins: { blankie: false }`. `content-security-policy.js` allows no inline
  script except the one govuk-frontend hash, and Kit pages use their own.
- `payload: { parse: false, output: 'stream' }`. Form posts pass through
  untouched.
- Proxy with `@hapi/wreck`, already a dependency (`package.json:95`), or with
  `undici`. No new package is needed. `Set-Cookie` and `Location` pass through
  as they are.

The password gate already covers the Kit: `prototype-password/index.js:116-117`
runs on `onRequest`, before routing. The Kit runs with `USE_AUTH=false` and
`USE_HTTPS=false`, listening on `127.0.0.1` only. That gives one gate, the
stronger one: an HMAC cookie with a constant-time compare, not the Kit's
unsalted SHA-256 (`hosting.md`). It also means the Kit's weak gate is never
exposed.

The Kit runs on the prototype's Node. The lockfile declares Kit 13.20.2's engines
as `^16.x || ^18.x || >= 20.x`, and the prototype needs `>=26.13.1`. **Verified**
from both files. That the Kit actually runs on 26 is **inferred**.

## 3. Sync: one manifest, one command per upstream

The new file `upstreams.json` is prototype-owned and listed under `ours` in
`overrides.json`:

```json
{
  "plants-frontend": { "kind": "platform", "remote": "upstream", "url": "https://github.com/DEFRA/trade-imports-plants-frontend.git", "ref": "main" },
  "animals-kit":     { "kind": "app", "url": "https://github.com/defra-design/GB-notification-service.git", "ref": "main",
                       "into": "apps/animals-kit", "exclude": ["journey-demo/test-results/**", "journey-demo/playwright-report/**", "app/data/generated/**", "*.png"],
                       "runtime": "kit", "journey": "animals", "index": "/index" },
  "animals-frontend":{ "kind": "app", "url": "https://github.com/DEFRA/trade-imports-animals-frontend.git", "ref": "main",
                       "into": "src/vendor/animals-frontend", "from": "src", "patches": "patches/animals-frontend/", "runtime": "in-process", "journey": "animals" }
}
```

`upstreams.lock.json` records the SHA each `app` upstream was last copied at.

- **platform** works as it does today (`scripts/sync-upstream`, 1,490 lines). The
  one change is that `git.js:9-12` reads the URL, remote and ref from the
  manifest instead of constants.
- **app** syncs by pinned-SHA vendoring, option D in `git-multi-upstream.md`.
  It fetches the new SHA, takes `git archive` of it into a temporary folder,
  and replaces `into/` with it, minus `exclude`. Where `patches` is set it
  re-applies them and stops on a conflict. It then writes the lock and opens
  one PR per upstream. It does not depend on git history, so squash merges
  cannot break it. `spike-multi-upstream.md` section 2 ran this pattern on a
  scratch copy with `git merge-file`, and a repeat run against the same SHA
  was a no-op.
- The Kit has **no patches**. It is a pure mirror, so a sync never conflicts.
  Designers make all Kit changes in `defra-design` and the prototype copy is
  read-only. Lint and a check-pull-request step enforce that: the PR fails if
  `apps/animals-kit/**` differs from the locked SHA.
- **Access.** `GB-notification-service` is private (`hosting.md`), so a GitHub
  Action in the DEFRA repo cannot read it without a token. In phase 1, Sam runs
  the sync locally with his own access. The workspace gains one tim command,
  `tim prototype sync --upstream animals-kit`, under CLAUDE.md rule 8. A
  read-only fine-grained token for a scheduled sync can come later.
- **Cadence for research.** Sync on demand: once to set up, then the day before
  each session and after each designer change they want to show. A sync, the
  PR and the CDP dev deploy take about an hour of lead time (**inferred** from
  the plants prototype's auto-deploy on merge).

## 4. Runtime and image

The new prototype-owned plugin `src/server/prototype-apps/` (`ours`) does three
things:

1. It spawns each `runtime: "kit"` upstream:
   `node node_modules/govuk-prototype-kit/bin/cli start` in `apps/animals-kit`, with
   `PORT=3110`, `USE_AUTH=false`, `USE_HTTPS=false` and `NODE_ENV=production`.
   It restarts the Kit if it exits, and holds hapi's readiness until the Kit
   answers. If `apps/animals-kit/node_modules` is missing (a plants-only
   designer's laptop), it logs one line and skips the Kit.
2. It registers the catch-all proxy and the `/public` fall-through from
   section 2.
3. It adds journey entries to the chooser data. The chooser groups by journey:
   Plants (the four sets) and Animals (design releases at `/index`, and
   `/live-animals` from phase 2). `sets-index/index.js:18` currently lists
   `mountedSetIds()` only, so it gains an "external entries" list.

`router.js` or `prototype-sets/index.js` registers it with one line.
`prototype-sets/index.js` is already `ours`.

Dockerfile changes. The Dockerfile is a patched file (`overrides.json:130`), so
these join its patch:

```dockerfile
COPY --chown=node:node apps/animals-kit ./apps/animals-kit/
RUN npm ci --omit=dev --prefix apps/animals-kit
```

`--chown` matters because the Kit writes compiled Sass and file sessions under
`apps/animals-kit/.tmp/`. A root-owned folder would stop it (**inferred**).

Excluding `app/data/generated/**` (123 MB of Companies House postcode data)
keeps a public repo free of registered-office addresses, and keeps the image
and the clones small. The trade-off is that the Kit's `/postcode-lookup` (marked
"Spike" at `routes.js:15322`) needs data. The prototype supplies a small
generated subset, covering the postcodes in the research scripts, under
`apps/animals-kit-data/`. It is copied over `app/data/generated` at image build.
Whether `/testing3` or `/testing4` use the lookup at all is open.

Memory: the plants prototype runs on 1024 MB (`hosting.md`, verified on
cdp-app-deployments). A second Node process for the Kit costs roughly 150 to
250 MB with the postcode data excluded (**inferred**). The canary checks RSS,
and if it is tight Sam raises the limit in `cdp-app-config`. That is Sam's
change, since AI does not write to CDP repos.

## 5. Naming

Do not rename the repo. A rename touches the CDP image name
(`publish.yml:56`), the GitHub Pages URLs, remotes, `repos.json`, tim and the
skill (`proto-mechanics.md`). Change only what people read:

- the chooser heading becomes "Trade imports prototype"
- the README's first line, and `docs/repos/trade-imports-plants-prototype.md`,
  say "plants, animals and future journeys"

Rename later, if ever, once the platforms have converged and a rename buys
something.

## 6. Generalising the tooling, in phases

**Phase 1 (before research): only what the Kit needs.**

- `prototype-apps` plugin, `upstreams.json` and the lock, the Dockerfile patch,
  and the chooser card.
- Exclude `apps/**` from ESLint, Prettier, stylelint, vitest, depcruise and
  Sonar (`sonar.exclusions`), and from the pre-commit and pre-push gate.
- `check-pull-request.yml:133-234` boot check: also curl `/index`,
  `/testing3`, `/testing4` and `/entry` through hapi. Each should return 200,
  or a 302 to the Kit's own sign-in where a version starts there.
- Point the Kit's own Playwright suite (`journey-demo/`, `baseURL` at
  `playwright.config.js:27`) at the hapi port. Its journeys become the evidence
  that the proxy is transparent.

**Phase 2 (weeks after research): animals-frontend, and N-journey tooling.**

- Vendor animals-frontend with the spike-B recipe, as an `app` upstream whose
  10 patches are files under `patches/animals-frontend/`. Spike B ran 828/828
  of animals-frontend's FIT specs and 382/382 of the plants FIT suite on the
  same build.
- Move `STUB_UPLOAD_PATH` under `/live-animals` so the co-residency root-route
  test stays as it is, with no assertion edit.
- Seed scenarios for live-animals from `flow/fixtures/happy-path.json`.
- Replace the six hard-coded `high-risk-plants` constants (`releases.js:9`,
  `sets-on-disk.js:16`, `designer/lib/sets.js:15`, `check/tiers.js:14`,
  `handoff/build.js:75`, `handoff/flow.js:12`) with a per-journey
  `prototype.json`: `{ journeys: { plants: { realSet, realService, upstream },
  animals: { ... } } }`. `release.json`'s `root` already names which journey a
  release belongs to.
- Generalise hand-off (`handoff/build.js` and `brief.js`, about 1,000 lines) and
  `prepare-handoff.js:98-99` per journey.
- `repos.json:106` `upstream` becomes a map. Change tim `constants/repos.js`
  and `workspace/setup.js` to match.
- The prototype skill routes by journey. Kit releases stay Kit-edited in
  `defra-design` until designers move them onto the platform.
- Fix the plants sync's own fault: turn off squash merges on the prototype repo
  and redo one sync with a merge commit. Sync PR #35 left the merge base at
  `2466185`, and the 30 Nov sync branch already shows 66 conflicting files.
  This is needed whatever the animals decision.

**Phase 3 (long term): one platform, sets as upstreams.**

- Converge the journey platform upstream, using animals' as the base
  (`platform-parity.md`). Then import the animals set as a `set` upstream, retire
  `src/vendor/animals-frontend`, and run design releases for animals the way
  plants does.
- Retire `apps/animals-kit` when the animals designers move to platform design
  releases, or keep it for as long as they prefer the Kit. The cost of keeping
  it is one mirror and one child process.

## 7. Days to research-ready

These are estimates, not measured.

- **Day 1, canary (rule 7).** Make a scratch copy of the prototype and copy
  `f256564` into `apps/animals-kit`. Write the `prototype-apps` plugin (about 150
  lines plus tests). Run `npm start` with `NODE_ENV=production`. Walk `/index`,
  `/testing3`, `/testing4` and `/entry` through hapi, and run the Kit's
  `journey-demo` suite against the hapi port. Check RSS, cookies and CSP.
  Stop-or-go at end of day.
- **Day 2.** The real branch: the Dockerfile patch, tool exclusions, the CI boot
  check, the chooser card, the tim sync command, the postcode subset and docs.
  Raise the PR, and merge on Sam's go, which deploys to CDP dev automatically.
- **Day 3.** Deploy to ext-test. Confirm `PROTOTYPE_PASSWORD` and
  `SESSION_COOKIE_PASSWORD` are set from the start-up log. Designers click
  through every version.

External waits that are not engineering:

- design and the defra-design owner agree to copy the Kit into a public DEFRA
  repo
- the ext-test vanity URL request in `#cdp-support`; the plants prototype still
  has none (`dig` returned nothing)
- any CDP memory bump

So: **3 engineering days, and 3 to 5 days elapsed** if the sign-offs and the
URL arrive in parallel. Research sessions run moderated by Teams screen share
can use the CDP dev URL or a laptop (`npm run dev`) from day 2.

## 8. Fidelity to Heroku

**It can show:** every Kit version, byte for byte from the designers' repo at
the locked SHA. The order below is the priority from `heroku-now.md`:

- P1: `/index`, `/testing3` (Round 2 live animals, with templates, the address
  book, amend and copy) and `/testing4` (germinals)
- P2: `/entry` and `/design-release-2.1`
- P3: `/` (Design release 1, reached through `/index`), `/testing` and `/intro`

The Kit runs the same `routes.js` (15,522 lines), the same views and the same
session behaviour (`version-mount.js`, 376 lines).

**It cannot show, or shows differently:**

- Kit links to `/` open the trade imports chooser, not the Kit index. That is
  one extra click.
- Postcode lookup covers only the subset of postcodes, not all of Companies
  House.
- Changes reach the prototype only after a sync, about an hour, not
  push-to-deploy as on Heroku.
- In phase 2, DR1's `/live-animals` page is hidden by the real live-animals
  set.
- Like Heroku's dyno restarts, a redeploy wipes participants' sessions. Avoid
  merging during a session.

## 9. Long-term cost

- One CDP service, URL and password for every journey. That is the main win.
- Two runtimes, three in phase 2, and a second lockfile (`apps/animals-kit`)
  for Dependabot and the nightly jobs. `apps/**` goes in the deps config, or
  the Kit lockfile is updated only by sync from `defra-design`. The second is
  simpler and keeps the mirror pure.
- Each upstream syncs on its own; they never meet. Kit syncs are conflict-free
  (no patches). The animals-frontend sync re-applies 10 patches until
  convergence.
- The real saving needs platform convergence. Until then this option hosts
  several apps in one repo rather than one prototype platform. The repo is
  shared, and so are the URL, password, chooser, seed, CI and skill, but not
  the platform.

## 10. Risks

1. **The proxy is untested.** Inline scripts, cookie names (the Kit's session
   cookie against hapi's `session` and the password cookie) and streamed form
   posts all need the canary. The fallback is the CDP Prototype type
   (`hosting.md` c1), which costs a new repo.
2. **A public repo.** The Kit's private `defra-design` work becomes public.
   Excluding the postcode data takes out the personal-ish addresses, but the
   design content still needs an owner's yes.
3. **Designers' changes are not live straight away.** Designers who are used to
   push-to-Heroku must wait for a sync. Without a scheduled sync token, Sam is
   the bottleneck.
4. **Memory on 1024 MB with two processes**, three in phase 2.
5. **Kit 13.20.2 on Node 26** is inferred from the engines field, not run.
6. **The Kit's file sessions** under `.tmp/sessions` need a writable folder
   owned by `node`.
7. **The proxy route must stay last.** A plants-frontend upstream change that
   adds a root route the Kit also uses (say `/templates`) would hide the Kit
   page without warning. The co-residency root-route test, extended with the
   Kit's roots, catches it.
8. **The plants sync is already broken** by the squashed PR #35. Fix it before
   the animals work adds traffic.
9. Phase 2 inherits every risk in the spike-B note: tool exclusions, 10
   patches, two platform registries and dependency version skew.
10. **Scope creep.** The tempting next step is "generalise everything now". The
    phase line must hold: phase 1 changes no plants-specific tooling.
