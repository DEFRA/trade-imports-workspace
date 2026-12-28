# Nightly digest, 28 December 2026

Window: Friday 21:00 to Monday 07:00. Ran at 07:43: the 07:13 firing waited behind the earlier jobs.

## Needs you (13)

- Audit allowlist entries not renewed: one entry in each of ins-frontend, routing-proxy and ins-administration expires today, 28 December, blocked by cheerio's pinned ranges. The deps-fix runs this weekend checked only new Dependabot pull requests and the cooldown, and did not renew it within a day of expiry as nightly.md says. The scheduled Security audit is already red on ins-frontend main (07:03, job "Security audit") https://github.com/DEFRA/trade-imports-ins-frontend/actions/runs/52244516274, and ins-administration's scheduled check is red (07:11, job "Run Pull Request Checks") https://github.com/DEFRA/trade-imports-ins-administration/actions/runs/52245636049. Two more entries in each of those three repos, and three in plants-prototype, expire tomorrow. Decide: renew them now, attended, or leave them for tonight's deps-fix run from 21:13.
- `tim deps drift` has failed since Friday 22:18 with "Cannot read properties of undefined (reading 'split')", so this report has no Drift lists, and the cross-repo-sets job checked Playwright against the newest installable release instead. A workflow to fix it was refused by the permission check on Friday at 23:06 ("undermining oversight"). Decide: approve that workflow, or fix it attended.
- sass-embedded 2.x Dependabot pull requests, red ("E2E Tests", "Run Pull Request Checks", "publish / Build amd64" and "publish / Build arm64"): sass-embedded 2.0.0 is parked because vite 8.4.x declares an optional peer sass-embedded ^1.70.0, so the Docker build's `npm ci` refuses it. animals-frontend #588 https://github.com/DEFRA/trade-imports-animals-frontend/pull/588, ins-frontend #171 https://github.com/DEFRA/trade-imports-ins-frontend/pull/171, plants-frontend #227 https://github.com/DEFRA/trade-imports-plants-frontend/pull/227, routing-proxy #44 https://github.com/DEFRA/trade-imports-routing-proxy/pull/44, ins-administration #35 https://github.com/DEFRA/trade-imports-ins-administration/pull/35. Decide: leave them until vite accepts sass-embedded 2, or close them.
- sass 2.1.0, drafts, parked on vite (vite 8.4.4, the newest installable, still declares sass ^1.70.0): animals-frontend #590 https://github.com/DEFRA/trade-imports-animals-frontend/pull/590, ins-frontend #177 https://github.com/DEFRA/trade-imports-ins-frontend/pull/177, plants-frontend #232 https://github.com/DEFRA/trade-imports-plants-frontend/pull/232, defra-id-stub #60 https://github.com/DEFRA/trade-imports-defra-id-stub/pull/60. The changelog-driven job retries once an installable vite accepts sass 2. Decide: nothing, unless you want them closed.
- prototype #18: js-yaml 5.6.0, draft. js-yaml 5 makes `load()` throw on empty YAML; keeping today's behaviour needs a guard round each `yaml.load` call, which is not mechanical. Decide: approve the guard, or keep js-yaml on 4. https://github.com/DEFRA/trade-imports-prototype/pull/18
- auth #9: mockserver-client-java 7.6.0, draft (parked by you on 21 December). https://github.com/DEFRA/trade-imports-auth/pull/9
- prototype #21: @playwright/test 1.66.1, green. The prototype is outside the Playwright set, so no job takes it. Decide: merge or close. https://github.com/DEFRA/trade-imports-prototype/pull/21
- ins-tests: Scheduled Security Scans red on main (01:01), jobs "security-scans / Scan (security)" and "security-scans / Scan (security:active)": the ZAP scan, parked by you on 21 December. https://github.com/DEFRA/trade-imports-ins-tests/actions/runs/52199169378
- Alerts with a fix, open more than 7 days, with no pull request (parked by you on 21 December). Dependabot raised no pull request: take the fix by hand, or say why not.
  - animals-frontend: https://github.com/DEFRA/trade-imports-animals-frontend/security/dependabot/55 https://github.com/DEFRA/trade-imports-animals-frontend/security/dependabot/61
  - defra-id-stub: https://github.com/DEFRA/trade-imports-defra-id-stub/security/dependabot/155 https://github.com/DEFRA/trade-imports-defra-id-stub/security/dependabot/159
  - ins-administration: https://github.com/DEFRA/trade-imports-ins-administration/security/dependabot/20 https://github.com/DEFRA/trade-imports-ins-administration/security/dependabot/23 https://github.com/DEFRA/trade-imports-ins-administration/security/dependabot/29
  - ins-frontend: https://github.com/DEFRA/trade-imports-ins-frontend/security/dependabot/66 https://github.com/DEFRA/trade-imports-ins-frontend/security/dependabot/71 https://github.com/DEFRA/trade-imports-ins-frontend/security/dependabot/79
  - plants-frontend: https://github.com/DEFRA/trade-imports-plants-frontend/security/dependabot/38 https://github.com/DEFRA/trade-imports-plants-frontend/security/dependabot/44
  - plants-prototype: https://github.com/DEFRA/trade-imports-plants-prototype/security/dependabot/37 https://github.com/DEFRA/trade-imports-plants-prototype/security/dependabot/41 https://github.com/DEFRA/trade-imports-plants-prototype/security/dependabot/47
  - prototype: https://github.com/DEFRA/trade-imports-prototype/security/dependabot/1 https://github.com/DEFRA/trade-imports-prototype/security/dependabot/4
  - routing-proxy: https://github.com/DEFRA/trade-imports-routing-proxy/security/dependabot/20 https://github.com/DEFRA/trade-imports-routing-proxy/security/dependabot/23 https://github.com/DEFRA/trade-imports-routing-proxy/security/dependabot/29
- Security alerts with no fixed release in animals-backend, stub and reference-data, open since 23 December. No job can take them. Decide: dismiss as not affected, or wait for a release.
- The changelog-driven job's full agent was refused by the permission check on 25 December. Decide: whether to add a permission rule so the job's upgrades never stall on this.
- workspace #491 (the pre-push Sonar gate fix) and #505 (`tim npm exec` runs inside the repo): both green, waiting for your go. https://github.com/DEFRA/trade-imports-workspace/pull/491 https://github.com/DEFRA/trade-imports-workspace/pull/505
- Run /nightly-start again before 30 December 2026, when the crons expire.

## Merged (18)

- audit-ci 8.0.1, changelog-driven, one merge per run; it is now in every repo:
  - ins-administration #32: Fri 21:31, dev 0.27.0. https://github.com/DEFRA/trade-imports-ins-administration/pull/32
  - ins-frontend #175: Fri 23:31, dev 0.123.0. https://github.com/DEFRA/trade-imports-ins-frontend/pull/175
  - animals-frontend #585: Sat 00:31, dev 0.418.0. https://github.com/DEFRA/trade-imports-animals-frontend/pull/585
  - plants-frontend #230: Sat 01:31, dev 0.153.0. https://github.com/DEFRA/trade-imports-plants-frontend/pull/230
  - defra-id-stub #58: Sat 02:31, dev 0.45.0. https://github.com/DEFRA/trade-imports-defra-id-stub/pull/58
- @lhci/cli 0.18.0, changelog-driven, 9 evidence rows all not applicable:
  - animals-frontend #592: Sat 03:31, dev 0.419.0. https://github.com/DEFRA/trade-imports-animals-frontend/pull/592
  - ins-frontend #179: Sat 04:31, dev 0.124.0. https://github.com/DEFRA/trade-imports-ins-frontend/pull/179
  - plants-frontend #234: Sat 05:31, dev 0.154.0. https://github.com/DEFRA/trade-imports-plants-frontend/pull/234
- idm-stub #15: sass 2.1.0, changelog-driven, 28 evidence rows all clean, Fri 22:32, dev 0.10.0. https://github.com/DEFRA/trade-imports-idm-stub/pull/15
- Patch-and-minor groups, ci-is-enough, rebuilt by Dependabot without @lhci/cli:
  - animals-frontend #593 (7 packages): Sat 04:00, dev 0.420.0. https://github.com/DEFRA/trade-imports-animals-frontend/pull/593
  - ins-frontend #180 (7 packages): Sat 04:58, dev 0.125.0. https://github.com/DEFRA/trade-imports-ins-frontend/pull/180
  - plants-frontend #235 (8 packages): Sat 05:59, dev 0.155.0. https://github.com/DEFRA/trade-imports-plants-frontend/pull/235
- ins-administration #36: @hapi/crumb 9.1.0, cssnano 10.2.0, global-agent 4.1.11, vite 8.4.4, ci-is-enough, Fri 22:43, dev 0.28.0. https://github.com/DEFRA/trade-imports-ins-administration/pull/36
- defra-id-stub #59: @aws-sdk/client-s3 3.1193.0, global-agent 4.1.11, sass-loader 17.2.0, webpack 5.114.0, ci-is-enough, Fri 23:58, dev 0.44.0. https://github.com/DEFRA/trade-imports-defra-id-stub/pull/59
- auth #11: software.amazon.awssdk 2.61.5, ci-is-enough, Fri 21:55, dev 0.9.0. https://github.com/DEFRA/trade-imports-auth/pull/11
- ci-is-enough, merged in the Friday 21:54 run, do not deploy:
  - ins-tests #236 (@aws-sdk/client-sqs 3.1193.0). https://github.com/DEFRA/trade-imports-ins-tests/pull/236
  - prototype #20 (prettier 3.10.3). https://github.com/DEFRA/trade-imports-prototype/pull/20
  - workspace #506 (jscpd 5.4.4 in tim). https://github.com/DEFRA/trade-imports-workspace/pull/506

## Waiting

- ins-tests #218: security update, green, inside the 7-day cooldown. https://github.com/DEFRA/trade-imports-ins-tests/pull/218
- Dependabot's sass 2.x pull requests (red, like the drafts) wait on the sass drafts in the same repo: animals-frontend #587 https://github.com/DEFRA/trade-imports-animals-frontend/pull/587, defra-id-stub #57 https://github.com/DEFRA/trade-imports-defra-id-stub/pull/57, ins-frontend #169 https://github.com/DEFRA/trade-imports-ins-frontend/pull/169, plants-frontend #226 https://github.com/DEFRA/trade-imports-plants-frontend/pull/226.
- auth #8: Dependabot's mockserver-client-java 9.4.1, red on "Run Pull Request Checks", behind the draft #9. https://github.com/DEFRA/trade-imports-auth/pull/8
- prototype: Dependabot's js-yaml #12 waits on the draft #18 https://github.com/DEFRA/trade-imports-prototype/pull/12. elkjs #6 (to 0.12.2, a 0.x minor) is green and left for the changelog-driven job https://github.com/DEFRA/trade-imports-prototype/pull/6.
- Holds: stylelint 18.x (5 frontends, clashes with stylelint-config-gds), typescript 7.x (ins-tests, clashes with typescript-eslint), Spring Boot 4 and the Spring packages that need it (springdoc 3, openfeign 5, spring-cloud 2025.1+, spring-cloud-aws 4) across the Java services.
- Audit allowlist entries, owner Sam Farrington, besides those under "Needs you": one in routing-proxy until 25 January 2027, and 7 in prototype until 31 December, blocked by govuk-prototype-kit 14.0.6's bundled copies.
- No red main builds besides those under "Needs you". No alert is open on a cross-repo set member or a held package.

## Security alerts

| Repo | Critical | High | Moderate | Low | Oldest |
|---|---|---|---|---|---|
| animals-frontend | 0 | 0 | 2 | 0 | 52 days |
| animals-backend | 0 | 1 | 0 | 0 | 4 days |
| stub | 0 | 1 | 0 | 0 | 4 days |
| reference-data | 0 | 1 | 0 | 0 | 4 days |
| defra-id-stub | 0 | 0 | 2 | 0 | 40 days |
| idm-stub | 0 | 0 | 0 | 1 | 6 days |
| ins-frontend | 0 | 1 | 5 | 0 | 52 days |
| routing-proxy | 0 | 3 | 5 | 1 | 46 days |
| ins-administration | 0 | 1 | 5 | 0 | 27 days |
| ins-tests | 0 | 0 | 2 | 1 | 48 days |
| plants-frontend | 0 | 0 | 2 | 0 | 54 days |
| plants-prototype | 0 | 1 | 5 | 0 | 40 days |
| prototype | 0 | 9 | 4 | 0 | 17 days |

No open alerts: dynamics-gateway, address-book, ins-backend, auth, plants-backend, performance-tests, schemas, workspace.

## Drift

Not available: `tim deps drift --fetch` fails with "Cannot read properties of undefined (reading 'split')" (see "Needs you").

### Node

- Target: 3.2.13-node26.15.1 (Node 26.15.1, npm 11.21.3).
- Every repo is up to date on it. No security release, no older line, no new major.

## Job runs (169)

<details>
<summary>changelog-driven, Fri 21:31</summary>

- ins-administration #32: audit-ci 8.0.1, changelog-driven, merged 21:31. Publish green, deployed to dev as 0.27.0 at 21:32, settled 21:53.
- audit-ci 8.0.1 still waiting, green, one merge per run: defra-id-stub #58, animals-frontend #585, ins-frontend #175, plants-frontend #230.
- sass unparked: sass-loader 17.2.0 is installable and accepts sass 2. sass 2.1.0 (with sass-loader 17.2.0 where a repo has it) opened on chore/EUDPA-802-sass-2.1.0, 28 evidence rows, all clean, local checks green; compiled CSS byte-identical in defra-id-stub and idm-stub. vite 8.4's optional peer still names sass ^1, so npm warns but installs without a banned flag; no test compiles Sass through vite. CI not yet watched: animals-frontend #590, ins-frontend #177, plants-frontend #232, defra-id-stub #60, idm-stub #15.
- sass-embedded 2.0.0 stays parked: vite does not accept it yet.

</details>

<details>
<summary>deps-fix, Fri 21:54</summary>

- Merged, do not deploy, ci-is-enough: ins-tests #236 (@aws-sdk/client-sqs 3.1193.0), prototype #20 (prettier 3.10.3), workspace #506 (jscpd 5.4.4 in tim).
- auth #11: software.amazon.awssdk 2.61.5, ci-is-enough, merged 21:55. Publish green, deployed to dev as 0.9.0 at 21:57, settled 22:18.
- Waiting, green, ci-is-enough, for the next firings: ins-administration #36 (@hapi/crumb, cssnano, global-agent, vite), defra-id-stub #59 (@aws-sdk/client-s3, global-agent, sass-loader 17.2.0, webpack).
- Left for the changelog-driven job: animals-frontend #586, ins-frontend #176 and plants-frontend #231 carry @lhci/cli 0.18.0, a 0.x minor.
- prototype #21 (@playwright/test 1.66.1): prototype is outside the Playwright set; left for a person.
- ins-tests #218: security update, still inside the cooldown.

</details>

<details>
<summary>cross-repo-sets, Fri 22:18</summary>

- Nothing to move: after a fetch, no repo is behind on Playwright or the Node set.

</details>

<details>
<summary>changelog-driven, Fri 22:31</summary>

- sass 2.1.0 parked again in animals-frontend, defra-id-stub, ins-frontend and plants-frontend: the Docker build's `npm ci` refuses it (ERESOLVE), because vite 8.4.x declares an optional peer sass ^1.70.0. A local `npm install` only warned, so the canary did not catch it. The pull requests are drafts with that reason (animals-frontend #590, ins-frontend #177, plants-frontend #232, defra-id-stub #60); the job retries once an installable vite release accepts sass 2.
- idm-stub #15: sass 2.1.0 (no vite there), merged 22:32, deployed to dev as 0.10.0 at 22:33 (no settle for this repo).
- audit-ci 8.0.1: defra-id-stub #58 updated with main; animals-frontend #585 conflicted in its lockfile, so main was merged in and the lockfile changed only for audit-ci (local checks green, CI running); ins-frontend #175 and plants-frontend #230 green, waiting.

</details>

<details>
<summary>deps-fix, Fri 22:42</summary>

- ins-administration #36: @hapi/crumb 9.1.0, cssnano 10.2.0, global-agent 4.1.11, vite 8.4.4, ci-is-enough, merged 22:43. Publish green, deployed to dev as 0.28.0 at 22:43, settled 23:04.
- Waiting, green, for the next firing: defra-id-stub #59.

</details>

<details>
<summary>cross-repo-sets, Fri 23:05</summary>

- Node set: no repo behind, no security release.
- `tim deps drift` now fails with "Cannot read properties of undefined (reading 'split')" (it ran at 22:18). It worked before any repo's packageManager changed, so the cause is in what it reads now. Playwright was level at 22:18 and nothing has moved it since, so no move is due. Needs fixing in tim before the next set check. Needs you: a workflow to find and fix it was refused by the permission check at 23:06 ("undermining oversight"); approve it, or fix it attended.

</details>

<details>
<summary>changelog-driven, Fri 23:31</summary>

- ins-frontend #175: audit-ci 8.0.1, merged 23:31. Publish green, deployed to dev as 0.123.0 at 23:33, settled 23:57.
- audit-ci 8.0.1 still waiting, green, one merge per run: defra-id-stub #58, animals-frontend #585, plants-frontend #230.

</details>

<details>
<summary>deps-fix, Fri 23:57</summary>

- defra-id-stub #59: @aws-sdk/client-s3 3.1193.0, global-agent 4.1.11, sass-loader 17.2.0, webpack 5.114.0, ci-is-enough, merged 23:58. Publish green, deployed to dev as 0.44.0 at 23:59, settled 00:26.
- The deps-fix queue is empty, apart from ins-tests #218 in the cooldown and the frontend groups left for the changelog-driven job.

</details>

<details>
<summary>cross-repo-sets, Sat 00:27</summary>

- Node set: no repo behind. `tim deps drift` still fails (see Friday 23:05), so the Playwright check rests on the 22:18 reading.

</details>

<details>
<summary>changelog-driven, Sat 00:31</summary>

- animals-frontend #585: audit-ci 8.0.1, merged 00:31. Publish green, deployed to dev as 0.418.0 at 00:34, settled 00:58.
- audit-ci 8.0.1 still waiting, green: defra-id-stub #58, plants-frontend #230.

</details>

<details>
<summary>deps-fix, Sat 00:59</summary>

- New groups animals-frontend #591 and ins-frontend #178 (replacing #586 and #176) carry @lhci/cli 0.18.0, changelog-driven: left for the changelog-driven job, with plants-frontend #231. Nothing for deps-fix to merge.

</details>

<details>
<summary>cross-repo-sets, Sat 00:59</summary>

- Node set: no repo behind. `tim deps drift` still fails.

</details>

<details>
<summary>changelog-driven, Sat 01:31</summary>

- plants-frontend #230: audit-ci 8.0.1, merged 01:31. Publish green, deployed to dev as 0.153.0 at 01:34, settled 01:58.
- defra-id-stub #58 (audit-ci 8.0.1): updated with main again, the last of that upgrade.
- @lhci/cli 0.18.0 opened on chore/EUDPA-802-lhci-cli-0.18.0: 9 evidence rows from the 0.18.0 release notes, all not applicable; Lighthouse moves to 13.9.0, and the repos assert only category scores. Local checks and a strict `npm ci` green; the Lighthouse check itself runs only in CI. CI not yet watched: animals-frontend #592, ins-frontend #179, plants-frontend #234. Once these merge, Dependabot rebuilds the frontend groups (#591, #178, #231) without @lhci/cli.

</details>

<details>
<summary>deps-fix and cross-repo-sets, Sat 01:59</summary>

- plants-frontend #233 (replacing #231) also carries @lhci/cli 0.18.0: left for the changelog-driven job. Nothing for deps-fix to merge.
- Node set: no repo behind. `tim deps drift` still fails.

</details>

<details>
<summary>changelog-driven, Sat 02:31</summary>

- defra-id-stub #58: audit-ci 8.0.1, merged 02:31. Publish green, deployed to dev as 0.45.0 at 02:32, settled 02:58. audit-ci 8.0.1 is now in every repo.
- @lhci/cli 0.18.0: all three pull requests green, "E2E Tests" and the Lighthouse check included: animals-frontend #592, ins-frontend #179, plants-frontend #234. One merge per run from the next firing.

</details>

<details>
<summary>deps-fix and cross-repo-sets, Sat 02:58</summary>

- No new Dependabot pull requests; nothing for deps-fix to merge.
- Node set: no repo behind. `tim deps drift` still fails.

</details>

<details>
<summary>changelog-driven, Sat 03:31</summary>

- animals-frontend #592: @lhci/cli 0.18.0, merged 03:31. Publish green, deployed to dev as 0.419.0 at 03:35, settled 03:59.
- @lhci/cli 0.18.0 still waiting, green: ins-frontend #179, plants-frontend #234.

</details>

<details>
<summary>deps-fix and cross-repo-sets, Sat 04:00</summary>

- animals-frontend #593: patch-and-minor group of 7 (@hapi/crumb, @ministryofjustice/frontend, cssnano, global-agent, puppeteer, sass-loader, webpack), rebuilt by Dependabot without @lhci/cli, ci-is-enough, merged 04:00. Publish green, deployed to dev as 0.420.0 at 04:03, settled 04:27.
- Node set: no repo behind. `tim deps drift` still fails.

</details>

<details>
<summary>changelog-driven, Sat 04:31</summary>

- ins-frontend #179: @lhci/cli 0.18.0, merged 04:31. Publish green, deployed to dev as 0.124.0 at 04:33, settled 04:57.
- @lhci/cli 0.18.0 still waiting, green: plants-frontend #234.

</details>

<details>
<summary>deps-fix and cross-repo-sets, Sat 04:57</summary>

- ins-frontend #180: patch-and-minor group of 7, rebuilt by Dependabot without @lhci/cli, ci-is-enough, merged 04:58. Publish green, deployed to dev as 0.125.0 at 04:59, settled 05:23.
- Dependabot now offers sass and sass-embedded 2.2.0 (ins-frontend #169, #171); both stay parked on vite.
- Node set: no repo behind. `tim deps drift` still fails.

</details>

<details>
<summary>changelog-driven, Sat 05:31</summary>

- plants-frontend #234: @lhci/cli 0.18.0, merged 05:31. Publish green, deployed to dev as 0.154.0 at 05:33, settled 05:58. @lhci/cli 0.18.0 is now in all three frontends.

</details>

<details>
<summary>deps-fix and cross-repo-sets, Sat 05:58</summary>

- plants-frontend #235: patch-and-minor group of 8, rebuilt by Dependabot without @lhci/cli, ci-is-enough, merged 05:59. Publish green, deployed to dev as 0.155.0 at 06:01, settled 06:26.
- Sass 2.2.0 pull requests (plants-frontend #226, #227) stay parked on vite.
- Node set: no repo behind. `tim deps drift` still fails.

</details>

<details>
<summary>changelog-driven, Sat 06:31</summary>

- Nothing to merge: the job's open pull requests are all drafts. sass 2.1.0 (animals-frontend #590, ins-frontend #177, plants-frontend #232, defra-id-stub #60) and sass-embedded stay parked: the newest installable vite, 8.4.4, still declares sass and sass-embedded ^1.70.0. auth #9 (mockserver) and prototype #18 (js-yaml) wait for a person.
- No changelog-driven Dependabot pull request is open apart from the parked sass ones. This run did not search the registries for other new majors; the next firing does.

</details>

<details>
<summary>deps-fix, Sat 06:33</summary>

- Nothing to merge. ins-tests #218 (security update) is green but its release is still inside the 7-day cooldown: waiting.
- Every other open Dependabot pull request is a major or a 0.x minor (sass, sass-embedded, mockserver-client-java, js-yaml, elkjs), left for the changelog-driven job, or a prototype Playwright move left for a person (#21).

</details>

<details>
<summary>cross-repo-sets, Sat 06:41</summary>

- Node set: no repo behind, no security release.
- Playwright: `tim deps drift` still fails, but the newest installable @playwright/test is 1.66.1, the version the set moved to on 25 December, so no move is due.

</details>

<details>
<summary>changelog-driven, Sat 07:31</summary>

- Nothing to merge: the job's open pull requests are still drafts (sass 2.1.0 ×4 parked on vite 8.4.4's sass ^1 peer; auth #9 mockserver and prototype #18 js-yaml for a person).
- Candidates checked: govuk-frontend 6.6.0 is the newest installable and every frontend is on it. Maven drift lists one changelog-driven move, mockserver-client-java in auth, which draft #9 already covers. npm majors could not be listed: `tim deps drift` still fails, so the open Dependabot majors (sass, sass-embedded, js-yaml, elkjs) were the only npm candidates seen, all parked or for a person.

</details>

<details>
<summary>deps-fix, Sat 07:33</summary>

- No new Dependabot pull requests. ins-tests #218 (security update) still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sat 07:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable is still 1.66.1, the set's version; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sat 08:31</summary>

- No change: the same six drafts; vite 8.4.4 is still the newest installable and still declares sass ^1.70.0, so sass 2 stays parked. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sat 08:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sat 08:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sat 09:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sat 09:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sat 09:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sat 10:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sat 10:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sat 10:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sat 11:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sat 11:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sat 11:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sat 12:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sat 12:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sat 12:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sat 13:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sat 13:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sat 13:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sat 14:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sat 14:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sat 14:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sat 15:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sat 15:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sat 15:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sat 16:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sat 16:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sat 16:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sat 17:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sat 17:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sat 17:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sat 18:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sat 18:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sat 18:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sat 19:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sat 19:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sat 19:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sat 20:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sat 20:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sat 20:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sat 21:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sat 21:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sat 21:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sat 22:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sat 22:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sat 22:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sat 23:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sat 23:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sat 23:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sun 00:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sun 00:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sun 00:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sun 01:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sun 01:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sun 01:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sun 02:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sun 02:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sun 02:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sun 03:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sun 03:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sun 03:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sun 04:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sun 04:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sun 04:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sun 05:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sun 05:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sun 05:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sun 06:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sun 06:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sun 06:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sun 07:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sun 07:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sun 07:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sun 08:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sun 08:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sun 08:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sun 09:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sun 09:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sun 09:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sun 10:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sun 10:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sun 10:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sun 11:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sun 11:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sun 11:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sun 12:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sun 12:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sun 12:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sun 13:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sun 13:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sun 13:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sun 14:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sun 14:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sun 14:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sun 15:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sun 15:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sun 15:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sun 16:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sun 16:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sun 16:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sun 17:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sun 17:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sun 17:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sun 18:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sun 18:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sun 18:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sun 19:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sun 19:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sun 19:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sun 20:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sun 20:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sun 20:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sun 21:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sun 21:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sun 21:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sun 22:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sun 22:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sun 22:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Sun 23:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Sun 23:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Sun 23:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Mon 00:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Mon 00:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Mon 00:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Mon 01:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Mon 01:33</summary>

- No new Dependabot pull requests; ins-tests #218 still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Mon 01:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Mon 02:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Mon 02:33</summary>

- No new Dependabot pull requests. ins-tests #218 (security update) still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Mon 02:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Mon 03:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Mon 03:33</summary>

- No new Dependabot pull requests. ins-tests #218 (security update) still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Mon 03:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Mon 04:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Mon 04:33</summary>

- No new Dependabot pull requests. ins-tests #218 (security update) still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Mon 04:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Mon 05:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start.

</details>

<details>
<summary>deps-fix, Mon 05:33</summary>

- No new Dependabot pull requests. ins-tests #218 (security update) still inside the cooldown. Nothing to merge.

</details>

<details>
<summary>cross-repo-sets, Mon 05:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>

<details>
<summary>changelog-driven, Mon 06:31</summary>

- No change: the same six drafts; vite 8.4.4 still declares sass ^1.70.0. Nothing to merge or start (and under 80 minutes left, so no merge in a repo that deploys).

</details>

<details>
<summary>deps-fix, Mon 06:33</summary>

- No new Dependabot pull requests. ins-tests #218 (security update) still inside the cooldown. Nothing to merge; under 80 minutes left, so no merge in a repo that deploys.

</details>

<details>
<summary>cross-repo-sets, Mon 06:41</summary>

- Node set: no repo behind, no security release. Playwright: newest installable still 1.66.1; no move due (`tim deps drift` still fails).

</details>
