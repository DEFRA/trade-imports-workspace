# Nightly digest, 1 January 2027

Window: Thursday 21:00 to Friday 07:00. Ran at 07:44: the 07:13 firing started late.

## Needs you (9)

- ins-tests: Scheduled Security Scans red on main (01:01, Scan (security) and Scan (security:active)), the ZAP scan you parked on 21 December. Decide when to take it up again. [Run](https://github.com/DEFRA/trade-imports-ins-tests/actions/runs/53066169736)
- prototype: @ministryofjustice/frontend 11.1.0 parked for a visual check. 11.x restyles the search component: on 17 snapshot pages the search button now sits flush with its input, and the input is about 2px narrower. Dependabot's [#29](https://github.com/DEFRA/trade-imports-prototype/pull/29), a security update, waits on it. [Side by sides](https://claude.ai/artifact/UTanFfcTL7SqgAYXdWgYc4). Decide: is the new look right? Yes lets the changelog-driven job take 11.x and then 13.1.0.
- prototype: accessible-autocomplete 3.0.2 parked for a visual check ([#32](https://github.com/DEFRA/trade-imports-prototype/pull/32)). Every before and after screenshot of the autocomplete pages is byte-identical; recordings are on the [same page](https://claude.ai/artifact/UTanFfcTL7SqgAYXdWgYc4). Decide: take it, or say what is wrong.
- animals-backend: 30 open security alerts, still open after its move to Spring Boot 4.1.4 at 03:08. The other six Java services' alerts closed on 31 December. Dependabot cannot raise their pull requests, so its "Dependabot Updates" run on main is red. Decide: check whether they clear on GitHub's next scan of 4.1.4, or take the fixes by hand. [Alerts](https://github.com/DEFRA/trade-imports-animals-backend/security/dependabot) [Run](https://github.com/DEFRA/trade-imports-animals-backend/actions/runs/53080212133)
- Docker and Compose majors, which the changelog-driven job has no procedure for. Decide each: merge, or close and ignore the major.
  - workspace [#523](https://github.com/DEFRA/trade-imports-workspace/pull/523) grafana 13.4.1, [#522](https://github.com/DEFRA/trade-imports-workspace/pull/522) mongo 9.0.9, [#521](https://github.com/DEFRA/trade-imports-workspace/pull/521) servicebus-emulator 2.0.1
  - docker-images group (amazoncorretto 27, red): address-book [#53](https://github.com/DEFRA/trade-imports-address-book/pull/53), ins-backend [#60](https://github.com/DEFRA/trade-imports-ins-backend/pull/60), plants-backend [#44](https://github.com/DEFRA/trade-imports-plants-backend/pull/44), auth [#17](https://github.com/DEFRA/trade-imports-auth/pull/17)
  - animals-backend [#179](https://github.com/DEFRA/trade-imports-animals-backend/pull/179) mongo 9, [#178](https://github.com/DEFRA/trade-imports-animals-backend/pull/178) mock-oauth2-server 8.1.1 (red), [#177](https://github.com/DEFRA/trade-imports-animals-backend/pull/177) amazoncorretto 27 (red)
  - reference-data [#68](https://github.com/DEFRA/trade-imports-reference-data/pull/68) mongo 9, [#67](https://github.com/DEFRA/trade-imports-reference-data/pull/67) amazoncorretto 27 (red)
  - stub [#61](https://github.com/DEFRA/trade-imports-stub/pull/61) mongo 9, [#60](https://github.com/DEFRA/trade-imports-stub/pull/60) amazoncorretto 27 (red)
  - dynamics-gateway [#61](https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/61) servicebus-emulator 2.0.1, [#60](https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/60) amazoncorretto 27 (red)
  - animals-frontend [#605](https://github.com/DEFRA/trade-imports-animals-frontend/pull/605) mongo 9 (test helper)
  - ins-tests [#246](https://github.com/DEFRA/trade-imports-ins-tests/pull/246) eclipse-temurin 22
- Alerts with a fix, open more than 7 days, with no pull request. Dependabot raised no pull request: take the fix by hand, or say why not.
  - ins-frontend: [79](https://github.com/DEFRA/trade-imports-ins-frontend/security/dependabot/79) [81](https://github.com/DEFRA/trade-imports-ins-frontend/security/dependabot/81) [84](https://github.com/DEFRA/trade-imports-ins-frontend/security/dependabot/84)
  - routing-proxy: [29](https://github.com/DEFRA/trade-imports-routing-proxy/security/dependabot/29) [33](https://github.com/DEFRA/trade-imports-routing-proxy/security/dependabot/33) [36](https://github.com/DEFRA/trade-imports-routing-proxy/security/dependabot/36)
  - ins-administration: [29](https://github.com/DEFRA/trade-imports-ins-administration/security/dependabot/29) [31](https://github.com/DEFRA/trade-imports-ins-administration/security/dependabot/31) [34](https://github.com/DEFRA/trade-imports-ins-administration/security/dependabot/34)
  - plants-prototype (security updates off; it takes its dependencies through its upstream sync): [37](https://github.com/DEFRA/trade-imports-plants-prototype/security/dependabot/37) [41](https://github.com/DEFRA/trade-imports-plants-prototype/security/dependabot/41) [47](https://github.com/DEFRA/trade-imports-plants-prototype/security/dependabot/47) [52](https://github.com/DEFRA/trade-imports-plants-prototype/security/dependabot/52) [55](https://github.com/DEFRA/trade-imports-plants-prototype/security/dependabot/55)
  - prototype (inside govuk-prototype-kit): [1](https://github.com/DEFRA/trade-imports-prototype/security/dependabot/1) [4](https://github.com/DEFRA/trade-imports-prototype/security/dependabot/4) [22](https://github.com/DEFRA/trade-imports-prototype/security/dependabot/22) [23](https://github.com/DEFRA/trade-imports-prototype/security/dependabot/23)
  - animals-backend (open 140 days; see the line above): [1](https://github.com/DEFRA/trade-imports-animals-backend/security/dependabot/1)
- `tim deps check` findings on main (pins no bot moves), now only in two repos; the others were fixed since yesterday. Run `tim deps check <repo> --ref origin/main` for each, then decide which to fix:
  - plants-prototype: action-refs 33, dockerfile-npm 2, overrides 2, set-ranges 1 (govuk-frontend declared as a range), stack-images 1
  - performance-tests: action-refs 11
- `.github/dependabot.yml` differs from what the generator gives in plants-prototype and performance-tests. Decide: run `tim deps dependabot <repo> --write` and raise it.
- 1 release worth flagging: see Drift.

## Merged (13)

- schemas [#99](https://github.com/DEFRA/trade-imports-schemas/pull/99): fast-xml-parser 5.12.2, ci-is-enough, does not deploy
- ins-tests [#250](https://github.com/DEFRA/trade-imports-ins-tests/pull/250): @aws-sdk/client-sqs 3.1197.0, browserstack-node-sdk 1.81.13, ci-is-enough, merged 21:35, Publish green, does not deploy
- ins-tests [#249](https://github.com/DEFRA/trade-imports-ins-tests/pull/249): amazon/aws-cli 2.44.8, ci-is-enough, merged 21:40, Publish green, does not deploy
- plants-prototype [#50](https://github.com/DEFRA/trade-imports-plants-prototype/pull/50): security update, merged 21:38, deployed to dev
- prototype [#40](https://github.com/DEFRA/trade-imports-prototype/pull/40): sass 1.106.1 to 2.3.0, changelog-driven, 75 evidence rows clean, merged 22:20, does not deploy
- dynamics-gateway [#63](https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/63): testcontainers-floci-aws 2.19.0, ci-is-enough, merged 22:36, deployed to dev
- reference-data [#69](https://github.com/DEFRA/trade-imports-reference-data/pull/69): maven-dependency-plugin 3.11.0, maven-wrapper 3.4.0, ci-is-enough, merged 23:33, deployed to dev
- defra-id-stub [#72](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/72): @aws-sdk/client-s3 3.1197.0, knip 6.58.0, webpack 5.114.3, ci-is-enough, merged 00:33, deployed to dev
- idm-stub [#20](https://github.com/DEFRA/trade-imports-idm-stub/pull/20): oidc-provider 9.16.3, ci-is-enough, merged 01:48, deployed to dev
- dynamics-gateway [#66](https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/66): aws-sdk group, ci-is-enough, merged 02:38, deployed to dev
- dynamics-gateway [#69](https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/69): maven-wrapper 3.4.0, ci-is-enough, merged 03:34, deployed to dev
- ins-frontend [#193](https://github.com/DEFRA/trade-imports-ins-frontend/pull/193): patch-and-minor dev group (2 updates), ci-is-enough, merged 04:33, deployed to dev
- routing-proxy [#57](https://github.com/DEFRA/trade-imports-routing-proxy/pull/57): patch-and-minor dev group (2 updates), ci-is-enough, merged 05:33, deployed to dev

## Waiting

- Spring Boot 4 (EUDPA-852) landed overnight: people moved all eight Java services to Spring Boot 4.1.4 on main (address-book [#56](https://github.com/DEFRA/trade-imports-address-book/pull/56), auth [#20](https://github.com/DEFRA/trade-imports-auth/pull/20), reference-data [#71](https://github.com/DEFRA/trade-imports-reference-data/pull/71), animals-backend [#182](https://github.com/DEFRA/trade-imports-animals-backend/pull/182) and the rest). The holds that waited on it are now out of date: spring-boot-starter-parent [4.0.0,5.0.0) and springdoc-openapi-starter-webmvc-ui [3.0.0,4.0.0) (8 Java repos), spring-cloud-dependencies [2025.1.0,2027.0.0) (reference-data) and spring-cloud-aws-dependencies [4.0.0,5.0.0) (dynamics-gateway, ins-backend). Tonight's deps-fix run lifts them and regenerates each repo's Dependabot config. The changelog-driven job then takes the three parks that wait on them: tomcat-embed-core 11.x, spring-cloud-starter-openfeign 5.x and spring-cloud-aws-dependencies 4.x.
- Green, for deps-fix's next window, one merge at a time in the repos that deploy: ins-administration [#44](https://github.com/DEFRA/trade-imports-ins-administration/pull/44), plants-backend [#48](https://github.com/DEFRA/trade-imports-plants-backend/pull/48), plants-frontend [#246](https://github.com/DEFRA/trade-imports-plants-frontend/pull/246), auth [#21](https://github.com/DEFRA/trade-imports-auth/pull/21), animals-frontend [#606](https://github.com/DEFRA/trade-imports-animals-frontend/pull/606) (behind main after a person's #608; updated with main before it merges).
- Security updates inside the 7-day npm cooldown, installable from 5 January 2027, green unless noted: workspace [#517](https://github.com/DEFRA/trade-imports-workspace/pull/517), animals-frontend [#607](https://github.com/DEFRA/trade-imports-animals-frontend/pull/607) (red: Lighthouse CI), defra-id-stub [#68](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/68), idm-stub [#19](https://github.com/DEFRA/trade-imports-idm-stub/pull/19) (red: E2E Tests), ins-administration [#42](https://github.com/DEFRA/trade-imports-ins-administration/pull/42), ins-frontend [#191](https://github.com/DEFRA/trade-imports-ins-frontend/pull/191), ins-tests [#248](https://github.com/DEFRA/trade-imports-ins-tests/pull/248), performance-tests [#79](https://github.com/DEFRA/trade-imports-performance-tests/pull/79), plants-frontend [#245](https://github.com/DEFRA/trade-imports-plants-frontend/pull/245) (red: Lighthouse CI), routing-proxy [#55](https://github.com/DEFRA/trade-imports-routing-proxy/pull/55). deps-fix starts a fixer for the red ones once they are installable.
- sass 2.1.0 and sass-embedded 2.0.0 parked, waiting for an installable vite release whose peer range accepts sass 2 (vite 8.4.6, the newest, declares ^1.70.0). The changelog-driven job retries by itself.
  - Its drafts: animals-frontend [#590](https://github.com/DEFRA/trade-imports-animals-frontend/pull/590), defra-id-stub [#60](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/60), ins-frontend [#177](https://github.com/DEFRA/trade-imports-ins-frontend/pull/177), plants-frontend [#232](https://github.com/DEFRA/trade-imports-plants-frontend/pull/232)
  - Dependabot's for 2.3.0, which close once it moves: animals-frontend [#599](https://github.com/DEFRA/trade-imports-animals-frontend/pull/599) [#600](https://github.com/DEFRA/trade-imports-animals-frontend/pull/600) (red), defra-id-stub [#64](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/64), ins-administration [#38](https://github.com/DEFRA/trade-imports-ins-administration/pull/38), ins-frontend [#186](https://github.com/DEFRA/trade-imports-ins-frontend/pull/186) [#187](https://github.com/DEFRA/trade-imports-ins-frontend/pull/187), plants-frontend [#240](https://github.com/DEFRA/trade-imports-plants-frontend/pull/240) [#241](https://github.com/DEFRA/trade-imports-plants-frontend/pull/241) (red), routing-proxy [#51](https://github.com/DEFRA/trade-imports-routing-proxy/pull/51)
- webpack-cli 8.0.0 (animals-frontend, defra-id-stub, ins-frontend, plants-frontend) left the npm cooldown at 07:38 this morning, after the window closed. The changelog-driven job takes it tonight.
- Holds: stylelint 18.x (animals-frontend, ins-administration, ins-frontend, plants-frontend, routing-proxy), clashes with stylelint-config-gds; typescript 7.x (ins-tests), clashes with typescript-eslint; neither cleared on last night's re-check. @ministryofjustice/frontend 11.x (prototype), waiting on the visual check in Needs you. The Spring holds are in the first line.
- Audit allowlist entries, all owned by Sam Farrington, none past its expiry:
  - 3 entries in ins-frontend, routing-proxy, ins-administration and plants-prototype until 4 January 2027, in the prototype until 5 January 2027 and in tim until 6 January 2027: cheerio pins the vulnerable range
  - 7 entries in the prototype until 5 January 2027, and 4 more until 7 January 2027: govuk-prototype-kit 14 bundles the package
- The "Dependabot Updates" runs red on main in stub (31 December 16:31) and reference-data (01:24) were security jobs for alerts that have since closed; neither repo has an open alert now, so their next Dependabot run clears them. animals-backend's is in Needs you. No other red main build.

## Security alerts

| Repo | Critical | High | Moderate | Low | Oldest |
|---|---|---|---|---|---|
| workspace | 0 | 8 | 8 | 0 | 1 day |
| animals-frontend | 0 | 0 | 3 | 0 | 55 days |
| animals-backend | 8 | 10 | 12 | 0 | 140 days |
| defra-id-stub | 0 | 0 | 3 | 0 | 43 days |
| idm-stub | 0 | 0 | 1 | 1 | 10 days |
| ins-frontend | 0 | 1 | 6 | 0 | 56 days |
| routing-proxy | 0 | 1 | 6 | 0 | 49 days |
| auth | 0 | 0 | 1 | 0 | 0 days |
| ins-administration | 0 | 1 | 6 | 2 | 30 days |
| ins-tests | 0 | 0 | 6 | 1 | 51 days |
| plants-frontend | 0 | 0 | 3 | 0 | 57 days |
| plants-prototype | 0 | 1 | 7 | 1 | 43 days |
| prototype | 0 | 16 | 13 | 0 | 20 days |
| performance-tests | 0 | 0 | 1 | 0 | 1 day |

No open alerts: stub, reference-data, dynamics-gateway, address-book, ins-backend, plants-backend, schemas.

## Drift

### Available, not taken yet

| Package | Version | Repos | Why not yet |
|---|---|---|---|
| @hapi/hapi | 21.4.15 | ins-administration, plants-frontend | Pull request open: ins-administration [#44](https://github.com/DEFRA/trade-imports-ins-administration/pull/44), plants-frontend [#246](https://github.com/DEFRA/trade-imports-plants-frontend/pull/246) |
| @hapi/wreck | 18.1.4 | ins-administration, plants-frontend | Pull request open: ins-administration #44, plants-frontend #246 |
| @ministryofjustice/frontend | 13.1.0 | prototype | Pull request open: [#29](https://github.com/DEFRA/trade-imports-prototype/pull/29) |
| audit-ci | 8.1.0 | ins-administration | Pull request open: #44 |
| vite | 8.4.6 | ins-administration | Pull request open: #44 |
| @aws-sdk/client-s3 | 3.1200.0 | defra-id-stub | Inside the 7-day npm cooldown: 3.1198.0 is installable from 4 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| @aws-sdk/client-sqs | 3.1200.0 | ins-tests | Inside the 7-day npm cooldown: 3.1198.0 is installable from 4 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| accessible-autocomplete | 3.0.2 | prototype | Parked at 3.0.2 by the changelog-driven job on 31 December 2026 for a visual check. Dependabot #32. |
| ajv | 8.21.0 | tim, schemas | Inside the 7-day npm cooldown: 8.21.0 is installable from 2 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| allure-playwright | 3.17.0 | ins-tests | Inside the 7-day npm cooldown: 3.17.0 is installable from 4 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| audit-ci | 8.1.1 | 11 repos | Inside the 7-day npm cooldown: 8.1.1 is installable from 1 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| browserstack-node-sdk | 1.83.0 | ins-tests | Inside the 7-day npm cooldown: 1.82.0 is installable from 5 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| cssnano | 10.3.0 | animals-frontend, defra-id-stub, ins-frontend, plants-frontend | Inside the 7-day npm cooldown: 10.3.0 is installable from 4 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| get-uri | 8.0.5 | ins-tests | Inside the 7-day npm cooldown: 8.0.3 is installable from 2 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| https-proxy-agent | 9.1.2 | ins-frontend | Inside the 7-day npm cooldown: 9.1.1 is installable from 2 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| js-yaml | 5.6.2 | tim, prototype | Inside the 7-day npm cooldown: 5.6.2 is installable from 4 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| jscpd | 5.5.0 | tim | Inside the 7-day npm cooldown: 5.5.0 is installable from 4 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| knip | 6.58.0 | animals-frontend, ins-administration, plants-frontend | Pull request open: animals-frontend [#606](https://github.com/DEFRA/trade-imports-animals-frontend/pull/606), ins-administration #44, plants-frontend #246 |
| knip | 6.59.0 | defra-id-stub, ins-frontend, routing-proxy | Inside the 7-day npm cooldown: 6.59.0 is installable from 3 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| markdown-it | 15.3.0 | prototype | Inside the 7-day npm cooldown: 15.2.2 is installable from 3 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| nodemon | 3.1.15 | 6 repos | Inside the 7-day npm cooldown: 3.1.15 is installable from 4 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| npm | 12.2.3 | animals-frontend, ins-frontend, performance-tests, plants-frontend | It is the npm version packageManager names. The cross-repo-sets job moves it with the Node set, as tim deps node status gives it. |
| nunjucks | 3.2.5 | 8 repos | Inside the 7-day npm cooldown: 3.2.5 is installable from 3 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| oidc-provider | 9.16.4 | idm-stub | Inside the 7-day npm cooldown: 9.16.4 is installable from 2 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| sass | 2.3.0 | animals-frontend, defra-id-stub, ins-frontend, plants-frontend | Parked at 2.1.0 by the changelog-driven job on 25 December 2026: vite 8.4.x declares peerOptional sass ^1.70.0, so npm ci in the Docker build refuses sass 2.1.0 (ERESOLVE). |
| sass-embedded | 2.3.0 | animals-frontend, ins-administration, ins-frontend, plants-frontend, routing-proxy | Parked at 2.0.0 by the changelog-driven job on 24 December 2026: vite declares peerOptional sass-embedded ^1.70.0. The job retries it once an installable vite release accepts sass-embedded 2.0.0. |
| stylelint | 18.3.0 | animals-frontend, ins-administration, ins-frontend, plants-frontend, routing-proxy | Held at 18.x since 19 November 2026, as it clashes with stylelint-config-gds. |
| testcontainers | 12.2.4 | 6 repos | Inside the 7-day npm cooldown: 12.2.4 is installable from 2 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| tsx | 4.23.18 | ins-tests | Inside the 7-day npm cooldown: 4.23.17 is installable from 5 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| typescript | 7.1.2 | ins-tests | Held at 7.x since 19 November 2026, as it clashes with typescript-eslint. |
| typescript-eslint | 8.79.0 | ins-tests | Inside the 7-day npm cooldown: 8.78.0 is installable from 4 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| webpack | 5.114.4 | animals-frontend | Installable since 31 December 2026. It is for the deps-fix job, from Dependabot's pull request, which has until 3 January 2027 before it is flagged. |
| webpack | 5.114.4 | defra-id-stub, ins-frontend | Installable since 1 January 2027. It is for the deps-fix job, from Dependabot's pull request, which has until 4 January 2027 before it is flagged. |
| webpack-assets-manifest | 6.5.8 | animals-frontend, defra-id-stub, ins-frontend, plants-frontend | Inside the 7-day npm cooldown: 6.5.8 is installable from 7 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| webpack-cli | 8.0.0 | animals-frontend, defra-id-stub, ins-frontend, plants-frontend | Installable since 31 December 2026. It is for the changelog-driven job, which has until 3 January 2027 before it is flagged. |

### Worth flagging

| Package | Version | Repos | Why |
|---|---|---|---|
| webpack | 5.114.4 | plants-frontend | Installable since 28 December 2026, 3 days ago, and not taken yet. It is for the deps-fix job, from Dependabot's pull request. |

Behind in 12 repos: 25 major, 20 minor, 50 patch.

### Node

- Target: 3.2.13-node26.15.1 (Node 26.15.1, npm 11.21.3).
- Every repo and tim are on the target: up to date.
- Security release: none. Older lines: none. Major: none.

## Job runs (30)

<details>
<summary>deps-fix, Thu 21:32</summary>

- schemas #99, ins-tests #250 and #249 (spaced by their Publish runs, both green), and plants-prototype #50 (security update, deployed 21:42) merged.
- animals-frontend #606 and plants-frontend #246: red E2E Tests (the notification-type tests, run before EUDPA-854's tests merged) and, on #606, a cancelled Lighthouse CI; both rerun green. Waiting for a merge turn.
- Waiting, green, one merge at a time in the repos that deploy: reference-data #69, defra-id-stub #72, idm-stub #20, dynamics-gateway #69, #66 and #63, ins-frontend #193, routing-proxy #57, auth #18, ins-administration #44, plants-backend #45, plants-frontend #246, animals-frontend #606.
- Superseded since last night and closed by Dependabot: auth #13, defra-id-stub #69, dynamics-gateway #64, ins-administration #40, ins-backend #61, plants-frontend #239; their packages are in the new groups above.
- Waiting, security updates inside the 7-day cooldown (installable from 5 January): workspace #517, animals-frontend #607, defra-id-stub #68, idm-stub #19, ins-administration #42, ins-frontend #191, ins-tests #248, performance-tests #79, plants-frontend #245, routing-proxy #55.
- Left for changelog-driven: sass and sass-embedded 2.x (animals-frontend #599 #600, defra-id-stub #64, ins-administration #38, ins-frontend #186 #187, plants-frontend #240 #241, prototype #31, routing-proxy #51), prototype #32 accessible-autocomplete 3.0.2 and #29 (security update), both parked for a person.
- Left for a person, Docker or Compose majors: the workspace's three, the docker-images groups (with, new, auth #17), animals-backend's three, reference-data's two, dynamics-gateway's two, ins-tests #246, and, new, stub #61 and #60 and animals-frontend #605.
- Hold re-checks: stylelint 18.3.0 not raised (stylelint-config-gds still 3.0.0, peer ^17.4.0); typescript 7.1.2 not raised (typescript-eslint 8.79.0 still peers typescript <6.1.0). The Spring holds wait on EUDPA-852; the @ministryofjustice/frontend 11.x hold waits on a person's check of the parked upgrade.
- Allowlist entries: none expires within a day, and none was written with an installable date; the earliest expiry is 4 January.
- Lockfile refresh for alerts with no pull request: not run this firing; last night's sweep found every such alert pinned by a parent or inside the cooldown. Alerts were not re-read this run; a later firing takes the sweep.
- Run ended after one merge in the repos that deploy, so the other jobs get their turn.

</details>

<details>
<summary>changelog-driven, Thu 21:52</summary>

- prototype #40: sass 1.106.1 to 2.3.0, 75 evidence rows all clean (not applicable: both callers use the modern `sass.compile` API, and the stylesheets use nothing sass 2 removes), no code change; merged 22:20. govuk-prototype-kit keeps its own sass 1.x. Supersedes Dependabot's #31, which last night's runs missed.
- The Spring Boot 4 parks now record what they wait on (`waitsOn`): tomcat-embed-core 11.x and spring-cloud-starter-openfeign 5.x wait on the spring-boot-starter-parent hold, spring-cloud-aws-dependencies 4.x on its own hold, all under EUDPA-852.
- sass 2.1.0 and sass-embedded 2.0.0 stay parked in the vite frontends: vite 8.4.6, the newest, still declares ^1.70.0. Drafts animals-frontend #590, defra-id-stub #60, ins-frontend #177, plants-frontend #232.
- webpack-cli 8.0.0 not installable yet (inside the cooldown).
- accessible-autocomplete 3.0.2 and @ministryofjustice/frontend 11.1.0 in the prototype stay parked for a person's visual check.
- No candidate left.

</details>

<details>
<summary>cross-repo-sets, Thu 22:23</summary>

- Nothing to move. Node: every repo and tim on 26.15.1 with base image 3.2.13, the target; no Node security release on any line, no older line, no new major. Playwright: no repo behind (`tim deps drift` lists no set behind). No move open in the state.

</details>

<details>
<summary>deps-fix, Thu 22:32</summary>

- dynamics-gateway #63: testcontainers-floci-aws 2.19.0, merged 22:36; Publish green, deployed to dev 22:43, settled to 23:03.
- Before it, waited out the settle of address-book #56, merged by a person at 22:14: "move address-book to Spring Boot 4.1.4" (EUDPA-852), deployed to dev 22:16. EUDPA-852 has started landing; the Spring Boot holds and the parks that wait on them are unchanged until the hold is lifted.
- Waiting, green, one merge at a time in the repos that deploy: reference-data #69, defra-id-stub #72, idm-stub #20, dynamics-gateway #69 and #66, ins-frontend #193, routing-proxy #57, auth #18, ins-administration #44, plants-backend #45, plants-frontend #246, animals-frontend #606. No new Dependabot pull request since the 21:32 run.
- Lockfile refresh for alerts with no pull request: none can be taken. In ins-tests, 3 alerts are pinned by a parent, so they are not mechanical. The prototype's are inside govuk-prototype-kit 14.0.6, covered by allowlist entries, or wait on #29. The workspace's are in docs/onboarding/generator/package-lock.json, which no refresh covers. The others are pinned by cheerio, and the rest are inside the cooldown.
- Run ended after one merge in the repos that deploy, so the other jobs get their turn.

</details>

<details>
<summary>changelog-driven, Thu 23:05</summary>

- Nothing to start. sass and sass-embedded 2.x stay parked (vite 8.4.6 still declares ^1.70.0); webpack-cli 8.x is not installable yet; no new Dependabot pull request; the Spring Boot 4 parks wait on holds that are still in place. No open pull request of this job's needs work: only the four sass drafts.

</details>

<details>
<summary>cross-repo-sets, Thu 23:05</summary>

- Nothing to move. Node: every repo and tim on 26.15.1 with base image 3.2.13, the target; no Node security release. Playwright: no repo behind. No move open.

</details>

<details>
<summary>deps-fix, Thu 23:32</summary>

- reference-data #69: maven-dependency-plugin 3.11.0, maven-wrapper 3.4.0, merged 23:33; Publish green, deployed to dev 23:37, settled to 23:57.
- Before it, the settle of plants-backend [#46](https://github.com/DEFRA/trade-imports-plants-backend/pull/46) (EUDPA-852 safety tests for Spring Boot 4, merged by a person at 23:06, deployed 23:10) had ended.
- Waiting, green, one merge at a time in the repos that deploy: defra-id-stub #72, idm-stub #20, dynamics-gateway #69 and #66, ins-frontend #193, routing-proxy #57, auth #18, ins-administration #44, plants-backend #45, plants-frontend #246, animals-frontend #606.
- Run ended after one merge in the repos that deploy, so the other jobs get their turn.

</details>

<details>
<summary>changelog-driven, Thu 23:58</summary>

- Nothing to start. sass and sass-embedded 2.x stay parked (vite 8.4.6 still declares ^1.70.0); webpack-cli 8.x is not installable yet; the Spring Boot 4 parks wait on holds still in place. The one new Dependabot pull request, plants-backend #48 (maven-wrapper 3.4.0), is ci-is-enough and left for deps-fix.

</details>

<details>
<summary>cross-repo-sets, Thu 23:58</summary>

- Nothing to move. Node: every repo and tim on 26.15.1 with base image 3.2.13, the target; no Node security release. No move open.

</details>

<details>
<summary>deps-fix, Fri 00:32</summary>

- defra-id-stub #72: @aws-sdk/client-s3 3.1197.0, knip 6.58.0, webpack 5.114.3, merged 00:33; Publish green, deployed to dev 00:35, settled to 00:55.
- auth #20, a person's EUDPA-852 move of auth to Spring Boot 4.1.4, merged 00:24 and deployed 00:26 (auth has no CDP test run, so no settle). Dependabot closed auth #18 and plants-backend #45 since the last run; plants-backend #48 (maven-wrapper 3.4.0) replaces #45, green.
- Waiting, green, one merge at a time in the repos that deploy: idm-stub #20, dynamics-gateway #69 and #66, ins-frontend #193, routing-proxy #57, ins-administration #44, plants-backend #48, plants-frontend #246, animals-frontend #606.
- Run ended after one merge in the repos that deploy, so the other jobs get their turn.

</details>

<details>
<summary>changelog-driven, Fri 00:56</summary>

- Nothing to start. sass and sass-embedded 2.x stay parked (vite 8.4.6 still declares ^1.70.0); webpack-cli 8.x is not installable yet; the Spring Boot 4 parks wait on holds still in place. The one new Dependabot pull request, auth #21 (maven-wrapper 3.4.0), is ci-is-enough and left for deps-fix.

</details>

<details>
<summary>cross-repo-sets, Fri 00:56</summary>

- Nothing to move. Node: every repo and tim on 26.15.1 with base image 3.2.13, the target; no Node security release. No move open.

</details>

<details>
<summary>deps-fix, Fri 01:32</summary>

- idm-stub #20: oidc-provider 9.16.3, merged 01:48; Publish green, deployed to dev 01:50 (no CDP test run after a deployment, so no settle).
- Before it, waited out the settle of reference-data #71, a person's EUDPA-852 move to Spring Boot 4.1.4, merged 01:24 and deployed 01:28.
- Waiting, green, one merge at a time in the repos that deploy: dynamics-gateway #69 and #66, ins-frontend #193, routing-proxy #57, ins-administration #44, plants-backend #48, plants-frontend #246, animals-frontend #606, auth #21 (new, maven-wrapper 3.4.0, checks not yet read).
- Run ended after one merge in the repos that deploy, so the other jobs get their turn.

</details>

<details>
<summary>changelog-driven, Fri 01:53</summary>

- Nothing to start. sass and sass-embedded 2.x stay parked (vite 8.4.6 still declares ^1.70.0); webpack-cli 8.x is not installable yet; the Spring Boot 4 parks wait on holds still in place. No new Dependabot pull request.

</details>

<details>
<summary>cross-repo-sets, Fri 01:53</summary>

- Nothing to move. Node: every repo and tim on 26.15.1 with base image 3.2.13, the target; no Node security release. No move open.

</details>

<details>
<summary>deps-fix, Fri 02:32</summary>

- dynamics-gateway #66: aws-sdk group, merged 02:38; Publish green, deployed to dev 02:45, settled to 03:05.
- Before it, waited out the settle of animals-backend [#181](https://github.com/DEFRA/trade-imports-animals-backend/pull/181), a person's EUDPA-852 safety tests for the Spring Boot 4 move, merged 02:12 and deployed 02:18.
- Waiting, green, one merge at a time in the repos that deploy: dynamics-gateway #69, ins-frontend #193, routing-proxy #57, ins-administration #44, plants-backend #48, plants-frontend #246, animals-frontend #606, auth #21 (maven-wrapper 3.4.0, now green).
- Run ended after one merge in the repos that deploy, so the other jobs get their turn.

</details>

<details>
<summary>changelog-driven, Fri 03:06</summary>

- Nothing to start. sass and sass-embedded 2.x stay parked (vite 8.4.6 still declares ^1.70.0); webpack-cli 8.x is not installable yet; the Spring Boot 4 parks wait on holds still in place. No new Dependabot pull request.

</details>

<details>
<summary>cross-repo-sets, Fri 03:06</summary>

- Nothing to move. Node: every repo and tim on 26.15.1 with base image 3.2.13, the target; no Node security release. No move open.

</details>

<details>
<summary>deps-fix, Fri 03:32</summary>

- dynamics-gateway #69: maven-wrapper 3.4.0, merged 03:34; Publish green, deployed to dev 03:42, settled to 04:02.
- Before it, waited out the settle of animals-backend #182, a person's EUDPA-852 move to Spring Boot 4.1.4, merged 03:08 and deployed 03:14.
- Waiting, green, one merge at a time in the repos that deploy: ins-frontend #193, routing-proxy #57, ins-administration #44, plants-backend #48, plants-frontend #246, animals-frontend #606, auth #21.
- Run ended after one merge in the repos that deploy, so the other jobs get their turn.

</details>

<details>
<summary>changelog-driven, Fri 04:03</summary>

- Nothing to start. sass and sass-embedded 2.x stay parked (vite 8.4.6 still declares ^1.70.0); webpack-cli 8.x is not installable yet; the Spring Boot 4 parks wait on holds still in place. No new Dependabot pull request.

</details>

<details>
<summary>cross-repo-sets, Fri 04:03</summary>

- Nothing to move. Node: every repo and tim on 26.15.1 with base image 3.2.13, the target; no Node security release. No move open.

</details>

<details>
<summary>deps-fix, Fri 04:32</summary>

- ins-frontend #193: patch-and-minor dev group (2 updates), merged 04:33; Publish green, deployed to dev 04:35, settled to 04:55.
- Before it, the settle of animals-frontend [#608](https://github.com/DEFRA/trade-imports-animals-frontend/pull/608) (a person's EUDPA-852 fix, merged 04:05, deployed 04:10) had ended.
- animals-frontend #606 is now behind main after #608; a later run updates it with main before merging.
- Waiting, green, one merge at a time in the repos that deploy: routing-proxy #57, ins-administration #44, plants-backend #48, plants-frontend #246, animals-frontend #606 (behind), auth #21.
- Run ended after one merge in the repos that deploy, so the other jobs get their turn.

</details>

<details>
<summary>changelog-driven, Fri 04:57</summary>

- Nothing to start. sass and sass-embedded 2.x stay parked (vite 8.4.6 still declares ^1.70.0); webpack-cli 8.x is not installable yet; the Spring Boot 4 parks wait on holds still in place. No new Dependabot pull request.

</details>

<details>
<summary>cross-repo-sets, Fri 04:57</summary>

- Nothing to move. Node: every repo and tim on 26.15.1 with base image 3.2.13, the target; no Node security release. No move open.

</details>

<details>
<summary>deps-fix, Fri 05:32</summary>

- routing-proxy #57: patch-and-minor dev group (2 updates), merged 05:33; Publish green, deployed to dev 05:36 (no CDP test run after a deployment, so no settle).
- Waiting, green, one merge at a time in the repos that deploy: ins-administration #44, plants-backend #48, plants-frontend #246, animals-frontend #606 (behind main), auth #21. The window has under 80 minutes left after this run, so these wait for the next window.
- Run ended after one merge in the repos that deploy, so the other jobs get their turn.

</details>

<details>
<summary>changelog-driven, Fri 05:41</summary>

- Nothing to start. sass and sass-embedded 2.x stay parked (vite 8.4.6 still declares ^1.70.0); webpack-cli 8.x is not installable yet; the Spring Boot 4 parks wait on holds still in place. No new Dependabot pull request.

</details>

<details>
<summary>cross-repo-sets, Fri 05:52</summary>

- Nothing to move. Node: every repo and tim on 26.15.1 with base image 3.2.13, the target; no Node security release. No move open.

</details>

<details>
<summary>deps-fix, Fri 06:32</summary>

- No merge: 27 minutes left in the window, under the 80-minute margin a merge in a repo that deploys needs. No new Dependabot pull request, and nothing queued in a repo that does not deploy.
- Waiting for the next window, green: ins-administration #44, plants-backend #48, plants-frontend #246, animals-frontend #606 (behind main), auth #21.

</details>

<details>
<summary>changelog-driven, Fri 06:40</summary>

- Nothing to start, with 19 minutes left in the window. sass and sass-embedded 2.x stay parked (vite 8.4.6 still declares ^1.70.0); webpack-cli 8.x is not installable yet; the Spring Boot 4 parks wait on holds still in place.

</details>

<details>
<summary>cross-repo-sets, Fri 06:51</summary>

- Nothing to move, with 8 minutes left in the window. Node: every repo and tim on 26.15.1 with base image 3.2.13, the target; no Node security release.

</details>
