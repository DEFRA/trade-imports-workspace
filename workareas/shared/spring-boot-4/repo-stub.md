# trade-imports-stub: moving to Spring Boot 4

For EUDPA-852. Read on 31 December 2026 from the clone of `main` at commit 8e9b46a. Nothing was compiled or run. "Inferred" means it follows from source code nobody has run.

Paths starting `main/` are under `src/main/java/uk/gov/defra/trade/imports/`. Paths starting `test/` are under `src/test/java/uk/gov/defra/trade/imports/`.

## Summary

- **Size: small.** The needed edits touch `pom.xml`, 7 main classes, 2 main config files, 1 test config file and 16 test classes. Most are import changes.
- **Target: Boot 4.1.4.** The stub has no library that blocks 4.2.1, but the other services do, so follow the fleet choice.
- **One serious silent risk: the token endpoint.** If `Token.java` is missed, the stub sends `accessToken` where reference-data reads `access_token`. No test in this repo covers it.
- **Four other silent changes no test here catches:** the Mongo health check comes back on, two error bodies lose `"type":"about:blank"`, one validation error changes shape, and (on 4.2 only) error bodies lose `instance` and a metric disappears.
- **The wrong-database risk is caught here,** by `test/integration/MongoConfigIT.java:29`. The stub also stores nothing: no main class uses `MongoTemplate`, a repository or `@Document`.
- **Good first service.** It has no Feign, spring-retry, SQS, Netty pin, Azure, ShedLock, Spring Security or outgoing HTTP client. That also means it proves nothing about those.

## Silent changes, and whether tests catch them

| Id | Change | Where | Caught today? |
|---|---|---|---|
| S1 | Token field names change if the old annotation is left | `main/stubs/trade/Token.java:3-4,12` | **No** |
| S2 | Mongo health check turns itself on | `application.yml:66-67`, `application-integration-test.yml:69-70` | **No** |
| S3 | Database becomes `test` | `application.yml:8-11` and others | Yes, `MongoConfigIT:29`, with a gap |
| S4 | `"type":"about:blank"` disappears from two error bodies | `main/faults/FaultsController.java:91,102` | **No** |
| S5 | A missing `expiresInSeconds` gives a different 400 body | `main/faults/FaultRequest.java:35` | **No** |
| S6 | `instance` empties in every error body (4.2 only) | 6 places | **No** |
| S7 | `http.server.requests.active` stops being recorded (4.2 only) | `application.yml:81-84` | **No** |
| S8 | `/health` body gains `groups` | all profiles | Tests pass either way. Harmless |
| S9 | Text after a JSON body is refused | `PUT /faults/{integration}` | No. Harmless |
| S10 | Token property order becomes alphabetical | `Token.java` | No. Harmless |

### S1. The token endpoint

- `@JsonNaming` from Jackson 2 is ignored by Jackson 3. Jackson 3 has its own copy in `tools.jackson.databind.annotation` (see `research-framework.md`, J2).
- The old import still compiles if Jackson 2's databind jar is on the classpath. springdoc 3.2.0 uses swagger-core 2.2.55, which is a Jackson 2 library ([pom](https://github.com/springdoc/springdoc-openapi/blob/v3.2.0/pom.xml)), and `aws-embedded-metrics` depends on Jackson 2 ([build.gradle](https://github.com/awslabs/aws-embedded-metrics-java/blob/master/build.gradle)). The exact tree is unconfirmed.
- The reply would become `{"accessToken":...,"expiresOn":...}`. reference-data's own `client/Token.java` reads snake case, so its token would be null.
- `TradeAuthController` is named in no test. `LatencyProfilesIT:51-53` calls the endpoint but checks only the status.
- The end-to-end suite may catch it, but the stub ignores the token's value, so do not rely on that (unconfirmed).
- **Fix:** change both imports. **Guard:** add a `TradeAuthControllerTest` asserting `$.access_token` is `stub-token` and `$.expires_on` is a number, before the upgrade.

### S2. Mongo health check

- We set `management.health.mongo.enabled: false`. Boot 4 reads `management.health.mongodb.enabled` and defaults to on ([source, `@ConditionalOnEnabledHealthIndicator("mongodb")`](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-mongodb/src/main/java/org/springframework/boot/mongodb/autoconfigure/health/MongoHealthContributorAutoConfiguration.java)).
- `/health` would then fail when Mongo is down. The Dockerfile's `HEALTHCHECK` (lines 95 and 129) and CDP both call it.
- `HealthCheckConfigIT` cannot see it: its Mongo is up, and `show-details: never` hides the parts.
- **Fix:** rename in both files. **Guard:** assert there is no `mongoHealthIndicator` or `mongoHealthContributor` bean.

### S3. Database name

- Boot 4 reads `spring.mongodb.database` and falls back to `mongodb://localhost/test` ([MongoProperties](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-mongodb/src/main/java/org/springframework/boot/mongodb/autoconfigure/MongoProperties.java)).
- `MongoConfigIT:29` asserts `trade-imports-stub`, so leaving the old keys fails that test.
- Gap: that test runs on the `integration-test` profile, whose own yml sets the name. Renaming only the test file would pass while `application.yml` stayed wrong. `DefaultProfileIT:65` runs on `application.yml` but only sends a ping. Add the same database-name assertion there.
- Renaming `uri` but not `database` should fail loudly ("Database name must not be empty"), because our default URI names no database (inferred from [the factory](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-data-mongodb/src/main/java/org/springframework/boot/data/mongodb/autoconfigure/MongoDatabaseFactoryConfiguration.java)).
- Stakes are low here because nothing is stored. The value is in proving the fix for the other six Mongo services.

### S4. Error bodies lose `"type":"about:blank"`

Not in the shared research as a source finding, and it applies to **4.0, 4.1 and 4.2**.

- Spring Framework 6.2.19 sets a default type of `about:blank` ([source, lines 57 and 60](https://github.com/spring-projects/spring-framework/blob/v6.2.19/spring-web/src/main/java/org/springframework/http/ProblemDetail.java)). 7.0.12 leaves it null ([source, line 48](https://github.com/spring-projects/spring-framework/blob/v7.0.12/spring-web/src/main/java/org/springframework/http/ProblemDetail.java)), and empty fields are not written.
- Affected: the two `ProblemDetail.forStatusAndDetail` calls in `FaultsController` (lines 91 and 102), which set no type.
- Not affected: the four handlers in `GlobalExceptionHandler`, which each set a type (lines 38, 67, 90, 117).
- The standard says a missing type means `about:blank`, so this is safe for a caller that follows it. The performance tests read `/faults`; a search of their `src` found no use of `about:blank` or `.instance`.
- **Suggestion:** accept it here. If you want the same bytes, call `setType(URI.create("about:blank"))`. Check the other services for the same pattern.

### S5. A missing `expiresInSeconds`

- It is an `int`. Jackson 2 turned a missing one into 0, then `@Min(1)` gave our "Validation Error" body naming the field.
- Jackson 3 refuses it first ([`FAIL_ON_NULL_FOR_PRIMITIVES(true)`](https://github.com/FasterXML/jackson-databind/blob/jackson-databind-3.1.9/src/main/java/tools/jackson/databind/DeserializationFeature.java)). `FaultsController.handleUnreadableBody` then answers. Still 400, but a different body.
- No test sends a body without it.
- **Fix:** make it `@NotNull @Min(1) @Max(86400) Integer`. The status, body shape and field name stay; the message becomes "must not be null". The two callers (`ActiveFault.java:58` and the tests' constructors) should compile unchanged. `spring.jackson.use-jackson2-defaults=true` is the alternative.
- Related: `FaultsController:90` puts Jackson's own message in `detail`. That wording can change for malformed JSON. An unknown kind still ends in our own "Unknown fault kind" exception (inferred). Tests check only the status.

### S6 and S7. Only on Boot 4.2

- **S6:** Framework 7.0.12 fills `instance` and 7.1.1 does not (checked in `HttpEntityMethodProcessor` and `RequestResponseBodyMethodProcessor` at both tags). Six places: `GlobalExceptionHandler:33,62,85,112` and `FaultsController:91,102`.
- **S7:** `application.yml` turns all metrics off except a short list that includes `http.server.requests.active`. Boot 4.2 stops creating it unless `management.metrics.observations.include-active-long-task-timer: true` is set ([source](https://github.com/spring-projects/spring-boot/blob/v4.2.1/module/spring-boot-micrometer-metrics/src/main/java/org/springframework/boot/micrometer/metrics/autoconfigure/MetricsProperties.java)). `EmfMetricsPublisher` would then stop sending it to CloudWatch. Whether anything watches it is unconfirmed.

## What will not compile

| Id | Change | Sites | Detail |
|---|---|---|---|
| C1 | `spring-boot-starter-aop` is gone | 1 | `pom.xml:67`. Use `spring-boot-starter-aspectj`. Needed because `MetricsConfig` builds `TimedAspect` and `CountedAspect` |
| C2 | Tomcat factory moved **and its method was renamed** | 1 file, 3 lines | `main/stubs/federated/StsSimulatorPortConfig.java:5,22,27` |
| C3 | Jackson packages | 13 files, 24 imports | 5 main files (11 imports), 8 test files (13 imports) |
| C4 | `fieldNames()` removed | 2 | `test/logging/EcsEventEncoderTest.java:119,331` |
| C5 | Checked Jackson exceptions gone | 2 files, 3 catches | `JsonText.java:17,25`, `ExceptionWithoutInputTest.java:28` |
| C6 | Test annotations moved | 7 files | 6 `WebMvcTest`, 1 `AutoConfigureMockMvc` |
| C7 | `TestRestTemplate` moved, and is no longer supplied automatically | 3 imports, plus `IntegrationBase` | `FaultsIT:14`, `HealthCheckConfigIT:5`, `LatencyProfilesIT:9` |

### C2 in detail

This is the one main-code change that is not only an import, and the shared research gives only the move.

| Boot 3.5.16 | Boot 4.1.4 and 4.2.1 |
|---|---|
| `org.springframework.boot.web.embedded.tomcat.TomcatServletWebServerFactory` | `org.springframework.boot.tomcat.servlet.TomcatServletWebServerFactory` |
| `addAdditionalTomcatConnectors(...)` | `addAdditionalConnectors(...)` |

Sources: [3.5.16, line 742](https://github.com/spring-projects/spring-boot/blob/v3.5.16/spring-boot-project/spring-boot/src/main/java/org/springframework/boot/web/embedded/tomcat/TomcatServletWebServerFactory.java), [4.1.4, line 328](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-tomcat/src/main/java/org/springframework/boot/tomcat/TomcatWebServerFactory.java).

`WebServerFactoryCustomizer` keeps its package. No integration test calls the second port: `StsSimulatorControllerTest` uses MockMvc. The ITs start it on port 0, so they prove only that it opens. ins-backend's address lookup end to end is the real proof.

### C3 in detail

- Keep all 5 imports of `com.fasterxml.jackson.annotation.*` (4 files: `FaultRequest`, `FaultKind`, `LatencyProfilesResponse`, `ProfileName`). They still work. Do not find-and-replace `com.fasterxml`.
- Main files to change: `FileUtils`, `CountriesController`, `PortsOfEntryController`, `ProductController`, `Token`.
- `FileUtils:13` injects `ObjectMapper`. Use `tools.jackson.databind.json.JsonMapper`. If left, Boot supplies no such bean and the app will not start.
- Change the three MDM controllers and `FileUtils` together: they pass `JsonNode` between them.
- `properties()`, `path`, `has`, `get`, `asInt`, `asLong` and `Iterable` all still exist on Jackson 3's `JsonNode` ([source](https://github.com/FasterXML/jackson-databind/blob/jackson-databind-3.1.9/src/main/java/tools/jackson/databind/JsonNode.java)).
- `asText()` still compiles but is deprecated: 60 lines in 7 files, 1 in main (`CountriesController:50`). Rename to `asString()`. Not required.
- The stricter reading rules (J8) do not bite. The 1 `asText`, 2 `asLong` and 1 `asInt` calls in main read text and number fields from our own saved files.
- The saved MDM files are sent back as trees, so field order stays. A decimal-number search found none, so number formatting is not at risk.

### C7 in detail

- New import: `org.springframework.boot.resttestclient.TestRestTemplate`.
- Add `@AutoConfigureTestRestTemplate` (`org.springframework.boot.resttestclient.autoconfigure`) once, on `IntegrationBase`.
- `spring-boot-starter-webmvc-test` brings `spring-boot-resttestclient` but not `spring-boot-restclient`, which is optional there ([build file](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-resttestclient/build.gradle)). Add it at test scope.
- `TestRestTemplate` is deprecated from 4.2. Leave the move to `RestTestClient` for later.

## Checked and clear

| Area | Finding |
|---|---|
| Stored documents | None. No `UUID` or `BigDecimal` risk |
| Dates and times | `lastConformed` and `expiresAt` stay ISO text. No test asserts their format in JSON |
| Enums | `FaultKind` and `ProfileName` use `@JsonValue`, so the new enum default does not matter |
| Unknown and null fields | Unknown fields stay ignored. Nulls are still written |
| Custom `ObjectMapper` bean, serialisers, message converters | None |
| Hand-written JSON | Federated simulators and `FaultFilter` return strings, so Jackson is not involved |
| HTTP clients and proxies | None in main |
| TLS to Mongo | Own `MongoClient` with our `SSLContext`. `DefaultProfileIT` proves TLS with the CDP root certificate |
| Security config, scheduled locks | None. One `@Scheduled` metrics job |
| Cache | `CacheConfig` is used by no `@Cacheable`. No change |
| Logging | `EcsEventEncoder` and `EncoderView` sit on Logback 1.5.38 on Boot 4.1. `defaults.xml` keeps its path. `EcsEventEncoderTest`, `EcsLoggingIT` and the CI log check cover it. On 4.2 Logback is 1.6.8: unconfirmed |
| Path matching | Already `PathPatternParser` (`StubLatencies:47`). `forPath` tests cover it |
| Dropped connections | `FaultFilter.dropConnection` relies on how Tomcat ends a short response. `FaultsIT:101-121` proves it on Tomcat 11 |
| Dockerfile, `dev-run.sh`, workflows | No edit. Java 25 stays. No `layertools`. Local reload still works; live reload is already off |
| Deployed settings | CDP config needs no change. The yml rename does not change any variable name |

## Dependency versions

| Dependency | Now | On Boot 4.1.4 | On Boot 4.2.1 |
|---|---|---|---|
| `spring-boot-starter-parent` | 3.5.16 | 4.1.4 | 4.2.1 |
| `spring-boot-starter-aop` | managed | `spring-boot-starter-aspectj`, managed | same |
| `spring-boot-starter-web` | managed | `spring-boot-starter-webmvc`, managed | same |
| `-data-mongodb`, `-actuator`, `-validation`, `-cache`, `-devtools` | managed | no change | no change |
| `spring-boot-starter-test` | managed | `spring-boot-starter-webmvc-test` | same |
| `spring-boot-restclient` | absent | add, test scope, managed | same |
| `tomcat.version` and `tomcat-embed-core` | 10.1.63 | delete (11.0.30 managed) | delete |
| `testcontainers.version` and BOM | 2.0.5 | delete (2.0.5 managed) | delete |
| springdoc | 2.10.3 | 3.2.0 | 3.3.1 |
| Lombok | 1.18.48 | keep | keep |
| Caffeine, Micrometer, Awaitility, Mongo driver | managed | managed | managed |
| `logback-ecs-encoder` | 1.8.0 | keep | keep, prove on Logback 1.6 |
| `aws-embedded-metrics` | 4.2.0 | keep | keep |
| `nimbus-jose-jwt` | 10.11.1 | keep | keep |

## Ordered edits

**First pull request, still on 3.5.16. These pass today and turn red if something slips.**

1. Add `TradeAuthControllerTest`: exact field names of the token reply (S1).
2. Add the database-name assertion to `DefaultProfileIT` (S3).
3. Add a test that the Mongo health check is off (S2). Look it up by bean name, so it means the same on both versions.
4. Add to `FaultsControllerTest`: a body with no `expiresInSeconds`, and full bodies for an unknown path, a malformed body and an unknown integration (S4, S5, S6).

**Second pull request, the upgrade.**

5. `pom.xml`:
   1. parent to 4.1.4 (line 11)
   2. `-aop` to `-aspectj` (line 67), `-web` to `-webmvc`, `-test` to `-webmvc-test`
   3. add `spring-boot-restclient` at test scope
   4. delete the Tomcat pin and entry (lines 26, 32-36) and the Testcontainers pin and BOM
   5. springdoc to 3.2.0
   6. add `tools.jackson.core:*`, `tools.jackson.datatype:*`, `tools.jackson.module:*` and `tools.jackson.dataformat:*` to the convergence list (lines 262-265)
   7. update the description (line 19)
6. Rename Mongo keys together:
   1. `application.yml:8-21`, `application-local.yml:18-21` and `application-integration-test.yml:8-21`: `spring.data.mongodb` to `spring.mongodb`. **Leave `auto-index-creation` under `spring.data.mongodb`**
   2. the 8 `@Value` lines in `MongoConfig` (35-38, 51-54)
   3. the 2 `registry.add` lines in `IntegrationBase` (23-24)
7. Rename `management.health.mongo` to `mongodb` in `application.yml:66` and `application-integration-test.yml:69`.
8. `StsSimulatorPortConfig`: new import and `addAdditionalConnectors`.
9. Jackson 3 in the 5 main files. Do `Token` first.
10. `FaultRequest.expiresInSeconds` to `@NotNull ... Integer`.
11. Tests: Jackson imports (8 files), slice annotations (7 files), `TestRestTemplate` (3 files), `@AutoConfigureTestRestTemplate` on `IntegrationBase`, `propertyNames()` and the exception types. In `EcsEventEncoderTest`, `propertyNames()` returns a collection, so also drop `.toIterable()`.
12. Run with `spring-boot-properties-migrator` once to look for missed keys, then remove it and run again.
13. Update `docs/design-notes.md:16,18,19`, which describe the Jackson 2 source and the Tomcat pin.
14. In the workspace, not this repo: shorten the holds in `config/dependency-sets.json` and regenerate `.github/dependabot.yml`.

**Prove it with:** `./mvnw clean verify`, the CI log check, then the end-to-end suites that use reference data (token and MDM) and address lookup (the second port).

## Choices to note

- **Plain Jackson 3 defaults are enough here.** `use-jackson2-defaults=true` is recommended for the fleet, but the stub needs only the one-field fix in step 10. If the fleet sets the flag everywhere, set it here too and skip step 10.
- **Mongo could be removed from the stub.** Nothing in main uses it. Keep it for this upgrade, because it makes the stub a useful trial for the other six, then consider removing it separately.
- **`TimedAspect` and `CountedAspect` do nothing today.** No main method has `@Timed` or `@Counted`. Same advice.

## Unconfirmed

- Whether it compiles, starts or passes tests on Boot 4.
- Which jars keep Jackson 2's databind on the classpath. Needs a Maven dependency tree.
- Whether the convergence rule finds new clashes.
- Whether the generated OpenAPI page changes. No test covers it, and no code uses Swagger annotations.
- Whether anything reads the `http.server.requests.active` metric.
- Whether the end-to-end suite would fail on a null token.
