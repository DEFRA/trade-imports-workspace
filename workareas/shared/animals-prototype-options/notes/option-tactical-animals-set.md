# Option: a tactical animals set in the plants prototype

Date: 1 December 2026. Inputs: prototype `2a34ca0`, GB-notification-service `f256564`,
animals-frontend `c4f43d44`. These are read-only scratch clones. I also read the seven reader and
spike notes in this folder. Nothing was committed, pushed or booted for this note. Each claim
below is marked **verified** (I ran a command) or **inferred**.

## The idea in one paragraph

Don't wait for one platform. Run two lanes on the one host the team already has,
`trade-imports-plants-prototype`, which is on CDP dev, test and ext-test (hosting.md):

- **Lane 1, for the booked research, before the sessions.** Copy the Heroku Kit app
  (defra-design/GB-notification-service) unchanged into the prototype repo at `kits/animals/`.
  Run it as a second Node process in the same container, listening on 127.0.0.1 only. The
  prototype's Hapi server forwards the Kit's version paths to it. Participants get the
  designers' latest pages, byte for byte, behind the prototype's existing password. The chooser
  at `/` gets an "Animals" group.
- **Lane 2, the "animals set" proper, after the research.** Vendor animals-frontend's `src/` at
  `src/vendor/animals-frontend/` and mount `live-animals`, as spike-animals-in-proto.md proved:
  828/828 animals FIT and 382/382 plants FIT on one server. Then add an animals design release
  as a second set id copied from it. This lane is where the long-term multi-journey or
  multi-upstream model starts.

There is no new repo, no new CDP service and no new URL. The designers' workflow does not change.

## Why lane 1 has to be the Kit itself, not a set

The research is on the Kit versions (heroku-now.md P1: `/index`, `/testing3`, `/testing4`). Those
are not in animals-frontend.

- The real `live-animals` set models the live service, not these designs (animals-standalone.md,
  spike-animals-in-proto.md).
- Porting the pages to the platform means 39 views and about 4,430 lines for each research
  version, plus a share of the 15,522-line `routes.js` (**verified**, `wc -l`). That takes weeks
  (hosting.md option a), not days.
- So a "set" can't be research-ready in time. Running the Kit as it is can.

## Why proxying the Kit is cheap here (verified by reading the code)

hosting.md ruled out mounting the Kit **under a prefix**, because of 236 absolute hrefs and 116
absolute redirects. This option does not use a prefix. It forwards the Kit's own root paths, and
those paths don't clash with the prototype:

- **The Kit already keeps each version in its own namespace.** `app/lib/version-mount.js` adds
  the version's base path to every redirect and render local (`prefixPath`,
  `res.redirect = redirectWithVersionPrefix`). Only a short list of shared paths is left
  unprefixed: `/address-book`, `/public/`, `/plugin-assets/`, `/manage-prototype` and `/index`
  (`isSharedExternalPath`).
- **The views use only a few absolute paths.** Across `testing3`, `testing4`, `entry`,
  `layouts` and `partials`, the only ones are `/entry` (34), `/testing4` (29), `/testing3` (29)
  and `/public` (5, all `/public/images/dashboard/*.svg`). Command:
  `grep -rhoE '(href|action|src)="/[a-zA-Z0-9_.-]*' … | sort | uniq -c`.
- **None of these paths is a prototype route.** A grep of the prototype's `src/` for
  `/address-book`, `/index`, `/entry`, `/testing`, `/design-release`, `/plugin-assets` and
  `/intro` route paths found nothing.
- **The one clash is `/public/`.** The prototype serves `.public/` at
  `${assetPath}/{param*}` (`src/server/common/helpers/serve-static-files.js:32`). In production,
  webpack names its files with a content hash (`stylesheets/[name].[contenthash:7].min.css`,
  `webpack.config.js:37-39,83-85`). The Kit's `/public/stylesheets/application.css` and its
  images therefore never share a file name with the prototype's in the CDP image. The fix: if a
  file is not in `.public/`, forward the request to the Kit. That is about 20 lines.
- **No new dependency is needed.** The prototype already has `@hapi/wreck` 18.1.3 and `undici`
  (`package.json:95,117`).
- **The Kit is easy to install.** It has 5 runtime dependencies: govuk-prototype-kit 13.20.2,
  govuk-frontend 6.3.0, moj frontend, common-templates and moment.
- **The postcode data loads on demand, so memory stays low.** `app/utils/postcode-address-lookup.js:34`
  reads one `<outward>.json` per lookup (3,468 files, 123 MB on disk). A missing outward file
  returns `status: 'none'` as long as `manifest.json` exists (lines 35-41). So the data can be
  cut down to the postcodes the research scripts use, with no code change.

## What gets built (lane 1)

| Piece | Where | Size (inferred) |
|---|---|---|
| Copy of the Kit at a pinned SHA, minus `.git`, `journey-demo/`, `node_modules`, the screenshots and (if decided) most postcode files | `kits/animals/`, plus `kits/animals/UPSTREAM` recording the SHA and date | copied, not written |
| Sync script: `git archive` of the defra-design repo at a SHA, unpacked over `kits/animals/`, then the data trim | `scripts/animals-kit/sync` | about 40 lines |
| Child-process launcher: start `govuk-prototype-kit start` with `PORT=3110 USE_AUTH=false USE_HTTPS=false`, bound to localhost, restart it on exit, log through the prototype's logger | `src/server/animals-kit/process.js`, started from server start when `ANIMALS_KIT_DIR` is set | about 60 lines |
| Proxy plugin: routes for `/index`, `/testing3/{p*}`, `/testing4/{p*}`, `/entry/{p*}`, `/design-release-2.1/{p*}`, `/testing/{p*}`, `/intro/{p*}`, `/address-book{/p*}` and `/plugin-assets/{p*}`, with the `/public` fall-through. Every method, raw payload (`parse: false`), cookies passed through, `auth: false`, `plugins: { crumb: false, blankie: false }` so Hapi's CSRF check and CSP don't break the Kit's forms and inline script. The prototype password gate still runs first, because it is a server extension. | `src/server/animals-kit/proxy.js` | about 100 lines and a unit test with `server.inject` against a fake upstream |
| Chooser group "Animals (design releases)" with links to `/index`, `/testing3`, `/testing4` and `/entry` | `src/server/sets-index` | small |
| Dockerfile: `COPY kits/animals`, then `npm ci --omit=dev` inside it in the production stage | `Dockerfile` (production stage copies only `src/` and `.public/` today, lines 43-44) | 3 lines |
| Keep the house tooling off the copy: ESLint, Prettier, stylelint, vitest, depcruise and `.prettierignore` ignore `kits/**`; `overrides.json` marks `kits/**` and `src/server/animals-kit/**` as `ours` so the plants sync never touches them | config files | small |

The Kit is not patched. Unlike lane 2's 10-file patch set, a sync is a straight copy.

## Fidelity to the Heroku prototype

| Heroku version | Priority (heroku-now.md) | In lane 1? |
|---|---|---|
| `/index` chooser cards | P1 | Yes, the Kit's own page. |
| `/testing3`, Round 2 live animals (templates, address book, amend, copy) | P1 | Yes, byte for byte. |
| `/testing4`, Round 1 germinals | P1 | Yes. |
| `/entry`, sign-in to dashboard | P2 | Yes. Its fish and plants placeholder dashboards are the Kit's own. |
| `/design-release-2.1` | P2 | Yes. |
| `/testing`, `/intro/...` | P3 | Yes. |
| `/` Design release 1 | P3 | **No.** The Kit's `/` start page clashes with the prototype chooser. Its unprefixed journey paths (`/dashboard`, `/live-animals` and others in `JOURNEY_PATH_PREFIXES`) are left off on purpose, because `/live-animals` is lane 2's mount. It is frozen and P3. |
| `/manage-prototype` | none | No. The Kit disables it in production. |
| Postcode lookup | part of P1 | Yes for the postcodes the copy keeps. Others say "no addresses". The full set works if the 123 MB is kept. |
| Session behaviour | part of P1 | The same as Heroku: the Kit's file sessions under `kits/animals/.tmp`, 4 hours, one instance, wiped on redeploy. |

Lane 2 adds the real live-animals journey at `/live-animals`. Nothing on Heroku has that.

## Days to research-ready

Estimate: **2 to 3 working days of developer time**, plus external waits that every CDP option
shares. Reasoning:

- **Day 1.** Sync script and first copy. Launcher, proxy and chooser group. Tooling ignores and
  Dockerfile. Local canary: `npm start` with `NODE_ENV=production` and `STUB_MODE=true`, then
  the Kit's own `journey-demo` Playwright suite with its base URL pointed at the prototype.
  The parts copy existing patterns; the unknowns are the Kit's start-up and file writes inside
  the image.
- **Day 2.** Fix what the canary finds. Build the Docker image locally and walk `/testing3` and
  `/testing4` end to end. Open the PR; CI runs the prototype's checks. Merge, which deploys to
  dev automatically. Deploying to ext-test is Sam's portal action.
- **Day 3, buffer.** Node 26 or Kit problems, a trim of the postcode data, and a research-day
  checklist (password rotated, participant reset).
- **External waits, not counted above.** A public `*.ext-test.cdp.defra.gov.uk` address is a
  #cdp-support request (hosting.md). The plants prototype doesn't have one yet either, so one
  request covers both. Until it arrives, participants outside the Defra network can't reach it,
  and the fallback is a laptop screen share (hosting.md c2).

For comparison:

- hosting.md c1, a new CDP Prototype-type service, could be as fast or faster (portal create in
  about 10 minutes, then the Kit as it is). But it means a new DEFRA repo, which is exactly what
  Sam wants to avoid. It also needs either the designers to work in the DEFRA org or a mirror
  with a token.
- This option's extra cost over c1 is the proxy and launcher: about one day.

## Long-term cost

- **Each research round:** one sync PR, about 30 minutes. Bump `UPSTREAM`, run the trim, walk
  the P1 versions, merge. A developer runs it; the designers need no access to DEFRA.
- **Running cost:** a second lockfile (`kits/animals/package-lock.json`). Dependabot and the
  nightly jobs either ignore it, which is the stopgap answer, or take it on. The Kit is on 13.20.2
  and the CDP template is on 14.0.3.
- **What it adds to the repo:** a GOV.UK Prototype Kit app inside a repo built around the
  journey platform. Reviewers have to know that `kits/**` is copied and not reviewed. The prototype
  skill and docs need a short section about it.
- **How it ends:** lane 1 is a stopgap with a planned exit. Either the animals designers move to
  lane 2 design releases, or the Kit moves to its own CDP prototype service once the time
  pressure is off. Either way, `kits/animals/`, the proxy and the launcher are deleted (about
  200 lines of our code), and nothing else depends on them.
- **Lane 2 cost (after the research):**
  - The vendored animals tree plus 10 patches (spike-animals-in-proto.md).
  - Generalising the 6 hard-coded `high-risk-plants` constants (proto-mechanics.md).
  - An animals design release set copied from the vendored set.
  - The weekly sync of that tree (git-multi-upstream.md option D, scoped to `src/vendor/`).
  - Together, about 1 to 2 weeks (inferred). It feeds the long-term model and is not on the
    research path.

## Steps

1. **Decide with the designers and security, half a day:**
   - which versions and dates the research uses
   - whether the Kit's views and routes can sit in the **public** DEFRA repo. **Verified:**
     GB-notification-service is private and trade-imports-plants-prototype is public
     (`gh api … --jq '{private, visibility}'`).
   - whether the Companies House postcode data is copied in full, trimmed or left out
   - why Heroku was pulled
2. Branch `feat/EUDPA-N-animals-kit-lane` in the prototype only. The prototype has no
   cross-repo twin for this, so there is no other branch to match.
3. Write `scripts/animals-kit/sync`. Copy the Kit at `f256564` (or the agreed SHA) into
   `kits/animals/`, with the trim and the `UPSTREAM` record.
4. Add `src/server/animals-kit/` (launcher and proxy), its unit tests and the chooser group.
5. Add the Dockerfile lines, the tooling ignores and the `overrides.json` `ours` entries.
6. Canary locally:
   - boot in production mode
   - run the Kit's `journey-demo` Playwright suite through the proxy
   - check that the prototype's own unit tests and plants FIT still pass
   - build the Docker image and walk `/testing3`, `/testing4` and `/entry`
7. Open the PR and get the CI checks green. Get Sam's go to merge, which deploys to dev
   automatically. Sam deploys to ext-test from the portal and confirms `PROTOTYPE_PASSWORD` is
   set from the start-up log.
8. Ask #cdp-support for the ext-test address, one request for the prototype. Keep the laptop
   fallback ready.
9. Before each session: sync if the designers have moved on, rotate the password, and have the
   participant reset ready. A new browser profile clears the Kit session.
10. After the research, lane 2:
    - vendor animals-frontend `src/` and mount `/live-animals`, with the two open items from the
      spike: the co-residency root route, and excluding `src/vendor/**` from the tooling
    - generalise the `high-risk-plants` constants
    - add an animals design release set
    - then plan the exit from lane 1

## Risks

- **Public exposure.** Copying private defra-design work, and possibly Companies House
  registered-office addresses (some are home addresses), into a public repo. To reduce it: get
  sign-off first, trim the postcode data, or pull the Kit at image build time from the private
  repo with a token. The token route makes the build depend on a secret.
- **Kit 13.20.2 on the prototype's Node 26.13.1 image (`Dockerfile:1`) is untested.** Nobody
  has run the Kit's `npm ci` or start here; earlier notes were refused.
- **The Kit's file writes.** It compiles Sass and writes sessions under `.tmp` inside its folder
  at start-up. That needs a writable folder in the production image as user `node` (inferred).
- **Proxy details.** CSRF (crumb), CSP (blankie), cookie parsing, raw form bodies,
  `Set-Cookie` and `Location` all have to pass through. Each is a known setting, but only the
  canary proves them.
- **In dev mode the prototype's own asset names are not hashed**, so `/public/stylesheets/application.css`
  could clash. This affects local `npm run dev` only, not CDP. Designers keep running the Kit
  directly on their laptops.
- **Resources.** Two Node processes in one 1,024 MB / 512 CPU container (inferred to fit: the
  Kit loads postcode files on demand). If the Kit process dies, the prototype's `/health` still
  passes, so the launcher must restart it.
- **Weaker Kit security, behind our gate.** The Kit's session secret is predictable and its own
  password gate is weak (heroku-now.md, hosting.md). Here it listens on localhost behind the
  prototype's HMAC password gate, which is better than Heroku. It still has to be agreed with
  whoever pulled Heroku.
- **The plants sync is already fragile.** Sync PR #35 was squash-merged, so the 30 Nov sync
  conflicts in 66 files (git-multi-upstream.md). **Verified:** the repo still allows squash
  merges (`allow_squash_merge: true`). Lane 1 adds no conflicts, because plants-frontend has no
  `kits/` folder, but a broken weekly sync PR could block the release path.
- **A copied Kit can fall behind.** Designers push to Heroku-era main several times a week, and
  the research may need a sync the day before. The sync must be one command and well rehearsed.
- **It looks like scope creep for the prototype.** Lane 1 is not the plants prototype's
  architecture. The exit has to be written down, or the stopgap will stay for good.
- **It doesn't remove the external blockers.** The ext-test address is still a manual request.
  Whether the prototype's password is set in ext-test is unconfirmed.
