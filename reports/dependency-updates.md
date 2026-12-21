# Nightly digest, 21 December 2026

Window: Friday 21:00 to Monday 07:00. Ran at 07:35: the 07:13 digest firing did not arrive, so the session ran it late. No job ran from Saturday 12:28 to Monday 04:28: those hourly firings queued and did not run (see "Missed firings" under Job runs).

## Needs you (15)

- animals-frontend `main` is red. Publish failed after #571 merged at 04:31, so #571 never reached dev, and the scheduled "Check Pull Request" run on main failed at 07:02 ("Run Pull Request Checks"). Cause: hard-coded arrival dates in test support and the Lighthouse seed, now in the past. The fix is #573, green on every check, not yet independently reviewed. Decide: review and merge #573, then rerun Publish. https://github.com/DEFRA/trade-imports-animals-frontend/pull/573 https://github.com/DEFRA/trade-imports-animals-frontend/actions/runs/50728660103 https://github.com/DEFRA/trade-imports-animals-frontend/actions/runs/50747784382
- animals-frontend #572: eslint 10.17.0, red ("Run Pull Request Checks", Lighthouse CI) from the same date fault on main. Clears once #573 merges. https://github.com/DEFRA/trade-imports-animals-frontend/pull/572
- workspace #479: tim's Node set target no longer proposes a downgrade. Green. Decide: merge it, then the Node set can be unparked. https://github.com/DEFRA/trade-imports-workspace/pull/479
- workspace #480: removes docs/onboarding/generator, which makes #473, #474, #476 and #477 and the workspace's generator alerts moot. Green. Decide: merge it, then delete the folder's untracked node_modules by hand. https://github.com/DEFRA/trade-imports-workspace/pull/480
- workspace #481: lists trade-imports-auth in nightly.md as deployed by hand, so it merges with no deployment wait. Green. Decide: merge it. https://github.com/DEFRA/trade-imports-workspace/pull/481
- Frontend `overrides`: one override in animals-frontend and ins-frontend holds a package below its security fix (https://github.com/DEFRA/trade-imports-animals-frontend/security/dependabot/56, https://github.com/DEFRA/trade-imports-ins-frontend/security/dependabot/67); its parent now asks for the fixed range itself. A `tmp` override does nothing. Decide: remove both in the three frontends, and point `hapi-pulse > joi` at `"$joi"` in animals-frontend and plants-frontend.
- idm-stub #4: security update, red and conflicting. Dependabot cannot rebase it because the config entry that raised it is gone, and asks for it to be closed. Decide: close it. https://github.com/DEFRA/trade-imports-idm-stub/pull/4
- idm-stub #5 (security update) and performance-tests #72: majors that only move a transitive dependency. No nightly procedure covers a transitive major. Decide: whether a transitive major that every parent's range accepts counts as ci-is-enough. https://github.com/DEFRA/trade-imports-idm-stub/pull/5 https://github.com/DEFRA/trade-imports-performance-tests/pull/72
- auth #9: mockserver-client-java 7.6.0, draft. One evidence row needs a person: from 7.5.0, `verify(never())` and `once()` fail when MockServer's event log has evicted entries, and CompleteSignInIT uses both. Decide: accept or refuse that row. https://github.com/DEFRA/trade-imports-auth/pull/9
- dotenv in idm-stub, parked at 17.4.2: 17.0.0 makes `dotenv/config` print a plain-text line beside the JSON logs on every start. Decide: accept the line, set `DOTENV_CONFIG_QUIET=true`, or take 18.0.10 (Dependabot's #8), which is quiet again. https://github.com/DEFRA/trade-imports-idm-stub/pull/8
- auth #4, #5, #6: GitHub Actions majors (setup-java 6, checkout 7, cache 6). No nightly procedure covers an action major. Decide: take them by hand or leave them. https://github.com/DEFRA/trade-imports-auth/pull/4 https://github.com/DEFRA/trade-imports-auth/pull/5 https://github.com/DEFRA/trade-imports-auth/pull/6
- ins-tests `main`: "Scheduled Security Scans" red at 01:05 (security-scans / Scan (security) and Scan (security:active)). https://github.com/DEFRA/trade-imports-ins-tests/actions/runs/50705099944
- stub: the "Dependabot Updates" run on main failed on 19 December (job "Dependabot"). https://github.com/DEFRA/trade-imports-stub/actions/runs/50481974878
- Alerts with a fix, open more than 7 days, with no pull request. Dependabot raised no pull request: take the fix by hand, or say why not.
  - animals-frontend: https://github.com/DEFRA/trade-imports-animals-frontend/security/dependabot/55 /61 /65
  - defra-id-stub: https://github.com/DEFRA/trade-imports-defra-id-stub/security/dependabot/155 /159 /162
  - ins-administration: https://github.com/DEFRA/trade-imports-ins-administration/security/dependabot/20 /23 /29
  - ins-frontend: https://github.com/DEFRA/trade-imports-ins-frontend/security/dependabot/66 /71 /75 /79
  - ins-tests: https://github.com/DEFRA/trade-imports-ins-tests/security/dependabot/23
  - performance-tests: https://github.com/DEFRA/trade-imports-performance-tests/security/dependabot/4 /7
  - plants-frontend: https://github.com/DEFRA/trade-imports-plants-frontend/security/dependabot/38 /44 /48
  - routing-proxy: https://github.com/DEFRA/trade-imports-routing-proxy/security/dependabot/20 /23 /29
  - plants-prototype: https://github.com/DEFRA/trade-imports-plants-prototype/security/dependabot/35 /37 /41 /43 /45 /46 (it takes dependencies through its upstream sync)
  - stub: https://github.com/DEFRA/trade-imports-stub/security/dependabot/2 /3 /5
  - reference-data: https://github.com/DEFRA/trade-imports-reference-data/security/dependabot/2 /3 /5
  - workspace: https://github.com/DEFRA/trade-imports-workspace/security/dependabot/1 /27 /46 (#480 removes the folder they are in)
- The session stalled: no nightly job ran from Saturday 12:28 to Monday 04:28, and the 07:13 digest firing did not arrive. Decide: check the always-on session.

## Merged (14)

- defra-id-stub #49: security update, merged Fri 21:33, deployed to dev. https://github.com/DEFRA/trade-imports-defra-id-stub/pull/49
- ins-tests #220: eslint 10.17.0, ci-is-enough, merged Fri 21:34 (does not deploy). https://github.com/DEFRA/trade-imports-ins-tests/pull/220
- performance-tests #69: eslint 10.17.0, ci-is-enough, merged Fri 21:34 (does not deploy). https://github.com/DEFRA/trade-imports-performance-tests/pull/69
- workspace #475: react-icons 5.7.0, ci-is-enough, merged Fri 21:34. https://github.com/DEFRA/trade-imports-workspace/pull/475
- workspace #470: cross-spawn 7.1.2 (tim), ci-is-enough, merged Fri 21:46. https://github.com/DEFRA/trade-imports-workspace/pull/470
- performance-tests #71: security update (lockfile refresh), merged Fri 21:51. https://github.com/DEFRA/trade-imports-performance-tests/pull/71
- ins-tests #221: patch-and-minor group of 3, ci-is-enough, merged Fri 21:57. https://github.com/DEFRA/trade-imports-ins-tests/pull/221
- routing-proxy #34: security update, merged Fri 22:03, deployed to dev. https://github.com/DEFRA/trade-imports-routing-proxy/pull/34
- auth #3: mockserver-client-java 5.15.0 to 6.1.0, changelog-driven, evidence clean, merged Fri 22:54. Published; auth is deployed by hand, so no dev deployment followed. https://github.com/DEFRA/trade-imports-auth/pull/3
- auth #7: patch-and-minor group of 10 (Spring Boot 3.5.16 and others), ci-is-enough, merged Sat 08:30. Deployed by hand. https://github.com/DEFRA/trade-imports-auth/pull/7
- routing-proxy #35: security update (lockfile refresh), merged Sat 09:41, deployed to dev. https://github.com/DEFRA/trade-imports-routing-proxy/pull/35
- defra-id-stub #50: security update (lockfile refresh), merged Sat 10:30, deployed to dev. https://github.com/DEFRA/trade-imports-defra-id-stub/pull/50
- stub #54: patch-and-minor group of 2 (AWS SDK), ci-is-enough, merged Sat 11:30, deployed to dev. https://github.com/DEFRA/trade-imports-stub/pull/54
- animals-frontend #571: patch-and-minor group of 4, ci-is-enough, merged Mon 04:31. Not deployed: Publish failed on main's date fault (see Needs you). https://github.com/DEFRA/trade-imports-animals-frontend/pull/571
- Merged by a person, outside the jobs: the 18 EUDPA-920 Dependabot config pull requests (Fri 21:09 to Sat 03:17), and idm-stub #9 (adopts audit-ci), Sat 08:05, deployed. https://github.com/DEFRA/trade-imports-idm-stub/pull/9

## Waiting

- Green, for a merge slot in the repos that deploy (one per run), next window: animals-backend #170, reference-data #61, defra-id-stub #46 and #51, idm-stub #6 and #7, dynamics-gateway #54, address-book #47, ins-frontend #159 and #160, routing-proxy #36, ins-backend #54, ins-administration #27, plants-frontend #216 and #217, plants-backend #38.
- ins-tests #218: security update, waiting for the npm cooldown to pass on 25 December. https://github.com/DEFRA/trade-imports-ins-tests/pull/218
- Holds (8), all re-checked this window, all stay: stylelint 18.x (5 repos, clashes with stylelint-config-gds); typescript 7.x (ins-tests, clashes with typescript-eslint); spring-boot-starter-parent 4.x (8 repos, EUDPA-852); springdoc-openapi-starter-webmvc-ui 3.x (8 repos; 3.3.0 tried Monday, still needs Spring Boot 4); spring-cloud-starter-openfeign 5.x (5 repos); spring-cloud-dependencies 2025.1 to 2027 (1 repo); spring-cloud-aws-dependencies and spring-cloud-aws-starter-sqs 4.x (1 repo each). The Spring ones clash with Spring Boot 4.
- Playwright set: 1.66.1 and @playwright/cli 0.1.27 clear the cooldown on 24 December; the cross-repo-sets job moves them then. When it does, check ins-tests' Dockerfile stopgap that copies Node 26.15.1 over the Playwright image's Node.
- Node set: parked since 18 December by the cross-repo-sets job, because tim's target was a downgrade. Waits for workspace #479.
- Audit allowlist: routing-proxy GHSA-4528-x5fx-h6hg, expires 25 January 2027, owner Sam Farrington. Fix blocked: hapi-pulse 4.0.0 pins joi ~18.2.1 and blankie 5.0.0 pins @hapi/joi ^17.1.0.
- No other repo or tim has an allowlist entry. Red main builds and alerts are under Needs you.

## Security alerts

| Repo | Critical | High | Moderate | Low | Oldest |
|---|---|---|---|---|---|
| animals-frontend | 0 | 0 | 4 | 0 | 45 days |
| defra-id-stub | 0 | 0 | 3 | 0 | 33 days |
| idm-stub | 0 | 0 | 3 | 0 | 5 days |
| ins-administration | 0 | 0 | 3 | 0 | 20 days |
| ins-frontend | 0 | 0 | 5 | 0 | 45 days |
| ins-tests | 0 | 0 | 3 | 1 | 41 days |
| performance-tests | 0 | 0 | 2 | 0 | 33 days |
| plants-frontend | 0 | 0 | 3 | 0 | 47 days |
| plants-prototype | 0 | 0 | 6 | 1 | 33 days |
| reference-data | 0 | 0 | 4 | 0 | 188 days |
| routing-proxy | 0 | 2 | 3 | 1 | 39 days |
| stub | 0 | 0 | 4 | 0 | 188 days |
| workspace | 0 | 3 | 0 | 0 | 124 days |

No open alerts: animals-backend, address-book, auth, dynamics-gateway, ins-backend, plants-backend, schemas.

## Drift

### Available, not taken yet

| Package | Version | Repos | Why not yet |
|---|---|---|---|
| @aws-sdk/client-s3 | 3.1189.0 | defra-id-stub | Pull request open: #46 https://github.com/DEFRA/trade-imports-defra-id-stub/pull/46 |
| @hapi/hapi, @hapi/inert, ioredis, jose, oidc-provider, sass | 21.4.14, 7.1.3, 6.1.1, 6.3.1, 9.16.1, 1.109.0 | idm-stub | Pull request open: #7 https://github.com/DEFRA/trade-imports-idm-stub/pull/7 |
| neostandard | 0.14.2 | idm-stub | Pull request open: #6 https://github.com/DEFRA/trade-imports-idm-stub/pull/6 |
| cssnano, puppeteer | 10.1.1, 26.1.0 | ins-frontend, plants-frontend | Pull request open: ins-frontend #159 https://github.com/DEFRA/trade-imports-ins-frontend/pull/159, plants-frontend #216 https://github.com/DEFRA/trade-imports-plants-frontend/pull/216 |
| jsdom | 31.3.0 | plants-frontend | Pull request open: #216 https://github.com/DEFRA/trade-imports-plants-frontend/pull/216 |
| @types/node, acorn | 26.6.12, 8.19.2 | tim | Pull request open: #473 https://github.com/DEFRA/trade-imports-workspace/pull/473 |
| @aws-sdk/client-sqs | 3.1194.0 | ins-tests | Inside the 7-day npm cooldown: 3.1190.0 is installable from 21 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| @hapi/crumb | 9.1.0 | animals-frontend, ins-administration, ins-frontend, plants-frontend, routing-proxy | Inside the 7-day npm cooldown: 9.1.0 is installable from 25 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| @lhci/cli | 0.18.0 | animals-frontend, ins-frontend, plants-frontend | Inside the 7-day npm cooldown: 0.18.0 is installable from 24 December 2026. It is then for the changelog-driven job. |
| @ministryofjustice/frontend | 13.1.0 | animals-frontend | Inside the 7-day npm cooldown: 13.1.0 is installable from 24 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| @ministryofjustice/frontend | 13.0.1 | ins-frontend, plants-frontend | Pull request open: ins-frontend #159, plants-frontend #216 |
| @playwright/cli | 0.1.27 | ins-tests | Inside the 7-day npm cooldown: 0.1.27 is installable from 24 December 2026. It is then for the cross-repo-sets job, which moves the playwright set in every repo at once. |
| @playwright/test, playwright | 1.66.1 | tim, animals-frontend, ins-frontend, ins-tests, plants-frontend | Inside the 7-day npm cooldown: 1.66.1 is installable from 24 December 2026. It is then for the cross-repo-sets job, which moves the playwright set in every repo at once. |
| audit-ci | 8.1.0 | 11 repos | Inside the 7-day npm cooldown: 8.0.0 is installable from 23 December 2026. It is then for the changelog-driven job. |
| browserstack-node-sdk | 1.81.10 | ins-tests | Inside the 7-day npm cooldown: 1.81.8 is installable from 21 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| cssnano | 10.2.0 | animals-frontend, defra-id-stub, ins-administration, routing-proxy | Inside the 7-day npm cooldown: 10.2.0 is installable from 25 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| dotenv | 18.0.10 | idm-stub | Parked at 17.4.2 by the changelog-driven job on 19 December 2026: needs a person (see Needs you). |
| eslint | 10.17.0 | 8 repos | Installable since 18 December 2026. It is for the deps-fix job, from Dependabot's pull request, which has until 21 December 2026 before it is flagged. |
| global-agent | 4.1.10 | animals-frontend, defra-id-stub, ins-administration, plants-frontend | Installable since 19 December 2026. It is for the deps-fix job, from Dependabot's pull request, which has until 22 December 2026 before it is flagged. |
| ioredis | 6.2.0 | animals-frontend, defra-id-stub, ins-administration, ins-frontend, plants-frontend | Inside the 7-day npm cooldown: 6.2.0 is installable from 21 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| js-yaml | 5.6.1 | tim | Inside the 7-day npm cooldown: 5.6.1 is installable from 26 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| jscpd | 5.4.4 | tim | Inside the 7-day npm cooldown: 5.4.4 is installable from 24 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| jsdom | 31.3.0 | animals-frontend | Installable since 20 December 2026. It is for the deps-fix job, from Dependabot's pull request, which has until 23 December 2026 before it is flagged. |
| lint-staged | 17.7.1 | animals-frontend, ins-tests | Inside the 7-day npm cooldown: 17.7.1 is installable from 27 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| mongodb | 7.10.1 | animals-frontend, ins-tests | Inside the 7-day npm cooldown: 7.10.1 is installable from 23 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| npm | 12.2.3 | animals-frontend, ins-frontend, performance-tests, plants-frontend | It is the npm version packageManager names. The cross-repo-sets job moves it with the Node set, as tim deps node status gives it. |
| prettier | 3.10.3 | 8 repos | Installable since 21 December 2026. It is for the deps-fix job, from Dependabot's pull request, which has until 24 December 2026 before it is flagged. |
| puppeteer | 26.3.0 | animals-frontend | Inside the 7-day npm cooldown: 26.2.0 is installable from 22 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| sass, sass-embedded | 2.2.0 | animals-frontend, defra-id-stub, ins-administration, ins-frontend, plants-frontend, routing-proxy | Inside the 7-day npm cooldown: 2.0.0 is installable from 23 December 2026. It is then for the changelog-driven job. |
| sass-loader | 17.2.0 | animals-frontend, defra-id-stub, ins-frontend, plants-frontend | Inside the 7-day npm cooldown: 17.2.0 is installable from 25 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| stylelint | 18.2.0 | animals-frontend, ins-administration, ins-frontend, plants-frontend, routing-proxy | Held at 18.x since 19 November 2026, as it clashes with stylelint-config-gds. |
| testcontainers | 12.2.3 | animals-frontend, defra-id-stub, idm-stub, plants-frontend | Inside the 7-day npm cooldown: 12.2.3 is installable from 21 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| tsx | 4.23.16 | ins-tests | Installable since 19 December 2026. It is for the deps-fix job, from Dependabot's pull request, which has until 22 December 2026 before it is flagged. |
| typescript | 7.1.2 | ins-tests | Held at 7.x since 19 November 2026, as it clashes with typescript-eslint. |
| typescript-eslint | 8.76.0 | ins-tests | Inside the 7-day npm cooldown: 8.76.0 is installable from 21 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| vite | 8.4.4 | ins-administration, routing-proxy | Inside the 7-day npm cooldown: 8.4.3 is installable from 21 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| webpack | 5.114.1 | animals-frontend, defra-id-stub, ins-frontend, plants-frontend | Inside the 7-day npm cooldown: 5.114.0 is installable from 25 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| webpack-assets-manifest | 6.5.7 | animals-frontend, defra-id-stub, ins-frontend, plants-frontend | Inside the 7-day npm cooldown: 6.5.7 is installable from 23 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |

### Worth flagging

Nothing. Every release tim flagged has an open Dependabot pull request (listed above).

Behind in 11 repos: 32 major, 49 minor, 42 patch.

### Node

- tim, defra-id-stub, idm-stub, ins-administration, ins-tests, routing-proxy, schemas: Node 26.15.1, up to date.
- animals-frontend, ins-frontend, plants-frontend: Node 26.15.1 on 3.2.13-node26.15.1, npm 11.19.0, behind (image), only on npm.
- performance-tests: Node 26.15.1, npm 11.19.0, behind (npm).
- Target: 3.2.12-node26.14.0 (Node 26.14.0, npm 11.21.3), below what every repo runs: the fault #479 fixes.
- Security release: none. Older lines: none. Major: none.
- Parked: the Node line move, since 18 December, waiting for #479.

## Job runs (27)

<details>
<summary>deps-fix, Fri 21:28</summary>

- defra-id-stub #49: security update, merged 21:33. Publish green, deployed to dev 21:35, settled to 22:02.
- routing-proxy #34: security update, merged 22:03. Publish green, deployed to dev 22:05, no CDP runs so no settle.
- ins-tests #220 and performance-tests #69: eslint 10.17.0, merged 21:34.
- workspace #475: react-icons 5.7.0 (onboarding generator), merged 21:34.
- workspace #470: cross-spawn 7.1.2 (tim), behind, updated from main, merged 21:46.
- ins-tests #221: patch-and-minor group of 3, red E2E from a GitHub clone timeout while the stack started, green after Dependabot's rebase, merged 21:57.
- performance-tests #71: security update (lockfile refresh), raised and merged 21:51. Its smoke run timed out cloning from GitHub once, and passed on one rerun.
- routing-proxy #35 and defra-id-stub #50: security updates (lockfile refresh), raised, green, waiting for a merge slot.
- idm-stub #4, ins-tests #217 and #218: security updates, waiting for the npm cooldown.
- idm-stub #5: security update that moves a major, left for changelog-driven.
- workspace #473, #474, #476, #477 (onboarding generator): left for changelog-driven.
- animals-frontend #571, stub #54, defra-id-stub #46, ins-frontend #159, plants-frontend #216: green, waiting for a merge slot.
- Run ended under the turns rule after one more merge in the repos that deploy.
- Lockfile refreshes on chore/EUDPA-802-security-refresh-2026-12-21: performance-tests (#71, merged), routing-proxy (#35), defra-id-stub (#50).
- Lockfile refresh pinned, no pull request: a parent's declared range keeps the package below the fix, in animals-frontend, defra-id-stub, ins-administration, ins-frontend, plants-frontend, ins-tests, routing-proxy and performance-tests (alert links under Needs you).
- Lockfile refresh stopped, needs a person: in animals-frontend and ins-frontend, the repo's own package.json `overrides` holds the package below its fix.
- Not refreshed: plants-prototype (upstream sync), the workspace's onboarding generator (no lockfile), Maven alerts in stub and reference-data (not mechanical).
- Allowlist: routing-proxy's one entry is not due. None written, renewed or taken.
- Holds re-checked (8): no release to try. All holds stay.
- Both CI failures (ins-tests #221 E2E, performance-tests #71 smoke) were GitHub clone timeouts; each went green on a rerun.

</details>

<details>
<summary>cross-repo-sets, Fri 22:10</summary>

- No open cross-repo-sets pull requests, and the state held no moves.
- playwright: current on 1.66.0, and ins-tests on @playwright/cli 0.1.26. 1.66.1 and cli 0.1.27 are in the cooldown until 24 December. No move.
- playwright, for the next move: ins-tests' Dockerfile copies the Node 26.15.1 binary over the Playwright image's Node 26.15.0 as a stopgap.
- node: no move, parked. `tim deps node status` gave a target of Node 26.14.0 on 3.2.12-node26.14.0, below the 26.15.1 on 3.2.13-node26.15.1 every repo runs, and called four repos behind only on npm. That move would downgrade Node, so the job did not start it. The fault is in `tim/src/deps/node-runtime/target.js`.
- Holds: none cover a cross-repo set member.

</details>

<details>
<summary>changelog-driven, Fri 22:13</summary>

- auth #3: mockserver-client-java 5.15.0 to 6.1.0, evidence clean (112 rows, all not applicable), every check green, merged 22:54. Publish passed, but no dev deployment appeared within 40 minutes: auth's deployment file holds one manual 0.1.0 deployment, so auth does not deploy on merge. Merges in the repos that deploy stopped for the window.
- Before that merge, the run waited for a person's merge, plants-frontend #214 at 22:30, to deploy and settle.
- Parked: dotenv 16.6.1 to 17.4.2 in idm-stub, which then had no `audit-ci.jsonc`.
- Left for a person: idm-stub #5 (security update) and performance-tests #72, majors of a transitive dependency.
- Left for a person: the workspace onboarding generator pull requests #473, #474, #476, #477. This job never switches the workspace checkout.
- govuk-frontend is not behind. Every other major is held or inside the cooldown.
- Created the `nightly` label in trade-imports-auth.

</details>

<details>
<summary>deps-fix, Fri 23:36</summary>

- No merges in the repos that deploy: auth #3's deployment never appeared. The repos that do not deploy had nothing ready.
- Green, waiting: animals-frontend #571, stub #54, ins-frontend #159, defra-id-stub #50 (security update), routing-proxy #35 (security update), idm-stub #6, plants-frontend #217.
- Red from GitHub clone timeouts, green after one rerun: defra-id-stub #46 and #51, idm-stub #7, plants-frontend #216.
- plants-backend #38 and routing-proxy #36: red E2E from clone timeouts on the first run and one rerun, left for a later run.
- idm-stub #4 and ins-tests #218: security updates, waiting for the npm cooldown.
- idm-stub #8: dotenv 18.0.10, a major, left for changelog-driven. idm-stub #5, performance-tests #72 and the workspace generator pull requests left for a person.
- Lockfile refreshes: none raised. Allowlist: nothing due. Holds re-checked (8): all stay.
- 7 red runs this run were GitHub clone timeouts while the stack started.

</details>

<details>
<summary>deps-fix, Sat 08:28</summary>

- Run under the person's instructions: auth is deployed by hand, so it counts as a repo that does not deploy; merges only in repos that do not deploy while a person-approved merge run worked the repos that deploy.
- auth #7: patch-and-minor group of 10, all green, merged 08:30, no deployment wait.
- auth #8 (mockserver-client-java 9.4.1, red) and #4, #5, #6 (Actions majors): left for changelog-driven.
- Red from clone timeouts, green on rerun: animals-frontend #571 and #572, routing-proxy #36, plants-backend #38. ins-frontend #160: k6 smoke crossed p95 thresholds, green on rerun.
- New, green, waiting: animals-backend #170, reference-data #61, dynamics-gateway #54, address-book #47, ins-backend #54, ins-administration #27.
- idm-stub #4: security update, conflicting; Dependabot cannot rebase it and asks for it to be closed.
- Lockfile refreshes: none. Allowlist: idm-stub now has an `audit-ci.jsonc` with no entries. Holds: all stay.

</details>

<details>
<summary>changelog-driven, Mon 06:45</summary>

- No full run: no new Dependabot pull request since 05:40; the window closes at 07:00 and merges in the repos that deploy are stopped.

</details>

<details>
<summary>cross-repo-sets, Mon 06:44</summary>

- Checked: @playwright/test 1.66.0 still newest installable; Node target unchanged, no security release. Nothing to move.

</details>

<details>
<summary>deps-fix, Mon 06:28</summary>

- No full run: merges in the repos that deploy stopped for the window (animals-frontend #571's failed Publish run), and nothing changed in the repos that do not deploy since 05:28. The fix for animals-frontend main, #573, waits for the person's go.

</details>

<details>
<summary>changelog-driven, Mon 05:45</summary>

- No full run: no new Dependabot pull request since 04:00; open items wait for the person.

</details>

<details>
<summary>cross-repo-sets, Mon 05:44</summary>

- Checked: @playwright/test 1.66.0 still newest installable; Node target still 3.2.12-node26.14.0, no security release. Nothing to move.

</details>

<details>
<summary>deps-fix, Mon 05:28</summary>

- No full run: merges in the repos that deploy stopped for the window; no Dependabot pull request in the repos that do not deploy changed since 04:28.

</details>

<details>
<summary>deps-fix, Mon 04:28</summary>

- animals-frontend #571: patch-and-minor group of 4, all green, merged 04:31. Its Publish run on main failed at 04:33 in the unit tests: 31 tests fail because a fixed arrival date of 12 December 2026 in the test support is now out of range. No dev deployment. Merges in the repos that deploy stopped for the window.
- 17 green pull requests in the repos that deploy wait. animals-frontend #572 will go red until main is fixed.
- Holds re-checked (8): springdoc-openapi-starter-webmvc-ui 3.3.0 tried in animals-backend; the local pre-push build was red (142 test errors: springdoc 3 brings in Spring Boot 4's Jackson setup), so nothing was pushed. All holds stay.
- Lockfile refreshes: none. Allowlist: nothing due.

</details>

<details>
<summary>cross-repo-sets and changelog-driven, Mon 04:30</summary>

- Checked: @playwright/test 1.66.0 still newest installable; Node target unchanged, no security release; no new Dependabot pull request since Saturday 11:50.

</details>

<details>
<summary>Missed firings, Sat 12:28 to Mon 04:28</summary>

- No job ran in this time. The hourly firings queued in the session and did not run; they all arrived together at Monday 04:28. Nothing merged, fixed or re-checked between Saturday 11:54 and Monday 04:28.

</details>

<details>
<summary>cross-repo-sets and changelog-driven, Sat 11:55</summary>

- Checked: @playwright/test 1.66.0 still newest installable; Node target unchanged; no new Dependabot pull request since 10:55.

</details>

<details>
<summary>deps-fix, Sat 11:28</summary>

- stub #54: patch-and-minor group of 2 (AWS SDK), all green, merged 11:30, deployed 11:31, settle ended 11:54.
- defra-id-stub #46 and #51: rerun checks now green, waiting.
- Dependabot now marks defra-id-stub's 3 remaining lockfile alerts "security update not possible": the parent-pinned ones listed Friday.
- Lockfile refreshes: none. Allowlist: nothing due. Holds: all stay.

</details>

<details>
<summary>cross-repo-sets and changelog-driven, Sat 11:00</summary>

- Checked: @playwright/test 1.66.0 still newest installable; Node target unchanged; no new Dependabot pull request since 09:50.

</details>

<details>
<summary>deps-fix, Sat 10:28</summary>

- defra-id-stub #50: security update (lockfile refresh), merged 10:30, deployed 10:32, settle ended 10:58.
- idm-stub #6: its stuck check (in progress since 08:08) was cancelled and rerun once, now green.
- defra-id-stub #46 and #51: checks running again after #50 moved main.
- Lockfile refreshes: none; 2 alerts closed by #35 and #50. Allowlist: nothing due. Holds: all stay.

</details>

<details>
<summary>changelog-driven, Sat 09:51</summary>

- No full run: no new Dependabot pull request since the 08:42 run.

</details>

<details>
<summary>deps-fix, Sat 09:28</summary>

- The person-approved merges were done, so merges in the repos that deploy resumed.
- routing-proxy #35: security update (lockfile refresh), updated from main, merged 09:41, deployed 09:44, no settle.
- defra-id-stub #50: security update (lockfile refresh), updated from main, green, waiting.
- idm-stub #6: a check in progress since 08:08, may be stuck.
- Lockfile refreshes: none. Allowlist: nothing due. Holds: all stay.

</details>

<details>
<summary>changelog-driven, Sat 08:42</summary>

- auth #9: mockserver-client-java 6.1.0 to 7.6.0 (newest installable 7.x), draft. Local `mvn verify` green; "Run Pull Request Checks" passed. 727 evidence rows: 726 not applicable, 1 needs a person. The full table is in three comments on the pull request.
- It replaces Dependabot's auth #8 (9.4.1), which jumps three majors and is red (49 CompleteSignInIT tests fail with `NoClassDefFoundError`).
- Parked: dotenv 16.6.1 to 17.4.2 in idm-stub, now that idm-stub has `audit-ci.jsonc`: the start-up log line needs a person.
- Left for a person: the Actions majors in auth #4, #5, #6; idm-stub #5 and performance-tests #72.
- No candidate left: govuk-frontend is current; other majors are held or inside the cooldown.

</details>

<details>
<summary>changelog-driven, Sat 01:45</summary>

- Nothing new started. This and the hourly firings to 07:45 ran no check: the session judged nothing could clear the cooldown before midnight and merges in the repos that deploy were stopped. A full run started at 08:45 instead.

</details>

<details>
<summary>changelog-driven, Sat 00:45</summary>

- Nothing new to start. A fresh `tim deps drift` showed no candidate beyond those already parked or left for a person.

</details>

<details>
<summary>deps-fix, Sat 02:28</summary>

- Nothing to do: auth still had no deployment after #3, and nothing changed in the repos that do not deploy. 03:28 to 07:28: checked again each hour, unchanged.

</details>

<details>
<summary>deps-fix, Sat 01:28</summary>

- Nothing to do: auth still had no deployment after #3.

</details>

<details>
<summary>deps-fix, Sat 00:28</summary>

- Nothing to do. Merges in the repos that deploy stopped for the window; the repos that do not deploy had nothing this job could take.

</details>

<details>
<summary>cross-repo-sets, Sat 00:01</summary>

- 00:44 to 07:44: these hourly firings ran no check. 08:44 and 09:50: checked; @playwright/test 1.66.0 still newest installable; Node still parked on the downgrade target until #479 merges.

</details>
