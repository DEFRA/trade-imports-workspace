# trade-imports-auth: what the move to Spring Boot 4 needs

For EUDPA-852. Read on 31 December 2026 from the clone of `main` at commit `96afd3c`. Nothing was compiled or run.

Paths are relative to the repo. `main/` means `src/main/java/uk/gov/defra/trade/imports/auth/`, and `it/` means `src/test/java/uk/gov/defra/trade/imports/auth/integration/`. "Source" means read in the library's code at the release tag. "Inferred" means it follows from the source but has not been run.

## The answer

**Small.** No business logic needs rewriting, and main code uses no Jackson mapper at all.

- The work is one `pom.xml`, three yml files, a few configuration classes and seven test files.
- **One change would break every ordinary sign-in:** Boot 4 refuses a request that leaves out `forceReselection`, and the front door leaves it out. The existing tests catch it.
- **Two silent changes have no test:** the health check would start depending on MongoDB, and calls to IDM would start asking for compressed answers.
- The "wrong database" trap applies here too, but `it/MongoConfigIT.java:29` already checks the database name.
- The ticket does not list auth. It needs adding.

**Target: Boot 4.1.4**, with the other services. Nothing in auth stops it going to 4.2.1: it does not use Spring Cloud AWS. Section 6 lists what 4.2 adds.

## 1. Versions

| Dependency | `pom.xml` | Now | For Boot 4.1.4 | For Boot 4.2.1 |
|---|---|---|---|---|
| `spring-boot-starter-parent` | 11 | 3.5.16 | 4.1.4 | 4.2.1 |
| `spring-boot-starter-web` | 45 | managed | rename to `spring-boot-starter-webmvc` | same |
| `spring-boot-starter-aop` | 66 | managed | rename to `spring-boot-starter-aspectj` | same |
| `spring-cloud-starter-openfeign` | 57-58 | 4.3.3 | **delete, unused** | delete |
| `springdoc-openapi-starter-webmvc-ui` | 79 | 2.10.2 | 3.2.0 | 3.3.1 |
| `testcontainers.version` and its BOM import | 25, 29-39 | 2.0.5 | delete, Boot manages 2.0.5 | delete |
| `spring-boot-starter-test` | 110 | managed | `spring-boot-starter-webmvc-test` (it brings the old one in) | same |
| `spring-boot-restclient` | none | none | add, test scope | same |
| `lombok` | 71, 223 | 1.18.48 | no change | no change |
| `logback-ecs-encoder` | 86 | 1.8.0 | no change (Logback stays 1.5) | no change, prove on Logback 1.6 |
| `aws-embedded-metrics` | 93 | 4.2.0 | no change | no change |
| `nimbus-jose-jwt` | 104 | 10.11.1 | no change | no change |
| `mockserver-client-java` | 126 | 9.4.1 | no change | no change |
| JaCoCo, compiler plugin | | 0.8.16, 3.16.0 | no change | no change |

- Lombok is also listed at line 223, in the compiler plugin.
- auth has no Tomcat or Netty pin and no dependency-convergence rule, so those two problems do not apply.
- The other starters (`-data-mongodb`, `-actuator`, `-validation`) keep their names.
- Sources: [Boot 4.1.4 versions](https://github.com/spring-projects/spring-boot/blob/v4.1.4/platform/spring-boot-dependencies/build.gradle), [webmvc-test starter](https://github.com/spring-projects/spring-boot/blob/v4.1.4/starter/spring-boot-starter-webmvc-test/build.gradle), [springdoc 3.2.0](https://github.com/springdoc/springdoc-openapi/releases/tag/v3.2.0), [migration guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide).

## 2. Findings

| Id | Change | Kind | Places | Would today's tests catch it? |
|---|---|---|---|---|
| A1 | `spring-boot-starter-aop` is gone | will not build | 1 | Yes, Maven stops |
| A2 | OpenFeign 4.3.3 belongs to Boot 3.5 | will not start (inferred) | 2 | Yes |
| A3 | springdoc 2.x belongs to Boot 3.5 | will not start (inferred) | 1 | Yes |
| A4 | `RestTemplateBuilder` moved package | will not build | 1 file | Yes |
| A5 | Mongo settings renamed | **silent** | 13 | **Yes**, but only for the test settings file |
| A6 | Mongo health switch renamed | **silent** | 2 | **No** |
| A7 | Missing `forceReselection` refused | **silent** | 1 field | **Yes** |
| A8 | Calls to IDM ask for gzip | **silent** | 1 client, 3 calls | **No** |
| A9 | Text after a JSON body is refused | silent | 2 endpoints, 2 IDM answers | No. Low risk |
| A10 | Test classes moved; test clients need switching on | tests only | 2 files | Tests do not compile |
| A11 | Jackson 2 in tests | tests only | 6 files | 10 test classes fail to start |
| A12 | Old names that still work | tidy-up | 4 | Not needed |
| A13 | `instance` missing from error bodies | silent, **4.2 only** | 7 handlers | **Yes** |

### A5. Mongo settings: right server, wrong database

- `spring.data.mongodb.uri`, `.database` and `.ssl` become `spring.mongodb.*`. Boot 4 ignores the old names.
- `main/configuration/MongoConfig.java` builds its own client from the old names, so it would still connect. Boot would then pick the database name `test` ([source](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-data-mongodb/src/main/java/org/springframework/boot/data/mongodb/autoconfigure/MongoDatabaseFactoryConfiguration.java)).
- **Effect here:** every signed-in user would be told `session-unknown`, sign-ins in progress would be lost, and session records would be written to `test`.
- The 13 places:

| Where | Count |
|---|---|
| `@Value` lines, `MongoConfig.java:35-38` and `:51-54` | 8 |
| `registry.add(...)`, `it/IntegrationBase.java:56-57` | 2 |
| yml blocks: `application.yml:8-21`, `application-local.yml:22-25`, `application-integration-test.yml:8-21` | 3 |

- `auto-index-creation` stays under `spring.data.mongodb`. The rest of each block moves.
- **Gap:** `application-integration-test.yml` repeats the Mongo block, so the tests check that copy, not `application.yml`. Renaming only the test copy of `database` would pass every test and still go wrong in dev. Delete the repeated lines from the test file, apart from `ssl.enabled: false`.

### A6. `/health` would start failing when MongoDB is down

- `management.health.mongo.enabled: false` (`application.yml:97`, `application-integration-test.yml:86`) becomes `management.health.mongodb.enabled`. Boot 4 looks for `mongodb` and defaults to on ([source](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-mongodb/src/main/java/org/springframework/boot/mongodb/autoconfigure/health/MongoHealthContributorAutoConfiguration.java)).
- Both `HEALTHCHECK` lines in the `Dockerfile` (26-27, 43-44) call `/health` with a 5-second limit. A MongoDB problem could mark containers unhealthy.
- `it/HealthCheckConfigIT.java:35` is meant to guard this, but it runs with MongoDB up, so it would still pass.
- **Add a check** that the application has no bean called `mongoHealthContributor` or `mongoHealthIndicator`.
- The `/health` body also gains `"groups":["liveness","readiness"]`, because Boot 4 turns those on. The existing checks still pass.

### A7. A sign-in that leaves out `forceReselection` gets a 400

- `main/signin/BeginSignInRequest.java:23` is a `boolean`. Today a missing value means false. Jackson 3 turns on `FAIL_ON_NULL_FOR_PRIMITIVES`, and that covers missing record fields too ([default](https://github.com/FasterXML/jackson-databind/blob/jackson-databind-3.1.9/src/main/java/tools/jackson/databind/DeserializationFeature.java), [missing-field path](https://github.com/FasterXML/jackson-databind/blob/jackson-databind-3.1.9/src/main/java/tools/jackson/databind/deser/bean/PropertyValueBuffer.java)).
- **The front door leaves it out on every ordinary sign-in.** It sends the field only when it is true ([`next-sign-in.js`, line 82](https://github.com/DEFRA/trade-imports-ins-frontend/blob/main/src/server/auth/next-sign-in.js)).
- Our contract says it is optional with a default of false (`docs/openapi/api-contract.locked.yaml:269-275`).
- Tests that would go red: `it/BeginSignInIT.java:63,108,109` and everything in `CompleteSignInIT` that begins a sign-in (`:63`).
- **Watch out:** the "refuse with 400" tests (`BeginSignInIT.java:116-144`) would still pass, but for the wrong reason.
- **Fix:** add `spring.jackson.deserialization.fail-on-null-for-primitives: false` to `application.yml`. `spring.jackson.use-jackson2-defaults: true` also covers it, if the other services settle on that ([source](https://github.com/FasterXML/jackson-databind/blob/jackson-databind-3.1.9/src/main/java/tools/jackson/databind/cfg/MapperBuilder.java)).

### A8. Calls to IDM start asking for compressed answers

This is not in the general research, so it applies to any service using `JdkClientHttpRequestFactory`.

- Spring 7 adds `Accept-Encoding: gzip, deflate` to each request and unpacks the answer. It is on by default ([factory](https://github.com/spring-projects/spring-framework/blob/v7.0.12/spring-web/src/main/java/org/springframework/http/client/JdkClientHttpRequestFactory.java), [request](https://github.com/spring-projects/spring-framework/blob/v7.0.12/spring-web/src/main/java/org/springframework/http/client/JdkClientHttpRequest.java)). Spring 6.2 has no such code.
- It affects all three IDM calls: discovery (`IdmDiscovery.java:46`), keys (`IdmKeys.java:70`) and token exchange (`IdmTokens.java:97`). The client is built in `RestClientConfig.java:51`.
- It should work. The risk is a proxy or IDM handling compression badly. No test sends a compressed answer.
- **Suggested:** call `factory.enableCompression(false)` during the move so the requests stay the same, then decide separately.

### A9. Stricter JSON reading

- Text after the end of a JSON body is now an error (`FAIL_ON_TRAILING_TOKENS`). Our endpoints would answer 400, and IDM answers would become 502.
- Both frontends send `JSON.stringify` output or no body, so nothing should change for them.
- The Boot setting in A7 does **not** reach the IDM client. `RestClient.builder()` is called by hand (`RestClientConfig.java:81`), so it gets plain Jackson 3 defaults. That is safe: unknown fields are still ignored, and neither record it reads has a primitive field.

### A2. OpenFeign is unused

- There is no `@FeignClient` or `@EnableFeignClients`. The only use is a logging setting, `main/configuration/FeignLoggingConfig.java`.
- Delete the class and the dependency. This can go in **now, on Boot 3.5**.

### A4. `RestTemplate` is unused too

- The `restTemplateBuilder` and `restTemplate` beans (`RestClientConfig.java:102-117`) are used by nothing in main code. IDM calls use `RestClient`.
- Deleting both removes the moved import (line 5) and avoids a deprecation in 4.2. This can also go in now.
- Keeping them means changing the import to `org.springframework.boot.restclient.RestTemplateBuilder` and adding `spring-boot-starter-restclient`.

### A10 and A11. Tests

| File | Change |
|---|---|
| `it/IntegrationBase.java:13` | `AutoConfigureMockMvc` moves to `org.springframework.boot.webmvc.test.autoconfigure` |
| `it/IntegrationBase.java:8,33` | inject `tools.jackson.databind.json.JsonMapper` |
| `it/HealthCheckConfigIT.java:5` | `TestRestTemplate` moves to `org.springframework.boot.resttestclient`; add `@AutoConfigureTestRestTemplate` |
| `it/IdmStub.java:8-9,71-73` | `new JsonMapper()`; the `JsonProcessingException` catch goes |
| `it/EcsLoggingIT.java:7-8,24` | `JsonMapper` and new `JsonNode` import |
| `it/BeginSignInIT.java:11`, `CompleteSignInIT.java:14-15`, `SessionCheckIT.java:10` | new imports |

- That is 10 Jackson import lines in 6 files. The 18 `asText(` calls still compile but are deprecated in favour of `asString(`.
- Jackson 2 is likely to stay on the classpath through swagger and `aws-embedded-metrics`. So a missed import may still compile. The clue is then a missing `ObjectMapper` bean, which stops all 10 classes that extend `IntegrationBase`.
- **Do not change** the four `com.fasterxml.jackson.annotation` imports in main code (`RefusalCode`, `IdmDiscovery`, `IdmTokens`, `CompleteSignInRequest`). Jackson 3 still uses that package.
- JUnit 6 reads `@CsvSource` more strictly. The three uses (`SessionSealerTest:76`, `BrowserRequestTest:30,45`) have no text after a closing quote, so they look safe.

### A12. Old names that still work

- `org.springframework.lang.Nullable`, `IdmProperties.java:8`: use `org.jspecify.annotations.Nullable`.
- `HttpStatus.UNPROCESSABLE_ENTITY`, `SignInRefusal.java:11-13` (3 lines): use `UNPROCESSABLE_CONTENT`. The status stays 422, and auth sets its own titles, so the body does not change.

## 3. Checked, and no change expected

| Area | Result |
|---|---|
| Stored documents | `Session` and `SignInRoundTrip` hold only strings, a list of strings and dates. No `BigDecimal` or `UUID`. Existing records stay readable |
| Expiry indexes | `createIndex` still exists ([source](https://github.com/spring-projects/spring-data-mongodb/blob/5.1.4/spring-data-mongodb/src/main/java/org/springframework/data/mongodb/core/index/IndexOperations.java)). `ExpiryIndexesIT` covers it |
| MongoDB sign-in with AWS | The driver's built-in credential code reads the same sources in 5.5.2 and 5.8.1 ([source](https://github.com/mongodb/mongo-java-driver/blob/r5.8.1/driver-core/src/main/com/mongodb/internal/authentication/BuiltInAwsCredentialSupplier.java)). Tests do not cover it, so prove it in dev |
| Dates in answers | Still ISO text. `SessionCheckIT:130` compares one exactly |
| Refusal codes | `RefusalCode` uses `@JsonValue`, which still works. Answers use a plain string anyway |
| Property order | All request and response bodies are records, which keep their order. Error bodies may be reordered; no caller should care |
| Unknown fields | Still ignored |
| Error handling for IDM | Bad JSON still becomes `RestClientException` ([source](https://github.com/spring-projects/spring-framework/blob/v7.0.12/spring-web/src/main/java/org/springframework/web/client/DefaultRestClient.java)), so still 502. No test sends malformed JSON for the discovery document or token |
| Unreadable request body | Still `HttpMessageNotReadableException`, so still our own 400 |
| Proxy and TLS | Plain JDK code, untouched by Boot. `ProxyConfigIT` proves nothing unless `HTTP_PROXY` is set |
| Sealed session cookies | JDK encryption only. Existing cookies still open |
| Trace header | `HttpHeaders.set` and `get` still exist. Six unit tests cover it |
| Logging | Boot's `defaults.xml` is still in the same place. `EcsLoggingIT` covers format and fields |
| Security config, scheduled locks, queues | None in this repo |
| Metrics beans | `TimedAspect` and `CountedAspect` need the AspectJ starter. No method uses `@Timed` or `@Counted` |
| Docker and workflows | Java 25, `java -jar` and `mvn` all still fit. No change |
| CDP settings | No renamed Spring setting. The workspace stack sets only our own names |

## 4. Existing problems found on the way

- **Metrics are probably never sent.** `EmfMetricsPublisher.java:27` is `@Scheduled`, but nothing in the repo has `@EnableScheduling`. The tests only check that the annotation is there. Not a Boot 4 problem; worth its own ticket.
- **auth has lost its OpenFeign hold** in `config/dependency-sets.json`. Deleting the dependency settles it.
- **SonarCloud is commented out** in auth's workflows (`check-pull-request.yml:37-42`), so it has one fewer check than the others.

## 5. Edits, in order

**First pull request, still on Boot 3.5.16**

1. Delete `FeignLoggingConfig.java` and the OpenFeign dependency (A2).
2. Delete the two `RestTemplate` beans and their imports (A4).
3. Add a test that no Mongo health check is registered (A6).
4. Remove the repeated Mongo and health settings from `application-integration-test.yml`, keeping `ssl.enabled: false` (A5, A6).
5. Add a test that a sign-in without `forceReselection` works, named for that case, so its meaning is clear (A7).

**Second pull request, the move**

1. `pom.xml`: parent 4.1.4, `-webmvc`, `-aspectj`, springdoc 3.2.0, `-webmvc-test`, `spring-boot-restclient` in test scope. Delete the Testcontainers property and BOM import. Update the description on line 19.
2. Rename the Mongo settings in all 13 places together (A5).
3. Rename the Mongo health switch in every yml that still has it (A6).
4. Add `fail-on-null-for-primitives: false` (A7).
5. Turn compression off in `RestClientConfig` (A8).
6. Fix the test imports and annotations (A10, A11).
7. Tidy the old names (A12). Remove two leftovers as well: the MapStruct compiler argument (`pom.xml:227`) and `spring-boot-testcontainers` (`pom.xml:115`), which no code uses.
8. Run once with `spring-boot-properties-migrator` to list any setting missed. Remove it, then run the tests again, because it hides A5.
9. Regenerate `.github/dependabot.yml` with `tim deps dependabot trade-imports-auth --write`.

**After deploying to dev**

- Sign in without choosing an organisation again, then check the session. This proves A7, IDM through the proxy, and AWS sign-in to MongoDB.
- Check that a session created before the deployment still works. This proves A5.

auth's pull requests already run the `tests/ins/` end-to-end suite with the IDM stub (`config/e2e-tests-pr-scope.json:9` in the workspace).

**auth would make a good first service.** It has no Jackson code in main, no pins, and strong integration tests that catch the database-name and sign-in problems.

## 6. What Boot 4.2 adds later

- **A13: `instance` disappears from error bodies.** Spring 7.0.12 fills it in ([source](https://github.com/spring-projects/spring-framework/blob/v7.0.12/spring-webmvc/src/main/java/org/springframework/web/servlet/mvc/method/annotation/RequestResponseBodyMethodProcessor.java)); 7.1.1 does not. Our contract documents it (`api-contract.locked.yaml:397-401`). `CompleteSignInIT.java:168` would go red. Set it in `GlobalExceptionHandler`, which has 7 handlers sharing one `problem(...)` method. A code search found no use of `problem.instance` in ins-frontend.
- **springdoc 3.3.1** uses swagger-core 3.0.0. `ModelConverters.getInstance()` in `ProblemResponses.java:27` still exists there ([source](https://github.com/swagger-api/swagger-core/blob/v3.0.0/modules/swagger-core/src/main/java/io/swagger/v3/core/converter/ModelConverters.java)). `ApiContractIT` covers the result.
- `TestRestTemplate` becomes deprecated.
- Logback moves to 1.6. `EcsLoggingIT` should settle whether the log encoder still works.

## 7. Not confirmed

- Whether auth compiles, starts or passes its tests on Boot 4. It has never had a Boot 4 pull request.
- A2 and A3's exact failure if left in place. Both come from CI evidence on other repos with the versions mixed the other way round.
- Whether the real IDM or the CDP proxy compresses answers.
- Whether the CDP database user can reach a database called `test`.
- The exact dependency tree, including where Jackson 2 comes from.
- Whether the metrics publisher really never runs in dev.
- Who would read `instance` in ins-administration. Only ins-frontend was searched.
