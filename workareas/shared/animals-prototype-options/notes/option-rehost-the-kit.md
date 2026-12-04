# Option: rehost the Kit

Keep the animals GOV.UK Prototype Kit app (`defra-design/GB-notification-service`)
as it is, and run it somewhere Defra controls, so the booked research sees the
versions the designers built on Heroku. Do the long-term move (an animals set in
a shared prototype) later, on its own timetable.

## The short answer

- **This is the only option that shows research what the designers built.**
  `/testing3` (Round 2 live animals), `/testing4` (Round 1 germinals), `/entry`
  (sign-in to dashboard, 27 Nov) and `/design-release-2.1` exist only as Kit
  code. Every other option shows `trade-imports-animals-frontend`'s
  `live-animals` set, which is the real service, not those designs
  (`heroku-now.md`, `animals-standalone.md`, `spike-animals-in-proto.md`).
- **Today, at no cost:** run it on a designer's laptop over a Teams screen share
  (track 0). That covers moderated sessions if nothing else is ready.
- **No new repo, two to three days:** run the Kit as a second process inside
  the plants prototype's existing CDP service, behind its password, with a
  catch-all route that passes every path plants does not own to the Kit
  (track A). It uses the plants prototype's existing repo, image, CDP service,
  ext-test deployment and vanity URL request.
- **Cheaper to build, but a new repo:** a CDP "Prototype" service made from the
  portal, with the Kit app copied in (track B, `hosting.md` c1). About half a
  day hands-on, but it is the new repo and the second exposure that Sam wants to
  avoid.
- **How long it can stay the answer:** for as many research rounds as the
  designers keep working in Kit style. It retires when animals design work
  moves onto the real engine as a set in a shared prototype, which needs the
  platform convergence `platform-parity.md` scopes. That is months away, not
  weeks.

## What I checked (verified)

On the read-only clone of `GB-notification-service` at `f256564` (27 Nov 2026,
"Merge pull request #21 from nmcw-ee/prototype-updates-nov-18"):

- `package.json`: `govuk-prototype-kit` 13.20.2, `govuk-frontend` 6.3.0,
  `@ministryofjustice/frontend` ^9, `moment`. `start` runs
  `govuk-prototype-kit start`. No `engines` field, no Procfile, no Dockerfile.
- `app/routes.js` is 487,649 bytes (15,522 lines). Its last 12 lines mount the
  versions: `mountTesting4Version`, `mountTesting3Version`,
  `mountTestingVersion`, `mountDesignRelease21Version`, `mountEntryVersion`.
- `app/data` is 123 MB, almost all `app/data/generated/postcode-addresses`.
  `app/utils/postcode-address-lookup.js` reads one postcode's file per lookup,
  so it does not load 123 MB into memory. The `.git` folder is 38 MB.
- `app/config.json`: `serviceUrl` is `/index`, not `/`.
- Top-level absolute link roots in `app/views` (`href=` or `action=` starting
  `/`): `/testing` 41, `/intro` 34, `/entry` 34, `/testing4` 29, `/testing3` 29,
  `/design-release-2…` 29 (these are `/design-release-2.1`), `/notification-hub`
  11, then 18 one-off journey roots (`/transporter`, `/what-are-you-importing`,
  `/postcode-lookup` and others). None is `/high-risk-plants`, `/plants-working`,
  `/routing`, `/sample-journey`, `/health`, `/auth`, `/examples`, `/reset`,
  `/call-counts` or `/transporters` (plural).
- GitHub: `defra-design/GB-notification-service` is **private**
  (`gh repo view`). `DEFRA/trade-imports-plants-prototype` is **public**.

On the read-only clone of `trade-imports-plants-prototype` at `2a34ca0`:

- Root routes in `src/server` (non-test): `/`, `/reset`, `/examples`,
  `/transporters`, `/health`, `/auth`, `/favicon.ico`, `/call-counts`, plus each
  set's prefix and the `/public` assets. The only collisions with the Kit are
  `/` and `/public`.
- `src/config/config.js` lines 76-81: `assetPath` defaults to `/public`, env
  `ASSET_PATH`.
- `Dockerfile`: port 3103, production stage copies only `src/` and `.public/`,
  runs `npm ci --omit=dev`, `CMD [ "node", "src" ]`. It is already a `patched`
  file in `overrides.json` (line 130, "default port is 3103"), as is
  `package.json` (line 134).
- `.github/workflows/publish.yml`: builds with `DEFRA/cdp-build-action/build`,
  then `publish-arm64` adds linux/arm64 to **the Docker Hub tags** the build
  published. So the plants prototype image is public on Docker Hub. Anything
  baked into it is public.
- `@hapi/wreck` 18.1.3 and `undici` 8.12.4 are already dependencies, so a
  forwarding route needs no new package.

From the other notes (not re-checked): Heroku deployed automatically from
`main` (95 deployment records, last 27 Nov 15:39); Kit 13.20.2 reads `PORT`,
`PASSWORD`, `PASSWORD_KEYS`, `USE_AUTH`, `USE_HTTPS` (`hosting.md`); sessions
go to files under `.tmp/sessions` (`heroku-now.md`); the plants prototype runs
0.25.0 in dev, test and ext-test with 1 instance, 512 CPU, 1024 MB, and has no
ext-test vanity URL yet (`hosting.md`).

## The tracks

### Track 0: a designer's laptop (today)

`npm ci`, then `npm run dev` in a clone of `GB-notification-service`. Every
version is on `localhost:3000`. The researcher shares the screen in Teams and
hands control to the participant if needed.

- Ready now. Needs nothing from CDP, security or Sam.
- Moderated sessions only. No link to send, no unmoderated tasks.
- No password in dev mode, which is fine on localhost. Never put it behind a
  tunnel (ngrok and the like).
- Not proven here: `npm ci` and running the Kit were refused by the permission
  system in this session (`heroku-now.md`). The designers run it this way
  today, by their own `.claude/launch.json`.

### Track A: the Kit inside the plants prototype service (no new repo)

One container, two processes. Plants' hapi server stays on port 3103 and owns
everything it owns today. The Kit runs on an internal port (say 3110) that only
the container can reach. A prototype-owned hapi route `/{any*}`, which hapi
matches last, forwards everything else to the Kit unchanged.

Why this avoids the URL problem `hosting.md` found: that note's option (a)
mounted the Kit under a path prefix, which breaks its 236 absolute links and
116 absolute redirects. A catch-all at the root needs no prefix and no
rewriting, because the Kit's roots (`/testing3`, `/notification-hub`,
`/index`…) do not collide with plants' roots. Only two do:

- `/`: plants' set chooser keeps it, and gains one card, "Animals prototype
  (GOV.UK Prototype Kit)", linking to `/index`, the Kit's own chooser
  (`serviceUrl` is already `/index`).
- `/public`: both apps serve assets there. Either set `ASSET_PATH=/plants-public`
  in the Dockerfile (already a patched file) and check the webpack public path
  follows it, or keep `/public` and have plants pass a `/public` 404 on to the
  Kit. The second needs no plants config change; pick it if the first touches
  upstream files.

How the Kit code reaches the image: a lock-file vendoring step, in the shape
`git-multi-upstream.md` option D and `spike-multi-upstream.md` describe, scoped
to one folder:

- `kit/animals/` holds a snapshot of `GB-notification-service` `main` (app,
  package.json, lockfile, scripts; not `journey-demo/`, the PNGs or `.github/`).
- `kit/animals.lock.json` records the source repo and SHA.
- `npm run kit:sync` copies a new SHA over the folder and writes the lock. A
  person runs it before each research round or when designers ask, and raises
  the result as one pull request. Designers keep working exactly as today in
  `defra-design`, with no change to their forks, PRs or self-merges.
- `overrides.json` marks `kit/**` as `ours`, so the weekly plants sync never
  touches it.

How it runs:

- Dockerfile production stage: copy `kit/animals/`, run
  `npm ci --omit=dev` there, run the Kit's build at image build time, `chown`
  the folder to `node` so `.tmp/sessions` is writable.
- Start: a small prototype-owned entry starts the Kit (`govuk-prototype-kit
  serve`, `PORT=3110`, `USE_AUTH=false`, `USE_HTTPS=false`,
  `NODE_ENV=production`) and then `node src`. If the Kit dies, it restarts it;
  plants keeps serving.
- Password: one gate, the plants prototype's `PROTOTYPE_PASSWORD`
  (`src/server/prototype-password`, HMAC cookie, constant-time compare). It must
  run before the catch-all route; check the plugin covers every route, not only
  set routes. The Kit's own weaker gate is off because the Kit is not reachable
  from outside the container.
- The catch-all forwards method, headers and the raw payload stream
  (`payload: { output: 'stream', parse: false }`), with crumb (CSRF) off for that
  route only. It sets `X-Forwarded-*` so the Kit's redirects stay relative.
- Tests: vitest, ESLint, Prettier, stylelint, Sonar and depcruise exclude
  `kit/**`. One new FIT check opens `/index`, `/testing3` and `/testing4` and
  posts one form, so a broken sync is caught on the pull request.

Effort (judgement, not measured): 2 to 3 working days, most of it the Dockerfile,
the start-up supervisor, the forwarding route and the asset collision, then one
merge and one CDP deploy. No CDP portal work. No new repo. The vanity URL request
is the one the plants prototype needs anyway.

### Track B: a CDP Prototype service (new repo, cheapest build)

`hosting.md` c1, unchanged: create a CDP Prototype from the portal (around 10
minutes, per CDP's docs), copy the Kit app over the template, keep the
template's Dockerfile and workflows, set the `PASSWORD` secret, deploy, request
the vanity URL. About half a day hands-on.

It is the simpler, more isolated runtime: a Kit crash cannot touch plants, and
nothing in the plants sync, gates or tests has to learn about the Kit. Its costs
are the ones Sam named: a new `DEFRA/` repo, a second service to own, a second
vanity URL request, and a decision on how designers' commits reach it (they
work in `defra-design` from forks; CDP builds only from its own repo).

### Which one

Track 0 now, whatever else is chosen. Then track A if "no new repo" holds.
If Sam would accept a repo that CDP's portal creates for him in ten minutes,
track B is less code and less coupling, and I would take it. Both tracks put
the same Kit code behind a Defra-owned password on CDP ext-test.

## Fidelity to Heroku

Heroku deployed `main` of this same repo. Re-hosting a snapshot of `main` gives
the same pages, code and data, so every version Heroku showed is shown:

| Version | Index label | Shown | Notes |
|---|---|---|---|
| `/index` | the version chooser | yes | the Kit's own index cards and tags |
| `/testing3` | Round 2 live animals, Testing | yes | templates, address book, amend, copy |
| `/testing4` | Round 1 germinals, Testing | yes | |
| `/entry` | sign-in to dashboard, new 27 Nov | yes | including the placeholder fish and plants dashboards |
| `/design-release-2.1` | Design release 2 | yes | |
| `/`, `/testing`, `/intro/…` | DR1, Round 1 live animals, concepts | yes | `/` the Kit's root sits behind plants' chooser in track A; reach DR1 from `/index` |
| postcode lookup | | yes | the 123 MB of shard files ship with the code |

What it does not show:

- Anything after the snapshot until someone runs the sync (track A) or the mirror
  (track B). Heroku updated within a minute of every merge. Track A could match
  that later with a scheduled sync, but a pull request per sync is safer before
  research.
- The Kit's in-browser `manage-prototype` pages, which are development only,
  as on Heroku.
- Heroku's exact URL and password. Participants get a new link and password.
- Nothing of the real animals-frontend journey. That is a different option.

Not verified: that `/` (DR1) reached from `/index` behaves when `/` itself
belongs to plants' chooser. Any DR1 link to `href="/"` would land on the plants
chooser. Check before research if DR1 is used.

## How long it can stay the answer

As long as designers work in Kit style, which the last six weeks show they do
(76 commits since 24 Sep, three designers, `/entry` added on 27 Nov). It stops
being the answer when:

- security says the Kit (13.20.2, one shared password) cannot face users. In
  track A the Kit's gate is off and plants' stronger gate is in front, which
  answers most of that.
- the animals design work moves to the real engine as a set in a shared
  prototype, after the platform convergence in `platform-parity.md`. At that
  point the Kit retires and `kit/` is deleted in one pull request.
- the Kit falls behind GOV.UK Frontend. Moving to Kit 14.0.3 (CDP template's
  version) is a separate change after research, not before.

## Long-term cost

- Track A: one more folder the prototype carries (about 125 MB with the postcode
  shards, 38 MB of history not copied), a sync to run by hand before each round,
  two processes in a 1024 MB container, and a Docker image that roughly doubles in
  size. The plants weekly sync is unaffected once `kit/**` is `ours`. Owners:
  whoever owns the prototype repo already.
- Track B: one more CDP service, repo, Dependabot stream and set of secrets, and
  a mirror from `defra-design`. Owners: Sam plus the designers.
- Either way, two kinds of animals prototype exist (the Kit, and in future a set
  on the real engine) until the Kit retires. That gap exists today; rehosting
  does not widen it.

## Risks

- **The animals designs become public.** The Kit repo is private today. Track A
  puts the code in a public repo and in a public Docker Hub image (the prototype's
  `publish-arm64` job). Track B's CDP-made repo is likely public too. That includes
  123 MB of Companies House registered-office addresses, some of them home
  addresses of sole traders. Sam, or the data protection lead, decides this
  before any copy. Fetching the Kit at image build time does not help, because
  the image itself is public.
- **One container, two apps (track A).** A Kit memory spike or crash-loop can
  take plants research down with it. The supervisor restarts the Kit, but CDP's
  health check only sees plants. Watch memory on the first deploy (1024 MB).
- **The password must cover the catch-all.** If `prototype-password` is wired to
  set routes only, the Kit would be open. Test anonymous `/index` returns the
  password page before any link goes out. Confirm `PROTOTYPE_PASSWORD` is set in
  ext-test at all (`hosting.md` could not).
- **Gates on the prototype.** The prototype's pre-commit, CI and Sonar would scan
  15,522 lines of Kit routes unless `kit/**` is excluded everywhere. Missing one
  turns every pull request red.
- **Nothing was booted.** The forwarding route, the asset collision fix, the Kit
  under `NODE_ENV=production` with `USE_AUTH=false` and `USE_HTTPS=false`, and the
  start-up supervisor are designed from reading code, not run. A half-day canary
  on a scratch copy comes first (rule 7).
- **Why Heroku went is unknown.** If the reason is the Kit itself (its session
  secret, shared password or committed data), not the platform, rehosting does
  not fix it. Ask before building.
- **A snapshot drifts.** Designers will keep merging. Someone has to run the sync
  the day before each session, and research could see a version a day old.
- **The vanity URL wait.** Until #cdp-support adds the ext-test address, external
  participants cannot reach it. Track 0 covers that gap.

## Steps (track A, the no-new-repo route)

1. Today: confirm with the designers which versions and dates the booked
   sessions use, and have one designer rehearse track 0 on their laptop.
2. Ask the questions only people can answer: why Heroku was pulled; whether
   making the Kit code and postcode data public is acceptable; whether
   `PROTOTYPE_PASSWORD` is set in ext-test. Request the plants prototype's
   ext-test vanity URL from #cdp-support now, since both tracks need it.
3. Canary on a scratch copy of the prototype: copy the Kit into `kit/animals/`,
   start it on 3110, add the catch-all and the `/public` fallback, and walk
   `/index`, `/testing3`, `/testing4` and `/entry` through the plants password
   gate under `npm start` (production mode). Half a day.
4. On a `feat/EUDPA-N-animals-kit-host` branch in the prototype: add `kit/`,
   `kit/animals.lock.json`, `npm run kit:sync`, the start-up supervisor, the
   forwarding route, the chooser card, the Dockerfile stage, the `ours` entry and
   the gate exclusions, plus one FIT check.
5. Merge on Sam's go, let CDP deploy to dev, then check: anonymous `/index`
   gets the password page; each version's start page opens; a postcode lookup
   returns addresses; `/high-risk-plants` still works.
6. Deploy to ext-test. Send the link and password separately, and rotate the
   password after the round.
7. Before each later session, run `npm run kit:sync` and merge it.
8. After research: decide between keeping track A, moving to track B, or
   starting the shared-prototype convergence. Upgrade the Kit to 14.0.3 then.

## Open questions

- Which versions and dates does the booked research use?
- Why was Heroku pulled: the platform or account, or the prototype itself?
- May the Kit code and postcode data become public (repo and Docker Hub)?
- Is `PROTOTYPE_PASSWORD` set on the plants prototype in ext-test?
- Would Sam accept a CDP-portal-made repo (track B) if it saves two days?
