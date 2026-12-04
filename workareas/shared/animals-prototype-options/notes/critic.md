# Completeness critic: animals prototype options

Written 1 December 2026. The brief asked for a critique of `../report.md`, fixed in place, with a
"Critic's notes" section at the end. **`report.md` did not exist when this ran** (`find` on the
workarea lists only `notes/`). So nothing was fixed in place. This note holds the critique of the
twelve notes the report will be built from, written so the report's author can apply it. An attempt
to correct factual slips in the other notes in place was refused by the permission system, so the
corrections are listed below instead.

Sources re-checked for this note: the scratchpad clones of `GB-notification-service` (`f256564`),
`trade-imports-plants-prototype` (`2a34ca0`) and `trade-imports-animals-frontend` (`c4f43d44`).
**Verified** means I ran the command shown; **inferred** is marked.

## 1. Factual slips in the notes (fix before they reach the report)

| Where | Says | Should say | Evidence |
|---|---|---|---|
| `option-one-prototype-multi-upstream.md:20`, `option-separate-animals-prototype.md:44` | the live-animals set "needs 28 missing exports" | it needs **36 names across 17 modules** the plants platform does not export, and plants needs 34 names animals lacks | `spike-animals-in-proto.md` attempt A. "28" is `git-multi-upstream.md:134`'s "about 28 differing modules", misquoted |
| `spike-animals-in-proto.md:213` | "real animals journey 838/838 FIT" | 828/828 FIT plus 10/10 smoke | same note, verdict table |
| `hosting.md:238` | "the Kit keeps session data in memory" | a file store under `.tmp/sessions`, 4 hours, one instance, wiped on redeploy | `heroku-now.md` §5, Kit `lib/session.js` 124-155 |
| `option-one-prototype-multi-upstream.md:179` | "Whether `/testing3` or `/testing4` use the lookup at all is open" | **They do.** Trimming the postcode data is a P1 fidelity cut, not a free saving | Verified: 10 views each in `testing3/`, `testing4/` and `entry/` include the postcode-bearing partials (`consignment-uk-add-address-fields`, `consignment-uk-manual-address-fields`, `consignment-manual-address-fields`); `routes.js:44-49` requires `postcode-lookup-addresses.js`, which reads `data/generated/postcode-addresses/<outward>.json` and returns `[]` on a missing file |
| `option-tactical-animals-set.md:25` | "The designers' workflow does not change" | Their commit workflow does not change; their **preview does**. Heroku redeployed within a minute of every push to `main` (95 deploy records). Under any rehost except a Kit-native one with a designer-owned pipeline, what participants see lags until a developer runs a sync and merges | `heroku-now.md` §5; `option-rehost-the-kit.md` "What it does not show" |
| `option-tactical-animals-set.md:192` | mitigate public exposure by pulling the Kit "at image build time from the private repo with a token" | That does not help: the prototype image is published to **public Docker Hub** | Verified: `publish.yml:50-56`, `publish-arm64` "Adds linux/arm64 to the Docker Hub tags"; `option-rehost-the-kit.md` reaches the same conclusion |
| `option-separate-animals-prototype.md:306` | vanity URL: "The plants prototype still has none after 2 months" (implies a slow queue) | No note, nor `plants-prototype/HANDOVER.md`, `PLAN.md` or `docs/repos/trade-imports-plants-prototype.md`, records that one was ever **asked for**. The wait is unknown, not long | Verified: `grep -iE "vanity|cdp-support"` over those three files finds nothing |
| `option-tactical-animals-set.md` and `hosting.md` | file name of the lookup | there are two helpers: `postcode-lookup-addresses.js` (address forms, P1) and `postcode-address-lookup.js` (the `/postcode-lookup` spike page, `routes.js:15325`). Both read the same shards | `ls app/utils` |

## 2. Claims with no note or spike behind them

- **"Half a day" for c1 / track B** (`hosting.md`, `option-separate`). Nobody copied the Kit over
  `cdp-node-prototype-template` (Kit 14.0.3, govuk-frontend 6.6.0) and booted it. Keeping 13.20.2
  inside a 14.x template's Dockerfile is inferred to work from `lib/config.js` env names only.
- **"2 to 3 days" for track A / lane 1 / option-one phase 1.** Nothing was booted: the Kit was never
  `npm ci`'d or started (refused in `heroku-now.md` §6), the proxy was never written, Kit 13.20.2 on
  Node 26.13.1 is untested, and memory for two processes in 1,024 MB is a guess (150-250 MB). The
  estimate carries the most risk of any number in the notes and is the one the "no new repo" choice
  rests on.
- **"Portal create in about 10 minutes"** is CDP's documentation, not a timing. Whether Sam's
  portal role may create a service under the trade-imports team without a request is unchecked.
- **"Heroku was pulled for an account or platform issue, not code"** is inferred in every note. The
  rehost recommendation depends on it (`option-rehost-the-kit.md` says so). No note found the reason.
- **Health check on a Kit-type service** (`hosting.md`): "CDP evidently accepts" a redirect from
  `/health` because other teams run the template. Inferred.

## 3. Options or hybrids not considered

1. **Restore Heroku under a Defra-owned account.** Heroku deployed from a GitHub integration owned
   by one person (`matthewsolle`, `heroku-now.md` §5). If the security issue is the account (a
   personal account, an OAuth grant, a leaked token) rather than Heroku itself, a Defra team account
   with the same app is the zero-change option and keeps push-to-deploy. No note asks whether that is
   on the table. It is likely ruled out, but the person who pulled Heroku should rule it out, not us.
2. **Track B without the public exposure.** Every note treats a CDP-made repo as "likely public".
   Two variants were not costed: ask CDP for a private `DEFRA/` repo up front, or keep the
   CDP-made repo public but have it hold only the Dockerfile and a build step, while the content
   stays in `defra-design`. The second fails for the same Docker Hub reason as above: the plants
   prototype's `publish.yml:50` comment says `publish-arm64` adds arm64 to "the Docker Hub tags the
   build job has just published", and that build job is `DEFRA/cdp-build-action/build@main`, the
   same action the CDP Prototype template uses (`hosting.md`). So **inferred: a track-B image is on
   public Docker Hub too**, and a private repo alone does not keep the designs private. Tracks A and
   B are equally exposed on this point; only "ask CDP whether Prototype-type images can be kept off
   Docker Hub" could change that. Not checked.
3. **Designer-owned deploy in track B.** Give the three designers write access to the CDP-made repo
   (or a mirror Action) and track B keeps Heroku's push-to-preview habit. Track A cannot: its sync
   runs through a DEFRA developer and a reviewed PR. For a team that commits several times a week
   and self-merges in seconds, this is the larger day-to-day difference between A and B, and no note
   weighs it.
4. **A Defra-laptop screen share of the CDP dev URL** (`cdp-int`, Defra network only) is mentioned
   once in `option-one` §7. It is a real middle step: hosted, passworded, no vanity URL needed, for
   moderated sessions where the researcher drives. It should sit between "laptop" and "ext-test" in
   the report's fallback ladder.

## 4. Risks the notes under-weight or miss

- **The research date.** No note knows it. `heroku-now.md` infers sessions ran the week of 9 Nov and
  that Round 2 and Germinals research is "current or next". Every recommendation's "days to
  research-ready" is meaningless without the date. The report should lead with: if a session is
  within 3 working days, only track 0 (laptop screen share) is safe; within a week, track B (if a new
  repo is accepted) or track A (if not), each with track 0 as the fallback.
- **Welsh.** Verified: the Kit has no Welsh UI. `grep -rliE "cymraeg|welsh" app` hits only
  `app/data/generated` and `app/assets/data` (commodity and address data), no views or routes. The
  real animals-frontend has `copy.cy.js` files and the plants prototype has Welsh word tooling
  (`proto-mechanics.md` §4.6). So **no Kit-based option can support a Welsh-language research
  session**, and the only Welsh-capable path is the real live-animals journey (lane 2 / stage 1),
  which shows the live service, not the research designs. If any booked participant needs Welsh,
  that has to be asked now.
- **Copy and words testing.** The plants prototype's research-mode, words and walkthrough tooling
  (`scripts/designer/`, 193 files) does not apply to Kit pages under any option. Designers testing
  copy on animals keep editing Kit Nunjucks by hand, as today.
- **The password gate leaves `/public/*` open.** Verified: `prototype-password/index.js:25-30`
  `isOpenPath` lets `${assetPath}/` through with no password. In track A / lane 1 / option-one the
  Kit's assets fall through `/public`, so they are reachable without the password. What is there
  today is CSS, JS, images and `app/assets/data/common-names-live.json` (811 KB of commodity common
  names): low sensitivity, but it is design content outside the gate, and any file a designer later
  drops in `app/assets` joins it. The canary should check it.
- **Kit dependency audit in the prototype.** A second lockfile (`kits/animals` / `apps/animals-kit`)
  is either scanned by the nightly audit and Dependabot, turning the prototype's Security audit red
  on Kit 13.20.2's tree, or excluded and unpatched in a public image. The notes mention the lockfile
  but not the audit gate.
- **Who maintains it.** Track A puts the Kit inside a repo whose owner is Sam, whose sync is run by
  a developer, whose PRs pass the workspace gates. That makes Sam the bottleneck for every research
  round's content, which `option-one` §10.3 notes but the tactical and rehost notes do not cost.
  Track B's owners are "Sam plus the designers"; neither note says who answers a CDP alert or a
  Dependabot PR on a Kit service.
- **Designers moving from Prototype Kit habits.** The user says the plants prototype is not used in
  anger by designers. Three designers commit to the Kit several times a week, two of them with
  Claude Code. Every option that keeps them in the Kit keeps adoption; every option that moves them
  onto the platform (lane 2, stage 1, phase 2) repeats the plants experience unless the designers
  ask for it. `option-separate` gates stage 1 on adoption; the multi-upstream and tactical notes do
  not, and should.
- **CDP onboarding time** is unknown in both directions: the vanity URL (never requested for plants),
  the portal create (documented, not timed), and any memory bump in `cdp-app-config` for track A,
  which only a person can make (CLAUDE.md rule 3).
- **Redeploys during research wipe sessions** under every hosted option (file store, one instance).
  Only `option-one` §8 says "avoid merging during a session". Under track A a plants-side merge also
  redeploys the Kit, so a plants change can end an animals research session. That coupling is new.

## 5. Where the recommendations do not follow from the evidence

- **"Track A because no new repo"** weighs Sam's stated preference against a 2-to-3-day unbooted
  build. The evidence (`hosting.md`, `option-rehost-the-kit.md` "Which one") says track B is less
  code, less coupling and isolated from plants (both are equally public on Docker Hub, see §3.2). The user said he
  "ideally" wants no new repo because of exposure work and time pressure; a portal-made repo is the
  shorter path on time. The report should put that trade to Sam as a question, not decide it.
- **Multi-upstream framing.** `option-one` calls the Kit "a git parent". It is vendored by
  `git archive`, not merged, so the prototype does not pull from multiple git parents in the git
  sense. The honest answer to "can one repo pull from multiple git parents" is the one
  `git-multi-upstream.md` gives: yes as separate folders (subtree or vendoring, verified clean), no
  as one merged tree (282 add/add conflicts, verified), and the runtime, not git, is the cost.
- **Lane 2 / phase 2 "1 to 2 weeks"** puts the real live-animals journey in the prototype, but no
  note shows a designer wants it. It answers "one prototype repo", not the research.

## 6. Open questions only people can answer

1. When are the booked sessions, which versions, moderated or unmoderated, and any Welsh?
2. Why was Heroku taken offline, by whom, and is a Defra-owned Heroku account out?
3. May the `defra-design` Kit content (and Companies House postcode data) be public, in a repo or a
   Docker Hub image?
4. Would Sam accept a portal-made repo (track B) if it is the faster and less exposed path?
5. Is `PROTOTYPE_PASSWORD` set on the plants prototype in ext-test? (Only the start-up log says.)
6. Do the three designers have, or can they get, DEFRA org write access?
