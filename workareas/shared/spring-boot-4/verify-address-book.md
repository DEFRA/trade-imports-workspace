# Check of the address-book analysis

Checked 31 December 2026 against the clone at `c796724`, Boot 4.1.4 source and the library sources. Nothing was compiled or run.

## Result

- **The analysis holds up. Size "small" is fair, and nothing blocks the move.**
- 9 of 13 findings confirmed as written. 4 need a correction: AB-1, AB-5, AB-6 and AB-13. None is refuted.
- The corrections change what the first failure will look like, not the list of edits.

## Corrections

### AB-1: the tests protect more than the report says

- `application.yml` is loaded in every integration test. The `integration-test` profile file sits on top of it. So `DefaultProfileIT` is not the only test that reads it. It is the only one that reads it **without the test file overriding it**.
- What each mistake does:

| Mistake | Result | Caught today? |
|---|---|---|
| Nothing renamed | Database is `test` | Yes, `MongoConfigIT:29` fails |
| `@Value` strings renamed, but not the yml | Startup fails, because the placeholder has no value | Yes |
| `database` renamed in the test yml, missed in `application.yml` | Deployed service uses `test` | **No. This is the real gap** |

- The proposed `DefaultProfileIT` assertion closes that gap, so keep it.
- The 13 sites are right (3 yml blocks, 8 `@Value`, 2 `registry.add`).
- Boot 4.1.4 source confirms the fallback: [MongoDatabaseFactoryConfiguration](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-data-mongodb/src/main/java/org/springframework/boot/data/mongodb/autoconfigure/MongoDatabaseFactoryConfiguration.java).
- CDP config needs no change, as far as it was read.

### AB-5: only one of the three files is certain to fail the compile

- springdoc 3.2.0 uses swagger-core 2.2.55, which brings [Jackson 2 databind at compile scope](https://github.com/swagger-api/swagger-core/blob/v2.2.55/modules/swagger-core/pom.xml). The old imports therefore still resolve.
- `JacksonConfig` fails to compile, because its Boot customizer class moved.
- `IdentityHeaderFilter` and `OpenApiConfig` should compile, then **fail at startup**: they ask for a Jackson 2 `ObjectMapper` bean that Boot 4 does not create.
- **A green compile does not mean this step is done.**
- When porting `JacksonConfig`, the date setting is no longer in `SerializationFeature`. It is [`DateTimeFeature.WRITE_DATES_AS_TIMESTAMPS`](https://github.com/FasterXML/jackson-databind/blob/jackson-databind-3.1.0/src/main/java/tools/jackson/databind/cfg/DateTimeFeature.java), already false by default.

### AB-6: 18 files is right, but only 6 are forced

For the same reason, most of the 18 would still compile and work on Jackson 2. These 6 must change:

| File | Why |
|---|---|
| `AddressMapperTest`, `TransporterMapperTest` | They pass a Jackson 2 builder to our customizer |
| `IdentityHeaderFilterTest` | It passes a Jackson 2 mapper to the filter |
| `TransporterCrudIT`, `TransporterDeleteIT`, `AddressScopingIT` | They inject the `ObjectMapper` bean, which no longer exists. They fail at run time, not at compile |

Moving all 18 together is still the tidy choice. The other 12 can follow later if the change needs to be smaller. The `CapturingEmfEnvironment:72` trap is real.

### AB-13: one README line was missed

`README.md:409` lists `testcontainers.version` and `tomcat.version` as properties. Both go, so it needs editing too. That makes 7 places, not 6.

## Confirmed

| Finding | What I checked |
|---|---|
| AB-2 | Boot 4.1.4 reads the `mongodb` health key. Both yml blocks and the three Dockerfile checks are where stated. No test stops Mongo and then calls `/health` |
| AB-3 | Versions, starter names and pom lines. The PR 38 log stops at the aop starter. `spring-boot-restclient` is optional in the test starter, so it does need adding |
| AB-4 | Pin at the stated lines. Boot 4.1.4 manages Tomcat 11.0.30 |
| AB-7 | 9 import lines in 5 files. New class locations are in the 4.1.4 tree |
| AB-8 | The test compares the whole document |
| AB-9 | The Jackson guide says the check is on by default. The 4 endpoints exist. The 400 is inferred, not run. The `@RequestBody` lines are `AddressController:236,357` and `TransporterController:236,360` |
| AB-10 | Only Jackson 2 groups are listed |
| AB-11 | 4 imports. Deprecated since Framework 7.0 |
| AB-12 | 84 uses in 13 files. `asText()` is a deprecated alias of `asString()` |

## Missed

1. **`/health` output gains a `groups` entry**, because liveness and readiness are on by default in Boot 4 ([migration guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide)). From reading, `HealthCheckConfigIT` still passes. No action, but expect it.
2. **The OpenAPI risk is wider than one test.** `ApiContractComplianceIT:118-239` also compares the live document with `docs/openapi/api-contract.locked.yaml`. Regenerating `addresses.yml` does not update that file. If those tests fail, treat it as a contract change to investigate.
3. **Jackson 2 stays available to the compiler**, so nothing stops old imports creeping back into main code. Consider a build rule that bans `com.fasterxml.jackson.databind` and `.core` in `src/main`.
