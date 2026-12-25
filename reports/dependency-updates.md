# Nightly digest, 25 December 2026

Window: Thursday 21:00 to Friday 07:00. Ran at 07:43: the 07:13 firing waited behind the earlier jobs.

## Needs you (11)

- prototype #18: js-yaml 5.6.0, draft. js-yaml 5 makes `load()` throw on empty YAML, where today empty front matter becomes `{}`. Keeping that needs a guard around each `yaml.load` call, not a mechanical change; an agent to add one was refused by the permission check. Decide: approve the guard, or keep js-yaml on 4. https://github.com/DEFRA/trade-imports-prototype/pull/18
- The changelog-driven job's agent was refused by the permission check from 21:31 to 02:31; a narrower agent that opens pull requests only, with the main session merging, was allowed from 03:31. Decide: whether to add a permission rule so the job's upgrades never stall on this.
- Security alerts with no fixed release in animals-backend, stub and reference-data. Decide: dismiss as not affected, or wait for a release. https://github.com/DEFRA/trade-imports-animals-backend/security/dependabot/2 https://github.com/DEFRA/trade-imports-stub/security/dependabot/7 https://github.com/DEFRA/trade-imports-reference-data/security/dependabot/7
- idm-stub: E2E Tests red on main after #14 merged (25 December 05:11), job "e2e / smoke / Smoke run": the mssql container exited at stack start, before any test ran. Decide: rerun it. https://github.com/DEFRA/trade-imports-idm-stub/actions/runs/51729930203
- Dependabot Updates red on main, job "Dependabot": animals-frontend (24 December 10:32) https://github.com/DEFRA/trade-imports-animals-frontend/actions/runs/51566304192 and ins-administration (24 December 21:34) https://github.com/DEFRA/trade-imports-ins-administration/actions/runs/51671020379
- ins-tests: Scheduled Security Scans red, jobs "Scan (security)" and "Scan (security:active)" (the ZAP scan, parked on 21 December). https://github.com/DEFRA/trade-imports-ins-tests/actions/runs/51698394213
- Alerts with a fix, open more than 7 days, with no pull request (parked on 21 December): unchanged from 24 December's report.
- auth #9: mockserver-client-java 7.6.0, draft (parked on 21 December). https://github.com/DEFRA/trade-imports-auth/pull/9
- workspace #491 (the pre-push Sonar gate fix): waiting for your go. https://github.com/DEFRA/trade-imports-workspace/pull/491
- The cross-repo-sets skill's lockfile command (`tim npm exec --repo <repo> -- exec --yes --package npm@<v> -- npm install`) installs into the workspace root: the Playwright move worked round it, and gitignored Playwright packages are left in the root `node_modules`. Decide who fixes the skill or `tim npm exec`, and clear the root `node_modules`.
- Run /nightly-start again before 30 December 2026, when the crons expire.

## Merged (22)

- ins-tests #231: patch-and-minor group, ci-is-enough, 21:33, does not deploy. https://github.com/DEFRA/trade-imports-ins-tests/pull/231
- ins-administration #29: patch-and-minor group, ci-is-enough, 21:34, dev 0.26.0. https://github.com/DEFRA/trade-imports-ins-administration/pull/29
- address-book #49: software.amazon.awssdk 2.61.4, ci-is-enough, 22:34, dev 0.38.0. https://github.com/DEFRA/trade-imports-address-book/pull/49
- ins-backend #56: awssdk bom 2.61.4, testcontainers-floci-aws 2.18.1, ci-is-enough, 23:34, dev 0.44.0. https://github.com/DEFRA/trade-imports-ins-backend/pull/56
- Playwright 1.66.1, cross-repo set, ci-is-enough, every repo in one run:
  - workspace #503, 00:35, does not deploy. https://github.com/DEFRA/trade-imports-workspace/pull/503
  - ins-tests #234, with @playwright/cli 0.1.27 and the image pins, 00:35, does not deploy. https://github.com/DEFRA/trade-imports-ins-tests/pull/234
  - animals-frontend #584, 00:35, dev 0.416.0. https://github.com/DEFRA/trade-imports-animals-frontend/pull/584
  - ins-frontend #173, 01:04, dev 0.122.0. https://github.com/DEFRA/trade-imports-ins-frontend/pull/173
  - plants-frontend #228, 01:30, dev 0.152.0. https://github.com/DEFRA/trade-imports-plants-frontend/pull/228
- stub #56: software.amazon.awssdk 2.61.4, ci-is-enough, 01:58, dev 0.40.0. https://github.com/DEFRA/trade-imports-stub/pull/56
- reference-data #63: software.amazon.awssdk 2.61.4, ci-is-enough, 02:34, dev 0.44.0. https://github.com/DEFRA/trade-imports-reference-data/pull/63
- audit-ci 8.0.1, changelog-driven, 20 evidence rows all not applicable:
  - ins-tests #235, 03:59, does not deploy. https://github.com/DEFRA/trade-imports-ins-tests/pull/235
  - performance-tests #77, 03:59, does not deploy. https://github.com/DEFRA/trade-imports-performance-tests/pull/77
  - schemas #96, 03:59, does not deploy. https://github.com/DEFRA/trade-imports-schemas/pull/96
  - routing-proxy #45, 04:00, dev 0.39.0. https://github.com/DEFRA/trade-imports-routing-proxy/pull/45
  - idm-stub #14, 05:08, dev 0.9.0. https://github.com/DEFRA/trade-imports-idm-stub/pull/14
- animals-frontend #582: patch-and-minor group of 7, ci-is-enough, 04:08, dev 0.417.0. https://github.com/DEFRA/trade-imports-animals-frontend/pull/582
- defra-id-stub #55: @aws-sdk/client-s3 3.1192.0, webpack-assets-manifest 6.5.7, ci-is-enough, 04:39, dev 0.43.0. https://github.com/DEFRA/trade-imports-defra-id-stub/pull/55
- prototype, changelog-driven, does not deploy:
  - archiver 8.0.0 #15, 05:32. https://github.com/DEFRA/trade-imports-prototype/pull/15
  - markdown-it 15.1.0 #17, 05:33. https://github.com/DEFRA/trade-imports-prototype/pull/17
  - http-proxy-middleware 4.2.2 #16, 05:42. https://github.com/DEFRA/trade-imports-prototype/pull/16
  - elkjs 0.10.2 #19, 05:55. https://github.com/DEFRA/trade-imports-prototype/pull/19

## Waiting

- audit-ci 8.0.1, green, for the changelog-driven job in the next window (one merge at a time in the repos that deploy): animals-frontend #585 https://github.com/DEFRA/trade-imports-animals-frontend/pull/585, defra-id-stub #58 https://github.com/DEFRA/trade-imports-defra-id-stub/pull/58, ins-administration #32 https://github.com/DEFRA/trade-imports-ins-administration/pull/32, ins-frontend #175 https://github.com/DEFRA/trade-imports-ins-frontend/pull/175, plants-frontend #230 https://github.com/DEFRA/trade-imports-plants-frontend/pull/230. Dependabot's own audit-ci pull requests (defra-id-stub #56, ins-frontend #170, plants-frontend #225) close once these merge.
- ins-frontend #174 and plants-frontend #229: new patch-and-minor groups, green, but they carry @lhci/cli 0.18.0, a 0.x minor, so changelog-driven; the changelog-driven job takes @lhci/cli on its own branch. https://github.com/DEFRA/trade-imports-ins-frontend/pull/174 https://github.com/DEFRA/trade-imports-plants-frontend/pull/229
- ins-tests #218: security update, green, inside the 7-day cooldown. https://github.com/DEFRA/trade-imports-ins-tests/pull/218
- sass 2.0.0 and sass-embedded 2.0.0 parked, retried automatically: sass once sass-loader 17.2 installs, sass-embedded once vite accepts it. Dependabot's sass and sass-embedded 2.1.0 pull requests wait on them: defra-id-stub #57, idm-stub #13, ins-frontend #169 #171, routing-proxy #44, plants-frontend #226 #227.
- prototype: Dependabot's js-yaml #12 waits on #18; elkjs #6 (to 0.12.2) waits for the 0.11 and 0.12 runs; @playwright/test #8 is outside the Playwright set.
- auth #8: Dependabot's mockserver-client-java 9.4.1, behind the draft #9.
- Holds: stylelint 18.x (5 frontends, clashes with stylelint-config-gds), typescript 7.x (ins-tests, clashes with typescript-eslint), Spring Boot 4 and the Spring packages that need it (springdoc 3, openfeign 5, spring-cloud 2025.1+, spring-cloud-aws 4) across the Java services.
- Audit allowlist entries, owner Sam Farrington: 3 entries in each of ins-frontend and ins-administration, 4 in routing-proxy and 3 in plants-prototype, expiring 28 and 29 December (and one in routing-proxy on 25 January 2027), blocked by cheerio's pinned ranges; 7 in prototype until 31 December, blocked by govuk-prototype-kit 14.0.6's bundled copies.
- Node set: every repo on Node 26.15.1 and base image 3.2.13; no move, no security release waiting.
- No other red main builds.

## Security alerts

| Repo | Critical | High | Moderate | Low | Oldest |
|---|---|---|---|---|---|
| animals-frontend | 0 | 0 | 2 | 0 | 49 days |
| animals-backend | 0 | 1 | 0 | 0 | 1 day |
| stub | 0 | 1 | 0 | 0 | 1 day |
| reference-data | 0 | 1 | 0 | 0 | 1 day |
| defra-id-stub | 0 | 0 | 2 | 0 | 37 days |
| idm-stub | 0 | 0 | 0 | 1 | 3 days |
| ins-frontend | 0 | 1 | 5 | 0 | 49 days |
| routing-proxy | 0 | 3 | 5 | 1 | 43 days |
| ins-administration | 0 | 1 | 5 | 0 | 24 days |
| ins-tests | 0 | 0 | 2 | 1 | 45 days |
| plants-frontend | 0 | 0 | 2 | 0 | 51 days |
| plants-prototype | 0 | 1 | 5 | 0 | 37 days |
| prototype | 0 | 9 | 4 | 0 | 14 days |

No open alerts: dynamics-gateway, address-book, ins-backend, auth, plants-backend, performance-tests, schemas, workspace.

## Drift

### Available, not taken yet

| Package | Version | Repos | Reason |
|---|---|---|---|
| audit-ci | 8.0.1 | animals-frontend, defra-id-stub, ins-administration, ins-frontend, plants-frontend | changelog-driven, pull requests open and green |
| @lhci/cli | 0.18.0 | animals-frontend, ins-frontend, plants-frontend | changelog-driven (0.x minor) |
| @ministryofjustice/frontend, puppeteer, webpack, webpack-assets-manifest, global-agent | 13.1.0, 26.3.0, 5.114.0, 6.5.7, 4.1.11 | the frontends | ci-is-enough, in Dependabot's groups |
| @aws-sdk/client-s3, @aws-sdk/client-sqs, jscpd, vite | 3.1193.0, 3.1193.0, 5.4.4, 8.4.4 | defra-id-stub, ins-tests, tim, ins-administration | ci-is-enough |
| sass, sass-embedded | 2.1.0 | 5 frontends each | parked |
| stylelint, typescript | 18.3.0, 7.1.2 | 5 frontends, ins-tests | held |
| npm | 12.2.3 | animals-frontend, ins-frontend, performance-tests, plants-frontend | Node set, not a target yet |
| mongodb, webpack-cli | 8.0.0, 8.0.0 | animals-frontend and ins-tests; 4 frontends | majors inside the cooldown |
| audit-ci 8.1.0, @hapi/crumb, @hapi/hapi, @hapi/wreck, cssnano, sass-loader 17.2.0, lint-staged, typescript-eslint and other patches | | | inside the cooldown |

### Worth flagging

Nothing.

Totals: 31 majors, 37 minors and 27 patches across 11 Node repos and tim.

## Job runs (24)

<details>
<summary>changelog-driven, Thu 21:31</summary>

- No upgrade started: the permission check refused the agent that runs this job's upgrades and merges. Candidates waiting: audit-ci 8.0.1, the five prototype majors and the sass retry.

</details>

<details>
<summary>deps-fix, Thu 21:33</summary>

- ins-tests #231 merged 21:33; ins-administration #29 merged 21:34, deployed to dev as 0.26.0, settled 21:57.
- New patch-and-minor groups queued: stub #56, reference-data #63, defra-id-stub #55, address-book #49, ins-frontend #168, ins-backend #56, plants-frontend #224, animals-frontend #582.
- New Dependabot majors left for the changelog-driven job: audit-ci 8.0.1, sass 2.1.0 and sass-embedded 2.1.0.
- ins-tests #218: security update, inside the cooldown.

</details>

<details>
<summary>cross-repo-sets, Thu 21:57</summary>

- Playwright 1.66.1 installs at 23:42 UTC; Node set level. No move started.

</details>

<details>
<summary>changelog-driven, Thu 22:31</summary>

- No upgrade started: its agent was still refused by the permission check.

</details>

<details>
<summary>deps-fix, Thu 22:33</summary>

- address-book #49 merged 22:34, deployed to dev as 0.38.0, settled 22:59. animals-frontend #582 updated with main.

</details>

<details>
<summary>cross-repo-sets, Thu 23:00</summary>

- No change. Playwright 1.66.1 installs at 23:42 UTC.

</details>

<details>
<summary>changelog-driven, Thu 23:31</summary>

- No upgrade started: its agent was still refused by the permission check.

</details>

<details>
<summary>deps-fix, Thu 23:33</summary>

- ins-backend #56 merged 23:34, deployed to dev as 0.44.0, settled 00:02.

</details>

<details>
<summary>cross-repo-sets, Fri 00:03</summary>

- Playwright moved to 1.66.1 in every repo on chore/EUDPA-802-playwright-1.66.1-cli-0.1.27, every pull request green at once, merged in one run: workspace #503, ins-tests #234 (with the Playwright image pins in Dockerfile and bin/update-visual-baselines-linux.sh), animals-frontend #584, ins-frontend #173, plants-frontend #228. The last settled 01:57.
- prototype is not in the Playwright set, so it was left out; Dependabot's #8 is open there.
- The skill's lockfile command ran in the workspace root; the move used `tim npm exec --repo <repo> -- install <pkg>@<v> --save-exact` instead.

</details>

<details>
<summary>deps-fix, Fri 01:57</summary>

- stub #56 merged 01:58, deployed to dev as 0.40.0, settled 02:22. ins-frontend #168 and plants-frontend #224 were closed by Dependabot as superseded.

</details>

<details>
<summary>changelog-driven, Fri 02:23</summary>

- No upgrade started: its agent was still refused by the permission check.

</details>

<details>
<summary>cross-repo-sets, Fri 02:23</summary>

- Nothing to move after a fetch.

</details>

<details>
<summary>changelog-driven, Fri 02:31</summary>

- No upgrade started: its agent was still refused by the permission check.

</details>

<details>
<summary>deps-fix, Fri 02:33</summary>

- reference-data #63 merged 02:34, deployed to dev as 0.44.0, settled 03:01. animals-frontend #582 updated with main again.

</details>

<details>
<summary>cross-repo-sets, Fri 03:01</summary>

- Nothing to move.

</details>

<details>
<summary>changelog-driven, Fri 03:31</summary>

- audit-ci 7.1.1 to 8.0.1 started on chore/EUDPA-802-audit-ci-8.0.1 in 10 repos; an agent that opens pull requests only was allowed, and the main session merges. 20 evidence rows from the v8.0.0 and v8.0.1 release notes, all not applicable. Every pull request green.
- Merged: ins-tests #235, performance-tests #77, schemas #96, then routing-proxy #45 (dev 0.39.0, no settle for this repo).
- prototype has no audit-ci in package.json; plants-prototype is left out by the skill; tim is already on 8.0.1.

</details>

<details>
<summary>deps-fix, Fri 04:07</summary>

- animals-frontend #582 (global-agent, ioredis, jsdom, mongodb, prettier, testcontainers, webpack-assets-manifest) merged 04:08, deployed to dev as 0.417.0, settled 04:37.

</details>

<details>
<summary>cross-repo-sets, Fri 04:38</summary>

- Nothing to move.

</details>

<details>
<summary>deps-fix, Fri 04:38</summary>

- defra-id-stub #55 merged 04:39, deployed to dev as 0.43.0, settled 05:07. The deps-fix queue is empty.

</details>

<details>
<summary>changelog-driven, Fri 05:07</summary>

- idm-stub #14 (audit-ci 8.0.1) merged 05:08, deployed to dev as 0.9.0.
- prototype majors, each on its own branch with evidence from every changelog item:
  - archiver 8.0.0 #15: one mechanical change, `require('archiver')` to `new ZipArchive(...)` in app/routes/tools.js, as 8.0.0's ESM note says. No test covers the zip export.
  - markdown-it 15.1.0 #17, no code change, 31 rows not applicable.
  - http-proxy-middleware 4.2.2 #16, merged after main was merged in (lockfile-only conflict), no code change, 28 rows not applicable.
  - elkjs 0.10.2 #19, no code change, 27 rows not applicable. Its first lockfile rebuild on macOS dropped the bundled fsevents entry's fields and Linux `npm ci` failed; rebuilt from main's lockfile with `--package-lock-only`. 0.11 and 0.12 come in later runs.
  - js-yaml 5.6.0 #18: draft (see Needs you).

</details>

<details>
<summary>deps-fix, changelog-driven and cross-repo-sets, Fri 05:56</summary>

- 63 minutes left, under the 80-minute margin, so no merge in a repo that deploys. ins-tests #218 is still inside the cooldown. sass stays parked: sass-loader 17.2 is not installable yet.

</details>

<details>
<summary>changelog-driven, Fri 06:31</summary>

- 29 minutes left: nothing new started.

</details>

<details>
<summary>deps-fix, Fri 06:33</summary>

- 26 minutes left: no merge.

</details>

<details>
<summary>cross-repo-sets, Fri 06:41</summary>

- Nothing to move.

</details>
