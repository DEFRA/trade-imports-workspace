# Spring Boot 4: research from primary sources (EUDPA-852)

Checked on 31 December 2026. Nothing was built or run: findings about our code come from reading it against the Boot source.

**Sources, and the short names used below**

| Short name | Source |
|---|---|
| MG | [4.0 Migration Guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide) |
| RN4.0 | [4.0 Release Notes](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Release-Notes) |
| RN4.1 | [4.1 Release Notes](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.1-Release-Notes) |
| RN4.2 | [4.2 Release Notes](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.2-Release-Notes) |
| CC4.0, CC4.1, CC4.2 | Configuration changelogs: [4.0](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Configuration-Changelog), [4.1](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.1-Configuration-Changelog), [4.2](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.2-Configuration-Changelog) |
| SRC | Boot source at tags [v4.0.11](https://github.com/spring-projects/spring-boot/tree/v4.0.11), [v4.1.4](https://github.com/spring-projects/spring-boot/tree/v4.1.4), [v4.2.1](https://github.com/spring-projects/spring-boot/tree/v4.2.1) |

The wiki was read verbatim from a git clone (last commit 21 December 2026), not from a summary. Repo paths drop the `trade-imports-` prefix.

## 1. Versions and support

| Line | Latest | Released | Open source support ends | Commercial support ends |
|---|---|---|---|---|
| 3.5 (ours) | 3.5.16 | 25 June 2026 | **30 June 2026: already over** | 30 June 2032 |
| 4.0 | 4.0.11 | 18 Dec 2026 | **31 December 2026: today** | 31 Dec 2027 |
| 4.1 | 4.1.4 | 18 Dec 2026 | 31 July 2027 | 31 July 2028 |
| 4.2 | 4.2.1 | 18 Dec 2026 | 31 December 2027 | 31 Dec 2028 |

- Versions: [GitHub releases](https://github.com/spring-projects/spring-boot/releases).
- Dates: [Spring's own API](https://api.spring.io/projects/spring-boot/generations), and [endoflife.date](https://endoflife.date/api/spring-boot.json) agrees.
- 4.3 has had only a milestone (4.3.0-M1). 4.1.5 and 4.2.2 are due 21 January 2027 ([milestones](https://github.com/spring-projects/spring-boot/milestones)).
- We have had no free security fixes for Spring Boot itself for six months.

### What each line brings

From `gradle.properties` and `platform/spring-boot-dependencies/build.gradle` at each tag (SRC).

| Library | 4.0.11 | 4.1.4 | 4.2.1 |
|---|---|---|---|
| Spring Framework | 7.0.12 | 7.0.12 | 7.1.1 |
| Spring Security | 7.0.10 | 7.1.4 | 7.2.1 |
| Spring Data BOM | 2025.1.10 | 2026.0.4 | 2026.1.1 |
| Tomcat | 11.0.30 | 11.0.30 | 11.0.30 |
| Jackson 3 / Jackson 2 | 3.1.9 / 2.21.9 | 3.1.9 / 2.21.9 | 3.1.9 / 2.21.9 |
| MongoDB driver | 5.6.5 | 5.8.1 | 5.13.0 |
| Netty | 4.2.22 | 4.2.22 | 4.2.22 |
| JUnit | 6.0.3 | 6.0.3 | 6.1.3 |
| Mockito | 5.20.0 | 5.23.0 | 5.24.0 |
| Testcontainers | 2.0.5 | 2.0.5 | 2.0.5 |
| Logback | 1.5.38 | 1.5.38 | 1.6.8 |
| Micrometer | 1.16.10 | 1.17.4 | 1.18.1 |

Java: 17 is the minimum. 4.2 supports up to Java 27 ([system requirements](https://github.com/spring-projects/spring-boot/blob/v4.2.1/documentation/spring-boot-docs/src/docs/antora/modules/ROOT/pages/system-requirements.adoc)); 4.0 supports up to 25 (endoflife.date). Our Java 25 is fine on every line, and Maven needs 3.6.3 or later.

## 2. Which line to target

**Recommendation: go from 3.5.16 straight to 4.1.4 in all eight services, then make the small step to 4.2 once Spring Cloud AWS 4.3.0 is a full release.**

The add-on libraries decide this, not Boot itself.

| Library | Used by | For Boot 4.1 | For Boot 4.2 |
|---|---|---|---|
| Spring Cloud AWS (SQS) | dynamics-gateway, ins-backend | 4.2.2, built on Boot 4.0.7; its table says "4.0.x" | **4.3.x only, and it is still a milestone: 4.3.0-M2, 20 Dec 2026** |
| Spring Cloud OpenFeign | reference-data, auth | train 2025.1.6 | train 2026.0.1 (OpenFeign 5.1.1) |
| springdoc | all eight | 3.2.0 was built on Boot 4.1.2 | 3.3.1 is built on Boot 4.2.0 |

Sources: [Spring Cloud AWS README](https://github.com/awspring/spring-cloud-aws/blob/main/README.md) and [releases](https://github.com/awspring/spring-cloud-aws/releases); [Spring Cloud support API](https://api.spring.io/projects/spring-cloud/generations); [springdoc releases](https://github.com/springdoc/springdoc-openapi/releases), with the Boot parent version read from each tag's `pom.xml`.

- **Do not stop at 4.0.** Its free support ends today.
- **Skipping 4.0 is allowed.** The [upgrade docs](https://docs.spring.io/spring-boot/upgrading.html) say that if you are more than one release behind, you should also review the notes of the releases you jumped. The 4.0 guide holds nearly all the work.
- **4.1 to 4.2 looks small for us.** See the 4.2 rows in section 3.
- **The cost of 4.1:** it needs the 4.2 step before 31 July 2027.
- **The alternative:** six services go to 4.2.1 now, and the two SQS services wait or go to 4.1. That gives five more months of support but splits the fleet across two lines.

Unconfirmed:
- Spring Cloud AWS 4.2.2 on Boot 4.1. Its own table lists only Boot 4.0.x, although the Spring Cloud train it builds on supports 4.0 and 4.1. Prove it in one SQS service first.
- Spring Cloud AWS 4.2.2 on Boot 4.2. No published statement that it fails; it is just not listed as supported.
- The date of Spring Cloud AWS 4.3.0. No due date found.

## 3. Breaking changes

"Hit" means the pattern was found in our code. Patterns are for `grep -rnE`.

### 3a. Stops the build

| Id | Old | New | Grep pattern | Hit |
|---|---|---|---|---|
| B01 | `spring-boot-starter-aop` | `spring-boot-starter-aspectj`, or remove it if unused (MG). There is no alias: Maven Central has only 4.0.0-M1 and M2 ([metadata](https://repo1.maven.org/maven2/org/springframework/boot/spring-boot-starter-aop/maven-metadata.xml)) | `spring-boot-starter-aop` in `pom.xml` | All 8 |
| B02 | `spring-retry` with no version | Give it a version, or move to Framework's `org.springframework.core.retry` (MG) | `spring-retry\|org\.springframework\.retry` | animals-backend, plants-backend |
| B03 | `<tomcat.version>10.1.63` | Remove the pin. Boot 4 needs Servlet 6.1, which is Tomcat 11 (MG, SRC) | `<tomcat\.version>` | 7 (not auth) |
| B04 | `<netty.version>4.1.142.Final` | Remove the pin. Boot 4 manages 4.2.22 (SRC). Whether 4.1 would still work is unconfirmed | `<netty\.version>` | animals-backend, dynamics-gateway, ins-backend |
| B05 | One big autoconfigure jar | One module and starter per technology (MG). Add starters where we relied on a bare library | see section 4 | All 8 |
| B06 | Classes in old packages | Moved. Full list in section 3b | see section 3b | All 8 |
| B07 | REST Assured version managed | Give it a version (MG) | `rest-assured` | None |
| B08 | Undertow, Spock (back in 4.1), Pulsar Reactive, Session Hazelcast and MongoDB | Removed (MG, RN4.1) | `undertow\|spock\|pulsar\|spring-session` | None |
| B09 | `<loaderImplementation>CLASSIC`, executable jar scripts | Removed (MG) | `loaderImplementation\|<executable>` | None |
| B10 | `layertools` jar mode | `tools` jar mode; removed in 4.1 (RN4.1) | `layertools` | None |

**B01 is why Dependabot's pull requests went red.** The logs of [stub #45](https://github.com/DEFRA/trade-imports-stub/pull/45) and [animals-backend #155](https://github.com/DEFRA/trade-imports-animals-backend/pull/155) both show `'dependencies.dependency.version' for org.springframework.boot:spring-boot-starter-aop:jar is missing`. Maven stopped before compiling anything, so those runs say nothing about the problems below. I did not read the other repos' logs.

### 3b. Moved classes

Every `org.springframework.boot` import in the eight repos was checked against the v4.2.1 source tree. These moved; the other 25 are unchanged, including `SpringBootTest`, `TestConfiguration`, `LocalServerPort`, `ApplicationContextRunner`, `ConditionalOnProperty`, `ConfigurationProperties` and `FilterRegistrationBean`.

| Id | Old (`org.springframework.boot.` +) | New (`org.springframework.boot.` +) | Where |
|---|---|---|---|
| P01 | `actuate.health.{Health,HealthIndicator,AbstractHealthIndicator}` | `health.contributor.*` | 6 (not auth, stub) |
| P02 | `actuate.metrics.MetricsEndpoint` | `micrometer.metrics.actuate.endpoint.MetricsEndpoint` | dynamics-gateway |
| P03 | `test.autoconfigure.web.servlet.{WebMvcTest,AutoConfigureMockMvc}` | `webmvc.test.autoconfigure.*` | All 8 |
| P04 | `test.web.client.TestRestTemplate` | `resttestclient.TestRestTemplate` | All 8 |
| P05 | `web.client.RestTemplateBuilder` | `restclient.RestTemplateBuilder` | auth, ins-backend |
| P06 | `web.embedded.tomcat.TomcatServletWebServerFactory` | `tomcat.servlet.TomcatServletWebServerFactory` | stub |
| P07 | `autoconfigure.mongo.MongoAutoConfiguration` | `mongodb.autoconfigure.MongoAutoConfiguration` | address-book (test) |
| P08 | `autoconfigure.data.mongo.MongoDataAutoConfiguration` | `data.mongodb.autoconfigure.DataMongoAutoConfiguration` | address-book (test) |
| P09 | `autoconfigure.data.mongo.MongoRepositoriesAutoConfiguration` | `data.mongodb.autoconfigure.DataMongoRepositoriesAutoConfiguration` | address-book (test) |
| P10 | `autoconfigure.validation.ValidationAutoConfiguration` | `validation.autoconfigure.ValidationAutoConfiguration` | address-book, animals-backend |
| P11 | `autoconfigure.security.oauth2.client.OAuth2ClientAutoConfiguration` | `security.oauth2.client.autoconfigure.OAuth2ClientAutoConfiguration` | ins-backend |
| P12 | `autoconfigure.jackson.Jackson2ObjectMapperBuilderCustomizer` | `jackson.autoconfigure.JsonMapperBuilderCustomizer` (Jackson 3), or `jackson2.autoconfigure.Jackson2ObjectMapperBuilderCustomizer` (stop-gap) | address-book |
| P13 | `autoconfigure.domain.EntityScan` | `persistence.autoconfigure.EntityScan` | None |
| P14 | `env.EnvironmentPostProcessor` | `EnvironmentPostProcessor`; the old one is gone in 4.2 (RN4.2, SRC) | None |
| P15 | `BootstrapRegistry` | `bootstrap.BootstrapRegistry` | None |

One pattern for the whole table:

```
import (static )?org\.springframework\.boot\.(actuate\.(health|metrics)|test\.autoconfigure\.|test\.web\.client\.|web\.(client|embedded)\.|env\.|autoconfigure\.(mongo|data|jackson|security|validation|domain)\.)
```

### 3c. Compiles, then changes behaviour

These matter most, because the compiler will not find them.

| Id | Old | New | Grep pattern | Hit |
|---|---|---|---|---|
| C01 | `spring.data.mongodb.{uri,database,host,ssl.*,...}` | `spring.mongodb.*` (MG). **See the warning below** | `spring\.data\.mongodb\.\|^\s+mongodb:` | 7 (not dynamics-gateway) |
| C02 | `management.health.mongo.enabled` | `management.health.mongodb.enabled` (MG, CC4.0) | `^\s+mongo:` in yml | 7, main and test yml |
| C03 | `spring.jackson.serialization.write-dates-as-timestamps` | `spring.jackson.datatype.datetime.write-dates-as-timestamps` | `write-dates-as-timestamps` | animals-backend `application.yml:31`, plants-backend `application.yml:31` |
| C04 | Spring Data Mongo stored `BigDecimal` as a string by default | No default. Choose one explicitly (MG) | `BigDecimal\|BigInteger\|new MongoCustomConversions` | animals-backend `Species.java:23` |
| C05 | Mongo `UUID` format had a default | Set `spring.mongodb.representation.uuid` (MG) | `UUID` in document classes | None seen in main code: `UUID` is only used for message ids |
| C06 | Jackson 2 is the default JSON library | Jackson 3, `tools.jackson.*`. Annotations stay in `com.fasterxml.jackson.annotation` (MG) | `com\.fasterxml\.jackson\.(core\|databind\|datatype\|dataformat)` | All 8, about 156 files |
| C07 | Defining an `ObjectMapper` bean replaced Boot's | Define a `JsonMapper` bean (MG) | `@Bean` near `ObjectMapper` | No `ObjectMapper` bean method found in main code |
| C08 | Liveness and readiness groups off by default | On by default; turn off with `management.endpoint.health.probes.enabled` (MG) | `probes` | All 8 gain them. Harmless |
| C09 | Optional Maven dependencies packed in the jar | Left out unless `<includeOptional>true` (MG) | `<optional>true` | All 8: Lombok and DevTools only, so harmless |
| C10 | `HttpMessageConverter` beans picked up | No longer; use `ServerHttpMessageConvertersCustomizer` or the client one (MG) | `HttpMessageConverter` | No bean found. ins-backend `FederatedTokenConfig.java:101` sets its own list |
| C11 | `spring.jackson.{read,write,parser,generator}` | `spring.jackson.json.read` and `.write` (MG) | `jackson:` in yml | None |
| C12 | `spring.http.client.*` | `spring.http.clients.*` (CC4.0) | `http:\s*$` under `spring` | None |
| C13 | `management.tracing.enabled` | `management.tracing.export.enabled` (RN4.0) | `tracing:` | None. Our `cdp.tracing` is our own key |
| C14 | `management.endpoint.<id>.enabled` | `management.endpoint.<id>.access` (CC4.0) | `management\.endpoint\..*enabled` | None |
| C15 | DevTools live reload on | Off by default, then deprecated in 4.1 (MG, CC4.1) | `livereload` | animals-backend, reference-data, stub: already off, so delete the lines |
| C16 | Logback console charset | UTF-8 or the console's own (MG) | none | All 8. Low risk |

#### C01: the services would quietly use a database called `test`

What the code does today:
- `application.yml` sets the database name under `spring.data.mongodb.database`, for example animals-backend `application.yml:14`.
- The default `MONGO_URI` has no database name in it (`application.yml:13`).
- Our `MongoConfig` builds its own `MongoClient` from the old keys with `@Value`, so the connection still works.

What Boot 4 does ([MongoDatabaseFactoryConfiguration](https://github.com/spring-projects/spring-boot/blob/v4.2.1/module/spring-boot-data-mongodb/src/main/java/org/springframework/boot/data/mongodb/autoconfigure/MongoDatabaseFactoryConfiguration.java), [MongoProperties](https://github.com/spring-projects/spring-boot/blob/v4.2.1/module/spring-boot-mongodb/src/main/java/org/springframework/boot/mongodb/autoconfigure/MongoProperties.java)):
- It reads the database name from `spring.mongodb.database`.
- If that is missing it falls back to `mongodb://localhost/test`, so the name becomes `test`.

The result is the right server and the wrong database, with no error. In a deployed service, existing data would look as if it had vanished. In animals-backend the ShedLock lock would still use the correct database, because it reads the old key directly.

**Fix:** set `spring.mongodb.database` and `spring.mongodb.uri`, and update every `@Value` and test `registry.add(...)` that reads the old names. Our own keys (`read-preference`, `write-concern`, `connection-pool.*`) are not Boot's, so they can stay or move. `auto-index-creation` stays under `spring.data.mongodb` (MG).

**Guard:** add a test that asserts the database name `MongoTemplate` uses.

This comes from reading the source. It has not been run.

#### C02: `/health` would start failing when Mongo is down

All seven Mongo services turn off the Mongo health check with the old key. Boot 4 ignores that key and the check defaults to on ([source](https://github.com/spring-projects/spring-boot/blob/v4.2.1/module/spring-boot-mongodb/src/main/java/org/springframework/boot/mongodb/autoconfigure/health/MongoHealthContributorAutoConfiguration.java)). The containers' `HEALTHCHECK` calls `/health`, so a Mongo blip could mark containers unhealthy.

#### C03: two services should fail to start

Boot 4 binds `spring.jackson.serialization` to Jackson 3's `SerializationFeature`. That no longer has `WRITE_DATES_AS_TIMESTAMPS`: it moved to `DateTimeFeature`, where it defaults to false ([SerializationFeature](https://github.com/FasterXML/jackson-databind/blob/jackson-databind-3.1.9/src/main/java/tools/jackson/databind/SerializationFeature.java), [DateTimeFeature](https://github.com/FasterXML/jackson-databind/blob/jackson-databind-3.1.9/src/main/java/tools/jackson/databind/cfg/DateTimeFeature.java)). I expect a binding error at startup; not run. Either move the line or delete it, since false is now the default.

#### C04: animal weights need an explicit choice

Spring Data MongoDB 4.5 defaulted to `STRING`; 5.1 defaults to `UNSPECIFIED` ([5.1.1 source](https://github.com/spring-projects/spring-data-mongodb/blob/5.1.1/spring-data-mongodb/src/main/java/org/springframework/data/mongodb/core/convert/MongoCustomConversions.java)). `Species.totalGrossWeight` is a `BigDecimal`.

The Boot property for this will not help: animals-backend defines its own `MongoCustomConversions` bean (`MongoConfig.java:81`), which replaces Boot's. Set the representation there with `MongoCustomConversions.create(...)`. `STRING` keeps today's stored format, though it is deprecated in 5.0. What happens if we set nothing is unconfirmed.

#### C06: Jackson has a stop-gap

- `spring-boot-jackson2` keeps Jackson 2 working. It is deprecated and "will be removed in a future release" (MG). It is still present in 4.2.1 (SRC).
- `spring.jackson.use-jackson2-defaults=true` runs Jackson 3 with settings close to the old ones (MG).
- Spring's own Jackson 2 classes, such as `Jackson2ObjectMapperBuilder`, still exist in Framework 7.1.1 but are marked for removal ([source](https://github.com/spring-projects/spring-framework/blob/v7.1.1/spring-web/src/main/java/org/springframework/http/converter/json/Jackson2ObjectMapperBuilder.java)). Two address-book tests use it.
- Without the stop-gap, code that injects a `com.fasterxml` `ObjectMapper` will not find a bean from Boot.

Files importing Jackson 2 `core`, `databind` or `datatype`:

| animals-backend | dynamics-gateway | ins-backend | address-book | plants-backend | reference-data | stub | auth |
|---|---|---|---|---|---|---|---|
| 34 | 31 | 22 | 21 | 16 | 13 | 13 | 6 |

### 3d. Tests

| Id | Old | New | Grep pattern | Hit |
|---|---|---|---|---|
| T01 | `@MockBean`, `@SpyBean` | `@MockitoBean`, `@MockitoSpyBean`, not allowed in `@Configuration` classes (MG) | `@MockBean\|@SpyBean` | **None: already moved** |
| T02 | `@SpringBootTest` supplied `TestRestTemplate` | Add `@AutoConfigureTestRestTemplate`, plus the `spring-boot-resttestclient` and `spring-boot-restclient` dependencies (MG) | `TestRestTemplate` | All 8, 22 files |
| T03 | `@SpringBootTest` supplied MockMvc | Add `@AutoConfigureMockMvc` (MG) | `MockMvc` | Annotation present in all 8; check each class |
| T04 | `@SpringBootTest` supplied a web client bean | Add `@AutoConfigureWebTestClient`, from `spring-boot-webtestclient` (SRC; MG says "WebClient") | `@Autowired.*WebTestClient` | None. animals-backend builds its own with `bindToServer()` |
| T05 | `spring-boot-starter-test` covered everything | One `-test` starter per technology, for example `spring-boot-starter-webmvc-test` (MG) | `spring-boot-starter-test` | All 8 |
| T06 | Boot started `@Mock` and `@Captor` fields | Use `MockitoExtension` (MG) | `@Mock\|@Captor` | None at risk: every file with them already sets Mockito up |
| T07 | `@AutoConfigureMockMvc(webClientEnabled=…)` | `htmlUnit = @HtmlUnit(…)` (MG) | `webClientEnabled\|webDriverEnabled` | None |
| T08 | `@WithMockUser` via `spring-security-test` | Needs `spring-boot-starter-security-test` (MG) | `@WithMockUser` | None |
| T09 | JUnit 5 | JUnit 6 (SRC) | JUnit 4 or removed JUnit 5 APIs | Not researched here |

`spring-boot-starter-webmvc-test` already brings in `spring-boot-resttestclient`, but `spring-boot-restclient` is only optional there, so it needs adding (SRC: `build.gradle` of each).

### 3e. Deprecated: works now, goes later

| Id | Old | New | Grep pattern | Hit |
|---|---|---|---|---|
| D01 | `spring-boot-starter-web` | `spring-boot-starter-webmvc` (MG). The old one still works in 4.2.1 | `spring-boot-starter-web<` | All 8 |
| D02 | `spring-boot-starter-oauth2-*`, `-web-services` | `spring-boot-starter-security-oauth2-*`, `-webservices` (MG) | `starter-oauth2\|starter-web-services` | None |
| D03 | `org.springframework.lang.Nullable` | `org.jspecify.annotations.Nullable`. Deprecated in Framework 7.0, still present in 7.1.1. No longer honoured on actuator endpoint parameters (MG) | `org\.springframework\.lang` | address-book (4 files), auth (1) |
| D04 | `RestTemplate`, `RestTemplateBuilder` | `RestClient`. Deprecated from Boot 4.2 and Framework 7.1, for removal in Framework 8.0 | `RestTemplate\b\|RestTemplateBuilder` | auth, ins-backend `RestClientConfig` |
| D05 | `TestRestTemplate` | `RestTestClient`. Deprecated from 4.2 (RN4.2) | `TestRestTemplate` | All 8 |
| D06 | Boot's `HttpMessageConverters` | Customizers. Deprecated in 4.0, gone from the 4.2.1 source | `\bHttpMessageConverters\b` | None |

Nullability: Boot 4 adds JSpecify annotations. That only breaks builds that run a null checker or use Kotlin (MG). No pom has a null checker.

### 3f. New in 4.2 only

| Id | Change (RN4.2) | Grep pattern | Hit |
|---|---|---|---|
| E01 | `server.forward-headers-strategy` becomes `server.request.header.forwarded.strategy`; `X-Forwarded-Prefix` ignored by default | `forward-headers\|X-Forwarded` | None |
| E02 | Tomcat sends relative redirects by default | `sendRedirect\|RedirectView\|HttpStatus\.(FOUND\|SEE_OTHER)` | None in main code |
| E03 | Janino no longer managed; Logback dropped it | `janino\|<if condition` | None |
| E04 | `spring-boot-starter-amqp` now means AMQP 1.0 | `starter-amqp` | None |
| E05 | `management.metrics.observations.ignored-meters` removed | `ignored-meters` | None |
| E06 | Tests no longer add meter registries to Micrometer's global registry | `Metrics\.globalRegistry` | None |
| E07 | Logging file properties moved to `logging.logback.rollingpolicy.*` (removed in 4.1, CC4.1) | `max-history\|max-file-size` | None |

4.1 only: `-DskipTests` no longer skips ahead-of-time processing of tests (RN4.1). All eight Dockerfiles use `-DskipTests`, but no pom has an ahead-of-time step, so no effect is expected.

## 4. Starters: what each `pom.xml` needs

| Today | Change to | Repos |
|---|---|---|
| `spring-boot-starter-aop` | `spring-boot-starter-aspectj` | All 8 |
| `spring-boot-starter-web` | `spring-boot-starter-webmvc` | All 8 |
| Nothing (uses `RestTemplateBuilder`) | `spring-boot-starter-restclient` | auth, ins-backend |
| Nothing (uses `RestClient` built by hand) | Probably nothing: `RestClient` itself is in Spring Framework | animals-backend |
| `spring-boot-starter-test` | `spring-boot-starter-webmvc-test`, plus `-data-mongodb-test` where there are Mongo slice tests | All 8 |
| Nothing (uses `TestRestTemplate`) | `spring-boot-restclient`, test scope | All 8, unless already on the main classpath |
| `spring-security-oauth2-client` and `spring-security-config`, no starter | Decide per class. Boot's security set-up is now in its own module, so it no longer switches on just because the library is there. `OAuth2ClientAutoConfiguration` needs `spring-boot-security-oauth2-client` | ins-backend |
| `-data-mongodb`, `-actuator`, `-validation`, `-cache` | No change: these names still exist | As now |

We do need the AspectJ starter: MG says to check for `@Aspect` or Micrometer's `@Timed` and `@Counted`, and all eight services import `TimedAspect` and `CountedAspect` in main code.

### Classic starters: a stepping stone

- `spring-boot-starter-classic` and `spring-boot-starter-test-classic` put every module back on the classpath, much like Boot 3 (MG).
- They fix missing auto-configuration. They do not fix moved packages, B01, or anything in 3c.
- MG suggests using them to get compiling, then removing them.
- With services this small, going straight to the proper starters looks simpler. That is a judgement, not something the guide says.

### Properties migrator

Add `spring-boot-properties-migrator` at runtime scope during the work, and remove it afterwards (MG). It reports renamed keys at startup and maps them temporarily, so it should report C01 and C02. From 4.2, `spring.properties.migrator.fail=on-warning` makes startup fail on them (RN4.2). Do not rely on it alone: it can hide C01 until it is taken out.

## 5. Suggested order

1. Pick one Mongo service without SQS as the first. stub has the fewest special cases, apart from its Tomcat customiser (P06).
2. In that service: B01 to B06, then 3b, then 3c, then tests. Prove the database name (C01).
3. Prove one SQS service early, because Spring Cloud AWS on Boot 4.1 is the main unknown.
4. Roll out to the rest.
5. Move to 4.2 when Spring Cloud AWS 4.3.0 is out.

## 6. Not confirmed

- None of this has been compiled or run.
- Spring Cloud AWS 4.2.2 on Boot 4.1 (section 2).
- What C03 and C04 do at runtime.
- Whether deployed `MONGO_URI` values include a database name. Boot 4 would not read it from the old key either way.
- Whether any environment sets `SPRING_*` or `MANAGEMENT_*` variables with old names. The workspace's `docker/stack` sets none.
- Third-party libraries beyond the three in section 2 (ShedLock, logback-ecs-encoder, MapStruct, mockserver, Azure SDK) were not checked here.
- Spring Framework 7, Security 7, Data and JUnit 6 have their own migration notes, linked from MG. They were not covered here.
