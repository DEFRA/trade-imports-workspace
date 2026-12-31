# trade-imports-dynamics-gateway: moving to Spring Boot 4

Read from `origin/main` at commit `456eaeb` (30 December 2026). Nothing was compiled or run: this is from reading code, library source and guides.

## Summary

- **Size: medium.** The edits are mechanical, but they touch 40 Java files: 9 main and 31 test.
- **Target: Spring Boot 3.5.16 to 4.1.4.** Take 4.2 later, once Spring Cloud AWS 4.3.0 is final.
- **What stops the build:** one renamed starter, 15 moved import lines, and Jackson 3 API changes.
- **Biggest behaviour risk in our code:** an event with no `aggregateVersion` is forwarded as version 0 today. After the upgrade it would be deleted, not sent to the dead-letter queue. The existing tests catch this.
- **Biggest risk outside our code:** the network layer (Netty) moves a major version under both the SQS and the Service Bus client. Tests cover most of it, but no test completes a real websocket send to Azure.
- **No database, no scheduled locks, no Spring Security and no compose file**, so those parts of the guides do not apply. A rollback has no stored data to undo.

## Starting point

| Thing | Today | Evidence |
|---|---|---|
| Spring Boot | 3.5.16 | `pom.xml:11` |
| Java | 25 | `pom.xml`, `Dockerfile` |
| JSON library | Jackson 2 in 31 files (8 main, 23 test) | grep of `com.fasterxml.jackson.(core\|databind\|datatype)` |
| Spring Boot 4.2.0 already tried | Failed on `spring-boot-starter-aop` having no version; nothing compiled | [PR 45](https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/45) |
| Spring Cloud AWS 4.2.2 on Boot 3.5 | Green, open and mergeable | [PR 62](https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/62) |

## Findings

J = `src/main/java/uk/gov/defra/cdp/dynamicsgateway`. T = `src/test/java/uk/gov/defra/cdp/dynamicsgateway`.

### Will not build

| Id | What | Places | Where | Fix |
|---|---|---|---|---|
| B1 | `spring-boot-starter-aop` is renamed | 1 | `pom.xml:115` | `spring-boot-starter-aspectj`. `@Timed` and `@Counted` need it (`J/configuration/MetricsConfig.java:86-97`) |
| B2 | Spring Boot classes moved package | 15 import lines, 12 files (1 main) | table below | Change the imports, add test starters |
| B3 | Jackson 2 imports must become Jackson 3 | 63 import lines, 31 files | list below | `com.fasterxml.jackson.{core,databind}` to `tools.jackson.{core,databind}`. Annotations such as `@JsonInclude` keep their package |
| B4 | Jackson exceptions no longer extend `IOException` | 2 | `T/testsupport/CapturedConsole.java:72-73`, `CapturedLogs.java:169-170` | Catch `JacksonException` and stop wrapping it in `UncheckedIOException` |
| B5 | Jackson methods removed | 4 | `fieldNames()` at `T/logging/EcsEventEncoderTest.java:119,332`; `findValuesAsText` at `T/notification/PimsPayloadMapperTest.java:217,221` | `propertyNames()` and `findValuesAsString()` |
| B6 | `registerModule(new JavaTimeModule())` is gone | 2 | `T/notification/NotificationSqsListenerTest.java:86`, `PimsPayloadMapperTest.java:26` | Build a `JsonMapper`; date support is built in |

Not every one of these fails while Jackson 2 is still on the classpath (Azure, springdoc and the EMF library all bring it). **Unchanged Jackson 2 imports compile, then fail or misbehave when run.** See S2.

Moved imports (B2), from the [migration guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide):

| Class | Lines | Files | New package |
|---|---|---|---|
| `MetricsEndpoint` | 2 | `J/configuration/MetricsConfig.java:15`, `T/configuration/MetricsConfigTest.java:27` | `org.springframework.boot.micrometer.metrics.actuate.endpoint` |
| `AbstractHealthIndicator`, `Health`, `HealthIndicator` | 3 | `T/testsupport/FailingHealthCheckConfig.java:3-5` | `org.springframework.boot.health.contributor` |
| `@WebMvcTest` | 4 | `DlqControllerSecurityTest:13`, `NotificationQueueControllerTest:11`, `DlqControllerTest:21`, `EventsSendControllerTest:22` | `org.springframework.boot.webmvc.test.autoconfigure` |
| `@AutoConfigureMockMvc` | 1 | `T/integration/HealthCheckConfigIT.java:15` | same |
| `TestRestTemplate` | 5 | `IntegrationBase:21`, `HealthCheckConfigIT:16`, `TimingIT:17`, `EmfMeterRegistryIT:26`, `EventsSendControllerIT:26` | `org.springframework.boot.resttestclient` |

Main files with Jackson 2 imports (B3): `EventsSendController`, `EventEnvelope`, `NotificationSqsListener`, `PimsPayloadMapper`, `DlqService`, `DlqMessage`, `DlqListResponse`, `NotificationQueueDepth`.

**One exception must stay on Jackson 2:** `T/metrics/CapturingEmfEnvironment.java:72` catches the exception that Amazon's EMF library throws, and that library is [built on Jackson 2](https://github.com/awslabs/aws-embedded-metrics-java/blob/master/build.gradle). Its own parsing at line 35 moves to Jackson 3. So a build rule banning Jackson 2 must cover main code only.

### Tests that will not start or will go red

| Id | What | Places | Fix |
|---|---|---|---|
| T1 | `TestRestTemplate` is no longer created automatically | 1 annotation, on `T/integration/IntegrationBase.java:38` (4 subclasses use it too) | Add `@AutoConfigureTestRestTemplate`, `spring-boot-starter-webmvc-test` and `spring-boot-restclient` in test scope |
| T2 | Two tests expect an unknown field to be rejected. A plain Jackson 3 mapper ignores unknown fields | 2: `PimsPayloadMapperTest:88`, `NotificationSqsListenerTest:276` | Turn on `FAIL_ON_UNKNOWN_PROPERTIES` in the test mapper. This strictness is deliberate and documented (`docs/notification-pipeline.md:26`). The running service ignores unknown fields before and after |
| T3 | Two expected-payload files hold dates as numbers. Jackson 3 writes text dates | 4 values: `pims-v0.2.0-from-backend.json:8,182`, `pims-v0.4.0-from-backend.json:8,163` in `src/test/resources/gbn-ag/` | Change them to ISO text, which is what production already sends. Do it on 3.5 first |

T3 shows an existing gap: these two files look like the PIMS contract, but describe dates the live service does not send, because the tests use a bare mapper rather than Spring Boot's.

### Silent behaviour changes

| Id | Change | Effect here | Do existing tests catch it? |
|---|---|---|---|
| S1 | Jackson 3 rejects a missing or null number for a primitive field | 1 inbound field: `long aggregateVersion` (`J/notification/outbox/OutboxEvent.java:18`). The parse fails, becomes `SqsNonRetryableException`, and the message is **deleted** (`docs/notification-pipeline.md`, "Not retryable") | **Yes.** `VALID_BODY` (`NotificationSqsListenerTest:76`) and `notificationJson` (`NotificationSqsListenerIT:425`) both omit it, so forwarding tests go red |
| S2 | A leftover Jackson 2 `@JsonNaming` compiles but is ignored | 3 records: `DlqMessage:18`, `DlqListResponse:15`, `NotificationQueueDepth:15`. Snake case becomes camel case, and the admin screens show a count of 0 | **Mostly.** `DlqControllerTest` and `NotificationQueueControllerTest` check the names, but not `deduplication_id` |
| S3 | Netty 4.1 to 4.2 under SQS and Service Bus | 2 clients: `J/configuration/AwsConfig.java:44-77`, `AzureServiceBusClientConfig.java` | **Partly.** See "Transport" |
| S4 | Extra text after a JSON document is rejected | 2 entry points: `POST /events` (now a 400) and the SQS listener (now deleted) | No. Only broken senders are affected |
| S5 | Logged exception class names change | 4 places log a stand-in for a Jackson exception (`NotificationSqsListener:139`, `PimsPayloadMapper:27,52`, `DlqService:147`), for example `error.type` becomes `tools.jackson.core.exc.StreamReadException` | Yes, 4 test files name `JsonParseException`. Any saved OpenSearch query on the old name is unconfirmed |
| S6 | `/health` gains `groups`, and `/health/liveness` and `/health/readiness` appear | 1 setting: `application.yml`, base path `/`. Status codes are unchanged | Existing health tests still hold; none checks the new paths |

**S1 in practice.** The animals backend holds `aggregateVersion` as a primitive and sets it on every event (`OutboxEvent.java:39`, `OutboxService.java:100` there), so it always sends one. No other sender was found in the Java repos. The risk is low but the cost is a lost event, so keep today's behaviour with one setting:

```yaml
spring:
  jackson:
    deserialization:
      fail-on-null-for-primitives: false
```

The test mapper needs the same setting. Whether forwarding version 0 is right at all is a separate question for the team.

### Checked, and not a problem

| Area | Why it is safe |
|---|---|
| Dates sent to PIMS | Spring Boot already writes ISO text on 3.5; Jackson 3 does the same |
| Field order in payloads | Jackson 3 sorts fields by default, but a record's fields keep their declared order ([source](https://github.com/FasterXML/jackson-databind/blob/3.1/src/main/java/tools/jackson/databind/introspect/POJOPropertiesCollector.java)). Every PIMS payload type is a record |
| `POST /events` with a null, object or list `aggregateId` | Still a 400. `asText(null)` returns the default for all of them in Jackson 3 ([source](https://github.com/FasterXML/jackson-databind/blob/3.1/src/main/java/tools/jackson/databind/node/BaseJsonNode.java)) |
| Event type read (`NotificationSqsListener:142`) | A missing or null type is still dropped. Only an object or list differs: it is still removed, but logged as an error rather than a drop |
| Empty and null fields | Set by `@JsonInclude`, whose package does not move |
| Error bodies | No change on 4.1. On 4.2, `instance` becomes empty; no test here checks it |
| Custom metrics registry | The two Micrometer constructors it uses are the same in [1.16 and 1.17](https://github.com/micrometer-metrics/micrometer/blob/v1.17.0/micrometer-core/src/main/java/io/micrometer/core/instrument/step/StepTimer.java) |
| Custom log encoder | Logback stays on 1.5 on Boot 4.1. It moves to 1.6 only on 4.2 |
| Admin secret and trace filters | Plain servlet filters, no Spring Security |
| SQS listener | Takes the body as a `String`, so Spring Cloud AWS does no JSON conversion |
| Dockerfile and workflows | No layer tools; health check path and `./mvnw clean verify` are unchanged |

### Transport

| Path | Test | What it proves | What it does not |
|---|---|---|---|
| SQS over HTTPS through a proxy | `SqsThroughCdpProxyIT` | The app's own client, TLS and tunnel | Real AWS certificates |
| SQS listener | `NotificationSqsListenerIT`, `DefaultProfileIT` | Receive, retry, delete and dead-letter | Nothing significant |
| Service Bus, plain AMQP | `EventsSendControllerIT`, `NotificationSqsListenerIT` | Real send to an emulator | The CDP path |
| Service Bus, websockets through a proxy | `ServiceBusThroughCdpProxyIT` | Only that a `CONNECT` reaches the proxy | TLS, websocket upgrade and a send. The emulator cannot do websockets (`docs/notification-pipeline.md`) |

- The AWS SDK's support for Netty 4.2 is [still an open issue](https://github.com/aws/aws-sdk-java-v2/issues/6757). This repo lets the SDK create its own threads, which avoids the crash reported there.
- The Azure libraries already expect Netty 4.2. Today's 4.1 pin mixes 4.1 and 4.2 jars (`docs/build.md:17`), so the upgrade makes that path more consistent.
- **Before production, send one real event through the websocket path in a CDP environment and see it arrive.**

### Optional clean-up

| Id | What | Places |
|---|---|---|
| C1 | Remove overrides Boot 4 makes unnecessary: the Tomcat pin, the Netty pin and `testcontainers.version` | 3 properties and 2 managed entries (`pom.xml:33-35,44-55`). Leaving the Tomcat 10.1 or Netty 4.1 pin in place mixes versions Boot 4 was not built for (it needs Tomcat 11), so removing those two is required, not optional |
| C2 | Replace deprecated `asText()` with `asString()` | 4 in main, about 125 lines in tests. Still compiles |
| C3 | Add `tools.jackson.*` to the version-clash check | 1: `pom.xml:227-240` |

## Target versions

| Dependency | Now | On Boot 4.1.4 | On Boot 4.2 |
|---|---|---|---|
| `spring-boot-starter-parent` | 3.5.16 | 4.1.4 | 4.2.x |
| `spring-boot-starter-web` | managed | `spring-boot-starter-webmvc` | same |
| `spring-boot-starter-aop` | managed | `spring-boot-starter-aspectj` | same |
| `spring-boot-starter-test` | managed | `spring-boot-starter-webmvc-test`, plus `spring-boot-restclient` (test) | same |
| `spring-cloud-aws-dependencies` | 3.4.2 | 4.2.2, not officially listed for 4.1 | 4.3.0 when final |
| `springdoc-openapi-starter-webmvc-ui` | 2.10.2 | 3.2.0 | 3.3.1 |
| AWS SDK | 2.61.4 | keep. Its BOM must stay above the Spring Cloud AWS one, which brings 2.57.0 | keep |
| `azure-sdk-bom` | 1.3.10 | keep | keep |
| Tomcat | 10.1.63 pin | delete the pin (Boot gives 11.0.30) | managed |
| Netty | 4.1.142 pin | delete the pin (Boot gives 4.2.22) | managed |
| Testcontainers | 2.0.5 | delete the property (Boot gives 2.0.5) | managed |
| Jackson | 2, managed | 3.1.9, managed. Jackson 2 stays for Azure, springdoc and EMF | managed |
| `logback-ecs-encoder` | 1.8.0 | keep | recheck with Logback 1.6 |
| `aws-embedded-metrics`, `testcontainers-floci-aws`, Lombok, JaCoCo | 4.2.0, 2.18.1, 1.18.48, 0.8.16 | keep | keep |

Sources: [Spring Boot 4.1 notes](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.1-Release-Notes), [Spring Cloud AWS table](https://github.com/awspring/spring-cloud-aws#compatibility-with-spring-project-versions), [springdoc 3.2.0](https://github.com/springdoc/springdoc-openapi/releases/tag/v3.2.0).

## Edits, in order

**Increment 1, on Boot 3.5. Safe to merge on its own.**

1. Merge Spring Cloud AWS 4.2.2 (PR 62 is green).
2. Add a payload test that uses Spring Boot's own mapper and compares the full PIMS JSON for all four versions, dates included.
3. Correct the 4 numeric dates (T3) by making the test mapper write ISO dates.
4. Add `deduplication_id` to the dead-letter list test (S2).

**Increment 2, the upgrade. One pull request, because it does not build halfway.**

1. `pom.xml`: parent, the three starters, springdoc and the test client dependency. Delete the Tomcat, Netty and Testcontainers overrides.
2. Change the 15 moved imports and add `@AutoConfigureTestRestTemplate` to `IntegrationBase`.
3. Move the 8 main files to Jackson 3. Change the 5 `catch` blocks and 1 `throws` to `JacksonException`.
4. Add the `fail-on-null-for-primitives: false` setting.
5. Move the 23 test files. Use one shared test mapper: reject unknown fields, allow missing primitives. Keep the EMF exception on Jackson 2.
6. Add `tools.jackson.*` to the version-clash check.
7. Search main code for `com.fasterxml.jackson`. Only `.annotation` should remain.
8. Run `./mvnw clean verify`, then the workspace end-to-end tests.
9. Update `docs/build.md` (the override section) and `docs/notification-pipeline.md:26` (it says a bare mapper rejects unknown fields).
10. Deploy to a CDP environment, send one real event over websockets, and check SQS, health, metrics and logs.

**Increment 3, later.** Move to Boot 4.2 with Spring Cloud AWS 4.3.0. Recheck the log encoder, the empty `instance` field and JUnit 6.1.

## Unconfirmed

- Nothing has been compiled on Boot 4. More failures may appear once the first set is fixed.
- Whether Spring Cloud AWS 4.2.2 is fully sound on Boot 4.1. Its table does not list that pair.
- Whether the Azure websocket send works end to end on Netty 4.2.22. Nothing in this repo proves it.
- Whether any OpenSearch query or alert uses the old Jackson exception class names.
- Whether PIMS depends on anything the payload test would not show.
- Whether JUnit 6's stricter CSV parsing affects the 2 `@CsvSource` tests (`SqsCallRecorderTest:14`, `AwsConfigTest:54`). From reading them, it should not.
- `TraceIdPropagationInterceptor` appears unused in main code. It still compiles, so it does not affect the upgrade.
