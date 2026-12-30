# Nightly digest, 30 December 2026

Window: Tuesday 21:00 to Wednesday 07:00. Ran at 07:43: the 07:13 firing waited behind the hourly runs.

## Needs you (8)

- The nightly crons expire today. `/nightly-start` cannot register them again until its clean-checkout check passes, and it stops on untracked folders: `.lighthouseci/` in the workspace, and `.github/scripts/` in stub and auth (no job made these). If the crons lapse, nothing renews the prototype's 7 audit allowlist entries, which expire on 31 December, and its Security audit goes red. Decide: gitignore or delete each folder, then run `/nightly-start`.
- sass and sass-embedded 2.x Dependabot pull requests, red: vite 8.4.6, the newest, still declares sass and sass-embedded ^1.70.0, so `npm ci` refuses them. Decide: leave them until vite accepts sass 2, or close them.
  - animals-frontend [#599](https://github.com/DEFRA/trade-imports-animals-frontend/pull/599) [#600](https://github.com/DEFRA/trade-imports-animals-frontend/pull/600)
  - defra-id-stub [#64](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/64)
  - ins-frontend [#186](https://github.com/DEFRA/trade-imports-ins-frontend/pull/186) [#187](https://github.com/DEFRA/trade-imports-ins-frontend/pull/187)
  - plants-frontend [#240](https://github.com/DEFRA/trade-imports-plants-frontend/pull/240) [#241](https://github.com/DEFRA/trade-imports-plants-frontend/pull/241)
  - routing-proxy [#47](https://github.com/DEFRA/trade-imports-routing-proxy/pull/47)
  - ins-administration [#38](https://github.com/DEFRA/trade-imports-ins-administration/pull/38)
- sass 2.1.0 drafts, parked on vite: animals-frontend [#590](https://github.com/DEFRA/trade-imports-animals-frontend/pull/590), defra-id-stub [#60](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/60), ins-frontend [#177](https://github.com/DEFRA/trade-imports-ins-frontend/pull/177), plants-frontend [#232](https://github.com/DEFRA/trade-imports-plants-frontend/pull/232). The changelog-driven job retries once vite accepts sass 2. Decide: nothing, unless you want them closed.
- npm-upgrade's "Refresh transitive dependencies" step, run on the nightly Mac, drops other platforms' optional lockfile entries, so `npm ci` fails on Linux CI. It turned prototype #25 and #26 red last night; the job restored each lockfile and both merged. Decide: approve a fix in tim so the refresh keeps those entries.
- ins-tests: Scheduled Security Scans red on main (01:01), the ZAP scan, parked by you on 21 December. [Run](https://github.com/DEFRA/trade-imports-ins-tests/actions/runs/52650910195)
- ins-administration: the scheduled "Check Pull Request" run on main is still the red one from 28 December 07:11, from before the allowlist renewal. No scheduled run since. Decide: nothing, unless the next one is red too. [Run](https://github.com/DEFRA/trade-imports-ins-administration/actions/runs/52245636049)
- Alerts with a fix, open more than 7 days, with no pull request. Decide: take the fix by hand, or say why not. Several are covered by an audit allowlist entry because a parent package pins the vulnerable range (see "Waiting"):
  - animals-frontend: [55](https://github.com/DEFRA/trade-imports-animals-frontend/security/dependabot/55) [61](https://github.com/DEFRA/trade-imports-animals-frontend/security/dependabot/61)
  - defra-id-stub: [155](https://github.com/DEFRA/trade-imports-defra-id-stub/security/dependabot/155) [159](https://github.com/DEFRA/trade-imports-defra-id-stub/security/dependabot/159) (Dependabot group #68 may take these once it clears the cooldown)
  - ins-frontend: [66](https://github.com/DEFRA/trade-imports-ins-frontend/security/dependabot/66) [71](https://github.com/DEFRA/trade-imports-ins-frontend/security/dependabot/71) [79](https://github.com/DEFRA/trade-imports-ins-frontend/security/dependabot/79) [81](https://github.com/DEFRA/trade-imports-ins-frontend/security/dependabot/81) [84](https://github.com/DEFRA/trade-imports-ins-frontend/security/dependabot/84) [85](https://github.com/DEFRA/trade-imports-ins-frontend/security/dependabot/85)
  - routing-proxy: [19](https://github.com/DEFRA/trade-imports-routing-proxy/security/dependabot/19) [20](https://github.com/DEFRA/trade-imports-routing-proxy/security/dependabot/20) [23](https://github.com/DEFRA/trade-imports-routing-proxy/security/dependabot/23) [29](https://github.com/DEFRA/trade-imports-routing-proxy/security/dependabot/29) [33](https://github.com/DEFRA/trade-imports-routing-proxy/security/dependabot/33) [36](https://github.com/DEFRA/trade-imports-routing-proxy/security/dependabot/36) [37](https://github.com/DEFRA/trade-imports-routing-proxy/security/dependabot/37)
  - ins-administration: [20](https://github.com/DEFRA/trade-imports-ins-administration/security/dependabot/20) [23](https://github.com/DEFRA/trade-imports-ins-administration/security/dependabot/23) [29](https://github.com/DEFRA/trade-imports-ins-administration/security/dependabot/29) [31](https://github.com/DEFRA/trade-imports-ins-administration/security/dependabot/31) [34](https://github.com/DEFRA/trade-imports-ins-administration/security/dependabot/34) [35](https://github.com/DEFRA/trade-imports-ins-administration/security/dependabot/35)
  - ins-tests: [15](https://github.com/DEFRA/trade-imports-ins-tests/security/dependabot/15) [20](https://github.com/DEFRA/trade-imports-ins-tests/security/dependabot/20)
  - plants-frontend: [38](https://github.com/DEFRA/trade-imports-plants-frontend/security/dependabot/38) [44](https://github.com/DEFRA/trade-imports-plants-frontend/security/dependabot/44)
  - plants-prototype: [37](https://github.com/DEFRA/trade-imports-plants-prototype/security/dependabot/37) [41](https://github.com/DEFRA/trade-imports-plants-prototype/security/dependabot/41) [47](https://github.com/DEFRA/trade-imports-plants-prototype/security/dependabot/47)
  - prototype (13 alerts, most blocked by govuk-prototype-kit 14.0.6): [alerts](https://github.com/DEFRA/trade-imports-prototype/security/dependabot)
- Alerts with no fixed release, so no job can take them. Decide: dismiss as not affected, or wait for a release. animals-backend [2](https://github.com/DEFRA/trade-imports-animals-backend/security/dependabot/2), stub [7](https://github.com/DEFRA/trade-imports-stub/security/dependabot/7), reference-data [7](https://github.com/DEFRA/trade-imports-reference-data/security/dependabot/7), routing-proxy [1](https://github.com/DEFRA/trade-imports-routing-proxy/security/dependabot/1) [18](https://github.com/DEFRA/trade-imports-routing-proxy/security/dependabot/18), idm-stub [17](https://github.com/DEFRA/trade-imports-idm-stub/security/dependabot/17).

## Merged (17)

- Changelog-driven, evidence clean, each reviewed by a second agent:
  - animals-frontend [#602](https://github.com/DEFRA/trade-imports-animals-frontend/pull/602) (mongodb 8.0.0): Tue 22:11, dev 0.422.0
  - ins-tests [#242](https://github.com/DEFRA/trade-imports-ins-tests/pull/242) (mongodb 8.0.0): Tue 22:20, does not deploy
  - prototype [#26](https://github.com/DEFRA/trade-imports-prototype/pull/26) (audit-ci 8.1.0): Tue 22:20, does not deploy
  - prototype [#25](https://github.com/DEFRA/trade-imports-prototype/pull/25) (elkjs 0.11.1): Tue 22:34, does not deploy
  - prototype [#27](https://github.com/DEFRA/trade-imports-prototype/pull/27) (elkjs 0.12.2): Tue 23:03, does not deploy
- ci-is-enough, one merge per run in the repos that deploy:
  - routing-proxy [#49](https://github.com/DEFRA/trade-imports-routing-proxy/pull/49) (patch-and-minor, 5 updates): Tue 22:39, dev 0.41.0
  - animals-frontend [#597](https://github.com/DEFRA/trade-imports-animals-frontend/pull/597) (patch-and-minor, 3 updates): Tue 23:34, dev 0.423.0
  - animals-backend [#174](https://github.com/DEFRA/trade-imports-animals-backend/pull/174) (patch-and-minor, 7 updates): Wed 00:34, dev 0.150.0
  - stub [#58](https://github.com/DEFRA/trade-imports-stub/pull/58) (springdoc-openapi 2.10.3): Wed 01:34, dev 0.42.0
  - reference-data [#65](https://github.com/DEFRA/trade-imports-reference-data/pull/65) (springdoc-openapi 2.10.3): Wed 02:34, dev 0.46.0
  - defra-id-stub [#63](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/63) (patch-and-minor, 4 updates): Wed 03:34, dev 0.47.0
  - defra-id-stub [#66](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/66) (security update): Wed 04:34, dev 0.48.0
  - idm-stub [#17](https://github.com/DEFRA/trade-imports-idm-stub/pull/17) (patch-and-minor, 4 updates): Wed 05:34, dev 0.11.0
- ci-is-enough, do not deploy:
  - ins-tests [#239](https://github.com/DEFRA/trade-imports-ins-tests/pull/239) (@aws-sdk/client-sqs): Tue 22:38
  - ins-tests [#238](https://github.com/DEFRA/trade-imports-ins-tests/pull/238) (typescript-eslint 8.77.0): Tue 22:38
  - prototype [#28](https://github.com/DEFRA/trade-imports-prototype/pull/28) (js-yaml 5.6.1, markdown-it 15.2.0): Tue 23:33
  - ins-tests [#218](https://github.com/DEFRA/trade-imports-ins-tests/pull/218) (security update, past the cooldown): Wed 06:33

## Waiting

- Green, ci-is-enough, for tonight's window (one merge per run; the 80-minute margin ran out after idm-stub #17): dynamics-gateway [#57](https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/57), address-book [#51](https://github.com/DEFRA/trade-imports-address-book/pull/51), ins-backend [#58](https://github.com/DEFRA/trade-imports-ins-backend/pull/58), auth [#13](https://github.com/DEFRA/trade-imports-auth/pull/13), ins-administration [#40](https://github.com/DEFRA/trade-imports-ins-administration/pull/40), plants-frontend [#239](https://github.com/DEFRA/trade-imports-plants-frontend/pull/239), plants-backend [#42](https://github.com/DEFRA/trade-imports-plants-backend/pull/42).
- Green, inside the npm cooldown: defra-id-stub [#68](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/68) and idm-stub [#19](https://github.com/DEFRA/trade-imports-idm-stub/pull/19).
- webpack-cli 7.3.4 (4 frontends) is installable from 31 December; then for the changelog-driven job.
- auth [#8](https://github.com/DEFRA/trade-imports-auth/pull/8): Dependabot's mockserver-client-java 9.4.1, now green. It is two majors ahead; the changelog-driven job takes one major at a time.
- prototype: the "Dependabot Updates" run on main fails when Dependabot tries a security update for an alert that has no fixed release. Nothing to fix until a release exists. [Run](https://github.com/DEFRA/trade-imports-prototype/actions/runs/52637941818)
- Holds: stylelint 18.x (5 frontends, clashes with stylelint-config-gds), typescript 7.x (ins-tests, clashes with typescript-eslint), Spring Boot 4 and the Spring packages that need it (springdoc 3, openfeign 5, spring-cloud 2025.1+, spring-cloud-aws 4) across the Java services.
- Audit allowlist entries, owner Sam Farrington: 3 in ins-frontend, routing-proxy, ins-administration and plants-prototype until 4 January 2027, and 1 in routing-proxy until 25 January 2027, each because a parent package pins a vulnerable range; and 7 in prototype until 31 December 2026, because govuk-prototype-kit 14.0.6, still the newest, bundles the vulnerable copies. Tonight's deps-fix renews those if the crons are running.
- No alert is open on a cross-repo set member or a held package. No other red main builds.

## Security alerts

| Repo | Critical | High | Moderate | Low | Oldest |
|---|---|---|---|---|---|
| animals-frontend | 0 | 0 | 2 | 0 | 53 days |
| animals-backend | 0 | 1 | 0 | 0 | 6 days |
| stub | 0 | 1 | 0 | 0 | 6 days |
| reference-data | 0 | 1 | 0 | 0 | 6 days |
| defra-id-stub | 0 | 0 | 3 | 0 | 41 days |
| idm-stub | 0 | 0 | 1 | 1 | 8 days |
| ins-frontend | 0 | 1 | 5 | 0 | 54 days |
| routing-proxy | 0 | 3 | 5 | 1 | 47 days |
| ins-administration | 0 | 1 | 5 | 0 | 28 days |
| ins-tests | 0 | 0 | 2 | 0 | 49 days |
| plants-frontend | 0 | 0 | 2 | 0 | 55 days |
| plants-prototype | 0 | 1 | 5 | 0 | 41 days |
| prototype | 0 | 9 | 5 | 0 | 18 days |

No open alerts: dynamics-gateway, address-book, ins-backend, auth, plants-backend, performance-tests, schemas, workspace.

## Drift

| Repo | Major | Minor | Patch |
|---|---|---|---|
| tim | 0 | 2 | 2 |
| animals-frontend | 5 | 1 | 5 |
| defra-id-stub | 2 | 2 | 5 |
| idm-stub | 0 | 0 | 4 |
| ins-administration | 2 | 2 | 5 |
| ins-frontend | 5 | 1 | 5 |
| ins-tests | 1 | 4 | 2 |
| performance-tests | 1 | 0 | 1 |
| plants-frontend | 5 | 1 | 7 |
| prototype | 0 | 1 | 2 |
| routing-proxy | 2 | 1 | 4 |
| schemas | 0 | 1 | 2 |

Majors: sass and sass-embedded 2.3.0 (parked on vite), stylelint 18.3.0 (held), typescript 7.1.2 (held), webpack-cli 8.0.0 (7.x first, from 31 December), npm 12.2.3 (the `packageManager` field, moved with the Node set). No cross-repo set is behind.

### Node

- Target: 3.2.13-node26.15.1. Every repo and tim are on it.
- Security release: none. Older lines: none. Major: none.

## Job runs (28)

<details>
<summary>changelog-driven, Tue 21:31</summary>

- `tim deps drift` works again (workspace #511), and trade-imports-prototype joined the dependency sets (workspace #512), so this run had new candidates. Three upgrades, each by a worker with an independent review:
  - prototype [#25](https://github.com/DEFRA/trade-imports-prototype/pull/25): elkjs 0.10.2 to 0.11.1 (the next 0.x minor), 22 evidence rows all not applicable, merged 22:34. Supersedes Dependabot's #6.
  - prototype [#26](https://github.com/DEFRA/trade-imports-prototype/pull/26): audit-ci 7.1.1 to 8.1.0, 23 evidence rows all not applicable, merged 22:20. Dependabot's #24 closed as superseded.
  - mongodb 7.10.1 to 8.0.0, 24 evidence rows each, all not applicable:
    - animals-frontend [#602](https://github.com/DEFRA/trade-imports-animals-frontend/pull/602): merged 22:11. Publish green, deployed to dev as 0.422.0 at 22:15, settled 22:35.
    - ins-tests [#242](https://github.com/DEFRA/trade-imports-ins-tests/pull/242): merged 22:20, does not deploy. One evidence row's wording corrected before the merge.
- Both prototype pull requests went red at first: npm-upgrade's "Refresh transitive dependencies" commit, run on macOS, dropped other platforms' optional entries from the lockfile, so `npm ci` failed on Linux CI. A second commit on each restored the lockfile from the upgrade commit, so only the upgraded package moves. The refresh step needs fixing in tim.
- Still parked: sass 2.1.0 drafts in animals-frontend #590, defra-id-stub #60, ins-frontend #177 and plants-frontend #232. vite 8.4.5 still declares sass ^1.70.0.
- Not started: webpack-cli 7.3.4 is inside the cooldown until 31 December.
- stub and auth each have an untracked `.github/scripts/` folder this run did not make; left alone.

</details>

<details>
<summary>deps-fix, Tue 22:36</summary>

- Every package in the 17 open Dependabot groups is `ci-is-enough` except elkjs 0.12.2 in prototype #23, left for the changelog-driven job. All 16 others were green.
- Merged, do not deploy: ins-tests [#239](https://github.com/DEFRA/trade-imports-ins-tests/pull/239) (@aws-sdk/client-sqs 3.1195.0) and [#238](https://github.com/DEFRA/trade-imports-ins-tests/pull/238) (typescript-eslint 8.77.0), 22:38.
- Merged, deploys: routing-proxy [#49](https://github.com/DEFRA/trade-imports-routing-proxy/pull/49), patch-and-minor group, 5 updates, 22:39. Publish green, deployed to dev as 0.41.0 at 22:41; no settle for this repo.
- Waiting, green, one merge per run: animals-frontend #597, animals-backend #174, stub #58, reference-data #65, defra-id-stub #63, idm-stub #17, dynamics-gateway #57, address-book #51, ins-backend #58, auth #13, ins-administration #40, plants-frontend #239, plants-backend #42.
- Left for the changelog-driven job: the sass and sass-embedded 2.x pull requests, and auth #8 (mockserver 9.x).
- ins-tests #218 (security update): still inside the npm cooldown.
- prototype's 7 allowlist entries expire 31 December, and govuk-prototype-kit 14.0.6 is still the newest, so the fix cannot be taken. They are not yet within a day of expiry; the next window renews them.

</details>

<details>
<summary>changelog-driven, Tue 22:43</summary>

- prototype [#27](https://github.com/DEFRA/trade-imports-prototype/pull/27): elkjs 0.11.1 to 0.12.2 (the next 0.x minor), 31 evidence rows all not applicable, reviewed clean. Only the elkjs lockfile lines move. Merged 23:03, does not deploy.
- Asked Dependabot to recreate prototype group #23 without elkjs, so deps-fix can take the rest.
- sass 2.x stays parked: vite 8.4.6, the newest, still declares sass and sass-embedded ^1.70.0.
- Nothing else to start: webpack-cli 7.3.4 is in the cooldown until 31 December.

</details>

<details>
<summary>cross-repo-sets, Tue 22:43</summary>

- Nothing to move. The Node set is at 3.2.13-node26.15.1 in every repo, with no security release waiting, and Playwright is at 1.66.1 everywhere.

</details>

<details>
<summary>changelog-driven, Tue 23:31</summary>

- Nothing to do. The four sass 2.1.0 drafts are still parked on vite's sass ^1.70.0 range. webpack-cli 7.3.4 is in the cooldown until 31 December.

</details>

<details>
<summary>deps-fix, Tue 23:33</summary>

- prototype [#28](https://github.com/DEFRA/trade-imports-prototype/pull/28): js-yaml 5.6.1 and markdown-it 15.2.0, Dependabot's group recreated without elkjs. Merged 23:33, does not deploy.
- animals-frontend [#597](https://github.com/DEFRA/trade-imports-animals-frontend/pull/597): patch-and-minor group, 3 updates. Merged 23:34. Publish green, deployed to dev as 0.423.0 at 23:38, settled 23:58.

</details>

<details>
<summary>cross-repo-sets, Tue 23:59</summary>

- Nothing to move. No repo is behind on Node, no Node security release or older line is waiting, and no cross-repo set is behind.

</details>

<details>
<summary>changelog-driven, Wed 00:30</summary>

- Nothing to do: sass 2.1.0 drafts still parked, no new Dependabot pull request, webpack-cli 7.3.4 in the cooldown.

</details>

<details>
<summary>deps-fix, Wed 00:33</summary>

- animals-backend [#174](https://github.com/DEFRA/trade-imports-animals-backend/pull/174): patch-and-minor group, 7 updates. Merged 00:34. Publish green, deployed to dev as 0.150.0 at 00:40, settled 01:00.

</details>

<details>
<summary>cross-repo-sets, Wed 01:00</summary>

- Nothing to move.

</details>

<details>
<summary>changelog-driven, Wed 01:30</summary>

- Nothing to do: sass 2.1.0 drafts still parked, no new Dependabot pull request, webpack-cli 7.3.4 in the cooldown.

</details>

<details>
<summary>deps-fix, Wed 01:33</summary>

- stub [#58](https://github.com/DEFRA/trade-imports-stub/pull/58): springdoc-openapi 2.10.3. Merged 01:34. Publish green, deployed to dev as 0.42.0 at 01:35, settled 01:56.

</details>

<details>
<summary>cross-repo-sets, Wed 01:56</summary>

- Nothing to move.

</details>

<details>
<summary>changelog-driven, Wed 02:30</summary>

- Nothing to do: sass 2.1.0 drafts still parked, no new Dependabot pull request, webpack-cli 7.3.4 in the cooldown.

</details>

<details>
<summary>deps-fix, Wed 02:33</summary>

- reference-data [#65](https://github.com/DEFRA/trade-imports-reference-data/pull/65): springdoc-openapi 2.10.3. Merged 02:34. Publish green, deployed to dev as 0.46.0 at 02:39, settled 02:59.

</details>

<details>
<summary>cross-repo-sets, Wed 02:59</summary>

- Nothing to move.

</details>

<details>
<summary>changelog-driven, Wed 03:30</summary>

- Nothing to do: sass 2.1.0 drafts still parked, no new Dependabot pull request, webpack-cli 7.3.4 in the cooldown.

</details>

<details>
<summary>deps-fix, Wed 03:33</summary>

- defra-id-stub [#63](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/63): patch-and-minor group, 4 updates. Merged 03:34. Publish green, deployed to dev as 0.47.0 at 03:36, settled 03:56.

</details>

<details>
<summary>cross-repo-sets, Wed 03:56</summary>

- Nothing to move.

</details>

<details>
<summary>changelog-driven, Wed 04:30</summary>

- Nothing to do: sass 2.1.0 drafts still parked, webpack-cli 7.3.4 in the cooldown. The two new Dependabot pull requests in defra-id-stub (#66, #67) are patches, so deps-fix's.

</details>

<details>
<summary>deps-fix, Wed 04:33</summary>

- defra-id-stub [#66](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/66): security update, past the cooldown, taken first. Merged 04:34. Publish green, deployed to dev as 0.48.0 at 04:36, settled 04:56.
- defra-id-stub #67: green, but its release is inside the npm cooldown, so it waits.

</details>

<details>
<summary>cross-repo-sets, Wed 04:56</summary>

- Nothing to move.

</details>

<details>
<summary>changelog-driven, Wed 05:30</summary>

- Nothing to do. New defra-id-stub #68 moves only minors and patches, so deps-fix's.

</details>

<details>
<summary>deps-fix, Wed 05:33</summary>

- idm-stub [#17](https://github.com/DEFRA/trade-imports-idm-stub/pull/17): patch-and-minor group, 4 updates. Merged 05:34. Publish green, deployed to dev as 0.11.0 at 05:35; no settle for this repo.
- defra-id-stub #67 is closed: Dependabot folded it into its new group [#68](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/68), which is green but waits on the npm cooldown.
- The window closes at 07:00, too soon for another merge in a repo that deploys.

</details>

<details>
<summary>cross-repo-sets, Wed 05:41</summary>

- Nothing to move.

</details>

<details>
<summary>changelog-driven, Wed 06:30</summary>

- Nothing to do. New idm-stub #19 is a patch, so deps-fix's, and waits on the cooldown.

</details>

<details>
<summary>deps-fix, Wed 06:33</summary>

- ins-tests [#218](https://github.com/DEFRA/trade-imports-ins-tests/pull/218): security update, now past the npm cooldown, green. Merged 06:33, does not deploy.
- Under 80 minutes left in the window, so no merge in a repo that deploys. 7 green groups carried to the next window; defra-id-stub #68 and idm-stub #19 wait on the cooldown.

</details>

<details>
<summary>cross-repo-sets, Wed 06:41</summary>

- Nothing to move.

</details>
