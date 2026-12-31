# Third-party library support for Spring Boot 4

Checked 31 December 2026. Nothing was built or run: every "works" below means "the project says so", or "its own build uses that version". File references are to read-only clones of each repo's `main`; `trade-imports-` is dropped from repo names.

## 1. The answer

- The latest line is **Spring Boot 4.2 (4.2.1, 18 December 2026)**. 4.1.4 and 4.0.11 came out the same day. [Releases](https://github.com/spring-projects/spring-boot/releases)
- **One library has no finished release for Boot 4.2: Spring Cloud AWS** (the SQS listener). Its table maps 4.3.x to Boot 4.2, and 4.3 is only at milestone 2. It affects **dynamics-gateway and ins-backend**. The other six services do not use it.
- **One library works only with a caveat: the AWS SDK's Netty HTTP client.** The SDK is still built on Netty 4.1; Boot 4 brings Netty 4.2. The same two services create that client in their own code.
- Every other library has a release that suits Boot 4.2, or does not depend on Spring at all.
- **spring-retry is archived.** It still resolves, but Boot no longer manages its version.
- **OpenFeign is feature-complete, not dead.** It has a Boot 4.2 release, so replacing it is optional.
- The `tomcat.version` and `netty.version` pins must go. Left in place, they force Boot 4 back onto the old Tomcat and Netty.

### Boot line options

| Boot line | Free support ends | Spring Cloud | Spring Cloud AWS | springdoc |
|---|---|---|---|---|
| 3.5 (today) | 30 June 2026, already passed | 2025.0 | 3.4 | 2.x |
| 4.0 | 31 December 2026, today | 2025.1 | 4.0, 4.1, 4.2 | 3.0 |
| 4.1 | 31 July 2027 | 2025.1 | not listed in its table | 3.1, 3.2.0 |
| 4.2 | 31 December 2027 | 2026.0 | 4.3 (milestone only) | 3.2.1 and later |

Sources: [endoflife.date](https://endoflife.date/spring-boot) (a third-party site; spring.io's own support table did not load, so the dates are not confirmed at source), [Spring Cloud supported versions](https://github.com/spring-cloud/spring-cloud-release/wiki/Supported-Versions), [Spring Cloud AWS README](https://github.com/awspring/spring-cloud-aws#compatibility-with-spring-project-versions), [springdoc releases](https://github.com/springdoc/springdoc-openapi/releases).

### What that means for the order of work

- Six services can target 4.2.1 now: address-book, animals-backend, auth, plants-backend, reference-data, stub.
- dynamics-gateway and ins-backend have three choices:
  1. Wait for Spring Cloud AWS 4.3.0. No release date was found.
  2. Go to Boot 4.1.4 with Spring Cloud AWS 4.2.2, then to 4.2 later. 4.2.2 is built on spring-cloud-build 5.0.2, which uses Boot 4.0.7, and the README does not list 4.1. Expected to work, but **unconfirmed**.
  3. Use 4.3.0-M2 now. It is a pre-release.
- Choice 2 is the safest way to get those two off the unsupported 3.5 line without a pre-release.

## 2. The table

"Blocker" means it stops a move to Boot 4.2.

| Library | What we run, and where | First version for Boot 4 / for 4.2 | Latest | What we need | Blocker? | Source |
|---|---|---|---|---|---|---|
| springdoc-openapi | 2.10.2 or 2.10.3, all eight | 3.0.0 / 3.2.1 | 3.3.1 | 3.3.1 on Boot 4.2; 3.2.0 on 4.1 | No, small code changes | [releases](https://github.com/springdoc/springdoc-openapi/releases) |
| Spring Cloud release train | 2025.0.3, reference-data (`pom.xml:25`) | 2025.1 / 2026.0.0 | 2026.0.1 | 2026.0.1 | No | [2026.0.0 post](https://spring.io/blog/2026/11/20/spring-cloud-2026-0-0-has-been-released/) |
| spring-cloud-starter-openfeign | via the train in reference-data; pinned to 4.3.3 in auth (`pom.xml:57-58`) | 5.0.0 / 5.1.0 | 5.1.1 | reference-data: via the train. auth: delete it, it is unused | No | [releases](https://github.com/spring-cloud/spring-cloud-openfeign/releases) |
| Spring Cloud AWS (SQS) | 3.4.2, dynamics-gateway (`pom.xml:29`), ins-backend (`pom.xml:24`) | 4.0.0 / 4.3.0-M1 | 4.2.2 final, 4.3.0-M2 pre-release | 4.3.0 final when it ships, or 4.2.2 on Boot 4.1 | **Yes, for these two** | [README table](https://github.com/awspring/spring-cloud-aws#compatibility-with-spring-project-versions), [Maven Central](https://repo1.maven.org/maven2/io/awspring/cloud/spring-cloud-aws-dependencies/maven-metadata.xml) |
| AWS SDK v2 | 2.61.7 in animals-backend, 2.61.4 in dynamics-gateway and ins-backend | No Spring dependency | 2.61.10 | Keep. Prove the Netty client on Netty 4.2 | **Risk, for the two SQS services** | [issue 6757](https://github.com/aws/aws-sdk-java-v2/issues/6757) |
| ShedLock | 7.13.0, animals-backend | 7.x | 7.13.0 | No change. It is built against Boot 4.2.0 and Spring 7.1.0 | No | [matrix](https://github.com/lukas-krecan/ShedLock#compatibility-matrix), [pom](https://github.com/lukas-krecan/ShedLock/blob/shedlock-parent-7.13.0/pom.xml) |
| spring-retry | 2.0.13 from Boot, animals-backend (`pom.xml:87-90`), plants-backend (`pom.xml:73`) | None designed for it | 2.0.13, archived | Pin 2.0.13 for now, or move to Spring's own retry | No, build fails until pinned or removed | [repo](https://github.com/spring-projects/spring-retry) |
| MapStruct | 1.7.0 in animals-backend; 1.6.3 in address-book and plants-backend | No Spring version tie | 1.7.0 | No change | No | [releases](https://github.com/mapstruct/mapstruct/releases) |
| lombok-mapstruct-binding | 0.2.0, the same three | Not tied to Boot | Not checked | No change | No | poms |
| Lombok | 1.18.48, all eight | Java 25 since 1.18.40; Jackson 3 since 1.18.44 | 1.18.48 | Same version, plus a new `lombok.config` in two repos | No, but see section 3 | [changelog](https://github.com/projectlombok/lombok/blob/master/doc/changelog.markdown) |
| logback-ecs-encoder | 1.8.0, all eight | No Spring dependency | 1.8.0 | No change. Prove it on Logback 1.6 | No | [releases](https://github.com/elastic/ecs-logging-java/releases) |
| aws-embedded-metrics | 4.2.0, all eight | No Spring dependency | 4.2.0 (August 2024) | No change. It uses Jackson 2 internally | No | [build.gradle](https://github.com/awslabs/aws-embedded-metrics-java/blob/master/build.gradle) |
| Testcontainers | 2.0.5, all eight | 2.0.x | 2.0.5 | Same version. The pin becomes redundant | No | [Boot 4.2.1 versions](https://github.com/spring-projects/spring-boot/blob/v4.2.1/platform/spring-boot-dependencies/build.gradle) |
| spring-boot-testcontainers | Boot-managed, auth (`pom.xml:115`) | 4.0.0 | 4.2.1 | Follows Boot | No | [Boot core modules](https://github.com/spring-projects/spring-boot/tree/v4.2.1/core) |
| testcontainers-floci-aws | 2.19.0 in animals-backend, 2.18.1 in dynamics-gateway and ins-backend | 2.x (needs Testcontainers 2) | 2.19.0 | No change | No | [README](https://github.com/floci-io/testcontainers-floci#version-compatibility) |
| mockserver-client | 9.4.1: standard jar in auth (`pom.xml:125`), `-no-dependencies` jar in reference-data (`pom.xml:149`) | Not tied to Boot | 9.4.1 | No change. It is built on Netty 4.2.21, so Boot 4 suits it better than 3.5 | No | [pom](https://github.com/mock-server/mockserver-monorepo/blob/mockserver-9.4.1/mockserver/pom.xml) |
| azure-sdk-bom | 1.3.10, dynamics-gateway (`pom.xml:28`) | 1.3.10 is mapped to Boot 4.0, 4.1 and 4.2 | 1.3.10 | No change. Delete the Netty pin | No | [mapping](https://github.com/Azure/azure-sdk-for-java/blob/main/docs/spring/Spring-Versions-Mapping.md) |
| azure-messaging-servicebus | 7.19.1, from that BOM | 7.19.1 is the first on Netty 4.2 | 7.19.2 | No change | No | [changelog](https://github.com/Azure/azure-sdk-for-java/blob/main/sdk/servicebus/azure-messaging-servicebus/CHANGELOG.md) |
| nimbus-jose-jwt | 10.11.1, auth (`pom.xml:103`), stub (`pom.xml:118`) | No Spring dependency | 10.11.1 | No change | No | [Maven Central](https://repo1.maven.org/maven2/com/nimbusds/nimbus-jose-jwt/maven-metadata.xml) |
| Caffeine | Boot-managed, animals-backend, reference-data, stub | Boot-managed | 3.3.1 | Moves from 3.2.4 to 3.3.1 with Boot 4.2 | No | [Boot 4.2.1 versions](https://github.com/spring-projects/spring-boot/blob/v4.2.1/platform/spring-boot-dependencies/build.gradle) |
| micrometer-registry-prometheus | Boot-managed, ins-backend (`pom.xml:169`) | Boot-managed | 1.18.1 | Moves from 1.15 to 1.18, and the Prometheus client from 1.3 to 1.10 | No | as above |
| mssql-jdbc | Boot-managed, tests only, dynamics-gateway (`pom.xml:168`) | Boot-managed | 13.6.3 | Moves from 12.10.2 to 13.6.3 | No | as above |
| BouncyCastle | 1.87, reference-data (`pom.xml:28`) | No Spring dependency | 1.87 | Keep the pin: it overrides an older copy | No | [Maven Central](https://repo1.maven.org/maven2/org/bouncycastle/bcprov-jdk18on/maven-metadata.xml) |
| JaCoCo | 0.8.16, all eight | Java 25 since 0.8.14 | 0.8.16 | No change | No | [releases](https://github.com/jacoco/jacoco/releases) |
| sonar-maven-plugin | 5.9.0.7382, six repos. auth and stub do not declare it | Not tied to Boot | 5.9.0.7382 | No change | No | [releases](https://github.com/SonarSource/sonar-scanner-maven/releases) |

**Libraries with no compatible release**

- For Boot 4.2: **Spring Cloud AWS** has no final release, only milestones.
- **spring-retry** has no release made for Spring Framework 7 and will not get one. In practice Spring Cloud Commons 5.0.4, itself a Spring Framework 7 library, still manages version 2.0.13 ([source](https://github.com/spring-cloud/spring-cloud-commons/blob/v5.0.4/spring-cloud-commons-dependencies/pom.xml)). Spring Cloud AWS 4.x also still depends on it.
- The **AWS SDK Netty client** has no release that officially supports Netty 4.2.

## 3. The libraries that need work

### Spring Cloud AWS and the AWS SDK's Netty client (dynamics-gateway, ins-backend)

**The Netty mismatch**

- SDK 2.61.10 is built on Netty 4.1.142. Boot 4.0, 4.1 and 4.2 all manage Netty 4.2.22.
- AWS says it "still needs to upgrade to 4.2" ([issue 7501, November 2026](https://github.com/aws/aws-sdk-java-v2/issues/7501)). The [upgrade pull request](https://github.com/aws/aws-sdk-java-v2/pull/6205) was last touched in April 2026.
- The known crash comes from passing in a Netty 4.2 event loop group. **We do not do that.** Both services let the SDK make its own: dynamics-gateway `AwsConfig.java:75-76`, ins-backend `AwsConfig.java:42`.
- An affected user reports that letting the SDK manage its own group avoids the failure ([issue 6757](https://github.com/aws/aws-sdk-java-v2/issues/6757), December 2026).
- Mixing Netty 4.1 and 4.2 jars does break requests ([issue 7501](https://github.com/aws/aws-sdk-java-v2/issues/7501)). All Netty modules must be on one version.
- Netty 4.2 also checks TLS hostnames by default and uses a new memory allocator ([Netty guide](https://netty.io/wiki/netty-4.2-migration-guide.html)). The proxy tests, `SqsThroughCdpProxyIT` and `AwsThroughCdpProxyIT`, are the ones to watch.
- Staying on Netty 4.1 is not a long-term way out. A commenter on issue 6757 cites Netty's notice that 4.1 ends on 1 July 2027 (the notice itself was not opened).

**Coming from Spring Cloud AWS 3.4 to 4.x**

- With both Jackson versions on the classpath, it converts messages with Jackson 3 ([SQS docs, "Jackson migration"](https://github.com/awspring/spring-cloud-aws/blob/v4.2.2/docs/src/main/asciidoc/sqs.adoc)).
- It now works out the message type from the listener's method signature. Both our listeners take a plain `String body` (dynamics-gateway `NotificationSqsListener.java:94-97`, ins-backend `NotificationSqsListener.java:31-34`), so the impact should be small. **Unconfirmed** until the tests run.
- There is no 3.x to 4.x migration guide. The project's own migration page covers 2.x to 3.x only.
- Keep the AWS SDK import above the Spring Cloud AWS one: 4.2.2 brings SDK 2.57.0 and 4.3.0-M2 brings 2.59.15, both older than ours.

### Azure Service Bus (dynamics-gateway)

- This gets **better** under Boot 4. Azure moved to Netty 4.2 and Reactor Netty 1.3 in azure-core-http-netty 1.17.0, which is what BOM 1.3.10 brings ([changelog](https://github.com/Azure/azure-sdk-for-java/blob/main/sdk/core/azure-core-http-netty/CHANGELOG.md)).
- Today dynamics-gateway pins Netty 4.1.142 (`pom.xml:35`) under an Azure library built for 4.2.19. That mismatch exists on `main` now.
- azure-core uses Jackson 2 (2.18.11). Boot 4 still manages Jackson 2, so the two sit side by side.

### springdoc (all eight)

3.2.1, the first version for Boot 4.2, moves to swagger-core 3 and Jackson 3 ([notes](https://github.com/springdoc/springdoc-openapi/releases/tag/v3.2.1)):

- `new ModelResolver(objectMapper.copy())` in address-book `OpenApiConfig.java:52-53` must change. It passes a Jackson 2 mapper. This is the one certain compile-level break found.
- `ModelConverters` is used in auth `ProblemResponses.java:27` and in the `OpenApiDateFormatTest` of animals-backend, plants-backend and ins-backend. Check each compiles.
- The `io.swagger.v3.oas.annotations` imports look unaffected, because the notes describe renamed artifacts, not packages. **Unconfirmed.**
- Getters that start with an acronym keep their capitals in the document (`ETag`, not `etag`). Compare the generated OpenAPI before and after.
- Boot 4.2 ignores `X-Forwarded-Prefix` by default. No service sets a forwarded-headers property, so this matters only if the platform sends that header.

### OpenFeign (reference-data, auth)

- The project calls itself feature-complete: bug fixes and small community features only. It recommends [Spring HTTP Service Clients](https://docs.spring.io/spring-framework/reference/integration/rest-clients.html#rest-http-service-client) instead ([README](https://github.com/spring-cloud/spring-cloud-openfeign)).
- It is still released with each Spring Cloud train, so **do not replace it as part of the Boot 4 move**.
- reference-data has two Feign clients (`MdmClient`, `TradeApiClient`), plus a custom client, error decoder, interceptor and metrics capability. That is a separate piece of work.
- **auth has no Feign client.** The only use is a logging setting, `FeignLoggingConfig.java`. Delete that file and the dependency.
- Spring Cloud checks the Boot version at startup. The 5.0 line accepts 4.0 and 4.1; 5.1 accepts only 4.2 ([source](https://github.com/spring-cloud/spring-cloud-commons/blob/v5.1.1/spring-cloud-commons/src/main/java/org/springframework/cloud/configuration/CompatibilityVerifierProperties.java)). So Boot and Spring Cloud must move together.

### spring-retry (animals-backend, plants-backend)

- Boot 4 removed its version management ([migration guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide)). Our poms give no version, so the build stops until one is added.
- Three classes use it: `CommitRetryingMongoTransactionManager` in both repos, and `TransientTransactionRetryInterceptor` in animals-backend.
- The replacement is built into [Spring Framework 7](https://docs.spring.io/spring-framework/reference/core/resilience.html), in `org.springframework.core.retry`. It is a rewrite, not a rename:
  - it counts retries after the first attempt, where spring-retry counts all attempts, so 3 attempts becomes 2 retries
  - its listener methods differ, and ours log attempt numbers
  - its docs name no public equivalent of `RetryOperationsInterceptor`, which our interceptor extends
- **Suggested:** pin 2.0.13 for the Boot move, then rewrite in a separate change. This code protects Mongo transactions, so do not mix the two.

### Lombok's `@Jacksonized` (animals-backend, plants-backend)

- `ActorRequest` and `SaveNotificationDto` in both repos use it. They are the request bodies for saving a notification.
- With no setting, Lombok writes **Jackson 2** annotations and a warning ([docs](https://projectlombok.org/features/experimental/Jacksonized)). Boot 4 reads JSON with Jackson 3, which has its own packages.
- Neither repo has a `lombok.config`. Add one with `lombok.jacksonized.jacksonVersion += 3`. Otherwise the code compiles but reading those requests is likely to fail at runtime.

### Logging (all eight)

- Boot 4.2 moves Logback to 1.6.8. Boot 4.0 and 4.1 stay on 1.5.38.
- Logback calls 1.6 a drop-in replacement for 1.5 ([README](https://github.com/qos-ch/logback)). It drops Janino conditionals, and we have none.
- Seven services extend the encoder in their own `EcsEventEncoder`; auth uses the library's directly. The encoder is compiled against Logback 1.2.13. Elastic makes no statement on 1.6, so this is **unconfirmed**. The existing `EcsEventEncoderTest` and `EcsLoggingIT` tests should settle it.

## 4. Pins to move or delete

| Pin | Where | Boot 4.2.1 manages | Do this |
|---|---|---|---|
| `tomcat.version` 10.1.63, and the `tomcat-embed-core` entry | All but auth | 11.0.30 | **Delete.** Boot 4 needs Servlet 6.1, which Tomcat 10.1 does not provide |
| `netty.version` 4.1.142.Final, and the `netty-bom` import | animals-backend, dynamics-gateway, ins-backend | 4.2.22.Final | **Delete** |
| `testcontainers.version` 2.0.5, and the BOM import | All eight (dynamics-gateway has the property only) | 2.0.5 | Delete. It was needed because Boot 3.5 manages 1.21.4 |
| `lombok.version` 1.18.48 | All but auth, which writes the version inline | 1.18.48 | Optional delete. The compiler plugin's processor path also reads `${lombok.version}`; it should then inherit Boot's value through the starter parent (not tested) |
| `maven-dependency-plugin.version` 3.9.0 or 3.11.0 | All but auth | 3.11.0 | Delete where possible |
| `maven-compiler-plugin` 3.16.0 | All eight | 3.16.0 | Optional delete |
| `spring-boot-starter-aop` | All eight | Removed | **Rename to `spring-boot-starter-aspectj`** |
| `spring-retry`, no version | animals-backend, plants-backend | Not managed | **Add 2.0.13, or remove** |
| `spring-cloud.version` 2025.0.3 | reference-data | Not managed | **Move to 2026.0.1** |
| `spring-cloud-starter-openfeign` 4.3.3 | auth | Not managed | **Delete** |
| `spring-cloud-aws.version` 3.4.2 | dynamics-gateway, ins-backend | Not managed | **Move to 4.x** (section 1) |
| `springdoc` 2.10.x | All eight | Not managed | **Move to 3.3.1** |
| `bouncycastle.version` 1.87 | reference-data | Not managed | Keep. No code imports it; Spring Cloud's starter brings it in |
| `amazon.awssdk.version`, `azure-sdk-bom.version` | animals-backend, dynamics-gateway, ins-backend | Not managed | Keep |

Managed versions: [build.gradle](https://github.com/spring-projects/spring-boot/blob/v4.2.1/platform/spring-boot-dependencies/build.gradle) and [gradle.properties](https://github.com/spring-projects/spring-boot/blob/v4.2.1/gradle.properties) at v4.2.1.

**The dependency-convergence rule.** Seven poms (all but auth) make the build fail when chosen libraries resolve to two versions. The lists name Jackson 2, the AWS SDK, Azure, Reactor Netty, Spring Cloud and others. Expect new clashes after the bump, and add `tools.jackson.*` so Jackson 3 is covered too.

## 5. Why Dependabot's pull requests went red

I read the logs of three: [dynamics-gateway 45](https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/45), [ins-backend 43](https://github.com/DEFRA/trade-imports-ins-backend/pull/43) and [reference-data 49](https://github.com/DEFRA/trade-imports-reference-data/pull/49). All three stopped on the same line:

```text
'dependencies.dependency.version' for org.springframework.boot:spring-boot-starter-aop:jar is missing
```

Maven could not read the pom, because that starter was renamed. **No code was compiled and no test ran, so those runs say nothing about how hard the rest is.**

## 6. Not confirmed

- Whether Spring Cloud AWS 4.2.2 runs on Boot 4.1 or 4.2.
- When Spring Cloud AWS 4.3.0 will be released.
- Whether the AWS SDK Netty client works through the CDP proxy on Netty 4.2.
- Whether logback-ecs-encoder 1.8.0 works on Logback 1.6.
- Whether spring-retry 2.0.13 behaves the same on Spring Framework 7.1. The evidence is only that Spring Cloud still ships it.
- Support end dates, which come from endoflife.date.
- Transitive versions. No dependency tree was run.
- The last part of both Boot wiki pages: the fetch tool cut them off.
