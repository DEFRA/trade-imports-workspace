# Option: a separate animals prototype repo

`DEFRA/trade-imports-animals-prototype`, a new repo and a new CDP service, built
on the plants prototype's pattern with `trade-imports-animals-frontend` as its one
`upstream`.

Written 1 December 2026. Read-only clones used: plants prototype `2a34ca0`,
animals-frontend `c4f43d44`, GB-notification-service `f256564`. Nothing was
created, pushed or deployed.

## Verdict

This is the option Sam wants to avoid, but most of the effort sits somewhere other than
where he expects it.

- **Making the repo is quick.** The CDP portal makes the repo and its CDP
  config in about 10 minutes. The plants prototype was made that way: the
  `cdp-gh-bot` initial commit `9c73759` and the CDP config `af223d24` came 14
  seconds apart on 21 September. Getting a public address is a #cdp-support
  request. That request is still outstanding for the plants prototype too, so
  one request can cover both.
- **The slow part is the content.** A plants-pattern prototype of the real
  live-animals journey shows none of the Heroku versions that research is booked
  against (`/testing3`, `/testing4`, `/entry`). No git upstream can track those
  versions, because they exist only in the Kit app.

So the best case for this option uses the new repo in **two stages, under one
name**:

1. **Stage 0, for the booked research.** Create the repo from CDP's
   *Prototype* type and put the GB-notification-service Kit app in it as it
   stands (hosting.md option c1). This shows every Heroku version. It is
   research-ready in about 1 to 2 working days, plus the wait for the vanity
   URL.
2. **Stage 1, after research, once the designers agree to move.** Bring in
   `trade-imports-animals-frontend` as the single `upstream`, and port across
   the parts of the plants prototype layer that suit any journey. It
   inherits none of the multi-upstream problems: one parent, a whole-tree
   merge that its own history keeps clean, and no platform convergence needed.

What this option has over the others: **it needs no shared platform.**
Every multi-journey option is blocked on the drift between the plants and
animals platforms: 354 files differ and the gap is growing
(git-multi-upstream.md), and the set needs 28 missing exports
(spike-multi-upstream.md). A separate repo runs animals on animals' own
platform, so that problem does not arise.

What it costs: two prototype repos, two CDP services, and a second copy of the
prototype layer (about 66k lines, measured below), which will drift from the
plants copy unless that layer is made into a package.

## How it works

### Stage 0: the Kit app on a CDP Prototype service (for the booked research)

These are the same steps as hosting.md c1, with the repo named for the long
term:

1. Sam makes a CDP **Prototype** service, `trade-imports-animals-prototype`, in
   the portal. The ext-test address
   `trade-imports-animals-prototype.ext-test.cdp.defra.gov.uk` is 57
   characters, under CDP's limit of 63.
2. Copy `app/`, `package.json`, `package-lock.json` and `scripts/` from
   GB-notification-service `f256564` over the template. Keep the template's
   `Dockerfile` (`USE_HTTPS=false`, `NODE_ENV=production`), its workflows and
   its `.dockerignore`. Keep Kit 13.20.2: its `lib/config.js` reads `PORT`,
   `PASSWORD`, `PASSWORD_KEYS`, `USE_AUTH` and `USE_HTTPS` (hosting.md, from
   the v13.20.2 tag).
3. Add the `PASSWORD` secret in dev and ext-test, deploy one instance, and ask
   #cdp-support for the vanity URLs of both prototypes in one request.
4. Walk `/`, `/design-release-2.1`, `/entry`, `/testing3`, `/testing4` and a
   postcode lookup against the deployed URL.

Every version ships in one deploy, as it did on Heroku, because the versions
are view folders mounted by `app/lib/version-mount.js`.

### Stage 1: the plants pattern with animals-frontend as upstream

This follows the way the plants prototype was born. Its PR #1 (`f06e8be`, 21
September) merged plants-frontend's history into the CDP-made repo: 692 files,
+83,472 lines. Its PR #12 (`8dfb2c0`, 23 September) then added the
multi-set chooser.

Stage 1 makes the same moves against animals:

1. On a branch, `git merge --allow-unrelated-histories animals/main` (`c4f43d44`).
   The Kit app moves under `kit/`, where `npm --prefix kit run dev` still runs
   it locally, so nothing the designers have built is lost.
2. Copy across the part of the plants prototype layer that suits any journey.
   Its size, measured on `2a34ca0`:

   | Folder | Files | Lines | Journey-specific? |
   |---|---|---|---|
   | `src/prototype-defaults.js` | 1 | 30 | names plants (3 refs) |
   | `src/server/prototype-password/` + app shim | 7 | 886 | no |
   | `src/server/prototype-sets/` | 7 | 809 | imports the plants design releases |
   | `src/server/sets-index/` + app shim | 9 | 923 | no |
   | `scripts/sync-upstream/` | 11 | 1,490 | 3 constants (`git.js:9-12`) |
   | `src/server/prototype-seed/` | 26 | 3,811 | plants scenarios and seeders |
   | `src/server/prototype-checks/`, `-data/`, `-support/` | 45 | 5,459 | partly |
   | `scripts/new-set/`, `scripts/release-assets/` | 33 | 2,380 | partly |
   | `scripts/designer/` (release, hand-off, research, words, walkthroughs) | 193 | 36,877 | 34 files name plants; hand-off targets plants-frontend |
   | `scripts/reports/`, `fit/walkthroughs/` | 34 | 7,509 | partly |
   | `docs/designers/` | 28 | 5,307 | written for plants |
   | `.github/workflows/` | 5 | 1,104 | the boot check curls `/high-risk-plants` (17 refs) |

   57 of these files (tests excluded) name `high-risk-plants`, plants-frontend
   or plants-backend (`git grep -c`).

3. **The smallest layer that makes a hosted animals prototype** is the
   password gate, the chooser, the defaults and the mode patch. It ports
   cheaply, because it touches very little of the platform:
   - The imports of `prototype-password`, `prototype-sets` and `sets-index`
     need `set-context.js` (`setIdForPath`, `withSetContext`,
     `currentSetBase`, `mountedSetIds`), `get-safe-redirect.js`, the logger,
     the config and `engine/persistence/records.js`. All of these exist in
     animals at those paths (verified with `git grep` on `c4f43d44`).
   - The one name it needs that animals lacks is `kit.js` `serverWideBase`,
     with 2 uses.
   - The mode patch (`isStubMode` honoured in production, plus an
     `isStubDataMode` split) has 12 call sites in animals
     (animals-standalone.md). A one-line change to `mode.js` covers all of
     them.
   - Config patches follow `overrides.json`: a dead INS URL, the auth cookie
     name, and the port. animals-frontend defaults to port 3000, so by the
     twin-plus-100 rule the prototype would use 3100.
4. Change the three sync constants to animals-frontend and
   `trade-imports-animals-prototype`. Write a new `overrides.json`: the same
   `deleted` list, `ours` for the prototype layer, and `patched` for the files
   above.
5. Seed scenarios for live-animals. There are none today:
   `flow/fixtures/happy-path.json` has 120 lines, and
   `scenarios/default.js:113-130` falls back to the happy-path fixtures, which
   is inferred, not run. Add file-backed saving if research needs data to
   survive a restart.
6. Make the designer tooling general one piece at a time: research mode and
   words first, hand-off last. Hand-off is about 1,000 lines in
   `handoff/build.js` and `brief.js`, which compare against plants-frontend.
7. Cut over: the CDP service starts serving the hapi app instead of the Kit.
   Do this only once the designers have a design release they will work in,
   not before.

Proven by the spikes:

- animals-frontend `c4f43d44` runs standalone in stub mode and passes its own
  suites against itself: smoke 10/10, FIT 828/828 (animals-standalone.md).
- It fails only under `NODE_ENV=production`, because of the `isProduction`
  guard in `mode.js`.
- The vendoring spike showed that the one-line `mode.js` patch makes the
  production boot work.

Not yet tried:

- the prototype layer running on the animals platform
- Stage 0's deploy

## Days to research-ready

- **Stage 0: 1 to 2 working days**, if the booked research uses the Heroku
  versions.
  - About half a day of hands-on work (hosting.md c1).
  - The portal create takes about 10 minutes. Sam has to do it, because AI
    does not write to CDP.
  - The first deploy plus walk-through checks take about half a day.
  - The vanity URL is the one unknown. Until it arrives, the `cdp-int`
    address works on the Defra network only.
  - If participants are outside Defra and the vanity URL is late, fall back
    to c2 (a laptop over a screen share).
- **Stage 1 to a research-grade live-animals prototype: about 5 to 8 working
  days.** This is an estimate, by analogy with plants: 8 days from repo to
  ext-test (21 to 29 September), where most of the time went on building the
  stub-only runtime and the password.
  - About 1 day: the merge, the minimal layer and the mode and config
    patches. These are small and already proven in the spikes.
  - 1 to 2 days: CI, the boot check and the Dockerfile port.
  - 2 to 3 days: seed scenarios.
  - About 1 day: the deploy.
  - Reused code makes it shorter than plants. Seeding animals, which plants
    got free from its fixtures, makes it longer.
  - **None of this shows the Heroku versions.**
- **Stage 1 with the designer tooling made general: a further 2 to 3 weeks**
  (judgement). This covers release, research mode, words, walkthroughs, the
  service map and, last, hand-off to animals-frontend.
- **Porting the Heroku versions onto the real engine as design releases: weeks
  per version** (hosting.md option a; each research version is about 40 pages,
  per heroku-now.md). Not for this research round.

## Fidelity to Heroku

Stage 0 is the same code as Heroku, minus the platform:

| Heroku version | Stage 0 (Kit on CDP) | Stage 1 (plants pattern) |
|---|---|---|
| `/index` chooser | yes, unchanged | no; its own set chooser instead |
| `/testing3`, Round 2 Live animals (P1) | yes | no; live-animals is the real service, not this design |
| `/testing4`, Round 1 Germinals (P1) | yes | no; germinals are not in animals-frontend's live-animals set |
| `/entry`, sign-in to dashboard (P2) | yes | no; the stub sign-in and the dashboard differ |
| `/design-release-2.1` (P2) | yes | no, unless ported as a design release |
| `/`, Design release 1; `/testing`; `/intro` (P3) | yes | no |
| Postcode lookup | yes, if the 123 MB of JSON is in the image (not checked against image size limits) | stub address book (13 records) |
| Participant data across a redeploy | lost (memory sessions, one instance) | lost unless file saving is built |

Stage 0 runs the code exactly as it is at `f256564`. That depends on new work
reaching the DEFRA repo, by a designer PR or a mirror, before each session.

Stage 1 shows the real live-animals journey at `c4f43d44`: FIT covers origin,
commodities, documents and scans, addresses, transporters, declaration, amend,
cancel and delete. How closely it matches DR2.1 or `/testing3` was not
measured.

## Long-term cost

**Running costs:**

- One more CDP service: 1 instance, 0.5 CPU, 1 GB. It joins `repos.json` and
  therefore the nightly jobs.
- Under the nightly merge policy it is a repo that deploys on merge, so its
  merges queue with the others. It has no e2e run in `e2e-tests-cdp.md`, so it
  skips the 20-minute wait, as the plants prototype does.
- One more Dependabot config and one more set of secrets: `PASSWORD` or
  `PROTOTYPE_PASSWORD`, and `SESSION_COOKIE_PASSWORD`.

**The weekly sync: cheap, because there is one upstream.**

- It is a whole-tree merge of animals-frontend into its own descendant, as the
  plants prototype does with plants-frontend today.
- The one trap, from the start: turn off squash merges on the new repo. The
  plants prototype's sync PR #35 (`2a34ca0`) was squash-merged, which left the
  merge base at 7 October and gives 66 conflicting files on the next sync
  (git-multi-upstream.md).

**The duplicated prototype layer: the real long-term cost.**

- About 66k lines (the table above) forked between two prototype repos, each
  patched against a different platform.
- Every improvement to the designer tooling is then made twice, or drifts:
  the same disease as the platform drift, one level up.
- Mitigation: move the layer that suits any journey (password, chooser,
  sync-upstream, seed framework, scripts/designer) into a package both
  prototypes install. That is about 1 to 2 weeks (judgement). Its one
  platform-coupled seam is the `set-context` and `kit.js` imports.

**Workspace and tooling:**

- `repos.json` gets a second prototype entry (`dockerStack: null`).
- `tim prototype setup` (`setup.js:12` names the repo) and the `prototype`
  skill (697 lines mention plants) learn about a second prototype.
- `CLAUDE.local.md` routing has to say which one.

**What it saves against the one-repo options:**

- No vendored second platform (1,065 files and 10 re-applied patches;
  spike-animals-in-proto.md).
- No N-upstream sync script (2 to 3 days plus 1 to 2 days of workspace work;
  spike-multi-upstream.md).
- No ported platform half for 79% of animals set commits.

**The way out:** when the platforms converge, fold the animals set into one
prototype and archive this repo. Nothing in it blocks that.

## Steps

1. Ask the designers which versions the booked sessions use, and on what dates.
2. Ask what took Heroku offline, which decides whether a public DEFRA repo is
   acceptable.
3. Sam creates the CDP Prototype service `trade-imports-animals-prototype`.
   Ask CDP for the repo to be private, or run a full secret scan of
   GB-notification-service first.
4. Turn off squash merges on the new repo.
5. Stage 0: copy the Kit app from `f256564` over the template, add the
   `PASSWORD` secret in dev and ext-test, deploy one instance, and walk every
   version and the postcode lookup.
6. One #cdp-support request: ext-test vanity URLs for the animals and plants
   prototypes. In the same request, confirm `PROTOTYPE_PASSWORD` is set on the
   plants prototype.
7. Agree how designer work reaches `DEFRA/`, simplest first:
   - give `nmcw-ee`, `MrMister-88` and `theboypayne` DEFRA org write access
   - or a person pushes `defra-design` `main` before each session
   - or a mirror Action in `defra-design`
8. Keep the c2 laptop fallback ready for the first session.
9. After research, Stage 1 on `feat/EUDPA-N-animals-prototype`:
   1. merge animals-frontend, and move the Kit under `kit/`
   2. port the minimal layer: password, chooser, defaults, the mode and
      config patches, sync-upstream constants and `overrides.json`
   3. seed live-animals
   4. CI boot check against `/live-animals`
10. Add the repo to `repos.json`, tim and the `prototype` skill, and make the
    designer tooling general one piece at a time.
11. Cut over the CDP service to the hapi app only when a design release exists
    for the designers to work in.
12. Later: move the prototype layer into a package shared by both prototypes,
    and fold into one prototype once the platforms converge.

## Risks

- **Stage 1 alone misses the research.** It shows the real service, not the
  Heroku designs. Without Stage 0, this option is not research-ready.
- **A public repo.** CDP-made repos look public; the plants prototype is.
  Moving private `defra-design` work and 123 MB of Companies House addresses,
  some of them sole traders' homes, into a public repo may be the very thing
  security objects to.
- **The designers' route into DEFRA.** Three designers work from forks or push
  straight to `defra-design`. DEFRA org access for them is unchecked, and a
  mirror needs a stored token.
- **The vanity URL wait is unknown.** The plants prototype still has none
  after 2 months.
- **The Kit's own weaknesses:**
  - a weak password gate: one shared password, an unsalted SHA-256 cookie,
    no rate limit
  - a predictable session secret
  - memory sessions with a single instance
  - no `/health` route
  These are acceptable only with a long password changed every round.
- **Duplicated prototype layer.** About 66k lines will drift between two
  prototype repos unless they are packaged.
- **Cut-over adoption.** The plants prototype is not used in anger by
  designers. Building the same pattern for animals before the designers
  commit to it may produce a second unused tool. Gate Stage 1's tooling work
  on adoption.
- **Unverified: a Kit-type service later serving a hapi app.** CDP builds the
  repo's own Dockerfile and sets `PORT`, which suggests a Prototype-type
  service can later serve a hapi app. This is inferred. The fallback is a
  second service, created in the portal in about 10 minutes.
- **Unverified: the prototype layer on the animals platform.** Its port was
  checked statically only: its imports resolve except `serverWideBase`. The
  seed and designer tooling use more platform names, and the spike found 34
  that animals lacks in the wider prototype code.
- **Stub upload route at the root.** animals' cdp-uploader stub registers
  `/stub-upload-and-scan` at the root, which the co-residency root-route test
  rejects (spike-animals-in-proto.md).
