# Libraries that come with Spring Boot 4: what changes, and what changes silently

Researched 31 December 2026. Everything here comes from reading release notes, library source at the release tag, and our `main` clones. Nothing was compiled or run.

Clones read (`java-main/trade-imports-*`): address-book c796724, animals-backend 1ac5c6c, auth 96afd3c, dynamics-gateway 456eaeb, ins-backend da96526, plants-backend 37d36e6, reference-data 0e1e4ae, stub 8e9b46a. All are on Spring Boot 3.5.16 and Java 25.

Confidence labels:

- **source**: read in the library's code at the release tag
- **docs**: stated in official notes
- **inferred**: follows from source or docs, but not run
- **unconfirmed**: not established

## Summary

1. **The worst silent change is the Mongo database name.** Boot 4 stops reading `spring.data.mongodb.database`. Our seven Mongo services would connect to the right cluster and use a database called `test`. No compile error and no failed binding. (M1)
2. **Jackson 3 is the largest piece of work.** Packages, the mapper class, exceptions and several defaults change. Most of it fails to compile. The dangerous part is what still compiles: old Jackson 2 annotations and modules are ignored. (J2, J3)
3. **One stored field changes type.** `Species.totalGrossWeight` in animals-backend goes from a string to Decimal128. (M2)
4. **Two inputs become stricter.** A missing `boolean` or `long` in a record is now an error, not `false` or `0`. This hits auth sign-in and the gateway's event parsing. (J5)
5. **Error bodies lose `instance` on Boot 4.2**, but not on 4.0 or 4.1. (E1)
6. **Two loud blockers.** `spring.jackson.serialization.write-dates-as-timestamps` should stop animals and plants from starting (J1). The Tomcat 10.1 and Netty 4.1 pins must come out (P1, P2).
7. **Dates on the wire do not change** for the managed mapper: Boot 3.5 already wrote ISO strings. (J9)

## Which Boot 4

| Line | Free support ends | Framework | Jackson 3 / 2 | Data MongoDB | Mongo driver | Security | Tomcat | Netty | JUnit | Micrometer | Hibernate Validator |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 3.5.16 (ours) | 30 Jun 2026, already over | 6.2 | none / 2 | 4.5 | 5.5.2 | 6.5 | 10.1 (we pin 10.1.63) | 4.1 (three repos pin 4.1.142) | 5 | 1.15.12 | 8.0.3 |
| 4.0.11 | 31 Dec 2026, today | 7.0 | 3 / 2 | 5.0 | 5.6.5 | 7.0.10 | 11.0 | 4.2.22 | 6 | 1.16.10 | 9.0.3 |
| 4.1.4 | 31 Jul 2027 | 7.0.12 | 3.1.9 / 2.21.9 | 5.1 | 5.8.1 | 7.1.4 | 11.0.30 | 4.2.22 | 6.0.3 | 1.17.4 | 9.1.6 |
| 4.2.1 | 31 Dec 2027 | 7.1.1 | 3.1.9 / 2.21.9 | 5.2 | 5.13.0 | 7.2.1 | 11.0.30 | 4.2.22 | 6.1.3 | 1.18.1 | 9.1.6 |

Support dates: https://api.spring.io/projects/spring-boot/generations. Versions: `gradle.properties` and the BOM at each tag in https://github.com/spring-projects/spring-boot.

- All 4.x lines also bring Servlet 6.1, Jakarta Validation 3.1.1 and Testcontainers 2.0.5.
- 4.0 is not worth landing on: its free support ends today.
- Framework 7 needs Java 17 or later and recommends 25, which we run ([notes](https://github.com/spring-projects/spring-framework/wiki/Spring-Framework-7.0-Release-Notes)).

## MongoDB

| Id | Silent? | Old | New | Grep |
|---|---|---|---|---|
| M1 | **Silent** | `spring.data.mongodb.uri`, `.database`, `.host`, `.ssl.*` | `spring.mongodb.*` | `spring\.data\.mongodb` and yml `data:` then `mongodb:` |
| M2 | **Silent, stored data** | `BigDecimal` stored as a string | stored as Decimal128 | `BigDecimal\|BigInteger` |
| M3 | Silent, not exposed | `UUID` stored in legacy Java form | no default; must be chosen | `\bUUID\b` |
| M4 | Loud | `@PersistenceConstructor`, JMX support, `ListenableFuture`, `org.springframework.data.util.TypeInformation`, `org.springframework.data.mapping.PropertyPath` | `@PersistenceCreator`; removed; removed; both types now in `org.springframework.data.core` | `PersistenceConstructor\|PropertyPath\|TypeInformation` |
| M5 | Silent | `management.health.mongo`, `management.metrics.mongo.*` | `management.health.mongodb`, `management.metrics.mongodb.*` | `(health\|metrics):?\.?\s*mongo` |

### M1. The database falls back to `test` (source, checked at v4.0.11 and v4.2.1)

- Each service builds its own `MongoClient` from `@Value("${spring.data.mongodb.uri}")`, so it still connects. Example: address-book `configuration/MongoConfig.java:45`. The same line exists in animals-backend :53, auth :52, ins-backend :45, plants-backend :47, reference-data :52 and stub :52.
- Boot still builds the `MongoDatabaseFactory`, and takes the database name from `spring.mongodb.database`.
- When that is unset, Boot uses the database in its own default address, `mongodb://localhost/test`.
- Result: reads find nothing, writes land in `test`. If the database user has no rights to `test`, calls fail instead (unconfirmed).
- animals-backend's lock provider reads the old name directly (`MongoConfig.java:104`), so its locks would stay in the old database.
- Fix: rename the keys in `application.yml`, `application-integration-test.yml`, the `@Value` lines and the tests' `registry.add("spring.data.mongodb.uri", ...)` together.
- Add a test that asserts `mongoTemplate.getDb().getName()`.
- Our own keys under the old prefix (`connection-pool`, `read-preference`, `write-concern`) carry on working, but move them too.
- `spring.data.mongodb.auto-index-creation` keeps its name.
- Not affected: dynamics-gateway, which has no Mongo.

Sources: [migration guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide), [configuration changelog](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Configuration-Changelog), and in the v4.2.1 source `module/spring-boot-data-mongodb/.../MongoDatabaseFactoryConfiguration.java`, `module/spring-boot-mongodb/.../PropertiesMongoConnectionDetails.java`.

### M2. BigDecimal becomes Decimal128 (source)

- Exposed: one field, animals-backend `notification/Species.java:23` `totalGrossWeight`. No other main class in any repo uses `BigDecimal`.
- Old documents stay as strings, new ones are Decimal128. Data MongoDB 5 reads both.
- 4.5 also has a Decimal128 reader, so a rollback should read new documents (source, not run).
- Sorting or range queries over the mixed field would be wrong. We found no query on it.
- The Boot setting `spring.data.mongodb.representation.big-decimal` is **ignored** in animals, plants and ins-backend, because they define their own `MongoCustomConversions` (animals-backend `MongoConfig.java:80`, plants :74, ins :72).
- Set it in code: `MongoCustomConversions.create(c -> { c.registerConverters(...); c.bigDecimal(BigDecimalRepresentation.DECIMAL128); })`. `STRING` still exists but is deprecated.
- The official docs disagree about the default. The Data notes say DECIMAL128 and the Boot guide says there is none. The 5.2.1 source says "unspecified", passed to the driver, which writes Decimal128.

Sources: [Spring Data 2025.1 notes](https://github.com/spring-projects/spring-data-commons/wiki/Spring-Data-2025.1-Release-Notes), `MongoCustomConversions.java` and `MongoConverters.java` at spring-data-mongodb 5.2.1.

### M3. UUID

No stored class has a `UUID` field; ids are saved with `.toString()` (for example animals-backend `outbox/OutboxService.java:96`). If one is added, set `spring.mongodb.representation.uuid` or set it on our own client.

### Driver

- Lowest supported server is 4.2 in both driver 5.5.2 and 5.13.0 (source: `ServerDescription.java`). Local compose runs Mongo 7.0.50. The CDP server version is unconfirmed.
- Notes: https://www.mongodb.com/docs/drivers/java/sync/current/reference/upgrade/

## Jackson 3

Main sources: [Jackson 3 migration guide](https://github.com/FasterXML/jackson/blob/main/jackson3/MIGRATING_TO_JACKSON_3.md), [JSTEP-2, changed defaults](https://github.com/FasterXML/jackson-future-ideas/wiki/JSTEP-2), [Spring's Jackson 3 post](https://spring.io/blog/2025/10/07/introducing-jackson-3-support-in-spring), jackson-databind 3.1.4 source.

| Id | Silent? | Old | New | Grep |
|---|---|---|---|---|
| J1 | Loud, at startup (inferred) | `spring.jackson.serialization.write-dates-as-timestamps` | `spring.jackson.datatype.datetime.write-dates-as-timestamps`, or delete it | `write-dates-as-timestamps` |
| J2 | **Silent** | `com.fasterxml.jackson.databind.annotation.*` (`@JsonNaming`, `@JsonDeserialize`) | `tools.jackson.databind.annotation.*` | `com\.fasterxml\.jackson\.(databind\|core\|datatype)` |
| J3 | **Silent** | bean extends `com.fasterxml.jackson.databind.Module` | extends `tools.jackson.databind.JacksonModule` | `extends (Module\|SimpleModule)` |
| J4 | **Silent** | properties written in declared order | records keep their order; other classes go alphabetical | `writeValueAsString\|isEqualTo\("\{` |
| J5 | **Silent** | missing or null primitive becomes `0` or `false` | error | records with `^\s+(int\|long\|boolean\|double) \w+` |
| J6 | **Silent** | extra text after the JSON body is ignored | error | n/a: every JSON endpoint and `readValue` |
| J7 | **Silent** | `JsonProcessingException`, checked, an `IOException` | `JacksonException`, unchecked, a `RuntimeException` | `JsonProcessingException\|JsonMappingException\|JsonParseException\|catch \(IOException` |
| J8 | **Silent** | `JsonNode.asText()` and `asInt()` always return something | some cases now throw, and null text is `""` | `\.asText\(\|\.asInt\(\|\.asLong\(` |
| J9 | No change | ISO dates (Boot 3.5 already set this) | ISO dates | n/a |
| J10 | No change on managed mapper | Boot ignored unknown properties | Jackson ignores them by default | `new ObjectMapper\(` |
| J11 | Silent, not exposed | enums use `name()` | enums use `toString()` | `toString\(\)` inside enums |
| J12 | Loud | inject `ObjectMapper`, `Jackson2ObjectMapperBuilderCustomizer` | inject `JsonMapper`, `JsonMapperBuilderCustomizer` | `ObjectMapper\|Jackson2ObjectMapperBuilder` |
| J13 | Loud | `new ObjectMapper().registerModule(new JavaTimeModule())` | `JsonMapper.builder().build()`; mappers cannot be changed after building | `registerModule\|JavaTimeModule` |
| J14 | Loud | `JsonDeserializer`, `SerializerProvider`, `@JsonComponent` | `ValueDeserializer`, `SerializationContext`, `@JacksonComponent` | `JsonDeserializer\|JsonSerializer\|JsonComponent` |
| J15 | Loud (or deprecated) | `fields()`, `fieldNames()`, `elements()`, `TextNode` | `properties()`, `propertyNames()`, `values()`, `StringNode` | `\.fields\(\)\|fieldNames\(\)\|TextNode` |

Annotations in `com.fasterxml.jackson.annotation` (`@JsonProperty`, `@JsonInclude`, `@JsonFormat`, `@JsonIgnoreProperties`, `@JsonCreator`, `@JsonValue`) **keep their package and keep working**. A blanket find-and-replace of `com.fasterxml` would break them.

### J1. Date setting stops startup

- animals-backend `application.yml:31`, plants-backend `application.yml:31`.
- Boot 4 binds that map to Jackson 3's `SerializationFeature`, which no longer has the value. It moved to `DateTimeFeature`. So binding should fail (inferred from the property types).
- The default is already what we want, so delete the line. The plants `fail-on-empty-beans: false` line (:28) is still valid but is now the default.

### J2. Leftover annotations are ignored

- Jackson 2 is likely to stay on the classpath through other libraries, so the old import still compiles. swagger-core, which springdoc uses, is still on Jackson 2.22.3 ([pom](https://github.com/swagger-api/swagger-core/blob/master/pom.xml)). Our exact dependency tree is unconfirmed, as Maven was not run.

| Repo | File | Effect if missed |
|---|---|---|
| reference-data | `client/Token.java` | `access_token` not read, so the token is null |
| stub | `stubs/trade/Token.java:12` | token reply sent as `accessToken` |
| dynamics-gateway | `DlqMessage.java:18`, `NotificationQueueDepth.java:15`, `DlqListResponse.java:15` | dead-letter API changes from `message_group_id` to `messageGroupId` |
| animals-backend | `cdp/uploader/CdpScanResultForm.java:23` | custom reader skipped, so uploaded files are lost from scan results |
| animals-backend, plants-backend | `NotificationView.java:20`, `:18` | custom reading rule skipped |

Guard: a build rule that bans `com.fasterxml.jackson.databind` and `com.fasterxml.jackson.core` in `src/main`.

### J3. Strict dates turn lenient

`StrictLocalDateModule.java:27` in animals and plants is a Jackson 2 module. Boot 4 only collects `JacksonModule` beans. Left alone, a bad date that returns 400 today would be accepted.

### J4. Property order

- Source: `POJOPropertiesCollector.java`. Constructor properties come first in declared order, then the rest alphabetically.
- Records are unaffected. Lombok `@Data` classes with a no-argument constructor are reordered, such as animals-backend notification and outbox classes.
- JSON consumers should not care. Anything comparing whole strings or hashing the body would. We found string comparisons mostly on records: reference-data `CommoditiesControllerIT:224`, stub `FaultsIT:45,59,73,85`.
- To keep the old order: `spring.jackson.mapper.sort-properties-alphabetically: false`.

### J5. Missing primitives are refused (source)

| Repo | Field | Today | Boot 4 |
|---|---|---|---|
| auth | `BeginSignInRequest.forceReselection` (`boolean`) | missing means `false` | 400. `BeginSignInIT` has a case that leaves it out, near line 82 |
| dynamics-gateway | `notification/outbox/OutboxEvent.java:18` `aggregateVersion` (`long`) | missing means `0` | parse failure, so the event goes to the dead-letter queue |
| stub | `faults/FaultRequest` `expiresInSeconds` (`int`) | missing means `0`, then `@Min(1)` gives a validation 400 | still a 400, but an unreadable-body error, not a field error |

Fix per field with `Boolean` or `Long`, or everywhere with `spring.jackson.deserialization.fail-on-null-for-primitives: false`.

### J7. Exceptions become unchecked

- Leftover `catch (JsonProcessingException ...)` usually fails to compile, which helps.
- The trap is `catch (IOException ...)` around code that also does other IO. It compiles and no longer catches a parse failure.
- The reverse trap: an existing `catch (RuntimeException ...)` or `@ExceptionHandler(RuntimeException.class)` now catches parse failures.
- Sites: animals-backend `OutboxReplayService:48`, `OutboxPublishService:100`; dynamics-gateway `PimsPayloadMapper:25,50`, `NotificationSqsListener:137`, `DlqService:141`, `EventsSendController:41`, `EventEnvelope`; ins-backend `AddressLookupMapper:49,61`, `NotificationSqsListener:68`, `FederatedTokenConfig`; reference-data `ExternalCallFeignCapability:62`.
- In the two SQS listeners this decides whether a bad message is retried or refused. Test both.
- Bad request bodies still arrive as `HttpMessageNotReadableException`. No handler in main inspects a Jackson cause.

### J8. Reading values from JsonNode (source: `node/*.java`)

| Case | Jackson 2 | Jackson 3 |
|---|---|---|
| `asText()` on JSON null | `"null"` | `""` |
| `asText()` on an object or array | `""` | throws |
| `asInt()` on text that is not a number | `0` | throws |
| `asText()` or `asInt()` on a missing node | `""` or `0` | the same |

`asText` survives as a deprecated alias of `asString`, so these calls compile. Sites: dynamics-gateway `NotificationSqsListener:142`, `EventsSendController:32`, `EventEnvelope:26-27`; ins-backend `NotificationSqsListener:73`, `NotificationUpsertService:35,155,172`, `FederatedTokenConfig:141-146`; stub `ProductController:88`, `CountriesController:50`.

### Smaller Jackson defaults

- Final fields are no longer set directly, and collection getters are no longer used as setters. Check Lombok `@Value` classes that are read from JSON.
- Property names like `xCoordinate` are now derived differently (`FIX_FIELD_NAME_UPPER_CASE_PREFIX`). The only hits are records in ins-backend (`AddressLookupApiResponse:33-34`, `AddressLookupResponse:106-107`), so probably unaffected. Confirm with a test.
- Nesting deeper than 500 levels is refused (it was 1,000).
- Every Jackson module on the classpath is registered automatically (`spring.jackson.find-and-add-modules`).
- `HttpMessageConverter` beans are no longer picked up. Use `ServerHttpMessageConvertersCustomizer` or `ClientHttpMessageConvertersCustomizer`. We define none as beans.

### Two official ways to go slower

| Option | What it does | Catch |
|---|---|---|
| `spring.jackson.use-jackson2-defaults: true` | Jackson 3 with Jackson 2's defaults, which covers J4, J5 and J6 | Also turns off parameter-name detection, which Boot 3.5 had on, so it is not an exact match for constructor-bound classes that are not records (source: `MapperBuilder.java`, `JacksonAutoConfiguration.java`). Does not help J2, J3, J7 or J8 |
| `spring-boot-jackson2` module, with `spring.jackson2.*` and `spring.http.converters.preferred-json-mapper: jackson2` | Keeps the Jackson 2 `ObjectMapper` bean | Deprecated. Boot says it "will be removed in a future Spring Boot 4.x release" ([docs](https://docs.spring.io/spring-boot/reference/features/json.html)). Still present in 4.2.1 |

Suggestion: go straight to Jackson 3. Use `use-jackson2-defaults` only if the property-order or primitive changes cause trouble.

## Error responses

| Id | Silent? | Old | New | Grep |
|---|---|---|---|---|
| E1 | **Silent, Boot 4.2 only** | `ProblemDetail.instance` filled with the request path | left empty | `ProblemDetail\|\$\.instance` |
| E2 | **Silent** | default titles "Unprocessable Entity", "Payload Too Large" | "Unprocessable Content", "Content Too Large" | `UNPROCESSABLE_ENTITY\|PAYLOAD_TOO_LARGE` |
| E3 | **Silent, Boot 4.2 only** | a handled 5xx is not marked as an error on the request metric | recorded as `error` on `http.server.requests` | dashboards and alerts on that metric |
| E4 | Silent, Boot 4.2 only | sloppy `Accept` or `Content-Type` values tolerated | duplicate or valueless parameters are refused | n/a |

- **E1** (source): Framework 7.0.12 still sets it. 7.1.1 does not. Every service that returns `ProblemDetail` is affected: animals, plants, reference-data, dynamics-gateway, ins, auth and stub. address-book writes its own body, so it is not.
- auth's `CompleteSignInIT:168` asserts `$.instance` and should fail. To keep the field, call `setInstance`, or register an `ErrorResponse.Interceptor`. Whether any frontend reads `instance` is unconfirmed.
- **E2** (source): auth uses `UNPROCESSABLE_ENTITY` in `SignInRefusal:11-13` but sets its own titles, so its body does not change. The old constants still compile, deprecated.

Sources: [Framework 7.0 notes](https://github.com/spring-projects/spring-framework/wiki/Spring-Framework-7.0-Release-Notes), [7.1 notes](https://github.com/spring-projects/spring-framework/wiki/Spring-Framework-7.1-Release-Notes), `HttpEntityMethodProcessor.java`, `RequestResponseBodyMethodProcessor.java`, `HttpStatus.java`.

## Spring Framework 7

| Id | Silent? | Old | New | Grep | Us |
|---|---|---|---|---|---|
| F1 | Loud | `HttpHeaders` is a map: `containsKey`, `entrySet`, `keySet` | `containsHeader`, `headerSet`, `headerNames`; `asMultiValueMap()` as a stop-gap | `getHeaders\(\)\.(containsKey\|entrySet\|keySet)` | No map-style use found. reference-data `MdmService:120` uses `get`: check it compiles |
| F2 | Warning | `RestTemplate` | `RestClient`. Deprecated in 7.1, removal planned for 8.0. Boot 4.2 deprecates `RestTemplateBuilder` and `TestRestTemplate` | `RestTemplate` | ins-backend `RestClientConfig:83-95`, auth `RestClientConfig:103-115`, 22 test imports |
| F3 | Loud | `HttpComponentsClientHttpRequestFactory#setConnectTimeout` | set on the connection manager | `setConnectTimeout` | No uses in main |
| F4 | Loud | suffix matching, trailing-slash matching, `favorPathExtension` | removed; `PathPatternParser` only | `setUseTrailingSlashMatch\|suffixPattern\|favorPathExtension\|AntPathMatcher` | None. stub uses `PathPatternParser` already |
| F5 | Warning | `org.springframework.lang.Nullable` | `org.jspecify.annotations.Nullable` (JSpecify) | `org\.springframework\.lang` | 5 files: address-book 4, auth `IdmProperties` |
| F6 | Loud | `ListenableFuture`, OkHttp3 client, `javax.annotation`, `javax.inject`, Undertow | removed | `ListenableFuture\|javax\.(annotation\|inject)` | None found |
| F7 | Silent | a zero, negative or sub-millisecond timeout | handled differently in 7.1 | `Duration\.ZERO\|imeout` | Check configured values |

JSpecify is an annotation change only. It does not alter runtime behaviour, except that optional parameters on custom actuator endpoints must use the JSpecify annotation ([Boot guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide)).

### R1. Retry: spring-retry against Framework's own

- spring-retry is no longer maintained ([repo](https://github.com/spring-projects/spring-retry)). Its last release is 2.0.13.
- Boot 4 does not manage its version, so **animals-backend and plants-backend fail to build** until a version is given or it is replaced.
- Grep: `org\.springframework\.retry`.

| | spring-retry | Framework 7 `org.springframework.core.retry` |
|---|---|---|
| Count | `maxAttempts` includes the first try | `maxRetries` **excludes** it, so use attempts minus one |
| Default | 3 attempts | 3 retries, so 4 tries |
| When it gives up | rethrows the original exception | `execute` throws a checked `RetryException` wrapping it; `invoke` rethrows a runtime original |
| Timeout | checked between tries | stops early if the next wait would pass the limit |
| Annotation | `@Retryable`, `@EnableRetry` | `org.springframework.resilience.annotation.Retryable`, `@EnableResilientMethods` |

- We use no `@Retryable`. The uses are `CommitRetryingMongoTransactionManager` (animals, plants) and `TransientTransactionRetryInterceptor` (animals), which extends a spring-retry class with no direct Framework equivalent and needs a rewrite.
- The silent risk is the wrapped exception. If a wrapped error leaves the commit step, Mongo error translation stops recognising it. Use `invoke`, or unwrap.
- Lowest-risk first step: pin 2.0.13 and move later. Whether 2.0.13 runs correctly on Framework 7 is unconfirmed.

Source: [resilience docs](https://docs.spring.io/spring-framework/reference/core/resilience.html), `RetryTemplate.java` at v7.1.1.

## Spring Security 7

- Only ins-backend uses it, for a client-credentials token (`addresslookup/FederatedTokenConfig.java`). auth uses only the Nimbus library.
- Nothing removed in 7.x matches our code. Removed items: password grant, `and()`, `authorizeRequests`, `MvcRequestMatcher`, `AntPathRequestMatcher`, `AuthorizationManager#check`.
- Grep: `authorizeRequests\|\.and\(\)\|MvcRequestMatcher\|AntPathRequestMatcher`.
- `FederatedTokenConfig:101` adds `FormHttpMessageConverter`. In Framework 7.1 that class handles URL-encoded forms only, which is all a token call needs.
- `FederatedTokenConfig:137` makes its own `new ObjectMapper()`, so it moves to `JsonMapper` and is subject to J8.

Source: https://docs.spring.io/spring-security/reference/migration/

## Platform libraries

| Id | Silent? | Change | Grep | Us |
|---|---|---|---|---|
| P1 | Loud | Tomcat 11 and Servlet 6.1 required | `tomcat\.version\|tomcat-embed` | All but auth pin Tomcat 10.1.63. Remove the pins |
| P2 | Loud | Netty 4.2 required | `netty\.version\|netty-bom` | animals, dynamics-gateway and ins pin 4.1.142. Remove the pins |
| P3 | **Silent** | Tomcat: at most 1,000 request parameters (was 10,000). Bad parameters now raise an error. Quoted cookie values keep their quotes | `max-parameter\|getCookies` | No large forms found. Low risk |
| P4 | **Silent** | Netty: TLS clients check the host name by default, and memory allocation changes | n/a | Reached through the AWS and Azure clients. A mismatched certificate would now fail |
| P5 | Loud | JUnit 6 needs Surefire and Failsafe 3.0.0 or later | `maven-surefire\|maven-failsafe` | Check each pom |
| P6 | Loud, tests | JUnit 6 reads `@CsvSource` more strictly: text after a closing quote fails | `@CsvSource` | 14 imports |
| P7 | None found | Hibernate Validator 9 removes its own `@Email`, `@NotBlank`, `@NotEmpty` in favour of the Jakarta ones | `org\.hibernate\.validator\.constraints` | The guide lists no change to messages |
| P8 | **Silent** | Micrometer 1.16 to 1.18 migration guides cover only the Prometheus and Atlas registries | `io\.micrometer\.core\.instrument\.step` | Our custom `EmfMeterRegistry` extends an internal-style step registry. Compile it early |
| P9 | **Silent**, Boot 4.2 | Long-running timers are off by default | `http\.server\.requests\.active` | `EmfMeterRegistryIT` names `http.server.requests.active` in animals :82, plants :82, reference-data :99, ins :110. Restore with `management.metrics.observations.include-active-long-task-timer` |
| P10 | **Silent** | Liveness and readiness probes are on by default, so the health body gains groups | `/health` | `HealthCheckConfigIT` in each repo |

Undoing P4: `-Dio.netty.allocator.type=pooled` and `-Dio.netty.handler.ssl.defaultEndpointVerificationAlgorithm=NONE`. The second turns off a security check, so use it only to diagnose.

Sources: [Tomcat 11](https://tomcat.apache.org/migration-11.0.html), [Netty 4.2](https://github.com/netty/netty/wiki/Netty-4.2-Migration-Guide), [JUnit 6](https://docs.junit.org/6.0.0/release-notes/), [Hibernate Validator](https://hibernate.org/validator/documentation/migration-guide/), [Micrometer wiki](https://github.com/micrometer-metrics/micrometer/wiki), [Boot 4.2 notes](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.2-Release-Notes).

## Silent changes by repo

| Repo | Ids to prove with a test |
|---|---|
| animals-backend | M1, M2, J2, J3, J4, J7, E1, R1, P9 |
| plants-backend | M1, J2, J3, J4, E1, R1, P9 |
| ins-backend | M1, J7, J8, E1, P9 |
| auth | M1, J5, E1 |
| dynamics-gateway | J2, J5, J7, J8, E1 |
| reference-data | M1, J2, J7, E1, P9 |
| stub | M1, J2, J5, J8, E1 |
| address-book | M1; its Jackson customiser needs J12 |

## Checks to write before the bump

Write these on 3.5 while they are green, then upgrade. They turn silent changes into red tests.

1. The connected database name is the configured one. (M1)
2. The raw Mongo type of `totalGrossWeight`, and reading an old string document. (M2)
3. Exact field names of the dead-letter API and both `Token` classes. (J2)
4. A bad date still returns 400. (J3)
5. Requests and events with an omitted primitive. (J5)
6. A malformed SQS message takes the same route as today. (J7)
7. One full error body per service, `instance` included. (E1)

## Unconfirmed

- Whether the services start on Boot 4. Nothing was run.
- J1's startup failure, which is inferred from the property types.
- Which libraries keep Jackson 2 on the classpath after the bump. Needs `mvn dependency:tree`.
- Whether spring-retry 2.0.13 works on Framework 7.
- Whether the AWS and Azure SDK versions we use support Netty 4.2.
- The MongoDB server version on CDP, and whether its users can reach a database called `test`.
- Whether any frontend reads `instance`, or depends on property order.
- Framework's notes say Jackson 2 detection is disabled in 7.1. The 7.1.1 source (`DefaultHttpMessageConverters.java`) still falls back to Jackson 2 when Jackson 3 is absent. Do not rely on either.
- MongoDB driver security advisories fixed after 5.13.0 (the version in Boot 4.2.1), including CVE-2026-141347. It concerns the POJO codec, which we do not appear to use. See the [driver releases](https://github.com/mongodb/mongo-java-driver/releases).
