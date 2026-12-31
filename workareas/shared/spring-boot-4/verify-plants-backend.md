# Check of the trade-imports-plants-backend report

Checked 31 December 2026 against the clone at commit 37d36e6 and library source at release tags. Nothing was compiled or run.

## Result

- 14 findings checked: 9 confirmed, 5 corrected (S1, S2, B1, B4, B5), none refuted.
- Every count and line reference in the findings matched the clone.
- Size: **small**. 4 main Java files, 3 YAML files, the pom, one new `lombok.config` and about 10 test files. The report said "small to medium", then "medium" in its summary field.

## Corrections

### S1. Do not lift the Tomcat hold with this repo

- Deleting the two pins in `pom.xml` (`:26`, `:34-38`) is right.
- The Tomcat rule is not a hold on one repo. It is a shared `line: "10.1"` in the workspace's `config/dependency-sets.json:133-138`, and it covers every Java service.
- Change it to `11.0` only after the last service has moved. Otherwise Dependabot could offer Tomcat 11 to a service still on Boot 3.5.

### S2. Narrow the springdoc hold, do not lift it

- springdoc 3.2.0 is right for Boot 4.1: its [release notes](https://github.com/springdoc/springdoc-openapi/releases/tag/v3.2.0) say "Spring Boot 4.1.x line".
- Lifting the hold lets Dependabot offer 3.3.1, which is for Boot 4.2. `research-approach.md` section 8 gives the range to keep: `[3.2.1,4.0.0)`.
- The same applies to the Boot hold, which the report's step 8 also lifts. On 4.1 it should become `[4.2.0,5.0.0)`.
- A package has one hold entry with one range, so the final ranges wait for the last service.

### B1. The wrong database only appears in some cases

What Boot 4.1.4 does ([MongoProperties](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-mongodb/src/main/java/org/springframework/boot/mongodb/autoconfigure/MongoProperties.java), [factory](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-data-mongodb/src/main/java/org/springframework/boot/data/mongodb/autoconfigure/MongoDatabaseFactoryConfiguration.java)):

| What is missed | Result (inferred from source) | Would today's tests catch it? |
|---|---|---|
| Everything: no key is renamed | Silent. The database becomes `test` | Yes, `MongoConfigIT:25` |
| Only `database` in `application.yml`, and the address names no database | Start-up fails: "Database name must not be empty" | Yes, `DefaultProfileIT` |
| Only `database` in `application.yml`, and the deployed `MONGO_URI` names one | Silent. That database is used | Only by the start-up failure above |
| The whole `application.yml` block, with `MongoConfig` already renamed | Start-up fails: the `@Value` placeholders have no default | Yes, `DefaultProfileIT` |

- So the fix is right, but the title overstates the risk. Existing tests catch each of these mistakes.
- The extra assertion in `DefaultProfileIT` is still cheap and worth adding.
- The 16 places are right: 3 YAML blocks, 8 `@Value` lines, 2 `registry.add` calls, 3 test properties.

### B4. The list of affected types is wrong

- `NotificationDto` is only ever a request body, so its output order never reaches a caller.
- Affected responses are `NotificationAggregate`, the two projections, and probably the `ProblemDetail` error bodies (a class, not a record; inferred).
- The fix is safe for dates. On its own, Jackson's "Jackson 2 defaults" switch turns dates into numbers ([MapperBuilder](https://github.com/FasterXML/jackson-databind/blob/jackson-databind-3.1.9/src/main/java/tools/jackson/databind/cfg/MapperBuilder.java), line 834). Boot 4.1.4 turns that back off, and keeps ignoring unknown fields ([JacksonAutoConfiguration](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-jackson/src/main/java/org/springframework/boot/jackson/autoconfigure/JacksonAutoConfiguration.java)).
- That is only true for the mapper Boot builds. Never call `configureForJackson2()` by hand.
- The switch also turns the empty-bean check back on. `application.yml:28` is applied after it, so that line must stay, as the report says.

### B5. The animals-backend test cannot be copied as it is

- The gap is real: no test here mentions `CommitRetryingMongoTransactionManager`. The class differs from animals-backend only in package names.
- The animals test also imports `utils/TransientMongoFailure`, which plants does not have. One case uses its `writeConflictOnOutboxCreation`, and plants has no outbox.
- Bring over a cut-down helper too, and rename that case. `CapturedLogs` already has the two methods it needs.

## Missed

1. **The Mongo health check that comes back is heavier than the old one (adds to B2).** Boot 4 lists every database, then sends `hello` ([source](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-mongodb/src/main/java/org/springframework/boot/mongodb/health/MongoHealthIndicator.java)).
   - `/health` could fail with Mongo up, if the CDP user may not list databases (unconfirmed).
   - Each poll would also pass through `MongoCallRecorder`, which `MongoConfig` attaches to the client, and so add to the external call metrics (inferred).
2. **The silent Jackson traps are specific to Boot 4.1 (affects W3 and B3).**
   - springdoc 3.2.0 lists Jackson 2 `jackson-databind` as a normal dependency ([pom](https://github.com/springdoc/springdoc-openapi/blob/v3.2.0/springdoc-openapi-starter-common/pom.xml)), so old imports compile.
   - springdoc 3.3.1, for Boot 4.2, no longer lists it ([pom](https://github.com/springdoc/springdoc-openapi/blob/v3.3.1/springdoc-openapi-starter-common/pom.xml)), so missed imports in main code would probably fail to compile.
   - No dependency tree was run.
3. **The two reports disagree on where `lombok.config` goes.** The animals-backend report puts it at the repo root. Its Dockerfile also copies `src` (`:27`, `:92`) and has no line for `lombok.config`, so it would hit the trap described in B3. Use `src/lombok.config` in both.
4. **One `@Nested` Spring test to watch.** Spring Framework 7 changed how Spring fills in fields in nested test classes ([notes](https://github.com/spring-projects/spring-framework/wiki/Spring-Framework-7.0-Release-Notes), "SpringExtension extension context scope"). `EcsLoggingIT.WithAFailingHealthCheck` is nested and has its own configuration. No break is expected. If it fails, the notes give a one-line annotation.

## Confirmed, with what was opened

| Id | What was checked |
|---|---|
| W1 | Pull request 29's log shows the error. `starter-aspectj` is in the 4.1.4 tree and `starter-aop` is not. The guide gives the rename |
| W2 | Second error in the same log. The guide says "an explicit version is now required" |
| W3 | 3 main files. `JacksonModule` keeps `getModuleName`, `version`, `setupModule` and `configOverride(...)`, so `StrictLocalDateModule` needs only its imports and superclass changed. `@WebMvcTest` still picks up `JacksonModule` beans |
| S3 | Jackson 3.1.9's `SerializationFeature` has no `WRITE_DATES_AS_TIMESTAMPS`, and Boot binds that map to it. The start-up failure is inferred |
| B2 | Boot 4.1.4 checks `"mongodb"`. Both YAML lines match. Every `HealthCheckConfigIT` test runs with Mongo up |
| B3 | Lombok 1.18.48 source: with no setting it writes Jackson 2 annotations and warns. The Dockerfile copies no root config and uses `-DskipTests`. `.dockerignore` does not block `src/lombok.config`. A 500 is what `GlobalExceptionHandler:181` would return |
| T1 | 9 imports in 7 files. Each new class is in the 4.1.4 tree. `starter-webmvc-test` brings the test client module, but `spring-boot-restclient` is optional there, so it must be added |
| T2 | 13 test files import Jackson 2, and 3 inject the mapper from Spring |
| C1 | Boot 4.1.4 manages Testcontainers 2.0.5, Lombok 1.18.48 and the dependency plugin at 3.10.0. Delete the Testcontainers import block (`pom.xml:39-45`) with its property |

Also checked and clear:

- `createIndex` and the `MongoCustomConversions(List)` constructor still exist in Spring Data MongoDB 5.1.4, and `doCommit` is still overridable.
- Every error response sets its own `type`, so the lost `about:blank` default does not matter here.
- `@CsvSource` values in `AdminNotificationRoutesTest` have no quotes, so JUnit 6's stricter reading does not affect them.

## Still unconfirmed

- That it compiles, starts or passes tests on Boot 4.
- spring-retry 2.0.13 on Spring Framework 7.
- The fields that projection proxies write under Jackson 3.
- Whether the CDP Mongo user may list databases, and whether `MONGO_URI` names one.
