# trade-imports-animals-backend: move to Spring Boot 4 (EUDPA-852)

Read at commit `1ac5c6c` (31 December 2026). Everything here comes from reading source and searching it. **Nothing was compiled, built or run.**

Short paths: `MAIN` is `src/main/java/uk/gov/defra/trade/imports/animals`, `TEST` is `src/test/java/uk/gov/defra/trade/imports/animals`.

## Summary

- **Size: medium.** The main-code edit is small. Most of the changed files are tests.
- **Target: Spring Boot 4.1.4**, from 3.5.16. Move to 4.2 later, as its own change.
- **Main code:** 7 Jackson files, `MongoConfig`, one new `lombok.config`, and `pom.xml`. The 2 retry classes stay as they are if we pin the library.
- **Tests:** 27 files import Jackson 2 classes, and 9 files import Boot classes that have moved.
- **Three changes would be silent and are not caught by today's tests:** the stored type of animal weights, `/health` depending on Mongo, and the field order of messages sent to SNS.
- **The worst case is the wrong database.** If the Mongo database setting is not renamed, the service reads a database called `test`. An existing test catches this for test settings, but not for the production file on its own.

## Silent changes, and whether tests catch them

| Change | What happens if missed | Places | Caught today? |
|---|---|---|---|
| Mongo database setting renamed | Right server, wrong database (`test`). Data looks as if it has vanished. ShedLock still uses the right one | 9 `@Value` lines, 5 test lines, 3 yml files | **Partly.** `TEST/integration/MongoConfigIT.java:39` checks the name, but the test profile sets its own copy (`application-integration-test.yml:11`) |
| `BigDecimal` stored type | `totalGrossWeight` goes from text to Decimal128. Old and new documents differ | 1 field: `MAIN/notification/Species.java:23` | **No.** `NotificationIT:2265-2266` reads it through the API, which looks the same |
| Mongo health setting renamed | `/health` goes DOWN when Mongo is down, so CDP may restart healthy tasks | `application.yml:88-90`, `application-integration-test.yml:67` | **No.** `HealthCheckConfigIT` runs with Mongo up |
| Property order | `OutboxEvent` JSON sent to SNS becomes alphabetical. Same names, same values | 1 message type, plus the API bodies built from Lombok classes | **No**, and none is needed unless a consumer depends on order |
| Upload callback reader ignored | Scanned files are not recorded | `MAIN/cdp/uploader/CdpScanResultForm.java:23,48` | **Yes**, `DocumentScanCallbackIT` checks the stored files. `CdpScanResultFormTest` would pass falsely if left on Jackson 2 |
| Strict date rule ignored | `2026-12-12T00:00:00Z` in a date field is accepted, not refused with 400 | `MAIN/configuration/StrictLocalDateModule.java:27` | **Yes**, `NotificationControllerTest:396-401` and `DocumentControllerTest:358` |
| `@Jacksonized` writes Jackson 2 annotations | Save requests cannot be read | `SaveNotificationDto:11`, `ActorRequest:10` | **Yes**, very likely: every save test uses them |
| JSON errors become unchecked | The compiler stops forcing the `catch`. If the catch is lost, an event keeps a false `publishedAt` | `OutboxPublishService:100,123`, `OutboxReplayService:48` | **Yes**, `OutboxPublishServiceTest:314,404` and `OutboxReplayServiceTest:137,155,253` |
| Extra text after a JSON body | Now refused. Was ignored | Every JSON endpoint | No. Low risk |

Sources: [Boot 4.0 migration guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide), [configuration changelog](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Configuration-Changelog), [Jackson 3 migration guide](https://github.com/FasterXML/jackson/blob/main/jackson3/MIGRATING_TO_JACKSON_3.md), [Lombok Jacksonized](https://projectlombok.org/features/experimental/Jacksonized).

### Why the weight changes type

- Spring Data MongoDB 4.5 defaults to text ([4.5.0 source](https://github.com/spring-projects/spring-data-mongodb/blob/4.5.0/spring-data-mongodb/src/main/java/org/springframework/data/mongodb/core/convert/MongoCustomConversions.java)).
- Version 5.1 defaults to "unspecified", which hands the value to the Mongo driver ([5.1.4 source](https://github.com/spring-projects/spring-data-mongodb/blob/5.1.4/spring-data-mongodb/src/main/java/org/springframework/data/mongodb/core/convert/MongoCustomConversions.java)). The driver writes Decimal128.
- This service builds its own `MongoCustomConversions` (`MAIN/configuration/MongoConfig.java`, bean `mongoCustomConversions`), so Boot's setting for this does nothing here. It must be set in code.
- **Call made:** choose `STRING` for this move, so stored data does not change. It is deprecated since 5.0, so plan `DECIMAL128` later. The fleet framework research suggests `DECIMAL128` straight away. Both work if the read test in step 1 passes.
- `MongoCustomConversions.create(...)` treats dates the same way as the list constructor used today: native driver date codecs are off in both.

## Will not build until fixed

| What | Places | Fix |
|---|---|---|
| `spring-boot-starter-aop` is gone | `pom.xml:86` | `spring-boot-starter-aspectj`. Still needed for the timing and counting aspects in `MetricsConfig` |
| `spring-retry` has no version, and Boot no longer supplies one | `pom.xml:89` | Add version 2.0.13 |
| Moved Boot test classes | 13 import lines in 9 test files | New packages, table below |
| Jackson 2 classes used with Boot's Jackson 3 mapper | 7 main files, 27 test files | See step 6 |
| `StepTimer` and friends in our metrics classes | 3 files under `MAIN/metrics` | None expected: public and protected signatures match between Micrometer 1.15.12 and 1.17.4 |
| Dependency convergence rule | `pom.xml:253-256` | May report new clashes. Add `tools.jackson.*` to the list |

### Moved Boot test classes

| Old class (`org.springframework.boot...`) | New package (`org.springframework.boot...`) | Files |
|---|---|---|
| `test.autoconfigure.web.servlet.WebMvcTest` (5) and `AutoConfigureMockMvc` (3) | `webmvc.test.autoconfigure` | NotificationControllerTest:48-49, AdminNotificationControllerTest:39-40, DocumentControllerTest:41, DocumentControllerTrailingSlashTest:16, AdminSecretFilterUnconfiguredTest:12, EcsLoggingIT:10 |
| `actuate.health.{AbstractHealthIndicator, Health, HealthIndicator}` (3) | `health.contributor` | `testsupport/FailingHealthCheckConfig.java:3-5` |
| `test.web.client.TestRestTemplate` (1) | `resttestclient` | HealthCheckConfigIT:5 |
| `autoconfigure.validation.ValidationAutoConfiguration` (1) | `validation.autoconfigure` | OutboxConfigTest:7 |

New locations checked in the [v4.1.4 source tree](https://github.com/spring-projects/spring-boot/tree/v4.1.4/module). `HealthCheckConfigIT` also needs `@AutoConfigureTestRestTemplate`.


## Startup and settings

| Setting | Where | Fix |
|---|---|---|
| `spring.data.mongodb.uri`, `database`, `ssl.enabled` | `application.yml:11-24`, `application-local.yml:23-26`, `application-integration-test.yml:9-11` | `spring.mongodb.*`. Leave `auto-index-creation` under `spring.data.mongodb` |
| Same keys read with `@Value` | `MongoConfig.java:36-39,52-55,104` | Point at the new keys. The pool, read-preference and write-concern keys are ours; move them with the rest so they stay together |
| Same keys in tests | `IntegrationBase:125-126`, `NotificationExpiryStartupIT:19`, `NotificationExpiryDisabledIT:17`, `NotificationExpiryIT:33` | Rename |
| `spring.jackson.serialization.write-dates-as-timestamps` | `application.yml:27-31` | Delete. ISO dates are the default. Left in, it should stop startup (inferred from source, not run) |
| `management.health.mongo` | `application.yml:88-90`, `application-integration-test.yml:67` | `management.health.mongodb` |
| `devtools.livereload.enabled: false` | `application-local.yml:31-32` | Delete. Off by default now |

CDP config needs no change. Our yml reads values such as `MONGO_URI` by our own name.

## Checked and fine

| Area | Finding |
|---|---|
| Error bodies | Every handler builds a `ProblemDetail` with its own type and title. No change on 4.1. On 4.2 the `instance` field goes empty; no test here checks it |
| JSON unknown fields, nulls, enums | Unknown fields still ignored. No enum overrides `toString`. No whole-number or true/false primitive in a request body, so the new "missing primitive is an error" rule does not bite |
| Dates | Stored `LocalDate` uses our own text converters. JSON stays ISO |
| Retry behaviour | Unchanged if pinned at 2.0.13. `MongoTransactionManager.doCommit(MongoTransactionObject)` still exists in Spring Data 5.1.4. Whether 2.0.13 runs cleanly on Framework 7 is unconfirmed; `CommitRetryingMongoTransactionManagerTest`, `TransientTransactionRetryInterceptorTest` and `TransactionRetryAdvisorIT` would show it |
| Outgoing HTTP, proxy, TLS | No `RestTemplate` in main. The AWS clients use Apache HttpClient, whose pair moves to 5.6.5 and 5.4.4. `HttpClientPairTest`, `AwsThroughCdpProxyIT` and `DefaultProfileIT` cover it |
| Scheduled locks | ShedLock 7.13.0 stays |
| Metrics | Names filtered by our own allow-list, `application.yml:91-110`. No change found on 4.1 |
| Logging | Logback stays on 1.5 in Boot 4.1. `EcsEventEncoderTest` and `EcsLoggingIT` are good guards for 4.2 |
| Security | No Spring Security in this service |
| Dockerfile and workflows | Java 25 already. The Dockerfile and `check-pull-request.yml` were read. The other workflows were searched for their Java and build steps only. Nothing found needs changing |

## Dependency versions

| Dependency | Now | Target |
|---|---|---|
| `spring-boot-starter-parent` | 3.5.16 | **4.1.4** |
| `spring-boot-starter-aop` | managed | `spring-boot-starter-aspectj`, managed |
| `spring-boot-starter-web` | managed | `spring-boot-starter-webmvc`, managed |
| `spring-retry` | managed | **2.0.13**, set by us |
| `springdoc-openapi-starter-webmvc-ui` | 2.10.3 | **3.2.0**, the last for Boot 4.1 |
| `tomcat.version`, `tomcat-embed-core` | 10.1.63 | **Delete** (Boot brings 11.0.30) |
| `netty.version`, `netty-bom` | 4.1.142.Final | **Delete** (Boot brings 4.2.22) |
| `testcontainers.version` and its BOM | 2.0.5 | Delete, optional (Boot manages the same) |
| `spring-boot-starter-webmvc-test`, `spring-boot-restclient` | none | Add, test scope |
| `spring-boot-starter-webflux` (test) | managed | Keep: `WebTestClient` uses it |
| Lombok, MapStruct, ShedLock, AWS SDK | 1.18.48, 1.7.0, 7.13.0, 2.61.7 | Keep |
| logback-ecs-encoder, aws-embedded-metrics, floci-aws | 1.8.0, 4.2.0, 2.19.0 | Keep |

Boot versions read from the [v4.1.4 build file](https://github.com/spring-projects/spring-boot/blob/v4.1.4/platform/spring-boot-dependencies/build.gradle).

## Ordered edits

1. **On 3.5, add the missing tests first**, so they pass before and after:
   - database name with no profile active, in `DefaultProfileIT`
   - the raw stored type of `totalGrossWeight`, and reading an old document that holds text
   - `/health` stays UP with Mongo down, or no Mongo health contributor exists
   - the SNS message body, compared by content and not by order
2. **`pom.xml`:** the versions above, the description at line 19, and `tools.jackson.*` in the convergence list.
3. **Add `lombok.config`** at the repo root with `lombok.jacksonized.jacksonVersion += 3`.
4. **Rename the settings** in yml, `MongoConfig` and tests, all in one commit. Delete the date and live-reload settings.
5. **Set the weight format** in `MongoConfig` with `MongoCustomConversions.create(...)`, registering the two date converters and `bigDecimal(...)`.
6. **Move the 7 main files to Jackson 3:**

   | File | Edit |
   |---|---|
   | `CdpScanResultForm` | `ValueDeserializer`, `tools.jackson` `@JsonDeserialize`, drop `throws IOException` |
   | `StrictLocalDateModule` | extend `JacksonModule` |
   | `NotificationView:20` | `tools.jackson` `@JsonDeserialize` |
   | `OutboxPublishService` | `JsonMapper`; catch `JacksonException` and keep `setPublishedAt(null)` |
   | `OutboxReplayService` | catch `JacksonException` |
   | `OutboxService`, `TraderOrganisationHeaderFilter` | `JsonMapper` and new packages |

   `com.fasterxml.jackson.annotation` imports do not move.
7. **Move the tests:** 27 Jackson files and the 13 Boot import lines. Mappers built with `registerModule` become `JsonMapper.builder()` (`OutboxServiceTest:68`, `OutboxPublishServiceTest:584-585`, `NotificationServiceTest:137`, `AccompanyingDocumentTest:26-27`). Check the 130 `asText`-style calls in tests: some now throw on objects or missing values.
8. **Run once with `spring-boot-properties-migrator`** to list missed settings, then remove it before merge. It hides a missed database rename while it is in.
9. **Update `docs/design-notes.md`** lines 12, 19, 107 and 144, which describe Boot 3.5 behaviour and pins.
10. **Lift this repo's Dependabot holds** through the workspace's `config/dependency-sets.json`, then regenerate `.github/dependabot.yml`. The order is in `research-approach.md`, section 8.
11. **Later, separately:** Boot 4.2 with springdoc 3.3.1, and replacing `spring-retry`.

`spring.jackson.use-jackson2-defaults=true` can restore most old Jackson behaviour if something surprises us. It does not fix leftover Jackson 2 annotations.

## Unconfirmed

- Nothing has been compiled or run, so the first build may show more.
- That the old date setting stops startup.
- `spring-retry` 2.0.13 on Spring Framework 7.
- springdoc 3.2.0 with `OpenApiDateFormatTest`, which uses `ModelConverters`.
- Which dependency versions the convergence rule will reject.
- Whether any consumer of the SNS messages, or a frontend, depends on JSON field order or on `instance`.
- Whether CDP restarts tasks when `/health` is DOWN. The setting being renamed exists to avoid that.
- The Mongo server version on CDP.
