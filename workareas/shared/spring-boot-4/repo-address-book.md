# trade-imports-address-book: moving to Spring Boot 4

Read from a clone of `main` at `c7967242` (30 December 2026). Reads and searches only: **nothing was compiled or run**.

## Summary

- **Size: small.** 4 main Java files, `pom.xml` and 3 config files change. The bulk is mechanical edits in 22 test files.
- **The biggest risk is silent.** Miss the Mongo key rename and the service starts, connects, and reads and writes a database called `test`.
- **The second risk is also silent.** Miss the health key rename and `/health` starts checking Mongo. A Mongo outage would then make CDP see the service as unhealthy.
- **Existing tests do not fully protect either one.** Add two tests first, on Boot 3.5.
- **Nothing blocks it.** The service has no Spring Cloud AWS, Spring Security, scheduled locks, outbound HTTP client or Netty pin.
- **The API should not change.** Requests, responses and error bodies should look the same, with one small exception: text after the end of a JSON body becomes a 400.

Target: **Boot 4.1.4**, matching the fleet plan. This repo could go straight to 4.2.1, because nothing here needs Spring Cloud AWS.

Paths below shorten `src/main/java/uk/gov/defra/trade/imports/addressbook/` to `main:` and the test equivalent to `test:`.

## Versions

| Dependency | Now (`pom.xml` line) | Target on 4.1.4 | Action |
|---|---|---|---|
| spring-boot-starter-parent | 3.5.16 (:11) | 4.1.4 | Change |
| spring-boot-starter-web | managed (:53) | managed | Rename to `spring-boot-starter-webmvc` |
| spring-boot-starter-aop | managed (:76) | managed | Rename to `spring-boot-starter-aspectj` |
| spring-boot-starter-test | managed (:118) | managed | Replace with `spring-boot-starter-webmvc-test` |
| spring-boot-restclient | absent | managed | Add, test scope |
| data-mongodb, actuator, validation, devtools | managed (:57, :61, :65, :71) | managed | Keep |
| springdoc | 2.10.3 (:92-93) | 3.2.0 | Change. On Boot 4.2 use 3.3.1 |
| Tomcat | 10.1.63 pin (:27, :34-38) | 11.0.30, from Boot | Delete the pin |
| Testcontainers | 2.0.5 pin and BOM (:23, :39-45) | 2.0.5, from Boot | Delete the pin (optional) |
| Lombok | 1.18.48 (:24) | 1.18.48 | Keep |
| MapStruct | 1.6.3 (:25) | 1.6.3 | Keep |
| maven-dependency-plugin | 3.11.0 (:26) | Boot manages 3.10.0 | Keep. The README reason needs rewording |
| maven-compiler-plugin | 3.16.0 (:238) | Boot manages 3.15.0 | Keep |
| logback-ecs-encoder | 1.8.0 (:99-100) | 1.8.0 | Keep |
| aws-embedded-metrics | 4.2.0 (:106-107) | 4.2.0 | Keep. It uses Jackson 2 inside |
| Jackson | 2.x, from Boot | 3.1.9, plus 2.21.9 for libraries | From Boot |
| Micrometer | from Boot | 1.17.4 | From Boot |
| MongoDB driver | 5.5.2, from Boot | 5.8.1 | From Boot |
| JUnit, Mockito | from Boot | 6.0.3, 5.23.0 | From Boot |

Sources: Boot 4.1.4 [gradle.properties](https://github.com/spring-projects/spring-boot/blob/v4.1.4/gradle.properties) and [managed versions](https://github.com/spring-projects/spring-boot/blob/v4.1.4/platform/spring-boot-dependencies/build.gradle); springdoc [3.2.0](https://github.com/springdoc/springdoc-openapi/releases/tag/v3.2.0) and [3.3.1](https://github.com/springdoc/springdoc-openapi/releases/tag/v3.3.1).

## Ordered edits

### Step 1. Add safety tests on Boot 3.5, and merge them first

1. `test:integration/DefaultProfileIT.java`: assert `mongoTemplate.getDb().getName()` is `trade-imports-address-book`.
   - It is the only test that reads the real `application.yml`. Today it only pings Mongo (:71-76).
   - `MongoConfigIT` already asserts the name, but reads the test config file. It would stay green if only the test file were renamed.
2. Add a test that `/health` stays 200 with Mongo down. `HealthCheckConfigIT` only runs with Mongo up.
3. Add a contract test for the body of an unhandled Spring error, such as a 404 for an unknown path, if callers rely on it.

### Step 2. `pom.xml`

1. Make the version changes in the table above.
2. Add `tools.jackson.*` groups to the `dependencyConvergence` includes (:290-297). They list only `com.fasterxml.jackson.*`, so the check would not watch Jackson 3.
3. Update the description at :19, which says "Spring Boot 3.5".

### Step 3. Rename the config keys, in one commit

In `application.yml` (:8-21), `application-local.yml` (:22-25) and `application-integration-test.yml` (:8-20):

| Old | New |
|---|---|
| `spring.data.mongodb.uri` | `spring.mongodb.uri` |
| `spring.data.mongodb.database` | `spring.mongodb.database` |
| `spring.data.mongodb.ssl.enabled` | `spring.mongodb.ssl.enabled` |
| `spring.data.mongodb.auto-index-creation` | **unchanged** |
| `read-preference`, `write-concern`, `connection-pool.*` | Our own keys. Move them with the rest, or to a prefix of our own |
| `management.health.mongo.enabled` | `management.health.mongodb.enabled` (`application.yml:76-78`, `application-integration-test.yml:56-58`) |

Then in Java:

- `main:configuration/MongoConfig.java:28-31,44-47`: 8 `@Value` strings.
- `test:integration/IntegrationBase.java:123-124`: 2 `registry.add` strings.

CDP config needs no change. `MONGO_URI` and `MONGO_DATABASE` are our own names, so they stay.

### Step 4. Jackson 3 in main code (3 files)

1. `main:configuration/JacksonConfig.java`: return a `JsonMapperBuilderCustomizer` from `org.springframework.boot.jackson.autoconfigure`.
   - Set the same three things: camelCase names, unknown fields ignored, dates not written as numbers.
   - The last two are Jackson 3 defaults. Keep them explicit, because they are the API contract and two tests call this bean.
2. `main:filter/IdentityHeaderFilter.java:5-7,51-56`: take a `JsonMapper` and use `jsonMapper.writer()`.
   - `copy()` and `setSerializationInclusion()` do not exist in Jackson 3.
   - `Problem` already has `@JsonInclude(NON_NULL)`, so the extra setting is not needed.
3. `main:configuration/OpenApiConfig.java:51-54`: delete the `modelResolver` bean.
   - springdoc 3.2.0 uses swagger-core 2.2.55, whose `ModelResolver` needs a **Jackson 2** `ObjectMapper`. Boot 4 only provides a Jackson 3 one.
   - On Boot 4.2 with springdoc 3.3.1 (swagger-core 3.0.0) it takes a Jackson 3 `ObjectMapper`, so the bean could come back.
   - The README (:382) says the bean stops the document drifting from the API. `ApiContractComplianceIT` compares the whole document, so it now does that job.

No change: `Problem.java:3` and `ValidationProblem.java:3` import only Jackson annotations, which keep their old package.

### Step 5. Moved Boot classes (test code, 5 files)

| File | Change |
|---|---|
| `test:integration/IntegrationBase.java:24` | `AutoConfigureMockMvc` is now in `org.springframework.boot.webmvc.test.autoconfigure` |
| `test:integration/HealthCheckConfigIT.java:5` | `TestRestTemplate` is now in `org.springframework.boot.resttestclient`. Add `@AutoConfigureTestRestTemplate` to `IntegrationBase`, so tests keep sharing one context |
| `test:testsupport/FailingHealthCheckConfig.java:3-5` | Three health classes are now in `org.springframework.boot.health.contributor` |
| `test:configuration/AddressTtlConfigTest.java:7` | `ValidationAutoConfiguration` is now in `org.springframework.boot.validation.autoconfigure` |
| `test:openapi/OpenApiArtifactGeneratorIT.java:8-10` | `MongoAutoConfiguration` is in `org.springframework.boot.mongodb.autoconfigure`. The other two are `DataMongoAutoConfiguration` and `DataMongoRepositoriesAutoConfiguration` in `org.springframework.boot.data.mongodb.autoconfigure` |

`OpenApiArtifactGeneratorIT` is switched off by default but must still compile.

### Step 6. Jackson 3 in test code (18 files)

Change `com.fasterxml.jackson.databind` and `.core` to `tools.jackson.*`. A find-and-replace is not enough in these places:

| Place | Why |
|---|---|
| `test:metrics/CapturingEmfEnvironment.java:3,35,72` | **Trap.** Line 72 catches what the AWS metrics library throws, which is still the Jackson 2 `JsonProcessingException`. Keep that import. Line 35 uses our own mapper, so remove its catch or use `JacksonException` |
| `test:testsupport/ApiDocs.java:30`, `CapturedConsole.java:69`, `CapturedLogs.java:178` | `catch (IOException)` around a Jackson call no longer compiles, because Jackson 3 throws unchecked exceptions |
| `test:integration/IntegrationBase.java:11,454-455` | `UncheckedIOException` cannot wrap a `JacksonException`. Remove the try/catch |
| `test:logging/ExceptionWithoutInputTest.java:5,13,24,28` | Use `JacksonException` |
| `test:address/AddressMapperTest.java:17,28-30`, `test:transporter/TransporterMapperTest.java:16,27-29` | Build with `JsonMapper.builder()` and pass it to the customizer |
| `test:filter/IdentityHeaderFilterTest.java:39-40` | A mapper cannot be changed after it is built. Use the builder |
| `fieldNames()`: `AddressMapperTest:206`, `TransporterMapperTest:123`, `EcsEventEncoderTest:127,340` | Now `propertyNames()`, which returns a collection, not an iterator |
| `@Autowired ObjectMapper`: `TransporterDeleteIT:24`, `TransporterCrudIT:23`, `AddressScopingIT:29` | Change the import, or inject `JsonMapper` |

`asText()` appears on 84 lines in 13 files. It still works in Jackson 3 but is deprecated for `asString()`. A missing field still gives an empty string ([MissingNode](https://github.com/FasterXML/jackson-databind/blob/jackson-databind-3.1.0/src/main/java/tools/jackson/databind/node/MissingNode.java)), so the log filters keep working.

### Step 7. Build, then review the OpenAPI document

1. Run the full build, including integration tests.
2. Expect `ApiContractComplianceIT:107-114` to fail if springdoc 3 writes the document differently.
3. Regenerate `docs/openapi/addresses.yml` with `-Dopenapi.generate=true` and **read the diff**. Accept wording and layout changes. Question any changed field, type or required list.

### Step 8. Tidy up

1. `README.md`: lines 3 (version), 382 (ModelResolver), 408 (dependency plugin) and 410 (Tomcat pin).
2. Replace `org.springframework.lang.Nullable` with `org.jspecify.annotations.Nullable` in 4 files: `OrganisationScope`, `NotFoundException`, `ResourceKind` and test `IntegrationBase`. Deprecated only.
3. Lift the Boot, springdoc and Tomcat holds from the workspace, and regenerate `.github/dependabot.yml` with `tim deps dependabot`. Do not edit it by hand.

## Changes nobody would see in a build failure

| Change | What happens if missed | Caught today? |
|---|---|---|
| Mongo database key | Data goes to a database called `test`. Existing addresses look missing. Indexes are built there too | **Partly.** `MongoConfigIT:29`, but only for the test config file |
| Mongo health key | `/health` returns 503 when Mongo is down. The Dockerfile health checks use it (:57-58, :95-96, :126-127) | **No** |
| Text after a JSON body | 400 instead of accepted | No test seen. Low impact |
| Unknown request fields | Must still be ignored. Boot 4 default is the same | Yes: `AddressMapperTest`, `AddressCrudIT` (`post_shouldIgnoreEchoedReadOnlyAndUnknownFields`) |
| Dates in responses | Must stay ISO text. Default is the same | Yes: `AddressMapperTest:110-111`, `TransporterCrudIT:103-117` |
| Order of fields in JSON | Jackson 3 sorts plain classes alphabetically. Our responses are records, which keep their order | Not checked, and callers should not care |
| Springdoc output | API document changes | Yes: `ApiContractComplianceIT` |
| `TimedAspect` stops recording | 15 `@Timed` methods publish nothing | Yes: `AddressTimingIT:46` for the address timers and `EmfMeterRegistryIT:52` for publishing. No check seen for the 5 transporter timers, which share the wiring |

## Checked and fine

- **Stored documents.** No `BigDecimal`, `BigInteger`, `UUID` or custom converters, so the changed Mongo defaults do not apply.
- **Error bodies.** The service writes its own `Problem` records, not Spring's `ProblemDetail`. `AddressScopingIT:163-164` checks there is no `instance` field.
- **Missing numbers and booleans.** The request records have none, so the stricter Jackson 3 rule does not apply.
- **Custom metrics registry.** The Micrometer methods it overrides have the same signatures in 1.15.5 and [1.17.1](https://github.com/micrometer-metrics/micrometer/tree/v1.17.1/micrometer-core/src/main/java/io/micrometer/core/instrument/step).
- **`http.server.requests` changes.** The metric is not in our allowlist, so it is not published.
- **Mongo listeners.** The driver 5.8.1 event constructors match `MongoCommandMetricsTest`.
- **TTL indexes.** `createIndex` is still the current method in Spring Data MongoDB 5.1.
- **Health log line.** Boot 4.1.4 still logs "Health check failed" ([source, line 32](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-health/src/main/java/org/springframework/boot/health/contributor/AbstractHealthIndicator.java)), which `EcsLoggingIT:132` expects.
- **Logback.** Stays 1.5.38 on Boot 4.1. It moves to 1.6.8 on 4.2, where our own `EncoderView` implements a Logback interface and needs a compile check.
- **Docker, compose and workflows.** No change. Java stays 25.
- **Zero hits** for `@MockBean`, `@SpyBean`, `HttpMessageConverter`, `RestTemplate` in main code, `spring.jackson.*`, `AntPathMatcher`, JUnit 4 and `UNPROCESSABLE_ENTITY`.

## Not confirmed

- That any of this compiles. The one Boot 4 attempt, [PR 38](https://github.com/DEFRA/trade-imports-address-book/pull/38), stopped at the renamed `aop` starter before compiling.
- How much the OpenAPI document changes under springdoc 3.2.0.
- Whether the convergence check finds new version clashes.
- `EcsLoggingIT`'s nested test class (:103-134). Spring Framework 7 changed how nested tests get their context ([SpringExtension](https://github.com/spring-projects/spring-framework/blob/v7.0.0/spring-test/src/main/java/org/springframework/test/context/junit/jupiter/SpringExtension.java)). It injects its own field, so it should be fine.
- Whether any caller sends text after its JSON body, or reads Boot's default error body.

## Main guides

- [Spring Boot 4.0 migration guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide)
- [Spring Boot 4.0 configuration changes](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Configuration-Changelog)
- [Jackson 3 migration guide](https://github.com/FasterXML/jackson/blob/main/jackson3/MIGRATING_TO_JACKSON_3.md)
