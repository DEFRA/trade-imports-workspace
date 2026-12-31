# What the failed upgrade pull requests really show

Research for EUDPA-852, 31 December 2026. Read-only: nothing was built or changed.

## Summary

- **All seven Spring Boot 4.2.0 builds died before compiling a single line.** Maven could not read the `pom.xml`.
- **There were only two causes.** `spring-boot-starter-aop` has no version in Boot 4 (all 7 repos). `spring-retry` has no version in Boot 4 (plants-backend only).
- **So the red pull requests say almost nothing about how big the move is.** No Java was compiled and no test ran on Boot 4. They are not evidence that the move is small, or that it is large.
- **The related pull requests got further.** They show that springdoc 3, Spring Cloud OpenFeign 5 and Spring Cloud 2026.0 cannot go in ahead of Boot 4: each stops the application starting on Boot 3.5.
- **Spring Cloud AWS 4 is mixed.** It broke ins-backend but is fully green on dynamics-gateway, on Boot 3.5.
- **The POMs on `main` have changed since.** Repeating the bump today would give different results (see "What a rerun today would hit").

## 1. Spring Boot 4.2.0 pull requests

All were raised on 27 November 2026 and closed between 30 November and 1 December. Each changed only `pom.xml`. The bases were Boot 3.5.5, or 3.5.15 for dynamics-gateway. `main` is now on 3.5.16.

"POM line" is the line on the pull request branch, as printed in the log.

| Repo | PR | First error | POM line | Log |
|---|---|---|---|---|
| stub | [#45](https://github.com/DEFRA/trade-imports-stub/pull/45) | `spring-boot-starter-aop` version missing | 66 | [run](https://github.com/DEFRA/trade-imports-stub/actions/runs/46045979991) |
| animals-backend | [#155](https://github.com/DEFRA/trade-imports-animals-backend/pull/155) | `spring-boot-starter-aop` version missing | 81 | [run](https://github.com/DEFRA/trade-imports-animals-backend/actions/runs/46002225777) |
| ins-backend | [#43](https://github.com/DEFRA/trade-imports-ins-backend/pull/43) | `spring-boot-starter-aop` version missing | 81 | [run](https://github.com/DEFRA/trade-imports-ins-backend/actions/runs/46455274797) |
| reference-data | [#49](https://github.com/DEFRA/trade-imports-reference-data/pull/49) | `spring-boot-starter-aop` version missing | 67 | [run](https://github.com/DEFRA/trade-imports-reference-data/actions/runs/46042479859) |
| dynamics-gateway | [#45](https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/45) | `spring-boot-starter-aop` version missing | 105 | [run](https://github.com/DEFRA/trade-imports-dynamics-gateway/actions/runs/46019300487) |
| address-book | [#38](https://github.com/DEFRA/trade-imports-address-book/pull/38) | `spring-boot-starter-aop` version missing | 69 | [run](https://github.com/DEFRA/trade-imports-address-book/actions/runs/46010674127) |
| plants-backend | [#29](https://github.com/DEFRA/trade-imports-plants-backend/pull/29) | `spring-boot-starter-aop` version missing | 67 | [run](https://github.com/DEFRA/trade-imports-plants-backend/actions/runs/46036338269) |
| plants-backend | #29, second error | `spring-retry` version missing | 71 | same run |
| auth | none | No Boot 4 pull request was found | | |

The exact text is the same everywhere:

```text
[ERROR] 'dependencies.dependency.version' for org.springframework.boot:spring-boot-starter-aop:jar is missing. @ line 66, column 17
[ERROR] The build could not read 1 project -> [Help 1]
```

### How far each build got

Identical for all seven:

| Stage | Reached? |
|---|---|
| Read the POM | **Failed here**, in `mvn clean verify` and in the Docker build's `mvn dependency:go-offline -B` |
| Resolve and download dependencies | No |
| Compile main code | No |
| Compile tests | No |
| Unit tests | No |
| Integration tests | No |
| Docker image | No |
| End-to-end tests | No. The "E2E Tests" check is red, but its `e2e` job was **skipped** (for example [stub](https://github.com/DEFRA/trade-imports-stub/actions/runs/46046065815)). Likely because no image was published |

The publish (amd64 and arm64) jobs in the same pull requests failed with the same lines. The `cleanup / prune-and-truncate` failures on some pull requests are a branch clean-up job; I did not read those logs.

### Why the two versions are missing

| Artifact | Boot 3.5.16 | Boot 4.2.0 | What replaces it |
|---|---|---|---|
| `spring-boot-starter-aop` | Managed ([catalogue](https://github.com/spring-projects/spring-boot/blob/v3.5.16/spring-boot-project/spring-boot-dependencies/build.gradle), line 2095) | Not in the [catalogue](https://github.com/spring-projects/spring-boot/blob/v4.2.0/platform/spring-boot-dependencies/build.gradle) or the [starter folder](https://github.com/spring-projects/spring-boot/tree/v4.2.0/starter) | `spring-boot-starter-aspectj` is managed (line 2395) |
| `spring-retry` | Managed at 2.0.13 (line 2442) | Not in the catalogue | Set a version ourselves, or move to another retry API. The logs do not settle which |

**Why animals-backend did not report `spring-retry`.** It uses it without a version too. Its pull request branch also imported `spring-cloud-dependencies` 2025.0.2, which brings in the Spring Cloud Config list, and [that sets spring-retry to 2.0.12](https://github.com/spring-cloud/spring-cloud-config/blob/v4.3.2/spring-cloud-config-dependencies/pom.xml) (lines 21 and 46 to 48). The import has since gone from `main`, so animals-backend would now fail the same way as plants-backend.

### One useful thing the failure does prove

Maven lists every missing version in one go; plants-backend shows two together. So every other dependency those POMs left without a version did get one with Boot 4.2.0. That covers names only. It does not show that the code works with them.

## 2. Related pull requests

These kept Boot at 3.5 and moved one library to its Boot 4 line. They compiled and ran, so they show real runtime errors. The errors are about **mixing generations**, not about Boot 4 itself.

| PR | Change | Compiled? | Unit tests | Integration tests | Stack end-to-end |
|---|---|---|---|---|---|
| animals-backend [#144](https://github.com/DEFRA/trade-imports-animals-backend/pull/144) | springdoc 2.6.0 to 3.2.1 | Yes | 725 run, **118 errors** | Never ran | animals-backend exited (1) |
| animals-backend [#156](https://github.com/DEFRA/trade-imports-animals-backend/pull/156) | Spring Cloud 2025.0.2 to 2026.0.0 | Yes | 727 run, all passed | 213 run, **213 errors** | animals-backend exited (1) |
| ins-backend [#41](https://github.com/DEFRA/trade-imports-ins-backend/pull/41) | Spring Cloud AWS 3.4.2 to 4.2.2 | Yes | 289 run, all passed | 73 run, **73 errors** | ins-backend unhealthy |
| dynamics-gateway [#43](https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/43) | Spring Cloud AWS 3.4.2 to 4.2.2 | Yes | Passed | Passed | Passed |
| dynamics-gateway [#62](https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/62), **open** | Same, through the BOM | Yes | Passed | Passed | Passed |

For the two green ones I read the check results, not the logs.

I also found four OpenFeign pull requests that were not on the list. They matter because reference-data and auth still use Feign.

| PR | Change | Unit tests | Integration tests |
|---|---|---|---|
| reference-data [#51](https://github.com/DEFRA/trade-imports-reference-data/pull/51) | OpenFeign 4.3.0 to 5.1.0 | 164 run, all passed | 78 run, **78 errors** |
| plants-backend [#28](https://github.com/DEFRA/trade-imports-plants-backend/pull/28) | same | 185 run, all passed | 58 run, **58 errors** |
| stub [#46](https://github.com/DEFRA/trade-imports-stub/pull/46) | same | 156 run, all passed | 35 run, **35 errors** |
| ins-backend [#45](https://github.com/DEFRA/trade-imports-ins-backend/pull/45) | same | Build check passed | Build check passed |

ins-backend #45 still failed end to end, but not through its own container: the reference-data and stub containers exited ([run](https://github.com/DEFRA/trade-imports-ins-backend/actions/runs/46455783268)). Their Dependabot branches had the same name, so the stack probably picked up their broken images.

### Root causes

| Pull request | First real error | Meaning |
|---|---|---|
| #144 ([log](https://github.com/DEFRA/trade-imports-animals-backend/actions/runs/45844959850)) | `BeanDefinitionOverrideException`: `jsonComponentModule` defined in both `org.springframework.boot.jackson.autoconfigure.JacksonAutoConfiguration` and `org.springframework.boot.autoconfigure.jackson.JacksonAutoConfiguration` | springdoc 3 brings Boot 4 modules in beside Boot 3.5. The two package names also show the Boot 4 rename |
| #144, second cause | `NoClassDefFoundError: com/fasterxml/jackson/annotation/JsonSerializeAs`, thrown inside `tools.jackson.databind`, called from `OpenApiDateFormatTest.java:46` | Swagger now uses Jackson 3 (`tools.jackson`), which needs newer annotations than Boot 3.5 supplies |
| #156 ([log](https://github.com/DEFRA/trade-imports-animals-backend/actions/runs/46002282966)) | `NoClassDefFoundError: org/springframework/boot/bootstrap/ConfigurableBootstrapContext`, from `ConfigDataContextRefresher` | Spring Cloud's new line expects a class at its Boot 4 address |
| #41 ([log](https://github.com/DEFRA/trade-imports-ins-backend/actions/runs/46455279357)) | The same `ConfigurableBootstrapContext` error | The AWS BOM lifted `spring-cloud-context` to 5.0.4 while OpenFeign stayed at 4.3.0 |
| plants #28, stub #46 | The same `ConfigurableBootstrapContext` error | As #156 |
| reference-data #51 ([log](https://github.com/DEFRA/trade-imports-reference-data/actions/runs/46042512249)) | `ClassNotFoundException: org.springframework.boot.http.converter.autoconfigure.ClientHttpMessageConvertersCustomizer`, creating `feignHttpMessageConverters` | OpenFeign 5 needs a Boot 4 class |

In #144 the 118 errors are 69 in `NotificationControllerTest`, 42 in `DocumentControllerTest`, 6 in `OpenApiDateFormatTest` and 1 in `DocumentControllerTrailingSlashTest`. All but the 6 are failures to start the test application. Most are repeats of one failure: Spring skips later attempts after the first.

### Why Spring Cloud AWS 4 passed in one repo and not the other

- ins-backend's branch had OpenFeign, so `spring-cloud-context` was on its classpath. The log shows `spring-cloud-context-5.0.4.jar` beside `spring-cloud-starter-openfeign-4.3.0.jar`.
- dynamics-gateway has no OpenFeign.
- ins-backend has since dropped OpenFeign from `main`, so #41's failure may not happen again. **Unconfirmed**: nobody has rerun it.
- Green is not the same as supported. The project's [compatibility table](https://github.com/awspring/spring-cloud-aws/blob/v4.2.2/README.md) pairs 4.x with Boot **4.0.x** and Framework 7.0.x, and 3.4.x with Boot 3.5.x.
- That table does not mention Boot 4.1 or 4.2. Whether Spring Cloud AWS 4.2.2 supports Boot 4.2 is **unconfirmed**.

## 3. By distinct cause

| Cause | Seen in | On `main` today |
|---|---|---|
| `spring-boot-starter-aop` removed | All 7 Boot pull requests | All **8** repos, auth included. See the lines below |
| `spring-retry` no longer managed | plants-backend #29 | plants-backend and animals-backend |
| Boot classes moved packages (`ConfigurableBootstrapContext`, `JacksonAutoConfiguration`, HTTP converters) | #144, #156, #41, #28, #46, #51 | Our own code imports old package names too. See below |
| Jackson 2 and Jackson 3 side by side | #144 | Every repo uses springdoc 2.10.x, so all need springdoc 3 with Boot 4 |
| OpenFeign and Spring Cloud must match Boot | #156, #28, #46, #51 | reference-data and auth only |

`spring-boot-starter-aop` on `main`: address-book `pom.xml:76`, animals-backend `:86`, auth `:66`, dynamics-gateway `:115`, ins-backend `:93`, plants-backend `:69`, reference-data `:86`, stub `:67`.

`spring-retry` on `main`: animals-backend `pom.xml:90`, plants-backend `:73`. Code that uses it:

- animals-backend `src/main/java/uk/gov/defra/trade/imports/animals/configuration/CommitRetryingMongoTransactionManager.java:7-10`
- animals-backend `src/main/java/uk/gov/defra/trade/imports/animals/configuration/TransientTransactionRetryInterceptor.java:6-10`
- plants-backend `src/main/java/uk/gov/defra/trade/imports/plants/configuration/CommitRetryingMongoTransactionManager.java:7-10`

OpenFeign on `main`: reference-data `pom.xml:78` (Spring Cloud 2025.0.3, `:25`), auth `pom.xml:57-58` (4.3.3).

Old Boot package names, from a narrow search (Jackson, data, Mongo and web only, so not a full list):

- address-book `src/main/java/uk/gov/defra/trade/imports/addressbook/configuration/JacksonConfig.java:5`
- address-book `src/test/java/uk/gov/defra/trade/imports/addressbook/openapi/OpenApiArtifactGeneratorIT.java:8-10`

## 4. What a rerun today would hit

These are predictions from reading `main` against the Boot 4.2.0 catalogue. CI has not tested them.

| Repo | POM would fail to read because of |
|---|---|
| animals-backend | starter-aop **and** spring-retry |
| plants-backend | starter-aop and spring-retry |
| The other six | starter-aop |

**New hidden problem: old Tomcat and Netty pins.** None of the November branches had these. `main` now does:

| Pin on `main` | Repos | Boot 4.2.0 manages |
|---|---|---|
| `tomcat-embed-core` 10.1.63 | All except auth (for example stub `pom.xml:26` and `:34`) | [11.0.27](https://github.com/spring-projects/spring-boot/blob/v4.2.0/gradle.properties) |
| Netty 4.1.142.Final | animals-backend `:30`, dynamics-gateway `:35`, ins-backend `:28` | 4.2.20.Final (catalogue line 1840) |

Maven will not complain about these. The pin would quietly win over Boot's version, and only one Tomcat jar is pinned, so Tomcat 10 and 11 jars could be mixed. Expect failures at start-up, not at POM reading. Remove the pins in the same change as the Boot move.

## 5. What is still unknown

- Whether any of the eight services compiles on Boot 4.
- Which unit, integration and end-to-end tests fail on Boot 4.
- Whether Boot 4 changes behaviour with no error, such as JSON output.
- Anything about auth: no Boot 4 pull request was found for it.
- Whether Spring Cloud 2026.0.0, OpenFeign 5.1.0, springdoc 3.2.1 and Spring Cloud AWS 4.2.2 all work together on Boot 4.2.0. Each was only tried alone, on Boot 3.5.

**The cheapest way to find out:** on a branch in one repo, bump Boot, change `spring-boot-starter-aop` to `spring-boot-starter-aspectj`, remove the Tomcat pin and move springdoc to 3.x in one commit. That should get the build to the compiler and produce the first real error list. stub is a good candidate: no Feign, no spring-retry, no AWS starter.

## 6. Needs attention now: dynamics-gateway #62

[#62](https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/62) is open, green and mergeable. It moves Spring Cloud AWS to 4.2.2 while the service is on Boot 3.5.

The team already decided to hold this. The hold misses because it names a different artifact:

- `config/dependency-sets.json:276` holds `spring-cloud-aws-starter-sqs` for dynamics-gateway.
- `config/dependency-sets.json:266` holds `spring-cloud-aws-dependencies`, but only for ins-backend.
- #62 moves `spring-cloud-aws-dependencies` in dynamics-gateway.

Someone, or a nightly job, could merge it on green. I read that config from the current workspace checkout, which is a feature branch.

## Method

- Logs came from `gh run view --log-failed`. The copies were not kept.
- Line numbers on `main` are from read-only clones of each repo.
- Boot version lists were read from the `v3.5.16` and `v4.2.0` tags on GitHub.
