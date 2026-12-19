# An animals prototype to replace Heroku: options and recommendation

1 December 2026. Written for the trade-imports tech lead, to share with the team.

Everything here was read from read-only clones of each repo's `main`, or run on throwaway scratch copies. Nothing was pushed, committed or deployed. Where something was not run or checked, it is marked **unverified**.

## 1. The answer in five lines

1. **This week:** run the designers' own Kit app (GB-notification-service at `f256564`) unchanged on CDP, behind a password. There are two ways to host it, and choosing between them is your call (see section 6, question 0). Track A puts it inside the plants prototype container we already host, with a catch-all route and a postcode subset: no new repo, but 2 to 3 days of unbooted work coupled to plants. Track B is a CDP "Prototype" service made in the portal: a new repo, but less code, isolated from plants, and the designers could deploy it themselves. Either starts with a one-day go/stop canary.
2. **Fallback today:** one designer rehearses running the Kit on a laptop over a Teams screen share. If a session is within 3 working days, this is the only safe route.
3. **Before any of that:** find out why Heroku was pulled, which versions the sessions use, and whether the private designs may go into a public DEFRA repo. A "no" to the last question means the fallback becomes the plan.
4. **Can one repo pull from several git parents?** Not as merge parents: 282 conflicts. It can pull each upstream into its own folder at a pinned commit. But an imported animals *set* will not run on the plants platform until the two platforms converge.
5. **Long term:** fix the plants sync (turn off squash merges), do not vendor a second copy of the platform, and put the effort into converging the journey platform upstream, with animals' as the base. Then import sets per journey and retire the Kit.

## 2. What the Heroku prototype has now, and what the research needs

Source: [notes/heroku-now.md](notes/heroku-now.md).

**The app.** `defra-design/GB-notification-service` is a GOV.UK Prototype Kit 13.20.2 app. It is private (verified with `gh`). HEAD is `f256564` (27 November). Since the last analysis (`fcf7d7f`, 24 September) there are 76 more commits. Three designers now commit: nmcw-ee, MrMister-88 and theboypayne. Sam has 16 commits too.

- `routes.js` grew from 13,001 to 15,522 lines. HTML views went from 166 to 346.
- Most work arrives by pull request since 5 November. Every one is merged by its author or a co-designer within a minute, with no review. theboypayne still pushes straight to `main`.
- Heroku deployed every merge automatically. GitHub holds 95 deployment records, the last a success on 27 November at 15:39.
- There is no Procfile, Dockerfile, `/health` route or engines field. The only CI is a Playwright demo run that gates nothing; 4 of its last 8 runs failed.
- The repo holds 122 to 123 MB of Companies House postcode data (3,471 files) behind a postcode lookup. Some registered offices are sole traders' home addresses.

**The versions** (from the mounts at `routes.js` lines 15511 to 15522 and the `/index` cards):

| Path | What it is | Priority for research |
|---|---|---|
| `/index` | The chooser | P1 |
| `/testing3` | Round 2 live animals: templates, address book, amend, copy. Tagged "Testing" | P1 |
| `/testing4` | Round 1 germinals. Tagged "Testing" | P1 |
| `/entry` | Sign-in to dashboard, new on 27 November (`b6783d4`, 68 files) | P2 |
| `/design-release-2.1` | The mainline design release | P2 |
| `/` | Design release 1, frozen | P3 |
| `/testing` | Round 1 live animals, tagged "Tested" | P3 |
| `/intro/...` | 42 static concept pages | P3 |

**What research needs.** The priorities above are **inferred** from the index tags and commit titles (for example theboypayne's `7a85a03`, "Urgent content updates for user testing sessions"). Nobody has confirmed them with the designers. Judge 1 checked that the P1 address steps use the postcode lookup ("enter a postcode and select Find address", `routes.js:4539`). So the lookup matters for research.

**Unverified:** that Heroku is actually offline now, why it was pulled, and what password and Node version it ran with.

## 3. The options compared

Three judges scored each option from 1 to 5: a delivery lead with research booked, a platform engineer who will maintain it for a year, and a designer who used Heroku every day. The table shows their average.

| Option | Ready soon | Fidelity to Heroku | Long term | Designer workflow | Security | Effort (5 = least) | Total (of 30) |
|---|---|---|---|---|---|---|---|
| A. Rehost the Kit (track A: inside the plants prototype) | 4.7 | 5.0 | 2.7 | 3.7 | 2.0 | 4.0 | **22.0** |
| B. Separate animals prototype (new repo and CDP service) | 4.0 | 5.0 | 2.3 | 3.3 | 2.7 | 3.0 | **20.3** |
| C. Tactical animals set in the plants prototype (two lanes) | 3.7 | 3.7 | 3.0 | 3.0 | 2.7 | 3.7 | **19.7** |
| D. One prototype repo, several upstreams | 3.3 | 4.0 | 3.7 | 3.0 | 2.3 | 2.0 | **18.3** |

The scores are close, and they hide the most important point: **the week-one build in options A, C and D is the same thing.** All three run the Kit as a second process inside the plants prototype container. They differ in how traffic is routed to it, what happens to the postcode data, and how much is built around it. The recommendation takes the best part of each.

All security scores are low. That is because every option puts private design work into a public repo, or a new repo that is **probably** public, and nobody yet knows why Heroku was pulled.

### Option A. Rehost the Kit

Note: [notes/option-rehost-the-kit.md](notes/option-rehost-the-kit.md).

- **How it works.** Three tracks. Track 0: a designer runs `npm run dev` on a laptop and screen-shares. Track A: copy the Kit into `kit/animals/` in the plants prototype at a pinned commit, start it on port 3110 inside the same container, and forward every path the prototype does not own to it with a catch-all `/{any*}` route. The prototype's password gate covers both. Track B: a CDP "Prototype" service with the Kit copied over CDP's template.
- **Time to ready.** Track 0: none, if a designer's laptop works (**unverified**: `npm` was refused in this session). Track A: 2 to 3 days (estimate). Track B: about half a day plus the portal create.
- **What it can show.** Every Heroku version. Design release 1 at `/` is behind the prototype's chooser and reached from `/index`.
- **Long-term cost.** About 125 MB in the prototype repo, a larger image, two processes in a 1,024 MB container, `kit/**` excluded from every lint and test gate, and a sync pull request before each round.
- **Risks.** As written it ships the full 123 MB of Companies House data into a public repo and a public Docker Hub image. All three judges marked it down for that. Nothing was booted.

### Option B. Separate animals prototype

Note: [notes/option-separate-animals-prototype.md](notes/option-separate-animals-prototype.md).

- **How it works.** A new `DEFRA/trade-imports-animals-prototype` made in the CDP portal. Stage 0 puts the Kit on CDP's Prototype template for research. Stage 1, later, rebuilds it on animals-frontend in the same way as the plants prototype.
- **Time to ready.** Stage 0: 1 to 2 working days. The portal create takes about 10 minutes (inferred from the plants prototype's bot commits, 14 seconds apart). Stage 1: 5 to 8 days, plus 2 to 3 weeks to generalise the designer tooling (estimates).
- **What it can show.** Stage 0: every Heroku version, and the full postcode lookup if the data is allowed. Stage 1: only the real live-animals journey, none of the Heroku designs.
- **Long-term cost.** One more repo, CDP service, Dependabot stream and set of secrets. Stage 1 forks about 66,000 lines of prototype tooling into a second repo, so tooling drift replaces platform drift.
- **Risks.** It is the route the user wants to avoid. CDP-made repos **probably** are public (one example only). The designers' DEFRA org access is unchecked. The Kit's own password gate is weak.
- **Why it still matters.** All three judges named Stage 0 as the right fallback. It gives the best isolation: its own memory, its own health check, and no way for a Kit crash to take down plants research.

### Option C. Tactical animals set in the plants prototype

Note: [notes/option-tactical-animals-set.md](notes/option-tactical-animals-set.md).

- **How it works.** Lane 1 runs the Kit inside the prototype like option A, but forwards an explicit list of paths instead of a catch-all. It trims the postcode data. Lane 2, after research, vendors animals-frontend's `src/` to host the real live-animals journey, then adds an animals design release.
- **Time to ready.** 2 to 3 days (estimate).
- **What it can show.** The P1 and P2 versions, but not the Kit's `/` (Design release 1).
- **Long-term cost.** Lane 1 is about 200 lines of our code, with a written exit. Lane 2 is 1 to 2 weeks and carries a second copy of the platform.
- **Risks.** The explicit route list is wrong today. See "Where the judges disagreed" below.

### Option D. One prototype repo, several upstreams

Note: [notes/option-one-prototype-multi-upstream.md](notes/option-one-prototype-multi-upstream.md).

- **How it works.** The plants prototype becomes the prototype for every journey. An `upstreams.json` lists each upstream and how it syncs: plants-frontend merged with git as today; whole apps copied into a folder at a pinned commit; sets imported once the platforms converge. Phase 1 is the Kit behind a catch-all route. Phase 2 vendors animals-frontend. Phase 3 imports the animals set onto a converged platform.
- **Time to ready.** About 3 engineering days (estimate). All three judges thought this optimistic, because it builds the manifest, a lock file, a `tim` command and CI checks before research.
- **What it can show.** Every Heroku version, with the postcode lookup limited to a subset.
- **Long-term cost.** The best end state: one service, URL, password, chooser and skill for every journey. But until convergence it is several apps sharing a repo, and phase 2 runs three runtimes.
- **Risks.** Scope creep in the week before research. Phase 2's vendored platform. Convergence that nobody has agreed to fund.

### Where the judges disagreed, and how it is settled

1. **Route list or catch-all (option C).** C claims the research views link only to `/entry`, `/testing3`, `/testing4` and `/public/images`. Judge 3 checked the views and agreed. Judges 1 and 2 found paths the list misses:
   - Judge 1: the client script `upload-documents-virus-check.js` POSTs to the root path `/upload-documents/virus-check/:id` (`routes.js:14216`) from the testing3, testing4 and entry upload pages. It fails silently, so the document tag would stay "in progress".
   - Judge 2: `consignment-address-select.html:206` falls back to `/notification-hub` and `/review-notification`.
   - Judge 3 added that a new `/testing5` would 404 until a developer edits the list.

   **Settled: use a catch-all, matched last, guarded by an extended root-route test.** Judges 1 and 2 found real misses in code Judge 3 did not check, and all three preferred the catch-all anyway.

2. **The postcode data.** A ships all of it, C trims it, D leaves it out. Judge 1 showed the P1 journeys use the lookup, so leaving it out breaks them. Judge 2 objected strongly to shipping it in full. **Settled: ship a subset that covers the postcodes in the research scripts. Ship the full data only with data-protection sign-off.** Judge 2's objection stands; it is not averaged away.

3. **Vendoring the animals platform (C lane 2, D phase 2).** The spike proved it boots (828 of 828 animals tests passed). Judge 2 objected strongly: it is two registries, two configs, 10 patches per sync and 172 failing vendored test files, a second platform to maintain rather than a step towards convergence. Judges 1 and 3 said to hold it until designers commit to it. **Settled: do not do it.** Revisit only if designers need the real live-animals journey before convergence.

4. **Designers lose push-to-deploy.** Judge 3 objected that every hosted option says "designers keep working as today" when they do not. A change shows only after a developer runs a sync, a pull request and a deploy. Sam becomes the bottleneck for three designers. No option solved this. **Settled: accept it for this research round. Make the sync one rehearsed command, run the day before each session. Afterwards, give it a scheduled sync with a read-only token, or move the Kit to its own CDP service with a mirror.**

5. **The Kit's health.** Judges 2 and 3: the prototype's `/health` stays green when the Kit process is dead, so CDP will not restart it. **Settled: the start-up supervisor restarts the Kit, and `/health` reports the Kit's state.** The canary must test a killed Kit.

6. **The reason Heroku was pulled.** All three judges: if the problem was the Kit itself (its predictable session secret, one shared password, committed data) rather than the platform, every rehost fails the same test. **This is not settled. It is the first open question.**

## 4. Can one repo pull from several git parents?

**No, not as git merge parents. Yes, if each upstream lands in its own folder at a pinned commit. But that only gives a working animals journey once the two platforms converge.**

Evidence, all from throwaway copies:

- **Two remotes merged.** `git merge --allow-unrelated-histories animals/main` into the prototype gave **282 add/add conflicts** (1,468 hunks) and 674 clean adds. The conflicts cover services (62), model (32), engine (21), bridge (18), shared (16) and every root config file. Both upstreams own the same platform paths, so one side would lose every platform file every week. ([notes/git-multi-upstream.md](notes/git-multi-upstream.md), [notes/spike-multi-upstream.md](notes/spike-multi-upstream.md))
- **Path-scoped import at a pinned commit.** A manifest with plants as `merge` and animals as `import` (the set, its routes and 38 animals-only platform files), merged three ways with `git merge-file`. Run 1 gave 538 clean adds. Run 2, after designer edits and 3 animals commits, gave one localised conflict on the exact overlapping line and kept everything else. A third run was a no-op. It does not depend on history, so squash merges cannot break it. ([notes/spike-multi-upstream.md](notes/spike-multi-upstream.md))
- **But the imported set does not work.** 40 of the 57 platform modules the set imports differ from the prototype's. 36 named imports are missing across 17 modules, for example `kit.readDateAnswer` and `render-macro.renderMacro`. 79% of animals commits that change the set also change the platform, so a set-only import usually takes half a change. ([notes/spike-multi-upstream.md](notes/spike-multi-upstream.md); this part is a static check, not booted)
- **Copying platform files in does not fix it.** Spike attempt A copied 39 missing files. The boot then failed at module link: `bridge/applicability.js` has no export `appliesForGateValue`. Each side uses about 35 names the other lacks. ([notes/spike-animals-in-proto.md](notes/spike-animals-in-proto.md), booted)
- **A whole app in its own folder works.** `git subtree add --prefix=apps/animals` added 1,151 files with no conflicts, and a month of later animals changes merged cleanly. Spike attempt B vendored animals-frontend's whole `src/` into the prototype. With 10 small patches it booted in one process beside plants. Animals' own tests passed 828 of 828, and plants' passed 382 of 382. ([notes/git-multi-upstream.md](notes/git-multi-upstream.md), [notes/spike-animals-in-proto.md](notes/spike-animals-in-proto.md), booted)
- **The gap is growing.** Files that differ outside the sets went from 236 (7 October) to 278 (1 November) to 354 today. Both platforms take 5 to 7 commits a week, and 21 commit subjects are word for word the same in both repos, so work is already ported by hand and still drifts. ([notes/platform-parity.md](notes/platform-parity.md), [notes/git-multi-upstream.md](notes/git-multi-upstream.md))
- **The Kit is the easy upstream.** It shares no code with either platform, so a pinned copy in its own folder never conflicts, as long as nobody edits the copy in the prototype.

**A problem already here.** Sync pull request #35 (`2a34ca0`) was squash-merged, so the prototype's merge base with plants-frontend is stuck at `2466185` (7 October). The 30 November sync branch reports conflicts in 66 files. The repo still allows squash merges (verified with `gh api`). This needs fixing whatever is chosen.

## 5. The recommended plan

Owners are left blank for the team to fill in. Days are rough estimates; nothing in steps 3 to 6 has been booted.

| # | Step | Owner | Rough days |
|---|---|---|---|
| 1 | Ask the people who know. Which versions and dates do the sessions use, and which postcodes do the scripts use? Why was Heroku pulled? May the private defra-design designs go into the public `DEFRA/trade-imports-plants-prototype` repo and its Docker Hub image? May any Companies House data go with them? | | 0.5 |
| 2 | One designer rehearses track 0 today: `npm ci`, `npm run dev`, a Teams screen share. This is the guaranteed fallback for moderated sessions. | | 0.25 |
| 3 | Sam sends one #cdp-support request for the ext-test public addresses, covering the plants prototype (which has none after two months) and possibly animals. Sam checks the plants prototype's start-up log for the password being on. | | 0.1, then an unknown wait |
| 4 | Canary on a scratch copy of the prototype at `2a34ca0`. Copy the Kit at `f256564` into `kits/animals/`. Start it on 127.0.0.1:3110 with `USE_AUTH=false`, `USE_HTTPS=false`. Forward with a catch-all `/{any*}` route, crumb and CSP off, body streamed, plus a `/public` fall-through. Run `npm start` (production mode) on the Node 26 image. Check: anonymous `/index` gets the password page; `/testing3`, `/testing4` and `/entry` work signed in, including a document upload and a postcode lookup; the Kit's own Playwright suite passes through the proxy; memory fits 1,024 MB; killing the Kit makes it restart. Go or stop that evening. | | 1 |
| 5 | **Go:** one `feat/EUDPA-N-animals-kit-host` branch in the prototype only. Copy script with a locked commit; `kits/**` marked `ours` in `overrides.json` and excluded from every lint, test and Sonar gate; a supervisor; `/health` reporting the Kit; the extended root-route test; an Animals card on the chooser; the postcode subset. No `upstreams.json` or `tim` generalisation yet. | | 1 to 2 |
| 6 | Merge on Sam's go, which deploys to dev. Sam deploys to ext-test and confirms the password from the log. Designers click through. Re-sync the day before each session and never deploy during one. Rotate the password after the round. | | 0.5 |
| 7 | **Stop** (canary fails, or security wants a private or isolated host): Sam creates a CDP Prototype service in the portal, asking for a private repo. Copy the Kit over the template. Use track 0 until it is live. | | 0.5 to 2 |
| 8 | After research: turn off squash merges on the prototype repo and redo one plants sync with a merge commit. | | 0.5 |
| 9 | After research: ask the designers whether they want to stay in the Kit. If yes, add a scheduled read-only sync, or move the Kit to its own CDP Prototype service with a mirror, to bring back near push-to-deploy. Upgrade the Kit to 14.0.3. | | 1 to 2 |
| 10 | Long term: agree and fund converging the journey platform upstream across animals-frontend and plants-frontend, with animals' platform as the base. Move journey-specific code out of animals' platform first (for example the hard-coded `animalIdentifiers` entry cap in `bridge/obligation-source.js:34`). | | weeks (not sized) |
| 11 | Once converged: import the animals set into the prototype as a pinned-commit set upstream. Generalise the six hard-coded `high-risk-plants` constants, the hand-off, `repos.json` and `tim` per journey. Do this only when designers are using the prototype. Then retire `kits/animals`. | | 1 to 2 weeks (estimate) |

## 6. Open questions and decisions for you

0. **Track A or track B?** The judges ranked track A first, mainly because it needs no new repo. The evidence (`notes/hosting.md`, `notes/option-rehost-the-kit.md`) says track B is less code and less coupling. Both are equally public, because both publish to Docker Hub (see "Critic's notes"). Track B also lets the designers keep push-to-preview if they get write access. Track A makes a developer the sync step for every research round. The choice is whether avoiding a new repo is worth that.
1. **Why was Heroku pulled?** Could it come back under a Defra-owned account? Today it deploys through one person's GitHub integration. If the problem was the account rather than Heroku, that is the option that changes nothing. Platform, account or the Kit itself? If it was the Kit, no rehost passes.
2. **Is Heroku actually offline?** Not checked.
3. **Which versions and dates** do the booked sessions use? Which postcodes do the scripts use?
4. **May the private defra-design work go into a public DEFRA repo and Docker Hub image?** Decide with the defra-design owner and the design lead. A "no" makes step 7 the plan.
5. **Companies House postcode data:** subset only, or full with data-protection sign-off?
6. **Is a second Node process in the plants prototype container acceptable** on CDP? Does its memory need raising above 1,024 MB (Sam's change in `cdp-app-config`)?
7. **Is `PROTOTYPE_PASSWORD` set** on the plants prototype in dev and ext-test? Not checked. Without it, the prototype is open.
8. **Can a CDP-made repo be private**, or adopt an existing repo? Decides how safe step 7 is.
9. **Do the three designers have DEFRA org access**, or will a mirror token be needed?
10. **Who runs the Kit sync** before each session, while Sam holds the only access to the private repo?
11. **Turn off squash merges** on the plants prototype repo? Who owns that setting?
12. **Will the two frontend teams converge the platform**, and with animals' as the base? Without it, a multi-journey prototype stays several apps sharing a URL.
13. **Should Sam's open PR #13** (animal identifiers) on GB-notification-service be closed? It looks superseded by `77487f3`.

## 7. Evidence index

| Note | What it holds |
|---|---|
| [notes/heroku-now.md](notes/heroku-now.md) | The Heroku Kit at `f256564`: commits, versions, deployment, how to run it elsewhere |
| [notes/platform-parity.md](notes/platform-parity.md) | How far the animals and plants journey platforms have drifted, file by file |
| [notes/proto-mechanics.md](notes/proto-mechanics.md) | How the plants prototype syncs and what assumes one journey, with file and line |
| [notes/animals-standalone.md](notes/animals-standalone.md) | animals-frontend run standalone in stub mode (local run tested; hosted run fails) |
| [notes/git-multi-upstream.md](notes/git-multi-upstream.md) | Git options for several upstreams, with trial merges |
| [notes/hosting.md](notes/hosting.md) | CDP Prototype service type, the plants prototype's deployments, other hosts |
| [notes/spike-animals-in-proto.md](notes/spike-animals-in-proto.md) | Spike: live-animals booted inside the plants prototype (attempt A failed, attempt B passed) |
| [notes/spike-multi-upstream.md](notes/spike-multi-upstream.md) | Spike: a pinned-commit, path-scoped import sync, and why the imported set does not work |
| [notes/option-rehost-the-kit.md](notes/option-rehost-the-kit.md) | Option A in full |
| [notes/option-separate-animals-prototype.md](notes/option-separate-animals-prototype.md) | Option B in full |
| [notes/option-tactical-animals-set.md](notes/option-tactical-animals-set.md) | Option C in full |
| [notes/option-one-prototype-multi-upstream.md](notes/option-one-prototype-multi-upstream.md) | Option D in full |

Earlier work this builds on: [../designer-prototyping/analysis.md](../designer-prototyping/analysis.md), [../plants-prototype/HANDOVER.md](../plants-prototype/HANDOVER.md), [../../../docs/repos/trade-imports-plants-prototype.md](../../../docs/repos/trade-imports-plants-prototype.md).


## Critic's notes

A completeness critic re-checked the notes against the clones after the judges had scored. Its full findings are in [notes/critic.md](notes/critic.md). These change how the report should be read:

- **The research date decides everything.** If a session is within 3 working days, only the laptop screen share is safe. If it is within a week, use track A or track B, with the laptop as the fallback. A middle step none of the options costed: screen-share the CDP dev address from a Defra laptop. It is hosted and needs no public address.
- **Welsh.** The Kit has no Welsh screens; Welsh appears only in its address and commodity data (verified). No Kit-based option can run a Welsh-language session. Ask now if any participant needs one.
- **The postcode data is used by the research versions.** 10 views each in `testing3`, `testing4` and `entry` use the postcode address partials (verified). A subset must cover every postcode in the scripts, or the address steps return nothing.
- **Public exposure is the same for tracks A and B.** The plants prototype image goes to public Docker Hub (`publish.yml:50-56`), and the CDP Prototype template uses the same build action. So pulling the Kit at build time, or using a private repo, does not keep the designs private (inferred for track B). Only CDP can say whether a Prototype image can be kept off Docker Hub.
- **The password gate leaves `/public/*` open** (`prototype-password/index.js:25-30`, verified). Under track A the Kit's assets, including 811 KB of commodity names, are reachable without the password. The canary should check this.
- **A second lockfile.** The Kit's lockfile on 13.20.2 either turns the prototype's security audit red or goes unpatched in a public image. Decide which before step 5.
- **Plants merges redeploy the Kit under track A.** Sessions live in a file store on one instance, so a plants change merged during an animals session ends it.
- **Unbooted estimates.** The Kit was never installed or started in this investigation. Kit 13.20.2 on Node 26 and the memory for two processes in 1,024 MB are untested. Treat "2 to 3 days" (track A) and "half a day" (track B) as guesses until the canary runs.
- **Don't move designers off the Kit until they ask.** The plants prototype is not used by designers in practice. Lane 2, stage 1 and phase 2 repeat that experience unless the designers want them.
