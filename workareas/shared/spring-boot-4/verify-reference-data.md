# Check of repo-reference-data.md

Checked 31 December 2026 against clone 0e1e4ae, the Boot, Framework and Jackson wiki copies, and library source at release tags. Nothing was compiled or run.

**Result:** 8 findings confirmed, 2 corrected, none refuted. Size stays **small**.

## Corrections

### RD-4: a missed rename in the main yml is mostly caught

The report says a miss in `application.yml` alone is not caught, because `DefaultProfileIT` "only pings". That is wrong for most keys.

- `DefaultProfileIT` runs with no profile, so `application.yml` is what it reads (`doc/build.md:29`).
- `MongoConfig.java:35-38,51-54` reads 8 keys with `@Value` and no default. If Java is renamed and `application.yml` is not, the context cannot start and the test fails.
- The one key that slips through is `database`. No `@Value` reads it. If only that key is missed, Boot falls back to `mongodb://localhost/test` ([MongoProperties v4.1.4](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-mongodb/src/main/java/org/springframework/boot/mongodb/autoconfigure/MongoProperties.java), lines 43 and 162), and a ping still passes.
- So the proposed database-name assertion in `DefaultProfileIT` is still right, for that key.
- `spring-boot-properties-migrator` maps old keys while it is present, so it can hide a miss. Run the full tests again after removing it.
- The local yml point stands: no test runs that profile.

Counts are right: 8 + 2 + 1 = 11 Java lines, plus 3 yml blocks.

### RD-10: two details

- **`maven-dependency-plugin.version` 3.9.0 can go at 4.1.4, not only at 4.2.1.** Boot 4.1.4 manages 3.10.0 ([build.gradle](https://github.com/spring-projects/spring-boot/blob/v4.1.4/platform/spring-boot-dependencies/build.gradle), line 1522). Keeping the pin would hold the plugin below Boot's version. The reason for the pin was Boot 3.5's 3.8.1 (`doc/build.md:16`). That 3.10.0 reads Java 25 classes is expected, not run.
- **`doc/build.md:17` also needs editing.** It lists `testcontainers.version` and `tomcat.version`, which the plan deletes. The report names only lines 14, 16 and 18.

## Confirmed

| Id | What was checked |
|---|---|
| RD-1 | `Token.java:3,4,12` and `MdmClientInterceptor.java:44,70-73` read. No integration test checks the `Authorization` header or counts token calls with an unexpired token. `ExternalCallRecorderIT:73` uses a token that is always expired, so refetching looks normal there. `MdmClientInterceptorTest` builds `Token` by hand, so it skips JSON. springdoc 3.2.0 declares Jackson 2 databind; 3.3.1 does not. OpenFeign 5.0.4 uses Spring's default converters. No bearer check found in the stub's MDM controllers |
| RD-2 | All 6 pom places are right. PR 49 log shows the starter-aop error. PR 51 log shows 78 run, 78 errors. Spring Cloud Commons 5.0.4 accepts Boot 4.0 and 4.1 only; 5.1.1 accepts 4.2 only |
| RD-3 | 9 + 1 + 3 = 13 import lines in 11 files. New packages exist at v4.1.4. `@AutoConfigureTestRestTemplate` is `@Inherited`. The webmvc test starter brings `spring-boot-resttestclient` |
| RD-5 | Rename is in the 4.0 configuration changelog (lines 734-735). Both yml places are right. No test asserts Mongo is absent from health |
| RD-6 | v4.1.4 source has `matchIfMissing = true` and registers liveness and readiness beans. The 503 before ready is still inferred |
| RD-7 | Framework 7.0.12 calls `setInstance`; 7.1.1 does not. The 7.1 notes say so. 7 handlers use the helper. No test mentions the field |
| RD-8 | Trailing-text default is in the Jackson guide. jackson-databind 3.1.4's `EnumDeserializer` still honours `READ_UNKNOWN_ENUM_VALUES_AS_NULL` (lines 158-159). No test fixture has an unknown value |
| RD-9 | 17 lines in 12 files. `fieldNames()` at 119 and 331, `catch IOException` at `JsonText:25`, and `CommoditiesControllerIT:181` are right |

## Looked for and not a problem

- **`http.server.requests.active`.** `research-framework.md` (P9) lists this repo as affected on 4.2. It is not: `EmfMeterRegistryIT:99` only checks that the name is filtered out, and creates the meter itself.
- **`ExternalCallFeignCapability:62`** (J7). It wraps only the HTTP call, not JSON reading, and already catches `RuntimeException`.
- **Missing primitives** (J5). No JSON class this service reads in main code has a primitive field.
- **Property order** (J4). `Country`, `SubDivision` and `PortOfEntry` fields are already alphabetical.
- **`MdmService` reading headers.** It uses `getHeaders().get(name)`, not a map-only method.
- **Log settings.** No logback file names a Boot class that moved.

## Missed

1. `ExceptionWithoutInputTest` needs more than an import change. It asserts that a Jackson parse error quotes the input ("Alice"). Whether Jackson 3's message still does is unconfirmed.
2. The properties migrator can hide a missed rename (see RD-4).
3. `doc/build.md:17` and the dependency-plugin pin at 4.1.4 (see RD-10).

## Still unconfirmed

- Compilation, dependency convergence and start-up on Boot 4.
- The root `/health` 503 before the app is ready.
- Whether anything reads `instance`.
