# Check of the trade-imports-stub report

Checked 31 December 2026 against the clone at commit 8e9b46a and library source at release tags. Nothing was compiled or run.

## Result

- 19 findings checked: 15 confirmed, 4 corrected (S1, S2, S3, C3), none refuted.
- The size stays **small**.
- One of the report's unknowns is now settled: Jackson 2's databind **is** on the compile classpath on Boot 4.1.4, so a missed `Token.java` import compiles silently there.

## Corrections

### S1. Silent on 4.1.4, probably a compile error on 4.2.1

- springdoc 3.2.0 (for Boot 4.1) lists Jackson 2 `jackson-databind` as a normal dependency ([pom](https://github.com/springdoc/springdoc-openapi/blob/v3.2.0/springdoc-openapi-starter-common/pom.xml)). The old import compiles and Jackson 3 ignores it. The [Jackson guide](https://github.com/FasterXML/jackson/blob/main/jackson3/MIGRATING_TO_JACKSON_3.md) names `@JsonNaming` in exactly this warning.
- springdoc 3.3.1 (for Boot 4.2) drops it for Jackson 3 ([pom](https://github.com/springdoc/springdoc-openapi/blob/v3.3.1/springdoc-openapi-starter-common/pom.xml)).
- `aws-embedded-metrics` brings Jackson 2 at runtime scope only ([pom](https://repo1.maven.org/maven2/software/amazon/cloudwatchlogs/aws-embedded-metrics/4.2.0/aws-embedded-metrics-4.2.0.pom)), so it does not help the compiler. The report cites it as a reason the import compiles. It is not one.
- So the silent risk is specific to the recommended target, 4.1.4. The 4.2.1 half is inferred: no dependency tree was run.

### S2. The check that comes back is a different check

- The rename and the default are right: `"mongo"` at [3.5.16](https://github.com/spring-projects/spring-boot/blob/v3.5.16/spring-boot-project/spring-boot-actuator-autoconfigure/src/main/java/org/springframework/boot/actuate/autoconfigure/data/mongo/MongoHealthContributorAutoConfiguration.java), `"mongodb"` at 4.1.4.
- Boot 4's check also **lists every database on the server** before its `hello` command ([source](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-mongodb/src/main/java/org/springframework/boot/mongodb/health/MongoHealthIndicator.java)). Boot 3.5 only sent `hello`.
- So `/health` could be slower, and might fail with Mongo up if the CDP user may not list databases (unconfirmed). This applies to all seven Mongo services.

### S3. The test gap is narrower than stated

- If only the test yml is renamed and `MongoConfig` still reads the old keys, `MongoConfigIT:29` passes and `application.yml` is wrong, as reported.
- If the `@Value` lines are renamed too, `DefaultProfileIT` fails to start on the unrenamed `application.yml`, because its placeholders have no default.
- The remaining gap is forgetting only `database` in `application.yml`. Its address names no database, so start-up should then fail with "Database name must not be empty" (inferred).
- The suggested assertion in `DefaultProfileIT` is still worth adding.

### C3. Small count error

- 24 imports in 13 files is right (11 in 5 main files, 13 in 8 test files). 5 annotation imports in 4 files is right.
- `asText()` is on **59** lines in 7 files, not 60.

### Headline

- The headline says 7 main classes. With the recommended S5 fix in `FaultRequest` it is **8**: `Token`, `FileUtils`, three MDM controllers, `StsSimulatorPortConfig`, `MongoConfig`, `FaultRequest`. 3 yml files and 16 test classes are right.

## Missed

1. **`maven-dependency-plugin` pin.** `pom.xml:27` and `:223` hold it at 3.9.0. Boot 4.1.4 manages 3.10.0 ([build.gradle](https://github.com/spring-projects/spring-boot/blob/v4.1.4/platform/spring-boot-dependencies/build.gradle), line 1522), so the pin holds it back. Delete it with the other pins. Not a blocker.
2. **S4 matters to other reports.** `type` is null at both 7.0.12 and 7.1.1, so any handler that sets no type loses `about:blank`. ins-backend's report lists this as unconfirmed; the source settles it.

## Confirmed, with what was opened

| Id | What was checked |
|---|---|
| S4 | `ProblemDetail.java`: default `about:blank` at 6.2.19 line 60, null at 7.0.12 and 7.1.1 line 48. Empty fields are left out (`ProblemDetailJacksonMixin`). `FaultsController:91,102` set no type; the four global handlers do |
| S5 | `FAIL_ON_NULL_FOR_PRIMITIVES(true)`, and `PropertyValueBuffer._findMissing` applies it to a missing record field, not only an explicit null. No `FaultsControllerTest` case omits the field |
| S6 | `setInstance` is in both processors at 7.0.12 and neither at 7.1.1. 6 call sites |
| S7 | `includeActiveLongTaskTimer` defaults to false at 4.2.1, and the 4.2 release notes say so |
| C1 | Pull request 45's log has this one error. `starter-aspectj` is in the 4.1.4 tree and `starter-aop` is not |
| C2 | `addAdditionalTomcatConnectors` at 3.5.16 line 742, `addAdditionalConnectors` at 4.1.4 line 328. `WebServerFactoryCustomizer` keeps its package |
| T1 | `fieldNames()` is absent from Jackson 3.1.9 `JsonNode`; `propertyNames()` returns a `Collection`. 5 sites |
| T2 | 6 `WebMvcTest` and 1 `AutoConfigureMockMvc` import. New packages are in the 4.1.4 tree |
| T3 | 3 imports. The annotation is `@Inherited`, so putting it on `IntegrationBase` works. Boot's bean uses `RestTemplateBuilder`, and `spring-boot-restclient` is optional, so it must be added |
| P1 | Pin at `pom.xml:26,32-36`. Boot 4.1.4 manages 11.0.30. That start-up breaks is inferred |
| P2 | springdoc 3.2.0 is built on Boot 4.1.2, 3.3.1 on 4.2.0. No Swagger import in `src` |
| O1 | Line numbers match. Testcontainers 2.0.5 is managed. `starter-web` describes itself as deprecated |
| O2 | No `MongoTemplate`, `@Document` or repository in `src/main` |

## Still unconfirmed

- That it compiles, starts or passes tests on Boot 4.
- Whether the end-to-end suite would notice a null token.
- Whether anything watches `http.server.requests.active`.
- Whether CDP's Mongo users may list databases.
