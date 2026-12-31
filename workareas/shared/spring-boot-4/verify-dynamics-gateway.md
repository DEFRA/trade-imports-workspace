# Check of the dynamics-gateway analysis

Read against `main` at `456eaeb` on 31 December 2026. Nothing was compiled or run.

## Summary

- The report holds up. No finding is refuted outright. 5 of 16 need a correction, and the size (medium) stands.
- **Main correction (S3): the Azure Service Bus send does not run on Netty.** The headline names it as one of two things to watch, and that reason is wrong.
- **Second correction (C1):** merging Spring Cloud AWS 4.2.2 on Boot 3.5 goes against a hold the team already recorded, and against the library's own version table.
- All the counts were rerun and match: 63 Jackson import lines in 31 files, 15 Spring Boot import lines in 12 files, 40 Java files in all.

## Corrections

| Id | The report says | What I found | Evidence |
|---|---|---|---|
| S3 | Netty 4.2 arrives under both the SQS and Service Bus clients | True for SQS only. Service Bus messages, websockets included, use Apache Proton-J. Netty comes in with `azure-core-http-netty`, which Service Bus uses for its HTTP administration client, and we do not use that | [azure-core-amqp 2.13.0 pom](https://github.com/Azure/azure-sdk-for-java/blob/com.azure%2Bazure-core-amqp_2.13.0/sdk/core/azure-core-amqp/pom.xml): only `azure-core`, `proton-j` and `qpid-proton-j-extensions` outside test scope. [WebSocketsConnectionHandler](https://github.com/Azure/azure-sdk-for-java/blob/main/sdk/core/azure-core-amqp/src/main/java/com/azure/core/amqp/implementation/handler/WebSocketsConnectionHandler.java) imports Proton classes. A GitHub code search for `netty` in the main code of both libraries finds 0 files |
| C1 | Merge PR 62 while still on Boot 3.5 | The PR is open, green and mergeable. But Spring Cloud AWS lists 4.2.x for Boot 4.0.x only. The team's config holds 4.x until EUDPA-852, and the hold misses this PR because it names a different artifact. Safer: put 4.2.2 in the Boot 4 pull request | [version table](https://github.com/awspring/spring-cloud-aws#compatibility-with-spring-project-versions); workspace `config/dependency-sets.json` (hold on `spring-cloud-aws-starter-sqs`); `.github/dependabot.yml:153-165` |
| B4 | Replace `fieldNames()` with `propertyNames()` | Not enough. `propertyNames()` returns a `Collection`, not an `Iterator`, so `.toIterable()` after it will not compile. Remove that call too, at both lines | `EcsEventEncoderTest.java:119,332`; [JsonNode 3.1.9](https://github.com/FasterXML/jackson-databind/blob/jackson-databind-3.1.9/src/main/java/tools/jackson/databind/JsonNode.java) line 273 |
| S4 | 2 places | 3. The dead-letter list also parses each message body. A body with extra text after the JSON would log a warning and show the deduplication id instead of the event id. Nothing is lost | `DlqService.java:140-150`; `EventEnvelope.java:18`; [ObjectMapper 3.1.9](https://github.com/FasterXML/jackson-databind/blob/jackson-databind-3.1.9/src/main/java/tools/jackson/databind/ObjectMapper.java) line 2681 |
| S5 | `error.type` changes | Only for the dead-letter list. For the SQS listener `error.type` stays `SqsNonRetryableException`, and the Jackson name changes inside `error.stack_trace`. A log query on `error.type` for discarded messages is not affected | `CapturedLogs.java:120-134`; `NotificationSqsListenerTest.java:255-257` |

### What S3 means for the plan

- The netty risk is real for SQS. The [AWS SDK issue](https://github.com/aws/aws-sdk-java-v2/issues/6757) is still open. We do not pass in our own thread group, which is the case that crashes.
- Still send one real event over websockets before production. No test completes one, and the platform around it changes. It is a normal smoke test, not a Netty risk.
- `docs/build.md:14,17` also links Azure's Netty jar to the websocket path. Correct it when the override section is rewritten.
- `azure-core-http-netty` might be removable. That is unconfirmed and not needed for this upgrade.

## Confirmed

| Id | How it was checked |
|---|---|
| B1 | `pom.xml:115`; the CI log for PR 45 has that one pom error; the migration guide names the rename |
| B2 | 15 lines in 12 files. Each new package exists in the v4.1.4 source tree. `MetricsEndpoint` keeps the same constructor |
| B3 | 63 lines in 31 files, 5 catches and 1 throws clause |
| B5 | Both pins and the Testcontainers property are there; Boot 4.1.4 manages all three |
| T1 | The guide says to add the annotation. `spring-boot-starter-webmvc-test` brings the test client but only lists `spring-boot-restclient` as optional, so it must be added |
| T2 | Both tests exist at the cited lines. `FAIL_ON_UNKNOWN_PROPERTIES` is false in 3.1.9 |
| T3 | Exactly 4 numeric dates, at the cited lines |
| S1 | `FAIL_ON_NULL_FOR_PRIMITIVES` is true in 3.1.9 and the Jackson guide warns about missing constructor values. It is the only primitive field read from an event. The error handler returns normally, so the message is deleted. `research-framework.md` J5 says dead-letter queue, which is wrong |
| S2 | 3 records. The admin screen reads `approximate_count` and falls back to 0. No controller test checks `deduplication_id` |
| S6 | Guide confirms the probes are on by default. The health tests check only parts of the body |
| C2 | The convergence list names Jackson 2 only |
| C3 | 4 calls in main, but see the miss on `isTextual()` below |

## Missed

1. **Dependabot settings.** `.github/dependabot.yml` holds Boot below 4, springdoc below 3, Tomcat on 10.1 and Netty on 4.1. It is generated, so change the workspace's `config/dependency-sets.json` and regenerate it. If the Tomcat and Netty lines stay, they go on blocking the versions Boot 4 needs, security fixes among them.
2. **PR 62 could be merged by accident.** It is green, and the hold names `spring-cloud-aws-starter-sqs` while the PR moves `spring-cloud-aws-dependencies`. Fix the hold now.
3. **`isTextual()` is deprecated too.** `EventEnvelope.java:26` in main and `EcsEventEncoderTest.java:257`. It becomes `isString()`. It still compiles.
4. **The workspace page** `docs/repos/trade-imports-dynamics-gateway.md:46` says Spring Boot 3.5.

## Not confirmed

- Whether the service compiles or starts on Boot 4.1.4.
- Whether Spring Cloud AWS 4.2.2 works on Boot 4.1. Its table lists 4.0.x only.
- Whether the AWS SDK's Netty client works through the CDP proxy on Netty 4.2.
