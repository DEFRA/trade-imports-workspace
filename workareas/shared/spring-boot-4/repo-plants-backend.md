# trade-imports-plants-backend: move to Spring Boot 4

Ticket EUDPA-852. Read-only analysis of `main` at `37d36e6a` (30 December 2026). Nothing was compiled or run.

## Summary

- **Size: small to medium.** The service has no Spring Cloud AWS, Spring Security, scheduling, ShedLock or outbound HTTP client.
- **Main code:** 3 Java files need Jackson import changes and `MongoConfig` needs 8 key names changed. The rest is `pom.xml`, YAML, one new `lombok.config` and tests.
- **Target:** Boot 3.5.16 to 4.1.4 (see `research-approach.md`). No library here blocks 4.2.
- **Biggest risk:** the Lombok setting. Without it, saves return 500. If the file sits at the repo root and the Dockerfile is not changed, `mvn verify` passes but the shipped image is broken.
- **Second risk:** the Mongo health check silently turns back on if one key is not renamed. No test catches that.
- **Before the move:** add 4 missing tests on Boot 3.5 (step 1 below).

Paths below shorten `src/main/java/uk/gov/defra/trade/imports/plants/` to `main:` and `src/test/java/uk/gov/defra/trade/imports/plants/` to `test:`. "Inferred" means from reading source, not from running it.

## Target versions

| Dependency | Now | Boot 4.1.4 | Action |
|---|---|---|---|
| spring-boot-starter-parent | 3.5.16 (`pom.xml:11`) | 4.1.4 | Change |
| spring-boot-starter-web | managed (`:53`) | spring-boot-starter-webmvc, managed | Rename (old name is deprecated) |
| spring-boot-starter-aop | managed (`:69`) | spring-boot-starter-aspectj, managed | Rename (required) |
| spring-retry | managed (`:73`) | 2.0.13, no longer managed | Add version |
| springdoc webmvc-ui | 2.10.3 (`:95`) | 3.2.0 (3.3.1 for Boot 4.2) | Change |
| Tomcat | 10.1.63 pinned (`:26`, `:34-38`) | 11.0.30 managed | Delete the pin |
| Testcontainers | 2.0.5 pinned (`:25`, `:39-45`) | 2.0.5 managed | Delete the pin (optional) |
| Lombok | 1.18.48 property (`:24`) | 1.18.48 managed | Delete the property (optional) |
| maven-dependency-plugin | 3.9.0 property (`:27`, `:210`) | 3.10.0 managed | Delete the property, which would hold it back |
| spring-boot-starter-test | managed (`:120`) | spring-boot-starter-webmvc-test, managed | Replace |
| spring-boot-restclient | none | managed, test scope | Add for `TestRestTemplate` |
| MapStruct | 1.6.3 | 1.6.3 | Keep |
| logback-ecs-encoder | 1.8.0 | 1.8.0 | Keep. Not confirmed on Logback 1.6 (Boot 4.2) |
| aws-embedded-metrics | 4.2.0 | 4.2.0 | Keep. It uses Jackson 2 internally |
| Java and base image | 25, `amazoncorretto:25.0.5-alpine3.24` | same | Keep |

## Won't build or start

| Change | Places | Evidence | How it shows |
|---|---|---|---|
| AOP starter renamed. `TimedAspect` and `CountedAspect` need it | 1 | `pom.xml:69`; used by `main:configuration/MetricsConfig.java:60-71` | Maven error. PR #29 failed on it |
| spring-retry has no managed version | 1 | `pom.xml:73`; used by `main:configuration/CommitRetryingMongoTransactionManager.java:7-10` | Maven error. PR #29's second error |
| Tomcat pinned to 10.1 | 2 | `pom.xml:26`, `:34-38` | Start-up failure, not a Maven error (inferred) |
| springdoc 2 is for Boot 3 | 1 | `pom.xml:95` | Start-up failure (inferred) |
| Jackson 2 classes in main code | 3 files | `main:configuration/StrictLocalDateModule.java:4-5`, `main:notification/NotificationView.java:3`, `main:filter/TraderOrganisationHeaderFilter.java:5` | They compile, because Jackson 2 stays on the classpath. The filter then fails start-up: there is no Jackson 2 `ObjectMapper` bean |
| `write-dates-as-timestamps` is not a Jackson 3 `SerializationFeature` | 1 | `application.yml:31` | Start-up binding failure (inferred). Delete it: false is the Jackson 3 default |

`@JsonIgnore` and `@JsonFormat` keep their `com.fasterxml.jackson.annotation` package. Do not change those imports.

Keep `fail-on-empty-beans: false` (`application.yml:28`). `Notification` still has no fields, and the Jackson 2 defaults switch turns the check back on.

PR #29: https://github.com/DEFRA/trade-imports-plants-backend/pull/29

## Configuration keys to rename

| Old | New | Places |
|---|---|---|
| `spring.data.mongodb.*` | `spring.mongodb.*` | 16 |
| `management.health.mongo` | `management.health.mongodb` | 2: `application.yml:75`, `application-integration-test.yml:57` |

The 16 places:

| Where | Count |
|---|---|
| YAML blocks: `application.yml:9`, `application-local.yml:23`, `application-integration-test.yml:9` | 3 |
| `@Value` lines: `main:configuration/MongoConfig.java:30-33,46-49` | 8 |
| `registry.add`: `test:integration/IntegrationBase.java:61-62` | 2 |
| Test properties: `NotificationExpiryDisabledIT:14`, `NotificationExpiryStartupIT:11`, `NotificationExpiryIT:25` | 3 |

- `auto-index-creation` stays under `spring.data.mongodb`.
- `read-preference`, `write-concern` and `connection-pool.*` are our own keys. Move them with the rest so there is one block.
- CDP configuration needs no change. The YAML reads `MONGO_URI`, which keeps its name.

Guide: https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide

## Silent behaviour changes

| Change | What happens | Would tests catch it? | Fix |
|---|---|---|---|
| Lombok `@Jacksonized` writes Jackson 2 annotations by default: `main:notification/ActorRequest.java:10`, `SaveNotificationDto.java:11` | Jackson 3 cannot build the body. Saves, and calls with an actor body, return 500 (inferred) | Yes in `mvn verify`: `NotificationControllerTest`, `NotificationIT`. **No if only the image build misses the file** | `lombok.jacksonized.jacksonVersion += 3` in `src/lombok.config` |
| Mongo health check returns if its key is not renamed | `/health` fails when Mongo is down, so CDP restarts tasks. `docs/architecture.md` says it must not check dependencies | **No.** `HealthCheckConfigIT` only runs with Mongo up | Rename 2 keys. Add a test that no Mongo health bean exists |
| Mongo database key not renamed | Data goes to the database named in the URI, or `test` | Mostly. `MongoConfigIT:25` asserts the name, but on the test YAML. `DefaultProfileIT` runs the real YAML and does not | Rename. Add the name assertion to `DefaultProfileIT` |
| `StrictLocalDateModule` left on Jackson 2 | Ignored, so a date-time is accepted as a date | Yes: `StrictLocalDateModuleTest` expects 400 | Move to `tools.jackson.databind.JacksonModule` |
| JSON property order becomes alphabetical for classes and projection proxies (records keep theirs) | Same data in another order | **No.** Tests use `jsonPath` | `spring.jackson.use-jackson2-defaults: true` |
| Extra text after a JSON body | 400 instead of being ignored | **No** | Same setting |
| `NotificationView` `@JsonDeserialize` left on Jackson 2 | Ignored on reads. The server only writes this type | No direct test. No production effect found | Change the import |
| Commit retry: `CommitRetryingMongoTransactionManager` | Expected to work: Spring Data MongoDB 5.1.4 keeps `doCommit` | **No test in this repo** | Copy `CommitRetryingMongoTransactionManagerTest` from animals-backend, whose class is the same |

### Why the Lombok file must be under `src`

- The Dockerfile copies only `mvnw`, `pom.xml`, `.mvn`, `src` and `config` (`Dockerfile:20-28`, `:88-93`).
- It then builds with `-DskipTests` (`Dockerfile:33`).
- A `lombok.config` at the repo root would be used by CI's `verify` but not by the image. Only end-to-end tests on the built image would show it.
- Lombok applies a config file to its folder and every folder below, so `src/lombok.config` works with no Dockerfile change. The alternative is the root plus a `COPY` line in both stages.

Lombok: https://projectlombok.org/features/configuration and https://github.com/projectlombok/lombok/blob/v1.18.48/src/core/lombok/ConfigurationKeys.java

## Checked, no change expected

| Area | Finding |
|---|---|
| Dates | `Instant` stays ISO text. `NotificationIT` guards it |
| Enums, unknown fields, nulls | No enum overrides `toString`. No behaviour change found |
| Missing primitive fields | Request bodies use boxed types, so the new Jackson 3 failure does not apply |
| Stored Mongo documents | No `BigDecimal`, `BigInteger` or `UUID` fields. `PersistedTimestampZoneIT` guards dates. `NotificationIT` guards the fulfilments round trip |
| Error bodies | 9 handlers return `ProblemDetail`. Boot 4.1.4 still registers the mixin that keeps `traceId` at the top level. Keep injecting the mapper bean in the filter: a hand-built mapper would nest it, unseen by tests |
| `ProblemDetail.instance` | Unchanged on 4.1. Goes empty on 4.2, and no test here asserts it |
| Validation messages | The default text for `Min`, `NotNull`, `Pattern` and `Positive` is the same in Hibernate Validator 8.0.3 and 9.1.6 |
| Health body | Gains `groups` for liveness and readiness. `HealthCheckConfigIT` uses `contains` |
| HTTP clients and proxies | None in main code |
| TLS | The custom SSL context is used only for Mongo. `DefaultProfileIT` proves it |
| Metrics | The Micrometer classes `EmfMeterRegistry` extends still exist in 1.17.4. The allowlist (`application.yml:77-95`) drops renamed HTTP metrics. `EmfMeterRegistryIT` and `TimingIT` guard it |
| Logging | Boot's `logback/defaults.xml` is at the same path. `EcsEventEncoderTest` and `EcsLoggingIT` guard the output |
| Security | Three plain servlet filters, no Spring Security |
| Transactions | The Mongo starter still brings transaction support |
| Scheduled locks | None |
| Compose, workflows, Maven wrapper | No edit found |

Boot source checked:

- https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-data-mongodb/src/main/java/org/springframework/boot/data/mongodb/autoconfigure/MongoDatabaseFactoryConfiguration.java
- https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-mongodb/src/main/java/org/springframework/boot/mongodb/autoconfigure/health/MongoHealthContributorAutoConfiguration.java

## Test-only changes

| Change | Places |
|---|---|
| Moved Boot classes | 9 import lines in 7 files |
| `@AutoConfigureTestRestTemplate`, now required | 1: put it on `IntegrationBase` (`:32`) so no extra Spring context starts |
| Injected mapper to `tools.jackson.databind.json.JsonMapper` | 3: `NotificationControllerTest:20`, `AdminNotificationControllerTest:26`, `IntegrationBase:8` |

The 9 import lines:

- `WebMvcTest`: `StrictLocalDateModuleTest:13`, `NotificationControllerTest:29`, `AdminNotificationControllerTest:35`, `AdminSecretFilterUnconfiguredTest:11`
- `AutoConfigureMockMvc`: `IntegrationBase:16`
- `TestRestTemplate`: `HealthCheckConfigIT:5`
- Health classes: `testsupport/FailingHealthCheckConfig:3-5`

**Do not find-and-replace Jackson across the tests.** 13 test files import Jackson 2 core or databind and only 3 must change. `metrics/CapturingEmfEnvironment.java:5` must stay on Jackson 2, because the AWS metrics library throws Jackson 2's exception.

## Ordered edits

1. **On Boot 3.5, in its own pull request**, add:
   - the commit-retry test from animals-backend
   - a database-name assertion in `DefaultProfileIT`
   - a test that no Mongo health bean exists on the default profile
   - exact-body tests for save, list, fulfilments and the error responses, including the projection field list
2. **`pom.xml`:** make the changes in the target versions table. Add `tools.jackson.core`, `.datatype`, `.module` and `.dataformat` to the convergence list (`:196-199`). Update the description (`:19`).
3. **Lombok:** add `src/lombok.config` with `lombok.jacksonized.jacksonVersion += 3`.
4. **Configuration, in one commit:** rename the 16 Mongo and 2 health places. Delete `write-dates-as-timestamps`. Add `spring.jackson.use-jackson2-defaults: true`.
5. **Main Java:** change the 3 Jackson files. The filter takes `JsonMapper`.
6. **Tests:** change the 9 imports, the 3 injected mappers and add the `TestRestTemplate` annotation.
7. **Check:** run once with `spring-boot-properties-migrator`, then remove it. Run `./mvnw clean verify`. Build the image and run the plants end-to-end tests against it.
8. **Docs and Dependabot:** update `docs/architecture.md` (Tomcat, JSON and dependency plugin notes). Lift the Boot, springdoc and Tomcat holds in the workspace's `config/dependency-sets.json` and regenerate `.github/dependabot.yml`.
9. **Later, separately:** Boot 4.2 with springdoc 3.3.1, dropping the Jackson 2 defaults switch, and replacing spring-retry with Spring Framework's own retry. That one counts attempts differently and wraps the exception.

## Not confirmed

- That the service compiles, starts or passes tests on Boot 4. The Tomcat, springdoc and `write-dates-as-timestamps` failures are inferred.
- That spring-retry 2.0.13 works on Spring Framework 7. Its own build uses 6.2.19.
- That springdoc 3.2.0 produces the same schemas. `OpenApiDateFormatTest` checks date formats only.
- That projection proxies write the same fields under Jackson 3.
- That the plants frontend and administration do not read `instance` or rely on property order. A GitHub code search of the frontend for `problem.instance` found nothing, which is weak evidence.
- Whether deployed `MONGO_URI` values include a database name.
- The MongoDB server version on CDP, and logback-ecs-encoder on Logback 1.6 (Boot 4.2 only).
- Some small unit tests and the full text of the publish and end-to-end workflows were searched, not read in full.
