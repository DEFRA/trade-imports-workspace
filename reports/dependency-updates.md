# Nightly digest, 31 December 2026

Push not delivered: Not sent — this terminal is active, so your output here already reaches the user; a separate notification would be redundant.

Window: Wednesday 21:00 to Thursday 07:00. Ran at 07:43: the 07:13 firing started late.

## Needs you (11)

- ins-tests: Publish red on main (23:35, job "Build, version and publish"). Two deps-fix merges 24 seconds apart ([#247](https://github.com/DEFRA/trade-imports-ins-tests/pull/247), then [#243](https://github.com/DEFRA/trade-imports-ins-tests/pull/243)) both took version 0.217.0, and the second image push was refused because the tag already existed. So CDP's test-suite image does not have #243 yet. A nightly job counts ins-tests as a repo that does not deploy, so nothing spaces its merges out. Decide: rerun the Publish run (`gh run rerun 52863242440 --repo DEFRA/trade-imports-ins-tests`) or let the next merge publish. [Run](https://github.com/DEFRA/trade-imports-ins-tests/actions/runs/52863242440)
- ins-tests: Scheduled Security Scans red on main (01:01, Scan (security) and Scan (security:active)), the ZAP scan you parked on 21 December. Decide when to take it up again. [Run](https://github.com/DEFRA/trade-imports-ins-tests/actions/runs/52875215653)
- prototype: @ministryofjustice/frontend 11.1.0 parked by the changelog-driven job. 11.0.0 restyled the search component, and the snapshot views' hand-written search markup (on the *-select, commodities and transporters pages of all three journeys) will render differently. Dependabot's group [#29](https://github.com/DEFRA/trade-imports-prototype/pull/29), a security update, waits on it. Decide: open one search page per journey on an 11.x branch and say whether the new look is right.
- prototype: accessible-autocomplete 3.0.2 parked by the changelog-driven job ([#32](https://github.com/DEFRA/trade-imports-prototype/pull/32)). 3 changelog rows need a person: the autocomplete pages (origin, port-of-entry, transit-countries, import-reason, arrival-details) would render 3.x markup against the 2.x-era stylesheet the snapshot journeys copy; check no other client JavaScript relied on the IE polyfills 3.0 drops; decide whether the new autocomplete__visually-hidden class is needed.
- Spring Boot 4 (EUDPA-852): three majors parked with no blocker a job can watch. tomcat-embed-core 11.x (address-book, animals-backend, dynamics-gateway, ins-backend, plants-backend), spring-cloud-starter-openfeign 5.x (auth, reference-data, stub), spring-cloud-aws-dependencies 4.x (dynamics-gateway, [#62](https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/62)). Decide: when EUDPA-852 moves the Java services to Spring Boot 4.
- Java services: new security alerts since 30 December on dependencies the Spring Boot parent manages, some with no fixed release yet. Dependabot cannot raise their pull requests, so each repo's "Dependabot Updates" run on main is red. A version a BOM or parent manages is not a mechanical change. Decide: take the fixes through the Spring Boot parent, or pin the managed versions. [animals-backend](https://github.com/DEFRA/trade-imports-animals-backend/security/dependabot), [reference-data](https://github.com/DEFRA/trade-imports-reference-data/security/dependabot), [dynamics-gateway](https://github.com/DEFRA/trade-imports-dynamics-gateway/security/dependabot), [address-book](https://github.com/DEFRA/trade-imports-address-book/security/dependabot), [ins-backend](https://github.com/DEFRA/trade-imports-ins-backend/security/dependabot), [plants-backend](https://github.com/DEFRA/trade-imports-plants-backend/security/dependabot)
- Docker and Compose majors, which the changelog-driven job has no procedure for. Decide each: merge, or close and ignore the major.
  - workspace [#523](https://github.com/DEFRA/trade-imports-workspace/pull/523) grafana 13.4.1 (red), [#522](https://github.com/DEFRA/trade-imports-workspace/pull/522) mongo 9.0.9, [#521](https://github.com/DEFRA/trade-imports-workspace/pull/521) servicebus-emulator 2.0.1
  - docker-images group (amazoncorretto 27, red): address-book [#53](https://github.com/DEFRA/trade-imports-address-book/pull/53), ins-backend [#60](https://github.com/DEFRA/trade-imports-ins-backend/pull/60), plants-backend [#44](https://github.com/DEFRA/trade-imports-plants-backend/pull/44)
  - animals-backend [#179](https://github.com/DEFRA/trade-imports-animals-backend/pull/179) mongo 9, [#178](https://github.com/DEFRA/trade-imports-animals-backend/pull/178) mock-oauth2-server 8.1.1 (red), [#177](https://github.com/DEFRA/trade-imports-animals-backend/pull/177) amazoncorretto 27 (red)
  - reference-data [#68](https://github.com/DEFRA/trade-imports-reference-data/pull/68) mongo 9, [#67](https://github.com/DEFRA/trade-imports-reference-data/pull/67) amazoncorretto 27 (red)
  - dynamics-gateway [#61](https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/61) servicebus-emulator 2.0.1, [#60](https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/60) amazoncorretto 27 (red)
  - ins-tests [#246](https://github.com/DEFRA/trade-imports-ins-tests/pull/246) eclipse-temurin 22
- Alerts with a fix, open more than 7 days, with no pull request. Dependabot raised no pull request: take the fix by hand, or say why not.
  - ins-frontend: [79](https://github.com/DEFRA/trade-imports-ins-frontend/security/dependabot/79) [81](https://github.com/DEFRA/trade-imports-ins-frontend/security/dependabot/81) [84](https://github.com/DEFRA/trade-imports-ins-frontend/security/dependabot/84)
  - routing-proxy: [29](https://github.com/DEFRA/trade-imports-routing-proxy/security/dependabot/29) [33](https://github.com/DEFRA/trade-imports-routing-proxy/security/dependabot/33) [36](https://github.com/DEFRA/trade-imports-routing-proxy/security/dependabot/36)
  - ins-administration: [29](https://github.com/DEFRA/trade-imports-ins-administration/security/dependabot/29) [31](https://github.com/DEFRA/trade-imports-ins-administration/security/dependabot/31) [34](https://github.com/DEFRA/trade-imports-ins-administration/security/dependabot/34)
  - plants-prototype (security updates off; it takes its dependencies through its upstream sync): [37](https://github.com/DEFRA/trade-imports-plants-prototype/security/dependabot/37) [41](https://github.com/DEFRA/trade-imports-plants-prototype/security/dependabot/41) [47](https://github.com/DEFRA/trade-imports-plants-prototype/security/dependabot/47) [52](https://github.com/DEFRA/trade-imports-plants-prototype/security/dependabot/52) [55](https://github.com/DEFRA/trade-imports-plants-prototype/security/dependabot/55)
  - prototype (inside govuk-prototype-kit): [1](https://github.com/DEFRA/trade-imports-prototype/security/dependabot/1) [4](https://github.com/DEFRA/trade-imports-prototype/security/dependabot/4) [22](https://github.com/DEFRA/trade-imports-prototype/security/dependabot/22) [23](https://github.com/DEFRA/trade-imports-prototype/security/dependabot/23)
  - animals-backend (open 140 days): [1](https://github.com/DEFRA/trade-imports-animals-backend/security/dependabot/1)
- `tim deps check` findings on main (pins no bot moves). Run `tim deps check <repo> --ref origin/main` for each line, then decide which to fix:
  - action-refs, workflow actions not pinned to a commit SHA: animals-frontend 32, auth 7, defra-id-stub 8, idm-stub 8, ins-administration 6, ins-frontend 31, performance-tests 11, plants-frontend 32, plants-prototype 33, reference-data 11, routing-proxy 6, stub 12
  - dockerfile-npm, `npm install` in an image or `npm ci` before `.npmrc` is copied: animals-frontend, defra-id-stub, idm-stub, ins-administration, ins-frontend, plants-frontend, plants-prototype, routing-proxy (2 each)
  - stack-images, a test that writes an image tag as a string Dependabot cannot move (mongo:7.0, redis:7.2.3-alpine3.18, mock-oauth2-server:2.1.10, floci:latest): animals-frontend 2, auth 1, defra-id-stub 1, idm-stub 1, plants-frontend 1, plants-prototype 1, reference-data 2, stub 2
  - overrides, a version written in npm `overrides`: animals-frontend 1, defra-id-stub 1, ins-administration 2, ins-frontend 1, plants-frontend 2, plants-prototype 2
  - set-ranges, govuk-frontend declared as ^6.6.0, not the set's exact version: plants-frontend, plants-prototype
- `.github/dependabot.yml` differs from what the generator gives in auth, idm-stub, ins-administration, performance-tests, plants-prototype, routing-proxy and stub. Decide: run `tim deps dependabot <repo> --write` and raise it.

## Merged (20)

- workspace [#525](https://github.com/DEFRA/trade-imports-workspace/pull/525): nginx 1.31 (Compose), ci-is-enough, does not deploy
- workspace [#524](https://github.com/DEFRA/trade-imports-workspace/pull/524): shopify/toxiproxy 2.13.0 (Compose), ci-is-enough, does not deploy
- workspace [#520](https://github.com/DEFRA/trade-imports-workspace/pull/520): prom/prometheus v3.17.0 (Compose), ci-is-enough, does not deploy
- ins-tests [#247](https://github.com/DEFRA/trade-imports-ins-tests/pull/247): amazon/aws-cli 2.44.7, ci-is-enough, does not deploy
- ins-tests [#243](https://github.com/DEFRA/trade-imports-ins-tests/pull/243): @aws-sdk/client-sqs 3.1196.0, browserstack-node-sdk 1.81.12, ci-is-enough; its image did not publish (see Needs you)
- prototype [#30](https://github.com/DEFRA/trade-imports-prototype/pull/30): markdown-it 15.2.1, ci-is-enough, does not deploy
- address-book [#54](https://github.com/DEFRA/trade-imports-address-book/pull/54): maven-dependency-plugin 3.11.0, maven-wrapper 3.4.0, springdoc-openapi 2.10.3, ci-is-enough: Wed 23:37, deployed to dev
- auth [#15](https://github.com/DEFRA/trade-imports-auth/pull/15): mockserver-client-java 7.6.0 to 8.0.0, changelog-driven: Thu 00:23, deployed to dev
- prototype [#35](https://github.com/DEFRA/trade-imports-prototype/pull/35): 2 audit allowlist entries for 7 days, blocked by govuk-prototype-kit, does not deploy
- animals-backend [#180](https://github.com/DEFRA/trade-imports-animals-backend/pull/180): maven-dependency-plugin 3.11.0, maven-wrapper 3.4.0, ci-is-enough: Thu 00:35, deployed to dev
- prototype [#36](https://github.com/DEFRA/trade-imports-prototype/pull/36): @ministryofjustice/frontend 9.0.0 to 10.0.1, changelog-driven, does not deploy
- defra-id-stub [#70](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/70): security update: Thu 01:33, deployed to dev
- auth [#16](https://github.com/DEFRA/trade-imports-auth/pull/16): mockserver-client-java 8.0.0 to 9.4.1, changelog-driven: Thu 02:32, deployed to dev
- prototype [#37](https://github.com/DEFRA/trade-imports-prototype/pull/37): 2 audit allowlist entries for 7 days, blocked by govuk-prototype-kit, does not deploy
- routing-proxy [#54](https://github.com/DEFRA/trade-imports-routing-proxy/pull/54): security update: Thu 02:38, deployed to dev
- workspace [#526](https://github.com/DEFRA/trade-imports-workspace/pull/526) and prototype [#38](https://github.com/DEFRA/trade-imports-prototype/pull/38): hold @ministryofjustice/frontend 11.x in the prototype, do not deploy
- ins-administration [#43](https://github.com/DEFRA/trade-imports-ins-administration/pull/43): security update: Thu 03:34, deployed to dev
- ins-frontend [#190](https://github.com/DEFRA/trade-imports-ins-frontend/pull/190): security update: Thu 04:33, deployed to dev
- plants-frontend [#244](https://github.com/DEFRA/trade-imports-plants-frontend/pull/244): security update: Thu 05:33, deployed to dev

## Waiting

- Green, for deps-fix's next window, one merge at a time in the repos that deploy: plants-prototype [#50](https://github.com/DEFRA/trade-imports-plants-prototype/pull/50) (security update) first, then auth [#13](https://github.com/DEFRA/trade-imports-auth/pull/13), defra-id-stub [#69](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/69), dynamics-gateway [#63](https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/63) and [#64](https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/64), ins-administration [#40](https://github.com/DEFRA/trade-imports-ins-administration/pull/40), ins-backend [#61](https://github.com/DEFRA/trade-imports-ins-backend/pull/61), plants-backend [#45](https://github.com/DEFRA/trade-imports-plants-backend/pull/45), plants-frontend [#239](https://github.com/DEFRA/trade-imports-plants-frontend/pull/239).
- Checks still running: reference-data [#69](https://github.com/DEFRA/trade-imports-reference-data/pull/69), patch-and-minor group, new this morning.
- Security updates inside the 7-day npm cooldown, installable from 5 January 2027, green unless noted: workspace [#517](https://github.com/DEFRA/trade-imports-workspace/pull/517), animals-frontend [#604](https://github.com/DEFRA/trade-imports-animals-frontend/pull/604), defra-id-stub [#68](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/68), idm-stub [#19](https://github.com/DEFRA/trade-imports-idm-stub/pull/19) (red: E2E Tests and IDM contract tests; deps-fix starts a fixer once it is installable), ins-frontend [#191](https://github.com/DEFRA/trade-imports-ins-frontend/pull/191), routing-proxy [#55](https://github.com/DEFRA/trade-imports-routing-proxy/pull/55), ins-administration [#42](https://github.com/DEFRA/trade-imports-ins-administration/pull/42), ins-tests [#248](https://github.com/DEFRA/trade-imports-ins-tests/pull/248), plants-frontend [#245](https://github.com/DEFRA/trade-imports-plants-frontend/pull/245), performance-tests [#79](https://github.com/DEFRA/trade-imports-performance-tests/pull/79).
- auth [#8](https://github.com/DEFRA/trade-imports-auth/pull/8): mockserver-client-java 9.4.1 is already on main through #16, so Dependabot closes it.
- prototype [#31](https://github.com/DEFRA/trade-imports-prototype/pull/31): sass 2.3.0, changelog-driven. Tonight's changelog-driven runs did not take it up: the sass park covers only the frontends that build with vite. It is for the job's next window.
- sass 2.1.0 and sass-embedded 2.0.0 parked, waiting for an installable vite release whose peer range accepts sass 2 (vite 8.4.6, the newest, declares ^1.70.0). The changelog-driven job retries by itself.
  - Its drafts: animals-frontend [#590](https://github.com/DEFRA/trade-imports-animals-frontend/pull/590), defra-id-stub [#60](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/60), ins-frontend [#177](https://github.com/DEFRA/trade-imports-ins-frontend/pull/177), plants-frontend [#232](https://github.com/DEFRA/trade-imports-plants-frontend/pull/232)
  - Dependabot's for 2.3.0, red for the same reason: animals-frontend [#599](https://github.com/DEFRA/trade-imports-animals-frontend/pull/599) [#600](https://github.com/DEFRA/trade-imports-animals-frontend/pull/600), defra-id-stub [#64](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/64), ins-administration [#38](https://github.com/DEFRA/trade-imports-ins-administration/pull/38), ins-frontend [#186](https://github.com/DEFRA/trade-imports-ins-frontend/pull/186) [#187](https://github.com/DEFRA/trade-imports-ins-frontend/pull/187), plants-frontend [#240](https://github.com/DEFRA/trade-imports-plants-frontend/pull/240) [#241](https://github.com/DEFRA/trade-imports-plants-frontend/pull/241), routing-proxy [#51](https://github.com/DEFRA/trade-imports-routing-proxy/pull/51)
- Holds: stylelint 18.x (animals-frontend, ins-administration, ins-frontend, plants-frontend, routing-proxy), clashes with stylelint-config-gds; typescript 7.x (ins-tests), clashes with typescript-eslint; springdoc-openapi-starter-webmvc-ui [3.0.0,4.0.0), spring-boot-starter-parent [4.0.0,5.0.0) (8 Java repos), spring-cloud-dependencies [2025.1.0,2027.0.0) (reference-data), spring-cloud-aws-dependencies [4.0.0,5.0.0) (ins-backend), spring-cloud-aws-starter-sqs [4.0.0,5.0.0) (dynamics-gateway), all waiting on Spring Boot 4 (EUDPA-852); @ministryofjustice/frontend 11.x (prototype), parked for a person. The deps-fix job re-checked stylelint and typescript tonight: neither clears.
- Audit allowlist entries, all owned by Sam Farrington, none past its expiry:
  - 3 entries in ins-frontend, routing-proxy, ins-administration and plants-prototype until 4 January 2027, in the prototype until 5 January 2027 and in tim until 6 January 2027: cheerio pins the vulnerable range
  - 7 entries in the prototype until 5 January 2027, and 4 more until 7 January 2027: govuk-prototype-kit 14 bundles the package
  - 1 entry in routing-proxy until 25 January 2027
- The "Dependabot Updates" runs red on main in animals-backend, reference-data, dynamics-gateway, address-book, ins-backend and plants-backend are the security updates Dependabot cannot make (see Needs you). No other red main build.

## Security alerts

| Repo | Critical | High | Moderate | Low | Oldest |
|---|---|---|---|---|---|
| workspace | 0 | 8 | 8 | 0 | 1 day |
| animals-frontend | 0 | 0 | 3 | 0 | 55 days |
| animals-backend | 8 | 10 | 12 | 0 | 140 days |
| stub | 0 | 1 | 0 | 0 | 8 days |
| reference-data | 5 | 8 | 9 | 0 | 0 days |
| defra-id-stub | 0 | 0 | 3 | 0 | 43 days |
| idm-stub | 0 | 0 | 1 | 1 | 9 days |
| dynamics-gateway | 5 | 7 | 11 | 0 | 1 day |
| address-book | 5 | 7 | 9 | 0 | 1 day |
| ins-frontend | 0 | 1 | 6 | 0 | 55 days |
| routing-proxy | 0 | 3 | 6 | 1 | 49 days |
| ins-backend | 6 | 9 | 14 | 0 | 1 day |
| ins-administration | 0 | 1 | 6 | 2 | 30 days |
| ins-tests | 0 | 0 | 6 | 0 | 51 days |
| plants-frontend | 0 | 0 | 3 | 0 | 57 days |
| plants-prototype | 0 | 1 | 6 | 0 | 43 days |
| prototype | 0 | 16 | 13 | 0 | 20 days |
| plants-backend | 5 | 7 | 9 | 0 | 1 day |
| performance-tests | 0 | 0 | 1 | 0 | 1 day |

No open alerts: auth, schemas.

## Drift

### Available, not taken yet

| Package | Version | Repos | Why not yet |
|---|---|---|---|
| @ministryofjustice/frontend | 13.1.0 | prototype | Pull request open: [#29](https://github.com/DEFRA/trade-imports-prototype/pull/29) |
| sass | 2.3.0 | prototype | Pull request open: [#31](https://github.com/DEFRA/trade-imports-prototype/pull/31) |
| audit-ci | 8.1.0 | ins-administration | Pull request open: [#40](https://github.com/DEFRA/trade-imports-ins-administration/pull/40) |
| @aws-sdk/client-s3 | 3.1197.0 | defra-id-stub | Installable since 29 December 2026. It is for the deps-fix job, from Dependabot's pull request, which has until 1 January 2027 before it is flagged. |
| @aws-sdk/client-sqs | 3.1197.0 | ins-tests | Installable since 30 December 2026. It is for the deps-fix job, from Dependabot's pull request, which has until 2 January 2027 before it is flagged. |
| @hapi/hapi | 21.4.15 | ins-administration, plants-frontend | Installable since 28 December 2026. It is for the deps-fix job, from Dependabot's pull request, which has until 31 December 2026 before it is flagged. |
| @hapi/wreck | 18.1.4 | ins-administration, plants-frontend | Installable since 28 December 2026. It is for the deps-fix job, from Dependabot's pull request, which has until 31 December 2026 before it is flagged. |
| accessible-autocomplete | 3.0.2 | prototype | Parked at 3.0.2 by the changelog-driven job on 31 December 2026: 3 changelog rows need a person. Dependabot #32. |
| ajv | 8.21.0 | tim, schemas | Inside the 7-day npm cooldown: 8.21.0 is installable from 2 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| allure-playwright | 3.17.0 | ins-tests | Inside the 7-day npm cooldown: 3.17.0 is installable from 4 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| audit-ci | 8.1.1 | 11 repos | Inside the 7-day npm cooldown: 8.1.1 is installable from 1 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| browserstack-node-sdk | 1.82.1 | ins-tests | Inside the 7-day npm cooldown: 1.81.13 is installable from 31 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| cssnano | 10.3.0 | 6 repos | Inside the 7-day npm cooldown: 10.3.0 is installable from 4 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| fast-xml-parser | 5.12.2 | schemas | Inside the 7-day npm cooldown: 5.12.2 is installable from 31 December 2026. It is then for the deps-fix job, from Dependabot's pull request. |
| get-uri | 8.0.4 | ins-tests | Inside the 7-day npm cooldown: 8.0.3 is installable from 2 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| https-proxy-agent | 9.1.2 | ins-frontend | Inside the 7-day npm cooldown: 9.1.1 is installable from 2 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| js-yaml | 5.6.2 | tim, prototype | Inside the 7-day npm cooldown: 5.6.2 is installable from 4 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| jscpd | 5.5.0 | tim | Inside the 7-day npm cooldown: 5.5.0 is installable from 4 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| markdown-it | 15.3.0 | prototype | Inside the 7-day npm cooldown: 15.2.2 is installable from 3 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| nodemon | 3.1.15 | 6 repos | Inside the 7-day npm cooldown: 3.1.15 is installable from 4 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| npm | 12.2.3 | animals-frontend, ins-frontend, performance-tests, plants-frontend | It is the npm version packageManager names. The cross-repo-sets job moves it with the Node set, as tim deps node status gives it. |
| nunjucks | 3.2.5 | 8 repos | Inside the 7-day npm cooldown: 3.2.5 is installable from 3 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| oidc-provider | 9.16.3 | idm-stub | Installable since 30 December 2026. It is for the deps-fix job, from Dependabot's pull request, which has until 2 January 2027 before it is flagged. |
| sass | 2.3.0 | animals-frontend, defra-id-stub, ins-frontend, plants-frontend | Parked at 2.1.0 by the changelog-driven job on 25 December 2026: vite 8.4.x declares peerOptional sass ^1.70.0, so npm ci in the Docker build refuses sass 2.1.0 (ERESOLVE). |
| sass-embedded | 2.3.0 | animals-frontend, ins-administration, ins-frontend, plants-frontend, routing-proxy | Parked at 2.0.0 by the changelog-driven job on 24 December 2026: vite declares peerOptional sass-embedded ^1.70.0. The job retries it once an installable vite release accepts sass-embedded 2.0.0. |
| stylelint | 18.3.0 | animals-frontend, ins-administration, ins-frontend, plants-frontend, routing-proxy | Held at 18.x since 19 November 2026, as it clashes with stylelint-config-gds. |
| testcontainers | 12.2.4 | animals-frontend, defra-id-stub, idm-stub, plants-frontend | Inside the 7-day npm cooldown: 12.2.4 is installable from 2 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| tsx | 4.23.18 | ins-tests | Inside the 7-day npm cooldown: 4.23.17 is installable from 5 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| typescript | 7.1.2 | ins-tests | Held at 7.x since 19 November 2026, as it clashes with typescript-eslint. |
| typescript-eslint | 8.79.0 | ins-tests | Inside the 7-day npm cooldown: 8.78.0 is installable from 4 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| vite | 8.4.6 | ins-administration | Installable since 28 December 2026. It is for the deps-fix job, from Dependabot's pull request, which has until 31 December 2026 before it is flagged. |
| vite | 8.4.6 | routing-proxy | Installable since 31 December 2026. It is for the deps-fix job, from Dependabot's pull request, which has until 3 January 2027 before it is flagged. |
| webpack | 5.114.3 | animals-frontend, defra-id-stub, ins-frontend | Installable since 31 December 2026. It is for the deps-fix job, from Dependabot's pull request, which has until 3 January 2027 before it is flagged. |
| webpack | 5.114.3 | plants-frontend | Installable since 28 December 2026. It is for the deps-fix job, from Dependabot's pull request, which has until 31 December 2026 before it is flagged. |
| webpack-assets-manifest | 6.5.8 | animals-frontend, defra-id-stub, ins-frontend, plants-frontend | Inside the 7-day npm cooldown: 6.5.8 is installable from 7 January 2027. It is then for the deps-fix job, from Dependabot's pull request. |
| webpack-cli | 8.0.0 | animals-frontend, defra-id-stub, ins-frontend, plants-frontend | Inside the 7-day npm cooldown: 7.3.4 is installable from 31 December 2026. It is then for the changelog-driven job. |

### Worth flagging

Nothing.

Behind in 12 repos: 26 major, 16 minor, 50 patch.

### Node

- Target: 3.2.13-node26.15.1 (Node 26.15.1, npm 11.21.3).
- Every repo and tim are on the target: up to date.
- Security release: none. Older lines: none. Major: none.

## Job runs (24)

<details>
<summary>deps-fix, Wed 23:32</summary>

- Merged: workspace #525 (nginx 1.31), #524 (shopify/toxiproxy 2.13.0), #520 (prom/prometheus v3.17.0), all Compose; ins-tests #247 (amazon/aws-cli 2.44.7) and #243 (@aws-sdk/client-sqs 3.1196.0, browserstack-node-sdk 1.81.12); prototype #30 (markdown-it 15.2.1); address-book #54 (maven-dependency-plugin 3.11.0, maven-wrapper 3.4.0, springdoc-openapi 2.10.3), merged 23:37, Publish green, deployed to dev 23:39, settled to 00:03.
- defra-id-stub [#69](https://github.com/DEFRA/trade-imports-defra-id-stub/pull/69) (@aws-sdk/client-s3 3.1196.0) and dynamics-gateway [#63](https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/63) (testcontainers-floci-aws 2.19.0): red E2E Tests, no same-named partner, rerun green; waiting for a merge turn.
- Waiting, green, one merge at a time in the repos that deploy: animals-backend #180, auth #13, dynamics-gateway #64, ins-administration #40, ins-backend #61, plants-backend #45, plants-frontend #239.
- Waiting, security updates inside the 7-day cooldown: workspace #517, defra-id-stub #68, idm-stub #19, ins-administration #42, ins-frontend #189, ins-tests #248, performance-tests #79, plants-frontend #243, routing-proxy #53.
- Left for changelog-driven: sass and sass-embedded 2.x (animals-frontend #599 #600, defra-id-stub #64, ins-administration #38, ins-frontend #186 #187, plants-frontend #240 #241, prototype #31, routing-proxy #51), auth #8 mockserver-client-java 9.4.1, dynamics-gateway #62 spring-cloud-aws-dependencies 4.2.2, prototype #32 accessible-autocomplete 3.0.2, prototype #29 (security update).
- Left for a person: the Docker and Compose majors listed under Needs you.
- Hold re-checks: stylelint 18.3.0 not raised (stylelint-config-gds still 3.0.0, peer ^17.4.0); typescript 7.1.2 not raised (typescript-eslint 8.77.0 still peers typescript <6.1.0). The Spring holds wait on EUDPA-852.
- Allowlist entries: none expires within a day and none has a fix that installs now.
- Lockfile refresh for alerts with no pull request: not run this firing; this morning's sweep found every such alert pinned by a parent or inside the cooldown.
- Run ended after one merge in the repos that deploy, so the other jobs get their turn.

</details>

<details>
<summary>changelog-driven, Thu 00:03</summary>

- auth #15: mockserver-client-java 7.6.0 to 8.0.0, 54 evidence rows all clean, merged 00:23; Publish green, deployed to dev 00:25 (no CDP test run, so no settle). Supersedes Dependabot's #8 (9.4.1, two majors on), which takes 9.x in a later run.
- dynamics-gateway: spring-cloud-aws-dependencies 4.x (aws-sdk set, Dependabot #62) parked: needs Spring Boot 4, held until EUDPA-852.
- tomcat-embed-core 11.x parked in address-book, animals-backend, dynamics-gateway, ins-backend and plants-backend: Tomcat 11 needs Spring Boot 4, held until EUDPA-852.
- spring-cloud-starter-openfeign 5.x parked in auth, reference-data and stub: needs Spring Boot 4, held until EUDPA-852.
- prototype: @ministryofjustice/frontend 10.0.1 (Dependabot #29) not started: the prototype's main failed its Security audit on two new advisories with no allowlist entry, so npm-upgrade refused to plan. accessible-autocomplete 3 (#32) waited on the same. deps-fix took the allowlist next.
- sass and sass-embedded 2.x stay parked: vite 8.4.6, the newest, still peers ^1.70.0. Drafts animals-frontend #590, defra-id-stub #60, ins-frontend #177, plants-frontend #232.
- webpack-cli 8.0.0 not installable yet (inside the cooldown).
- Recorded as merged since the last run: prototype #18 (js-yaml 5.6.0) and auth #9 (mockserver-client-java 7.6.0).
- No candidate left.

</details>

<details>
<summary>cross-repo-sets, Thu 00:28</summary>

- Nothing to move. Node: every repo and tim on 26.15.1 with base image 3.2.13, the target; no Node security release on any line. Playwright: no repo behind. No move open in the state.

</details>

<details>
<summary>deps-fix, Thu 00:32</summary>

- prototype #35: allowlist entries for 2 new advisories in a package govuk-prototype-kit 14.0.6 bundles, 7 days (expire 7 January), blocked by the kit; merged. The prototype's Security audit on main was red until then.
- animals-backend #180: maven-dependency-plugin 3.11.0, maven-wrapper 3.4.0, merged 00:35; Publish green, deployed to dev 00:41, settled to 01:04.
- Security update (lockfile refresh): a new advisory turned the Security audit red on main in 3 repos; the fix is past the cooldown and inside its parent's range. Refresh pull requests raised, all green, waiting for a merge turn ahead of the other pull requests in those repos: defra-id-stub #70, routing-proxy #54, ins-administration #43.
- Waiting, green, one merge at a time in the repos that deploy: auth #13, defra-id-stub #69, dynamics-gateway #63 and #64, ins-administration #40, ins-backend #61, plants-backend #45, plants-frontend #239.
- Waiting, security updates still inside the cooldown: as in the 23:32 run.
- The fixers noted this machine runs Node 24.22.1 while the repos ask for 26.15.1 (`engines`); npm warns, and the tests passed.
- Run ended after one merge in the repos that deploy.

</details>

<details>
<summary>changelog-driven, Thu 01:05</summary>

- prototype #36: @ministryofjustice/frontend 9.0.0 to 10.0.1, 5 evidence rows all clean, no code change; merged. Asked Dependabot to recreate its group #29; 11.x follows in a later run.
- prototype: accessible-autocomplete 2.0.4 to 3.0.2 (Dependabot #32) parked, needs a person: 3 changelog rows (see Needs you). Nothing was committed.
- No other candidate: the sass drafts and the Spring Boot 4 parks are unchanged.

</details>

<details>
<summary>deps-fix, Thu 01:32</summary>

- defra-id-stub #70: security update (lockfile refresh), merged 01:33; Publish green, deployed to dev 01:35, settled to 02:01.
- Waiting, green, one merge at a time in the repos that deploy: routing-proxy #54 and ins-administration #43 (security refreshes, first), then auth #13, defra-id-stub #69, dynamics-gateway #63 and #64, ins-administration #40, ins-backend #61, plants-backend #45, plants-frontend #239.
- Nothing new to merge in the repos that do not deploy; prototype #29 waits for Dependabot to recreate it.
- Run ended after one merge in the repos that deploy.

</details>

<details>
<summary>cross-repo-sets, Thu 01:35</summary>

- Nothing to move. Node: every repo and tim on 26.15.1 with base image 3.2.13, the target; no Node security release on any line. Playwright: no repo behind. No move open in the state.

</details>

<details>
<summary>changelog-driven, Thu 02:02</summary>

- auth #16: mockserver-client-java 8.0.0 to 9.4.1, 357 evidence rows all clean, no code change; merged 02:32, Publish green, deployed to dev 02:33 (no CDP test run, so no settle). Supersedes Dependabot's #8. The evidence table is longer than a pull request description holds, so it is in the pull request's first two comments: `tim deps evidence render` has no way to split a long table.
- prototype: @ministryofjustice/frontend 11.1.0 (Dependabot #29) not started: the prototype's Security audit was red again on 2 more new advisories in a package govuk-prototype-kit bundles. deps-fix took the allowlist next.
- No other candidate.

</details>

<details>
<summary>cross-repo-sets, Thu 02:35</summary>

- Nothing to move. Node and Playwright are current everywhere; no Node security release. No move open.

</details>

<details>
<summary>deps-fix, Thu 02:35</summary>

- New advisories turned 4 more Security audits red; the fix is past the cooldown.
- prototype #37: allowlists both advisories for 7 days; govuk-prototype-kit 14.0.6, the newest, bundles the vulnerable package, so no install can take the fix. Merged.
- Security updates (lockfile refreshes), only package-lock.json, tests green, every check green: ins-frontend #190, plants-frontend #244, plants-prototype #50 (one check still running). Waiting for their merge turns in the repos that deploy, ahead of the version updates.
- routing-proxy #54: security update (lockfile refresh), merged 02:38; Publish green, deployed to dev 02:41 (no settle).
- Waiting, green, one merge at a time in the repos that deploy: ins-administration #43 first, then the three security updates, then auth #13, defra-id-stub #69, dynamics-gateway #63 and #64, ins-administration #40, ins-backend #61, plants-backend #45, plants-frontend #239.
- Run ended after one merge in the repos that deploy.

</details>

<details>
<summary>changelog-driven, Thu 02:57</summary>

- prototype: @ministryofjustice/frontend 10.0.1 to 11.1.0 (Dependabot #29) parked, needs a person: 1 changelog row (see Needs you). The real frontends are already on 13.1.0, so the new look is likely closer to the real service. The other 9 rows are not applicable. Nothing was committed.
- No other candidate.

</details>

<details>
<summary>cross-repo-sets, Thu 02:57</summary>

- Nothing to move. Node and Playwright are current everywhere; no Node security release. No move open.

</details>

<details>
<summary>deps-fix, Thu 03:32</summary>

- Held @ministryofjustice/frontend 11.x in the prototype, because the changelog-driven job parked it and Dependabot's group #29 has to wait for it. Workspace #526 and prototype #38 both merged; then asked Dependabot to recreate #29.
  - The group targets 13.1.0, which is outside the 11.x range, so the recreated #29 may still move MoJ frontend.
  - `tim deps hold` requires `--failing-test`, but a hold for a parked major has none, so the field says so.
- ins-administration #43: security update (lockfile refresh), merged 03:34; Publish green, deployed to dev 03:35, settled to 03:55.
- routing-proxy #55 (security update) replaces #53. Waiting: it is inside the cooldown.
- Waiting, green, one merge at a time in the repos that deploy: the security updates first (ins-frontend #190, plants-frontend #244, plants-prototype #50), then auth #13, defra-id-stub #69, dynamics-gateway #63 and #64, ins-administration #40, ins-backend #61, plants-backend #45, plants-frontend #239.
- Run ended after one merge in the repos that deploy.

</details>

<details>
<summary>changelog-driven, Thu 03:56</summary>

- Nothing to start. sass 2.1.0 and sass-embedded 2.0.0 stay parked: vite 8.4.6, the newest, still declares sass and sass-embedded ^1.70.0. Drafts animals-frontend #590, ins-frontend #177, plants-frontend #232 and defra-id-stub #60 wait for it. No new changelog-driven Dependabot pull request.

</details>

<details>
<summary>cross-repo-sets, Thu 03:56</summary>

- Nothing to move. Node and Playwright are current everywhere; no Node security release. No move open.

</details>

<details>
<summary>deps-fix, Thu 04:32</summary>

- ins-frontend #190: security update (lockfile refresh), merged 04:33; Publish green, deployed to dev 04:35, settled to 04:55.
- prototype #29 (security update), stopped: a coupled member is not ready. The recreated group still moves @ministryofjustice/frontend, to 13.1.0, because MoJ frontend 10.0.1 pins its peer at an exact version that only 11.1.0 and later widen. So keeping MoJ frontend at 10.0.1, the hold's fallback, would fail that peer pin, and npm would install it only with a banned flag. It waits until a person decides MoJ frontend 11. The 11.x hold from 03:32 does not help here; lift it with `tim deps lift` once MoJ frontend moves.
- Waiting, green, one merge at a time in the repos that deploy: plants-frontend #244 and plants-prototype #50 (security updates) first, then auth #13, defra-id-stub #69, dynamics-gateway #63 and #64, ins-administration #40, ins-backend #61, plants-backend #45, plants-frontend #239. routing-proxy #55 waits for the cooldown.
- Run ended after one merge in the repos that deploy.

</details>

<details>
<summary>changelog-driven, Thu 04:55</summary>

- Nothing to start. sass stays parked (vite 8.4.6 still declares ^1.70.0). The one new Dependabot pull request, ins-frontend #191 (security update), is not changelog-driven and waits for the cooldown.

</details>

<details>
<summary>cross-repo-sets, Thu 04:55</summary>

- Nothing to move. Node and Playwright are current everywhere; no Node security release. No move open.

</details>

<details>
<summary>deps-fix, Thu 05:32</summary>

- plants-frontend #244: security update (lockfile refresh), merged 05:33; Publish green, deployed to dev 05:36, settled to 05:56.
- The window now has less than the 80-minute margin, so no more merges in the repos that deploy tonight. Waiting for the next window, green: plants-prototype #50 (security update) first, then auth #13, defra-id-stub #69, dynamics-gateway #63 and #64, ins-administration #40, ins-backend #61, plants-backend #45, plants-frontend #239. routing-proxy #55 and ins-frontend #191 wait for the cooldown. No new pull request in the repos that do not deploy.

</details>

<details>
<summary>The last 5 runs, Thu 05:56 to 06:52</summary>

- changelog-driven 05:56: nothing to start. sass stays parked (vite 8.4.6 still declares ^1.70.0). The one new Dependabot pull request, plants-frontend #245 (security update), is not changelog-driven and waits for the cooldown.
- cross-repo-sets 05:56: nothing to move. Node and Playwright are current everywhere; no Node security release. No move open.
- deps-fix 06:32: nothing to do. The window had 27 minutes left, short of the 80-minute margin, so nothing merged in the repos that deploy. The repos that do not deploy had no new pull request. The security updates wait for the cooldown, the Docker majors are left for a person, and the prototype's #29, #31 and #32 are parked or stopped as above.
- changelog-driven 06:40: nothing to start. sass stays parked (vite 8.4.6 still declares ^1.70.0); no new changelog-driven Dependabot pull request.
- cross-repo-sets 06:52: nothing to move. Node and Playwright are current everywhere; no Node security release. No move open.

</details>
