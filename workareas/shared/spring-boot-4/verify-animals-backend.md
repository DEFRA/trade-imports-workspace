# Check of the animals-backend analysis (EUDPA-852)

Checked 31 December 2026 against commit `1ac5c6c`. Source reading only: nothing was compiled or run.

## Result

- 13 findings: 7 confirmed, 6 corrected, 0 refuted.
- Size stays **medium**.
- No correction changes the order of work. Four change what a developer should expect or do: AB-04, AB-06, AB-09 and AB-11.

`MAIN` is `src/main/java/uk/gov/defra/trade/imports/animals`. `TEST` is the same path under `src/test/java`.

## Corrections

### AB-01, the database called `test`: true, but narrower than it reads

- Confirmed in Boot 4.1.4: [`MongoProperties`](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-mongodb/src/main/java/org/springframework/boot/mongodb/autoconfigure/MongoProperties.java) has `DEFAULT_URI = "mongodb://localhost/test"`, and [`MongoDatabaseFactoryConfiguration`](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-data-mongodb/src/main/java/org/springframework/boot/data/mongodb/autoconfigure/MongoDatabaseFactoryConfiguration.java) falls back to it.
- The count of 17 is right: 3 yml files, 9 `@Value` lines, 5 test lines.
- If **nothing** is renamed, `MongoConfigIT:39` goes red.
- If the `@Value` lines are renamed but `application.yml` is not, the service cannot start, because the values have no default. `DefaultProfileIT` starts with no profile, so it should catch that.
- The case that slips through is `application.yml` and `@Value` left old while the test settings gain the new names. `DefaultProfileIT` only pings Mongo, so it would pass. The suggested name check there closes this gap.

### AB-04, main Jackson classes: three annotated or module classes still compile, not two

- `NotificationView.java:20` also compiles if left on the Jackson 2 annotation. Only tests read that type from JSON, so production is not affected.
- `OutboxReplayService` and the `throws`/`catch` in `OutboxPublishService` also compile if left. See AB-06.
- The other three (`OutboxService`, `OutboxPublishService`, `TraderOrganisationHeaderFilter`) inject a Jackson 2 `ObjectMapper`. They could still compile, then stop startup because Boot 4 supplies no such bean.
- All of this assumes Jackson 2 stays on the classpath. That is likely: springdoc 3.2.0 uses swagger-core 2.2.55, which depends on it.

### AB-06, JSON errors: the harm described is not the real one

- The analysis says an event would keep a false `publishedAt`. That is in memory only: `save` runs after the send (`OutboxPublishService.java:97-98`), so nothing false is stored.
- The real harm if the old `catch` is left:
  - **Replay:** the error skips `writeAuditRecord`, so a failed replay leaves no audit record (`OutboxReplayService.java:48-61`).
  - **Poller:** the error escapes the batch, and the "manual investigation required" log line is lost.
- The old `catch (JsonProcessingException)` still compiles as long as `publishToSns` still declares `throws JsonProcessingException` (`:123`). Remove that `throws` and the compiler finds the catches.
- The fix is right, and the named tests cover it.

### AB-09, `pom.xml`: only part of this stops the build

| Item | Stops the build? |
|---|---|
| `starter-aop` with no version | Yes |
| `starter-web` | **No.** Still published in 4.1.4, marked deprecated ([build file](https://github.com/spring-projects/spring-boot/blob/v4.1.4/starter/spring-boot-starter-web/build.gradle)). Rename it as a tidy-up |
| Tomcat and Netty pins | No. Expect a failure at startup, not from Maven |
| springdoc 2.10.3 | Not shown either way |

springdoc 3.2.0 is built on Boot 4.1.2 ([pom](https://github.com/springdoc/springdoc-openapi/blob/v3.2.0/pom.xml)), and 3.2.1 moves to 4.2. The version choice is right.

### AB-11, tests on Jackson 2: 27 is right, but not all are forced

- 27 files import Jackson 2 core, databind or datatype classes. Count confirmed.
- **8 must move:** 5 inject Boot's mapper (`NotificationControllerTest:85`, `AdminNotificationControllerTest:74`, `DocumentControllerTest:73`, `DocumentControllerTrailingSlashTest:40`, `OutboxIntegrationBase:132`), and 3 pass one to main code (`OutboxServiceTest`, `OutboxPublishServiceTest`, `NotificationServiceTest`).
- **4 more must move with them, making 12:** `OutboxReplayServiceTest` (throws the new exception), `OutboxPollerIT` and `ReplayIT` (use the inherited mapper), and `IntegrationBase:289-296` (asks `RestClient` for a Jackson 2 `JsonNode`; if left, `getToken` should fail and take most integration tests with it, inferred).
- **4 should move or they test the wrong library:** `CdpScanResultFormTest`, `GbnAgMapperTest`, `DocumentTypeTest`, `AccompanyingDocumentTest`.
- The other 11 read log or metric output, or make a sample exception. They could wait if Jackson 2 stays on the classpath.
- The `asText`-style count is **125** lines in tests, not 130. None is in main code.

### AB-13, tidy-ups: one missing step

- The Tomcat and Netty entries in `.github/dependabot.yml:121-131` are not holds. They keep Tomcat on 10.1 and Netty on 4.1.
- Lifting the two holds does not remove them. If they stay, Dependabot will offer no Tomcat 11 or Netty 4.2 releases, security fixes included.
- Change them in the workspace config as part of this move.

## Confirmed as written

| Finding | What was checked |
|---|---|
| AB-02 | One `BigDecimal` field in main. Default is `STRING` in 4.5.0 and `UNSPECIFIED` in 5.1.4. The driver's `BigDecimalCodec` writes Decimal128. No test looks at the stored type. Both formats can be read under either setting |
| AB-03 | Boot 4.1.4 reads `management.health.mongodb`, on by default. Both yml files use the old name |
| AB-05 | Two classes, no `lombok.config`. Lombok's page says the default is Jackson 2 annotations plus a warning |
| AB-07 | `OutboxEvent` is a Lombok class with an empty constructor. Jackson 3 sorts such classes. No whole-string JSON comparison found |
| AB-08 | `JacksonProperties` in 4.1.4 binds to Jackson 3's `SerializationFeature`, and jackson-databind 3.1.9 has no `WRITE_DATES_AS_TIMESTAMPS` there. The startup failure is still inferred |
| AB-10 | The Boot guide says an explicit version is now required. The spring-retry repo is archived. 2.0.13 on Framework 7 is still unproven |
| AB-12 | 13 import lines in 9 files. All new packages exist in the 4.1.4 tree. `spring-boot-restclient` is only optional in Boot's test module, so it does need adding |

AB-02 carries one open choice. This report picks `STRING`; the framework research picks `DECIMAL128`. The plan should state one.

## What it missed

1. **CDP does restart on a failing health check, according to the repo.** The analysis lists this as unknown. `docs/design-notes.md:90` says: "CDP restarts a task whose health check fails, so a dependency outage there would restart every task." The Dockerfile health check also calls `/health` (`:139`). AB-03 is therefore more serious than it reads.
2. **`/health` gains liveness and readiness groups.** They are on by default in Boot 4 ([guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide)). `HealthCheckConfigIT` checks only the status and that no `components` or `details` appear, so it should still pass. Harmless.
3. **Extra text after a JSON body is now refused.** It is in the full report but not in the findings list. Low risk.
4. **Watch `AdminNotificationIT:422,445`.** They read `OutboxEvent` back from JSON, including `Actor`, `StatusChange` and `OutboxEventMetadata`. Those are `@Value @Builder` classes with no Jackson set-up. Jackson 3 no longer writes to final fields by default. Whether these tests still pass is unconfirmed; it affects tests only.

## Looked for and not found

- Removed Spring Data index calls: the code already uses `createIndex`.
- Map-style `HttpHeaders` calls that Framework 7 removes.
- `setConnectTimeout` on the Apache request factory.
- `@CsvSource` rows with quoted text that JUnit 6 would refuse.
- Number or true/false primitives in request bodies.
- `org.springframework.lang.Nullable`: the code uses the Jakarta one.
- Animal weight in the SNS message: nothing in the outbox mapping reads `totalGrossWeight`.
