# trade-imports-ins-backend: move to Spring Boot 4

Read at commit `da9652604540` on `main` (13,218 lines of Java). Nothing was compiled or run: every finding comes from reading this repo and the library source.

Short paths: `MAIN` = `src/main/java/uk/gov/defra/trade/imports/ins/backend/`, `TEST` = `src/test/java/uk/gov/defra/trade/imports/ins/backend/`.

## Summary

**Size: medium.** The production edits are small: 8 Java files, 2 yml files and the pom. Most of the edits are in about 20 test files.

- The compiler finds most of it: Jackson 3 packages (22 files) and moved Boot classes (9 imports).
- The worst silent risk is the database name. If the old Mongo keys stay in `application.yml`, the service starts and uses a database called `test`.
- The main unknown is the SQS client on Netty 4.2 over TLS. No test covers that path.
- No Feign, spring-retry, ShedLock, MapStruct, DevTools or Azure here, so several of the wider risks do not apply.
- No Java or Docker base image change is needed.

## Target versions

| Dependency | Now | With Boot 4.1.4 | Later, with Boot 4.2 |
|---|---|---|---|
| `spring-boot-starter-parent` (pom:11) | 3.5.16 | 4.1.4 | 4.2.1 or later |
| `spring-boot-starter-aop` (pom:93) | managed | rename to `spring-boot-starter-aspectj` | same |
| `spring-boot-starter-web` | managed | `spring-boot-starter-webmvc` (old name is deprecated, still works) | same |
| `spring-boot-starter-test` | managed | `spring-boot-starter-webmvc-test`, plus `spring-boot-restclient` in test scope | same |
| Spring Cloud AWS (pom:24) | 3.4.2 | 4.2.2 (its README lists Boot 4.0.x only: unconfirmed on 4.1) | 4.3.0 once final |
| AWS SDK BOM | 2.61.4 | keep, imported above the Spring Cloud AWS BOM | keep |
| springdoc | 2.10.2 | 3.2.0 (built on Boot 4.1.2) | 3.3.1 |
| `tomcat.version` (pom:27) and `tomcat-embed-core` entry | 10.1.63 | delete, Boot brings 11.0.30 | same |
| `netty.version` (pom:28) and `netty-bom` import | 4.1.142.Final | delete, Boot brings 4.2.22 | same |
| Testcontainers BOM | 2.0.5 | delete, redundant with Boot's | same |
| Lombok | 1.18.48 | keep | keep |
| `spring-security-oauth2-client` | managed | keep, 7.1.4 | 7.2.1 |
| `spring-security-config` | managed | delete (finding 5) | same |
| `httpclient5` / `httpcore5` | Boot-managed | 5.6.5 / 5.4.4 from Boot | from Boot |
| `aws-embedded-metrics` 4.2.0, `logback-ecs-encoder` 1.8.0, Floci module 2.18.1 | | keep | check the ECS encoder on Logback 1.6 |

## Will not build

| # | Problem | Places | Fix |
|---|---|---|---|
| 1 | `spring-boot-starter-aop` no longer exists. Dependabot PR 43 failed here | 1 (pom:93) | Use `spring-boot-starter-aspectj`. `MetricsConfig:53-64` needs it |
| 2 | Jackson 2 `databind`/`core` classes moved to `tools.jackson` | 22 files, 37 lines: 6 main, 16 test | See below |
| 3 | Boot classes moved package | 9 imports in 7 files: 1 main, 8 test | See below |
| 4 | `TestRestTemplate` is no longer supplied automatically | 1 (`TEST integration/HealthCheckConfigIT`) | Add `@AutoConfigureTestRestTemplate` |

### 2. Jackson 3 detail

Main files: `AddressLookupMapper:3-4`, `FederatedTokenConfig:3-4` and `:148`, `AddressLookupConfig:3`, `NotificationSqsListener:3-5`, `NotificationUpsertService:3`, `TraderOrganisationHeaderFilter:3`.

- Inject `JsonMapper` instead of `ObjectMapper`.
- `catch (JsonProcessingException …)` becomes `JacksonException`: `AddressLookupMapper:49,61`, `NotificationSqsListener:68`.
- `FederatedTokenConfig:148` catches `RuntimeException | JsonProcessingException`. Jackson 3's exception is a `RuntimeException`, so drop the second type or it will not compile.
- `new ObjectMapper()` appears 12 times: 1 main (`FederatedTokenConfig:137`), 11 test.
- `fieldNames()` becomes `propertyNames()`: `EcsEventEncoderTest:125,342`.
- `catch (IOException …)` around a parse may stop compiling, because nothing throws it any more: `CapturedConsole:69`, `CapturedLogs:159`.

Do **not** convert these:

- `@JsonIgnoreProperties` in `AddressLookupErrorResponse:3` and `AddressLookupApiResponse:3`. Annotations stay in `com.fasterxml.jackson.annotation`.
- `CapturingEmfEnvironment:74`. It catches the exception from the AWS metrics library's `serialize()`, which still throws the Jackson 2 type. The parse at `:37` in the same file does move, so this file uses both.

### 3. Moved Boot classes

| Class | Used at | New package |
|---|---|---|
| `WebMvcTest` | `AddressLookupControllerTest:23`, `AggregatedNotificationControllerTest:13` | `org.springframework.boot.webmvc.test.autoconfigure` |
| `AutoConfigureMockMvc` | `IntegrationBase:14` | `org.springframework.boot.webmvc.test.autoconfigure` |
| `TestRestTemplate` | `HealthCheckConfigIT:5` | `org.springframework.boot.resttestclient` |
| `RestTemplateBuilder` | `MAIN configuration/RestClientConfig:6` | `org.springframework.boot.restclient`, or delete (finding 18) |
| `AbstractHealthIndicator`, `Health`, `HealthIndicator` | `testsupport/FailingHealthCheckConfig:3-5` | `org.springframework.boot.health.contributor` |
| `OAuth2ClientAutoConfiguration` | `AddressLookupConfigTest:21`, used `:47,:107` | remove (finding 5) |

## Startup and configuration

### 5. The security excludes stop meaning anything

`application.yml:18-21` names 4 old auto-configuration classes. Boot 4.1.4 ignores excluded names that are not on the classpath, so nothing complains.

- With only the plain `spring-security-*` jars, Boot 4 adds no default security. The excludes are redundant.
- The trap: adding `spring-boot-security-oauth2-client` to fix the test import also brings in default security. `/health` and `/notifications` would then ask for credentials.
- Caught by tests: yes, `NoWebSecurityIT`. Keep it.

**Do this:** delete the exclude block and its comment, delete `spring-security-config`, and remove `OAuth2ClientAutoConfiguration` from `AddressLookupConfigTest`. `FederatedTokenConfig` defines every OAuth bean itself. `spring-security-core` and `-web` still arrive through `spring-security-oauth2-client`, which `NoWebSecurityIT` imports from.

### 6. Dependency convergence check

The enforcer rule in the pom lists 4 `com.fasterxml.jackson.*` groups. Add `tools.jackson.core`, `.datatype`, `.module` and `.dataformat`.

Jackson 2 stays on the classpath through springdoc and `aws-embedded-metrics`, so both sets matter. New clashes are possible; no dependency tree was run.

## Silent changes

| # | Change | Places | Would today's tests catch it? |
|---|---|---|---|
| 7 | Mongo keys renamed | 13 | Only partly |
| 8 | Mongo health switch renamed | 2 | No |
| 9 | Text after the JSON is refused | 4 parses | No |
| 10 | `JsonNode` reads behave differently | 12 calls | Partly |
| 11 | Exception class names in logs change | 3 log paths | Yes, 2 tests go red |
| 12 | `"type":"about:blank"` may vanish from error bodies | 6 handlers | No |
| 13 | Error body `instance` goes empty, on 4.2 only | 6 handlers | No |
| 14 | JSON property order may change | 1 class | No, and no effect found |
| 15 | SQS client moves to Netty 4.2 | 1 client | No |
| 16 | Spring Cloud AWS 3 to 4 | 1 listener | Yes, `NotificationSqsListenerIT` |
| 17 | `/health` body gains `groups` | 1 endpoint | Tests should still pass |

### 7. Mongo keys: the one to be careful with

`uri`, `database` and `ssl` move from `spring.data.mongodb` to `spring.mongodb`. `auto-index-creation` stays under `spring.data.mongodb`.

The 13 places:

- 3 yml files: `application.yml:25-38`, `application-local.yml:28-31`, `application-integration-test.yml:8-21`
- 8 `@Value` lines: `MongoConfig:28-31,44-47`. Only `:44` (ssl) and `:45` (uri) are Boot keys. The other 6 are our own names
- 2 `registry.add` lines: `IntegrationBase:88-89`

What goes wrong if it is done badly:

| Mistake | Result | Caught? |
|---|---|---|
| All old keys left in place | Our own client still connects, because `MongoConfig` reads the old names. Boot no longer sees `database`, so it uses the connection string's, which defaults to `test` | Yes, `MongoConfigIT:29` |
| Test yml renamed, `application.yml` forgotten | Tests pass, production uses `test` | **No.** `DefaultProfileIT` reads the main yml but does not assert the name |
| The whole block moved, `auto-index-creation` included | Indexes are never created | **No.** `AggregatedNotificationIndexMaintenanceIT:48-51` creates its own |

It matters more here because `AggregatedNotificationIndexMaintenance:32-57` drops an index and can delete documents at startup, in whichever database it is given.

CDP config needs no change.

### 8. Mongo health switch

`management.health.mongo.enabled: false` becomes `management.health.mongodb.enabled`. Places: `application.yml:113`, `application-integration-test.yml:68`.

If missed, `/health` starts checking Mongo and a Mongo outage would fail the CDP health check. Tests pass either way, because Mongo is up when they run.

### 9. Text after the JSON

Jackson 3 turns `FAIL_ON_TRAILING_TOKENS` on. An SQS message with anything after its closing brace is now discarded, and an address lookup reply becomes `NON_JSON_200`.

The 4 parses are `AddressLookupMapper` (2), `NotificationSqsListener` (1) and `FederatedTokenConfig:137` (1). `spring.jackson.use-jackson2-defaults=true` affects only Boot's own mapper, not the hand-built one.

I found no evidence that either sender does this. Add a test and accept the stricter rule.

### 10. JsonNode reads

12 calls in main: `asText` 10, `asLong(-1)` 1, `isTextual` 1. They still compile, but `asText` and `isTextual` are deprecated: rename to `asString` and `isString`.

- `eventType` sent as an object or array now throws a Jackson exception, not `UnrecognisedEventTypeException` (`NotificationSqsListener:73`).
- The message is still deleted, because `NotificationErrorHandler:36-60` does not retry unknown errors. The log line changes, and may carry the raw exception text. No test covers this.
- `eventType: null` gives an empty string rather than `"null"`. Both are refused.
- A JWT whose `aud` claim is an array logs nothing instead of an empty string (`FederatedTokenConfig:141`). Log only.

### 11. Exception names in logs

`ExceptionWithoutInput` writes the exception's class name to `error.type`. It changes from `com.fasterxml…` to `tools.jackson…`.

Two tests name the old class: `NotificationSqsListenerTest:126` (a literal string) and `AddressLookupMapperTest:101`. Check any log alert or saved search that matches the old name.

### 12 and 13. Error bodies

The handlers are `GlobalExceptionHandler:34,49,84,98,116` and `AddressLookupController:68`. No test asserts `type` or `instance`.

- `type`: Boot 4 no longer fills in the default `about:blank`. `verify-ins-backend.md` settles where: only `AddressLookupController:68` loses it.
- `instance`: goes empty from Framework 7.1, so only at Boot 4.2.
- Impact looks low. `ins-frontend`'s client for this service (`src/server/app/services/ins-backend/client.js`) reads neither field.
- Our `traceId` and `errors` stay at the top level: Boot 4.1.4 still registers the mixin that does this.

### 15. SQS on Netty 4.2

`AwsConfig:42` builds the async SQS client on `NettyNioAsyncHttpClient`. Removing the pin moves it from Netty 4.1 to 4.2.

- It passes no event loop, which avoids the known crash in aws-sdk-java-v2 issue 6757.
- `AwsThroughCdpProxyIT` covers only the STS client, which uses Apache. `NotificationSqsListenerIT` uses plain HTTP.
- So nothing proves SQS over TLS. `docs/architecture.md:85` says CDP connects to SQS directly through `NO_PROXY`, so TLS is the path that matters, not the proxy.
- Prove it in the dev environment before going further, or add an integration test over TLS.

### 16. Spring Cloud AWS 4

By source reading, everything we use still exists: `SqsHeaders`, `ErrorHandler`, the container factory builder. It still backs off for our own client and factory.

- Message ids are still converted to `UUID` by default, which the listener relies on.
- The listener takes a `String`, so the body is still passed through untouched.
- PR 41 failed all 73 integration tests, but OpenFeign caused that and has since been removed.

## Checked, no change needed

| Area | Result |
|---|---|
| Stored Mongo documents | No `BigDecimal` or `UUID` stored. `arrivalDate` stays a string and `lastUpdated` a date, asserted by `NotificationSqsListenerIT:55-65` |
| Dates in responses | Stay ISO, asserted by `AggregatedNotificationControllerIT:47,53` |
| Unknown and null fields | No primitive JSON input fields, so the new null rule has no effect |
| Our metrics registry | The Micrometer constructors it uses are unchanged in 1.17.4 and 1.18.1 |
| OAuth client | Every class used still exists in Security 7.1.4 |
| `HttpHeaders` | Only `getFirst`, `set` and `getContentType`, all still there |
| Prometheus key, Boot's Logback `defaults.xml` | Both still exist in 4.1.4 |
| JUnit 6 | Only standard Jupiter imports |
| Dockerfile, compose, workflows | No version or property reference needs changing. Workflows run `./mvnw clean verify` with Java from `.java-version` |
| Scheduled locks, `@MockBean`, custom serialisers | None in this repo |

## Optional cleanup

| # | What | Places |
|---|---|---|
| 18 | Delete the `restTemplateBuilder` and `restTemplate` beans, `RestClientConfig:82-97`. Nothing uses them, and it avoids a new main dependency | 2 beans |
| 19 | Replace `messageConverters(Consumer)` with `configureMessageConverters(c -> c.addCustomConverter(…))`, `FederatedTokenConfig:99`. The old one is marked for removal | 1 |
| 20 | Update text: pom:19, `README.md:4`, `docs/architecture.md:15,93,95,112`, and the workspace holds for Boot, Spring Cloud AWS and springdoc, then regenerate `.github/dependabot.yml` | 6 lines, 3 holds |

## Edits in order

1. **On Boot 3.5, first.** Add tests that pin today's behaviour:
   - the database name, and the automatic index, in `DefaultProfileIT` (it reads the real `application.yml`)
   - `/health` stays UP with Mongo down
   - full error bodies for 400, 404 and 500, with `type` and `instance`
   - an SQS message with text after the JSON, and one with an object as `eventType`
2. **pom.** Versions, starters and deletions from the table above, plus the enforcer list.
3. **Moved Boot classes** and `@AutoConfigureTestRestTemplate`. Delete the unused `RestTemplate` beans.
4. **Mongo and health keys**, in all 3 yml files, `MongoConfig` and `IntegrationBase` together. Leave `auto-index-creation` where it is.
5. **Security excludes** out, with `spring-security-config`.
6. **Jackson 3**, main then tests.
7. **`messageConverters`** replacement.
8. **Run everything** with `spring-boot-properties-migrator` added for one run, then remove it. `OpenApiDateFormatTest` checks springdoc.
9. **Prove SQS over TLS** in dev: a real message consumed and stored.
10. **Docs and Dependabot holds.**
11. **Later, Boot 4.2,** once Spring Cloud AWS 4.3.0 is final. Recheck `instance`, the ECS encoder on Logback 1.6 and springdoc 3.3.1.

## Not confirmed

- Whether the service compiles, starts or passes its tests on Boot 4.
- Spring Cloud AWS 4.2.2 on Boot 4.1, and when 4.3.0 will be final.
- The SQS client on Netty 4.2 over TLS in CDP.
- New dependency clashes under the enforcer rule.
- The exact Jackson 3 class thrown for malformed JSON, needed for the two tests in finding 11.
- Whether `about:blank` disappears from this service's error bodies.
- Whether this service's CDP Mongo user may write to a database called `test`. That decides if finding 7 fails loudly or silently.
- `logback-ecs-encoder` 1.8.0 on Logback 1.6 (Boot 4.2).
- Whether any log alert matches the old Jackson class names.

## Sources

- Boot 4.0 migration guide: https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide
- Boot 4.0 configuration changelog: https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Configuration-Changelog
- Boot 4.2 release notes: https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.2-Release-Notes
- Framework 7.1 release notes: https://github.com/spring-projects/spring-framework/wiki/Spring-Framework-7.1-Release-Notes
- Excludes ignored when absent: https://github.com/spring-projects/spring-boot/blob/v4.1.4/core/spring-boot-autoconfigure/src/main/java/org/springframework/boot/autoconfigure/AutoConfigurationImportSelector.java#L201
- Mongo keys: https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-mongodb/src/main/java/org/springframework/boot/mongodb/autoconfigure/MongoProperties.java and https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-data-mongodb/src/main/java/org/springframework/boot/data/mongodb/autoconfigure/DataMongoProperties.java
- Database name fallback: https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-data-mongodb/src/main/java/org/springframework/boot/data/mongodb/autoconfigure/MongoDatabaseFactoryConfiguration.java
- Mongo health switch: https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-mongodb/src/main/java/org/springframework/boot/mongodb/autoconfigure/health/MongoHealthContributorAutoConfiguration.java
- ProblemDetail mixin: https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-jackson/src/main/java/org/springframework/boot/jackson/autoconfigure/JacksonAutoConfiguration.java
- Jackson 3 guide: https://github.com/FasterXML/jackson/blob/main/jackson3/MIGRATING_TO_JACKSON_3.md
- Jackson 3 defaults: https://github.com/FasterXML/jackson-databind/blob/jackson-databind-3.1.9/src/main/java/tools/jackson/databind/DeserializationFeature.java
- AWS metrics library still on Jackson 2: https://github.com/awslabs/aws-embedded-metrics-java/blob/v4.2.0/src/main/java/software/amazon/cloudwatchlogs/emf/model/MetricsContext.java#L320
- Spring Cloud AWS versions: https://github.com/awspring/spring-cloud-aws#compatibility-with-spring-project-versions
- AWS SDK and Netty 4.2: https://github.com/aws/aws-sdk-java-v2/issues/6757
- springdoc 3.2.0: https://github.com/springdoc/springdoc-openapi/releases/tag/v3.2.0
- Our failed bumps: https://github.com/DEFRA/trade-imports-ins-backend/pull/43 and https://github.com/DEFRA/trade-imports-ins-backend/pull/41
