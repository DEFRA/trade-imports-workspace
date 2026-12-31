# trade-imports-reference-data: moving to Spring Boot 4

Read from commit 0e1e4ae on 31 December 2026. Nothing was compiled or run: every "should" below still needs a build.

## Summary

- **Size: small.** Two main Java classes change, plus the pom and three yml files. The rest is about 20 test files.
- **One silent change matters.** If `Token.java` keeps its Jackson 2 imports, it still compiles on Boot 4.1, but the service calls MDM with `Authorization: Bearer null`. No existing test catches it.
- **No stored data is at risk.** The service configures MongoDB but never reads or writes through it (`README.md:118`).
- **Go to 4.1.4 first, then 4.2.1.** Nothing in this repo blocks 4.2.1. The reason to stop at 4.1.4 is to match the other repos.
- **Boot and Spring Cloud must move in the same pull request.** PR #51 moved only OpenFeign: 164 unit tests passed and all 78 integration tests errored.

## Target versions

| Dependency | Now | With Boot 4.1.4 | With Boot 4.2.1 |
|---|---|---|---|
| spring-boot-starter-parent (`pom.xml:11`) | 3.5.16 | 4.1.4 | 4.2.1 |
| spring-cloud-dependencies (`:25`) | 2025.0.3 | 2025.1.6 (OpenFeign 5.0.4, Feign 13.6.1) | 2026.0.1 (OpenFeign 5.1.1, Feign 13.17) |
| springdoc webmvc-ui (`:113`) | 2.10.3 | 3.2.0 | 3.3.1 |
| spring-boot-starter-aop (`:86`) | managed | rename to spring-boot-starter-aspectj | same |
| spring-boot-starter-web (`:66`) | managed | rename to spring-boot-starter-webmvc (old name still works) | same |
| tomcat.version and tomcat-embed-core (`:29`, `:35-39`) | 10.1.63 | delete: 10.1 is the wrong major, Boot brings 11.0.30 | delete |
| testcontainers.version and BOM (`:27`, `:47-53`) | 2.0.5 | delete: Boot manages 2.0.5 | delete |
| spring-boot-starter-webmvc-test | none | add, test scope | same |
| spring-boot-restclient | none | add, test scope | same |
| maven-dependency-plugin (`:30`) | 3.9.0 | keep: `doc/build.md:16` says the override is there for Java 25 | Boot manages 3.11.0, so delete |
| Lombok, compiler plugin, BouncyCastle 1.87 | pinned | keep | keep |
| logback-ecs-encoder 1.8.0, aws-embedded-metrics 4.2.0, MockServer client 9.4.1, JaCoCo, Sonar, Checkstyle | pinned | no change | no change |

Sources: [Spring Cloud supported versions](https://github.com/spring-cloud/spring-cloud-release/wiki/Supported-Versions), [springdoc releases](https://github.com/springdoc/springdoc-openapi/releases), `spring-cloud-release` tags v2025.1.6 and v2026.0.1, `spring-cloud-openfeign` tag v5.0.4.

## What breaks the build

| What | Places | Fix | Evidence |
|---|---|---|---|
| `starter-aop` has no managed version | 1 | Rename to `starter-aspectj` | `pom.xml:86`; PR #49 failed on it; [migration guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide) |
| Tomcat pinned to 10.1 | 2 | Delete both entries | `pom.xml:29,35-39` |
| Spring Cloud and springdoc are built for Boot 3 | 2 | Versions above | `pom.xml:25,113` |
| Moved Spring Boot test classes | 13 import lines, 11 files | New packages, listed in step 5 | `EcsLoggingIT.java:14`, `testsupport/FailingHealthCheckConfig.java:3-5` |

## What stops it starting, or is ignored in config

| What | Places | Would a test catch it? |
|---|---|---|
| `spring.data.mongodb.*` becomes `spring.mongodb.*` in Java | 11 lines: `MongoConfig.java:35-38,51-54`, `IntegrationBase.java:48,49`, `MdmThroughCdpProxyIT.java:59` | Mostly yes: the context fails to start, or `MongoConfigIT:29` fails on the database name |
| The same rename in yml | 3 files: `application.yml:12-25`, `application-local.yml:22-25`, `application-integration-test.yml:8-21` | Not the main file alone: the integration profile overrides it, and `DefaultProfileIT` only pings. Not the local file: nothing runs that profile |
| `management.health.mongo` becomes `management.health.mongodb` | 2: `application.yml:69-70`, `application-integration-test.yml:75-76` | No |

- `spring.data.mongodb.auto-index-creation` (`application.yml:16`) keeps its old name.
- If the local file is missed, `ssl.enabled: false` is ignored and local runs try TLS.
- If the health key is missed, `/health` starts checking Mongo. A Mongo outage would then fail `/health`, and CDP restarts tasks on that (`README.md:113`), for a database this service does not use.
- CDP config needs no change.

Source: [configuration changelog](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Configuration-Changelog).

## Silent changes

| Area | What changes | Would a test catch it? |
|---|---|---|
| **MDM token** | `Token.java:3,4,12` uses Jackson 2's `@JsonNaming`. Jackson 3 ignores it, so `access_token` and `expires_on` are not matched | **No.** The stubbed token is returned, but no test checks the `Authorization` header |
| Health body | Liveness and readiness probes are on by default. `/health` gains `groups`, and `/health/liveness` and `/health/readiness` appear | No. `HealthCheckConfigIT` only looks for `"status":"UP"` |
| Health status | The readiness indicator is now a bean, so root `/health` should report 503 until the app is ready. Inferred from source, not run | No |
| Error bodies, 4.2 only | `instance` is no longer filled in on the 7 `ProblemDetail` handlers | No. No test asserts `instance` |
| Trailing text after JSON | Now rejected, on `POST /commodities/species-check` and on MDM replies | No. Low risk |
| Unknown MDM `resultType` | Should still read as null (`MdmProductSearchResult.java:10`) | No. No fixture has an unknown value |

### More on the token

- **Why it compiles on 4.1.4:** springdoc 3.2.0 brings Jackson 2's `jackson-databind` with it ([pom](https://github.com/springdoc/springdoc-openapi/blob/v3.2.0/springdoc-openapi-starter-common/pom.xml)). springdoc 3.3.1 does not declare it, so on 4.2.1 the same mistake may fail the build instead.
- **What happens:** the token and its expiry are both null, so the service fetches a token on every call and sends `Bearer null` (`MdmClientInterceptor.java:44,70-73`).
- **Where it would first show:** wherever the service calls the real MDM gateway. Our stub does not check the bearer token, so a run against the stub cannot prove it.

### Checked, and no change expected

| Area | Finding |
|---|---|
| Other JSON sent and received | `@JsonProperty`, `@JsonFormat` and `@JsonValue` keep their package. There are no dates, custom serialisers or `ObjectMapper` beans. Response fields are already in alphabetical order. MDM fields are boxed, so stricter null handling does not apply |
| Token request body | Form encoding is the same for plain string values in Feign 13.6.1 and 13.17. No test checks the body |
| Proxy and TLS to MDM | `Client.Proxied` (`FeignClientConfig.java:12`) and `ErrorDecoder.Default` (`MdmErrorDecoder.java:9`) are still in Feign 13.17. `MdmThroughCdpProxyIT` covers the proxy |
| Metrics | The Micrometer classes we extend have the same signatures in 1.15.12, 1.17.4 and 1.18.1. The 7 timers need `starter-aspectj`, and `TimingIT` covers them |
| Logging | The Logback event interface is the same in 1.5.38 and 1.6.8. `EcsLoggingIT` and `EcsEventEncoderTest` cover the output |
| Input kept out of logs | `GlobalExceptionHandler.java:56-60` matches on Spring's exception types, not Jackson's, so it still hides request bodies |
| Locks, scheduling, Spring Security, spring-retry | Not used |

## Edits, in order

**Step 1. On Boot 3.5, before anything else, add the missing tests.** They must pass on 3.5 first.

1. An integration test that makes two MDM calls, then checks MDM received `Authorization: Bearer test-token`, the token was fetched once, and the token request was a form containing `grant_type`.
2. A database-name assertion in `DefaultProfileIT` (it already has `mongoTemplate` at `:64`).
3. A species search reply with an unknown `resultType`.
4. A full error body check, `instance` included.
5. A check that `/health` has no Mongo indicator.

**Step 2. `pom.xml`.**

1. Parent to 4.1.4, Spring Cloud to 2025.1.6, springdoc to 3.2.0.
2. `starter-aop` to `starter-aspectj`, `starter-web` to `starter-webmvc`.
3. Delete the Tomcat property and entry, and the Testcontainers property and BOM.
4. Add `spring-boot-starter-webmvc-test` and `spring-boot-restclient`, both test scope.
5. Add `tools.jackson.*` groups to the convergence check (`:203-216`).
6. Change the description (`:19`), which says Spring Boot 3.5.
7. Add `spring-boot-properties-migrator` while working, and remove it before merge.

**Step 3. `Token.java`.** Import `tools.jackson.databind.PropertyNamingStrategies` and `tools.jackson.databind.annotation.JsonNaming`.

**Step 4. Config.**

1. Rename the Mongo keys in the 3 yml files and the 11 Java lines, leaving `auto-index-creation` where it is.
2. Rename the 2 health keys.
3. Delete the livereload lines (`application-local.yml:30-31`).

**Step 5. Test imports.**

| Class | New package | Files |
|---|---|---|
| `TestRestTemplate` | `org.springframework.boot.resttestclient` | 9 |
| `AutoConfigureMockMvc` | `org.springframework.boot.webmvc.test.autoconfigure` | 1 |
| Health classes | `org.springframework.boot.health.contributor` | 1 |

Add `@AutoConfigureTestRestTemplate` once, on `IntegrationBase`. It is marked `@Inherited` in Boot 4.1.4, so subclasses pick it up.

**Step 6. Test JSON helpers.** 12 test files import Jackson 2 (17 lines).

- `CommoditiesControllerIT:181` must move to Jackson 3, because it reads `/v3/api-docs` through Spring's own converter.
- Move the shared helpers with it, so tests use one version: `JsonText`, `EmfDocuments` and their callers.
- Jackson 3 needs `propertyNames()` for `fieldNames()` (`EcsEventEncoderTest:119,331`), `JacksonException` for `JsonProcessingException`, and no `catch IOException` around `readTree` (`JsonText:25`).
- **Leave `CapturingEmfEnvironment:63` catching Jackson 2's `JsonProcessingException`.** The AWS metrics library still throws it from `serialize()`. Only its `JsonNode` import moves.
- Check `PortTypeTest:12`: JUnit 6 is stricter about quotes in `@CsvSource`.

**Step 7. Docs and Dependabot.**

1. Update `doc/build.md:14,16,18`, which describe the Spring Cloud train, plugin override and Tomcat override.
2. In the workspace, move the holds in `config/dependency-sets.json` with `tim deps hold` and `tim deps lift`, then regenerate `.github/dependabot.yml` with `tim deps dependabot --write`. For 4.1 the held ranges become Boot `[4.2.0,5.0.0)`, springdoc `[3.2.1,4.0.0)` and Spring Cloud `[2026.0.0,2027.0.0)`.

**Step 8. Prove it.** Run the full build and the end-to-end suite, then check a real MDM call in `test`. The stub cannot prove the token works.

**Later: 4.2.1.** Move Boot, Spring Cloud 2026.0.1 and springdoc 3.3.1 together, delete the dependency-plugin override, and decide whether error bodies need `instance`. If so, set it in the one helper at `GlobalExceptionHandler.java:131-143`.

The Dockerfile and GitHub workflows need no change.

## Separate choice

The unused Mongo connection could be removed instead of migrated. That would delete most of step 4, but it is a different decision from this upgrade.

## Not confirmed

- Nothing has been compiled, so hidden compile errors and new dependency-convergence failures are possible.
- Whether root `/health` really reports 503 before the app is ready.
- Whether any frontend reads `instance` from an error body.
- Whether logback-ecs-encoder 1.8.0 works on Logback 1.6.
- Whether our own Feign classes behave the same on 13.17. This matters only for 4.2.1.
- Whether CDP's shared settings change anything that matters here.

## Other sources

- [Jackson 3 migration](https://github.com/FasterXML/jackson/blob/main/jackson3/MIGRATING_TO_JACKSON_3.md)
- [Jackson 3 support in Spring](https://spring.io/blog/2025/10/07/introducing-jackson-3-support-in-spring)
- [Boot 4.2 release notes](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.2-Release-Notes)
- [Framework 7.1 release notes](https://github.com/spring-projects/spring-framework/wiki/Spring-Framework-7.1-Release-Notes)
- [Boot 4.1.4 probe source](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-health/src/main/java/org/springframework/boot/health/autoconfigure/actuate/endpoint/AvailabilityProbesAutoConfiguration.java)
