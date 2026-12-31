# Spring Boot 4: how teams do the upgrade, what help exists, and our platform

For EUDPA-852. Researched 31 December 2026. Read-only: nothing was built or run.

Repo paths start with the repo name and mean its `main`. "Unconfirmed" marks anything I could not prove. "Inferred" marks a conclusion from reading source code that nobody has run.

## Summary

| Question | Answer |
|---|---|
| How urgent is it? | Spring Boot 3.5's free support ended on 30 June 2026. 3.5.16 (25 June 2026) is the newest 3.5 release on GitHub. |
| Why did Dependabot's 4.2.0 pull requests go red? | Maven could not read the `pom.xml`. `spring-boot-starter-aop` no longer exists in Boot 4. No code was compiled, so those failures say nothing about how hard the upgrade is. |
| Is there an automatic tool? | OpenRewrite, partly. It stops at Boot 4.0, whose free support ends today. It does not do the Jackson 3 code move. New versions need a sign-in. |
| Biggest silent risk | MongoDB. With the old property names, Boot 4 would send seven services' data to a database called `test` (inferred from source). |
| Does CDP block it? | No blocker found. There is no CDP Java base image to wait for. |

## 1. Which version to aim for

Support dates come from Spring's own API (https://api.spring.io/projects/spring-boot/generations). Releases come from https://github.com/spring-projects/spring-boot/releases.

| Line | Newest | Free support ends | Paid support ends |
|---|---|---|---|
| 3.5 | 3.5.16 | 30 June 2026 (passed) | 30 June 2032 |
| 4.0 | 4.0.11 | 31 December 2026 (today) | 31 December 2027 |
| 4.1 | 4.1.4 | 31 July 2027 | 31 July 2028 |
| 4.2 | 4.2.1 | 31 December 2027 | 31 December 2028 |

Do not stop at 4.0. The choice is 4.1 or 4.2.

| Library we use | On Boot 4.1 | On Boot 4.2 |
|---|---|---|
| springdoc | 3.2.0, "Spring Boot 4.1.x line" ([release](https://github.com/springdoc/springdoc-openapi/releases/tag/v3.2.0)) | 3.3.1, "Spring Boot 4.2.x line" ([release](https://github.com/springdoc/springdoc-openapi/releases/tag/v3.3.1)) |
| Spring Cloud (reference-data, auth) | 2025.1 supports 4.0 and 4.1 ([wiki](https://github.com/spring-cloud/spring-cloud-release/wiki/Supported-Versions)). Newest is 2025.1.6 | 2026.0.1; its docs name Boot 4.2.1 ([source](https://github.com/spring-cloud/spring-cloud-release/blob/v2026.0.1/docs/modules/ROOT/pages/index.adoc)) |
| Spring Cloud AWS (dynamics-gateway, ins-backend) | 4.2.2. Its README lists only Boot 4.0.x, so 4.1 is not a stated match | Needs 4.3.x, which is only a milestone: 4.3.0-M2, 20 December 2026 ([README table](https://github.com/awspring/spring-cloud-aws#compatibility-with-spring-project-versions), [releases](https://github.com/awspring/spring-cloud-aws/releases)) |

**Suggestion: go to 4.1.4 first, then take 4.2 as a small second step** once Spring Cloud AWS 4.3.0 is released.

- No service then depends on a milestone library.
- The cost is a second bump before 31 July 2027.
- Moving only the six services without Spring Cloud AWS to 4.2 would work on paper, but leaves two versions to run.

Going to 4.2 later also means:

- code deprecated in 4.0 is removed, and `RestTemplate` support becomes deprecated ([4.2 release notes](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.2-Release-Notes))
- `X-Forwarded-Prefix` is ignored by default ([springdoc 3.2.1 notes](https://github.com/springdoc/springdoc-openapi/releases/tag/v3.2.1))

What Boot manages, from its own build files at each tag ([3.5.16](https://github.com/spring-projects/spring-boot/blob/v3.5.16/gradle.properties), [4.1.4](https://github.com/spring-projects/spring-boot/blob/v4.1.4/gradle.properties), [4.2.1](https://github.com/spring-projects/spring-boot/blob/v4.2.1/gradle.properties), and each tag's `spring-boot-dependencies/build.gradle`):

| Library | 3.5.16 | 4.1.4 | 4.2.1 |
|---|---|---|---|
| Spring Framework | 6.2.19 | 7.0.12 | 7.1.1 |
| Jackson 3 | none | 3.1.9 | 3.1.9 |
| Jackson 2 | 2.21.4 | 2.21.9 | 2.21.9 |
| Tomcat | 10.1.55 | 11.0.30 | 11.0.30 |
| Netty | 4.1.135 | 4.2.22 | 4.2.22 |
| MongoDB driver | 5.5.2 | 5.8.1 | 5.13.0 |
| JUnit Jupiter | 5.12.2 | 6.0.3 | 6.1.3 |
| Testcontainers | 1.21.4 | 2.0.5 | 2.0.5 |
| httpclient5 / httpcore5 | 5.5.2 / 5.3.6 | 5.6.5 / 5.4.4 | 5.6.5 / 5.4.4 |
| spring-retry | 2.0.13 | not managed | not managed |

Two things are already done for us: every service is on Java 25 (Boot 4 needs 17 or later), and every service that sets a version is on Testcontainers 2.0.5.

## 2. Why the November pull requests failed

I read the failed job logs for all seven. Every one stopped on the same Maven error:

```text
'dependencies.dependency.version' for org.springframework.boot:spring-boot-starter-aop:jar is missing
```

plants-backend had a second one, for `org.springframework.retry:spring-retry`.

| Service | Pull request |
|---|---|
| stub | https://github.com/DEFRA/trade-imports-stub/pull/45 |
| animals-backend | https://github.com/DEFRA/trade-imports-animals-backend/pull/155 |
| address-book | https://github.com/DEFRA/trade-imports-address-book/pull/38 |
| dynamics-gateway | https://github.com/DEFRA/trade-imports-dynamics-gateway/pull/45 |
| ins-backend | https://github.com/DEFRA/trade-imports-ins-backend/pull/43 |
| plants-backend | https://github.com/DEFRA/trade-imports-plants-backend/pull/29 |
| reference-data | https://github.com/DEFRA/trade-imports-reference-data/pull/49 |

- Boot 4 renamed the starter to `spring-boot-starter-aspectj` and stopped managing spring-retry ([migration guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide)).
- animals-backend now declares spring-retry with no version too (`trade-imports-animals-backend/pom.xml:90`), so it would hit both errors today.
- The compile and test failures are still to be found.

## 3. The official route

Source: the [Boot 4.0 migration guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide).

1. Get to the newest 3.5 release. **Done: all eight are on 3.5.16.**
2. Clear every deprecation warning. Boot 4 deletes what 3.x deprecated.
3. Move to Boot 4 with the classic starters.
4. Fix imports and behaviour.
5. Swap the classic starters for the specific ones.

### Classic starters

Boot 4 is split into many small modules, each with its own starter and test starter. The classic starters bring every module back, so auto-configuration is broadly as it was in 3.x.

| Replace | With |
|---|---|
| `spring-boot-starter` | `spring-boot-starter-classic` |
| `spring-boot-starter-test` | `spring-boot-starter-test-classic` |

- The guide says to move off them eventually. Both still exist in 4.2.1 ([starter folder](https://github.com/spring-projects/spring-boot/tree/v4.2.1/starter)). A removal date is unconfirmed.
- Early versions missed modules, `spring-boot-jackson2` among them. That was fixed in 4.0.6 ([issue 50071](https://github.com/spring-projects/spring-boot/issues/50071)).

**Do we need them?** Probably only as a local debugging step. Our services use few Boot features. Suggestion: use classic starters inside the canary branch if missing beans get confusing, and never merge them.

Starter renames for us: `-web` becomes `-webmvc`, and `-aop` becomes `-aspectj`. `spring-boot-starter-web` still exists in 4.2.1 but is deprecated. Test starters: `spring-boot-starter-webmvc-test` and `spring-boot-starter-data-mongodb-test`.

### spring-boot-properties-migrator

A temporary runtime dependency. At startup it lists renamed properties and maps them to the new names for that run ([guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide)).

- Set `spring.properties.migrator.fail=on-warning` to stop startup when it finds one ([source](https://github.com/spring-projects/spring-boot/blob/v4.2.1/core/spring-boot-properties-migrator/src/main/java/org/springframework/boot/context/properties/migrator/PropertiesMigrationListener.java)). That makes it a check rather than a log line.
- On 4.2.0 it wrongly fails on some properties that are deprecated but still work ([issue 52902](https://github.com/spring-projects/spring-boot/issues/52902), open).
- It hides problems while it is there. Remove it before merging, then run the tests again.

### Jackson 2 or 3

Jackson turns Java objects into JSON. Version 3 changes its package (`com.fasterxml.jackson` to `tools.jackson`) and several defaults. Annotations such as `@JsonProperty` keep the old package; `@JsonSerialize`, `@JsonDeserialize` and `@JsonNaming` do not.

Spring's order of preference ([Spring blog](https://spring.io/blog/2025/10/07/introducing-jackson-3-support-in-spring/)):

1. Move to Jackson 3.
2. Move to Jackson 3 with `spring.jackson.use-jackson2-defaults=true`.
3. Stay on Jackson 2 for a while with `spring-boot-jackson2`.

**Use option 2.** Option 3 is a dead end: the module's source says "for removal in 4.3.0" ([source](https://github.com/spring-projects/spring-boot/blob/v4.2.1/module/spring-boot-jackson2/src/main/java/org/springframework/boot/jackson2/autoconfigure/Jackson2AutoConfiguration.java)).

The flag was wrong until 4.0.6: it rejected unknown JSON fields, which Boot 3 allowed ([issue 49951](https://github.com/spring-projects/spring-boot/issues/49951)). It is right in 4.2.1 ([source, line 505](https://github.com/spring-projects/spring-boot/blob/v4.2.1/module/spring-boot-jackson/src/main/java/org/springframework/boot/jackson/autoconfigure/JacksonAutoConfiguration.java)).

It only affects the mapper Boot builds. A mapper built by hand gets plain Jackson 3 defaults.

## 4. OpenRewrite

OpenRewrite edits source and `pom.xml` files from "recipes".

### Recipes

| Recipe | Artifact | Does |
|---|---|---|
| `org.openrewrite.java.spring.boot4.UpgradeSpringBoot_4_0` | `org.openrewrite.recipe:rewrite-spring` | The main one. Goes to **4.0.x only** |
| `org.openrewrite.java.spring.boot4.SpringBootProperties_4_0` | same | Property renames (included in the main one) |
| `org.openrewrite.java.spring.boot4.MigrateToModularStarters` | same | Adds specific starters and moves imports (included) |
| `org.openrewrite.java.spring.boot4.SpringBootProperties_4_1` | same | 4.1 property renames only. There is no full 4.1 recipe and none for 4.2 ([README table](https://github.com/openrewrite/rewrite-spring#spring-boot-upgrade-recipes)) |
| `org.openrewrite.java.jackson.UpgradeJackson_2_3` | `org.openrewrite.recipe:rewrite-jackson` | Jackson 2 to 3 code changes. **Not** part of the main recipe |

Recipe source: [spring-boot-40.yml](https://github.com/openrewrite/rewrite-spring/blob/main/src/main/resources/META-INF/rewrite/spring-boot-40.yml), [jackson-2-3.yml](https://github.com/openrewrite/rewrite-jackson/blob/main/src/main/resources/META-INF/rewrite/jackson-2-3.yml).

### Getting it

New releases stopped going to Maven Central in August 2026. They now go to the Code Genome Project, which needs an account and a download token ([plugin README](https://github.com/openrewrite/rewrite-maven-plugin#artifact-repository)).

| Artifact | Newest on Maven Central | Newest on GitHub |
|---|---|---|
| rewrite-spring | 6.37.1 (19 August 2026) | 6.98.0 |
| rewrite-jackson | 1.29.0 (18 August 2026) | 1.88.0 |
| rewrite-maven-plugin | 6.46.1 (12 August 2026) | 6.107.0 |

Central versions came from `tim deps versions`. Suggestion: use the Maven Central versions. They need no sign-in, and 6.37.1 has the same main recipe name.

This adapts OpenRewrite's [published command](https://openrewrite.github.io/migration-engineering-with-openrewrite/docs/upgrade-your-projects/upgrade-spring-boot-4) by pinning versions. I have not run it:

```shell
./mvnw org.openrewrite.maven:rewrite-maven-plugin:6.46.1:run \
  -Drewrite.recipeArtifactCoordinates=org.openrewrite.recipe:rewrite-spring:6.37.1,org.openrewrite.recipe:rewrite-jackson:1.29.0 \
  -Drewrite.activeRecipes=org.openrewrite.java.spring.boot4.UpgradeSpringBoot_4_0,org.openrewrite.java.jackson.UpgradeJackson_2_3
```

Use `dryRun` in place of `run` to get a patch without changing files.

### Licence

| Artifact | Licence | For us |
|---|---|---|
| rewrite-jackson | [Apache 2.0](https://github.com/openrewrite/rewrite-jackson/blob/main/LICENSE) | No limit |
| rewrite-spring | [Moderne Source Available License](https://github.com/openrewrite/rewrite-spring/blob/main/LICENSE/moderne-source-available-license.md) | Free to use and copy inside our organisation. Not to be offered to third parties as a service or product |

Running it on our own repos looks allowed. That is my reading, not legal advice. Do not commit the plugin to our public repos: run it from the command line.

### What it gets wrong or misses for us

| Gap | Effect here |
|---|---|
| Stops at Boot 4.0.x, Spring Cloud 2025.1.x and springdoc 3.0 | Set 4.1.4 and springdoc 3.2.0 by hand afterwards |
| Removes `spring-boot-starter-aop` unless code imports `org.aspectj.lang.annotation.*` | **Wrong for us.** No service's main code imports it, but services build a Micrometer `TimedAspect` (for example `trade-imports-address-book/.../configuration/MetricsConfig.java:59`), which needs AspectJ. Add `spring-boot-starter-aspectj` by hand |
| Renames keys in YAML and in `@Value`, `@ConditionalOnProperty` and Boot test annotations only ([source](https://github.com/openrewrite/rewrite-spring/blob/main/src/main/java/org/openrewrite/java/spring/ChangeSpringPropertyKey.java)) | Misses `registry.add("spring.data.mongodb.uri", ...)` in our `IntegrationBase` classes |
| spring-retry | No step for it in the recipe |
| Tomcat and Netty pins | May drop them as older than Boot's. Unconfirmed. Check by hand |
| `dependencyConvergence` lists in our enforcer rules | Does not add `tools.jackson.*` |
| Behaviour: JSON shape, defaults, error bodies | Cannot see it. Only tests can |

**Verdict: worth one dry run per service for the import moves. Treat the patch as a draft.** With eight small services, doing it by hand from a checklist is a fair alternative.

## 5. What happened to real teams

### Published accounts

| Source | Useful points |
|---|---|
| [Dan Vega, 3 to 4](https://www.danvega.dev/blog/spring-boot-3-to-4-migration) | `@MockBean` is gone; use `@MockitoBean`. `@WebMvcTest` and `@AutoConfigureMockMvc` moved to `org.springframework.boot.webmvc.test.autoconfigure`. `null` for a primitive field now gives 400 |
| [Production teams guide](https://dev.to/aytronn/spring-boot-40-migration-guide-for-production-teams-what-actually-breaks-and-how-to-upgrade-safely-22me) | Same two-step order: classic starters, JSON contract tests, then converge |
| [What broke](https://dev.to/eddybenchek/spring-boot-3x-40-migration-what-actually-broke-and-how-we-fixed-it-36ap) | Weak source. It says Boot 4 expects Java 21; the official guide says 17 |

The official guide adds that `@SpringBootTest` no longer sets up `MockMvc` or `TestRestTemplate`. Add `@AutoConfigureMockMvc` or `@AutoConfigureTestRestTemplate`, plus the `spring-boot-resttestclient` and `spring-boot-restclient` dependencies.

### How exposed we are

Files matching a text search in each clone. A guide to size, not a list of edits.

| Service | Jackson 2 imports, main | Jackson 2 imports, test | Mention `TestRestTemplate` | Mention `MockMvc` | Mention `ProblemDetail`, main |
|---|---|---|---|---|---|
| address-book | 3 | 18 | 1 | 17 | 0 |
| animals-backend | 7 | 27 | 1 | 8 | 4 |
| auth | 0 | 6 | 1 | 7 | 1 |
| dynamics-gateway | 8 | 23 | 5 | 5 | 1 |
| ins-backend | 6 | 16 | 1 | 10 | 5 |
| plants-backend | 3 | 13 | 1 | 11 | 3 |
| reference-data | 1 | 12 | 9 | 2 | 1 |
| stub | 5 | 8 | 3 | 12 | 2 |

- `@MockBean` and `@SpyBean`: none anywhere.
- `@JsonNaming`: dynamics-gateway 3 files, reference-data 1, stub 1.
- `@Jacksonized`: animals-backend 2, plants-backend 2.

Most of the edits are in tests.

## 6. MongoDB: the biggest trap

Boot 4 renames `spring.data.mongodb.uri`, `.database` and `.ssl` to `spring.mongodb.*`. Only a few keys, such as `auto-index-creation`, stay put ([guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide)).

Seven services set the old names. dynamics-gateway has no MongoDB.

**What goes wrong if they are left alone (inferred):**

1. Our `MongoConfig` builds its own client from `@Value("${spring.data.mongodb.uri}")` (for example `trade-imports-stub/.../configuration/MongoConfig.java:52`). It still connects to the right server.
2. Boot picks the database name from `spring.mongodb.database`, which is now empty.
3. It falls back to a default URI, `mongodb://localhost/test`, and takes the name `test` from it ([MongoProperties](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-mongodb/src/main/java/org/springframework/boot/mongodb/autoconfigure/MongoProperties.java), [factory](https://github.com/spring-projects/spring-boot/blob/v4.1.4/module/spring-boot-data-mongodb/src/main/java/org/springframework/boot/data/mongodb/autoconfigure/MongoDatabaseFactoryConfiguration.java)).
4. The service starts, looks healthy and reads and writes the wrong database.

In animals-backend, `MongoConfig.java:104` reads the old database name directly, so its data would be split across two databases.

What to do:

- Rename the keys in `application*.yml`, in `@Value` and in the tests together.
- Tests set the old names in code: every `IntegrationBase` with MongoDB, the `NotificationExpiry*IT` classes and `MdmThroughCdpProxyIT.java:59`.
- Add a test that checks the database name in use.
- Keep our own keys, such as `connection-pool.*` and `read-preference`, where they are, or move them all. OpenRewrite would leave them behind.

Also:

- Spring Data MongoDB 5 no longer picks a format for `UUID`, `BigDecimal` and `BigInteger` values ([Spring Data guide](https://docs.spring.io/spring-data/mongodb/reference/5.0/migration-guide/migration-guide-4.x-to-5.x.html)). **animals-backend has one:** `totalGrossWeight` is a `BigDecimal` (`trade-imports-animals-backend/src/main/java/uk/gov/defra/trade/imports/animals/notification/Species.java:23`). Set the format to string, which that guide says keeps the old behaviour. The Boot guide names the property `spring.data.mongodb.representation.big-decimal`. A text search found no `UUID` fields in main code; that search was not exhaustive.
- `spring.jackson.serialization.write-dates-as-timestamps` moves to `spring.jackson.datatype.datetime.write-dates-as-timestamps` ([recipe list](https://github.com/openrewrite/rewrite-spring/blob/main/src/main/resources/META-INF/rewrite/spring-boot-40-properties.yml)). It is set in `trade-imports-animals-backend/src/main/resources/application.yml:31` and `trade-imports-plants-backend/src/main/resources/application.yml:31`. Whether the old key stops startup or is ignored is unconfirmed.

## 7. Our platform

### Base images

**We do not use a `defradigital` Java image.** All eight build on Amazon Corretto from Docker Hub, as the CDP template does.

| Services | `FROM` |
|---|---|
| Seven services | `amazoncorretto:25.0.5-alpine3.24` |
| auth | `amazoncorretto:25-alpine`, a floating tag, with Maven from `apk` rather than the wrapper |

- `defradigital/java` exists, from [defra-docker-java](https://github.com/DEFRA/defra-docker-java), with Java 25 variants. Nothing on CDP makes us use it.
- Java 25 is already in place, so no image change is needed.
- Our Dockerfiles run `java -jar app.jar`, which Boot 4 still supports. None use the removed `layertools` mode.
- The `/health` check is unchanged in the Dockerfiles. Boot 4 turns liveness and readiness groups on by default ([guide](https://github.com/spring-projects/spring-boot/wiki/Spring-Boot-4.0-Migration-Guide)), so check the body of `/health` still suits its readers.

### Build workflows

- [cdp-build-action/build](https://github.com/DEFRA/cdp-build-action/blob/main/build/action.yml) runs `docker build` on our Dockerfile and pushes the image. It has no Java or Spring step, so nothing there blocks Boot 4.
- Pull request checks run `./mvnw -B -e clean verify` on Corretto, with Java from `.java-version` (`trade-imports-stub/.github/workflows/check-pull-request.yml`). auth runs `mvn clean verify`, so it uses the runner's own Maven.
- The wrapper is on Maven 3.10.3. Nothing needs changing.
- SonarCloud is commented out in auth, so auth has one fewer safety net.

## 8. Config edits to lift the holds

Everything is in `config/dependency-sets.json` in the workspace. The branch checked out there matches `origin/main` for this file.

### The holds

| Package | Held range | Repos | Line | If we go to 4.1 | If we go to 4.2 |
|---|---|---|---|---|---|
| `org.springframework.boot:spring-boot-starter-parent` | `[4.0.0,5.0.0)` | all 8 | 237 | Change to `[4.2.0,5.0.0)` | Lift |
| `org.springdoc:springdoc-openapi-starter-webmvc-ui` | `[3.0.0,4.0.0)` | all 8 | 218 | Change to `[3.2.1,4.0.0)`. 3.2.0 is the last on Boot 4.1 | Lift |
| `org.springframework.cloud:spring-cloud-dependencies` | `[2025.1.0,2027.0.0)` | reference-data | 255 | Change to `[2026.0.0,2027.0.0)` | Lift |
| `io.awspring.cloud:spring-cloud-aws-dependencies` | `[4.0.0,5.0.0)` | ins-backend | 265 | Change to `[4.3.0,5.0.0)` | Lift once 4.3.0 is out |
| `io.awspring.cloud:spring-cloud-aws-starter-sqs` | `[4.0.0,5.0.0)` | dynamics-gateway | 275 | See below | See below |

Two mistakes in the holds as they stand:

- **auth has lost a hold.** It uses `spring-cloud-starter-openfeign` 4.3.3 (`trade-imports-auth/pom.xml:57`). The hold on 5.x was deleted from the config in commit `9ba7c2208`, but is still in auth's generated file (`trade-imports-auth/.github/dependabot.yml:66-77`). The next regeneration drops it, and Dependabot would then offer 5.x on Boot 3.5. Put it back, or move auth first. On Boot 4.1 the range to hold is `[5.1.0,6.0.0)`.
- **dynamics-gateway's hold may name the wrong package.** It now takes the version from `spring-cloud-aws-dependencies` (`trade-imports-dynamics-gateway/pom.xml:66`), and the hold names the starter. Whether Dependabot would raise the BOM is unconfirmed. Add dynamics-gateway to the `spring-cloud-aws-dependencies` hold and drop the starter hold.

### The "line" values

A set's `line` tells Dependabot to stay on one minor line.

| Set | Now | Change to | Also change |
|---|---|---|---|
| tomcat (line 137) | `10.1` | `11.0` | its `reason`, which says "Spring Boot 3.5 supports only Tomcat 10.1" |
| netty (line 145) | `4.1` | `4.2` | its `reason`, which says "Spring Boot 3.5 manages Netty 4.1" |

These apply to every repo at once. **Change them last**, after the eighth service has moved, or Dependabot will offer Tomcat 11 to a service still on 3.5.

### Pins to remove from each pom.xml

These matter more than the config. Left in, they force the old server under Boot 4.

| Pin | Where |
|---|---|
| `tomcat.version` 10.1.63 and its `tomcat-embed-core` entry | address-book:27, animals-backend:29, dynamics-gateway:34, ins-backend:27, plants-backend:26, reference-data:29, stub:26. auth has none |
| `netty.version` 4.1.142.Final and its `netty-bom` entry | animals-backend:30, dynamics-gateway:35, ins-backend:28 |

Boot 4.1.4 brings Tomcat 11.0.30 and Netty 4.2.22, so delete the pins rather than update them. With no pin, the `line` ignores do nothing in that repo, so a part-moved estate is safe.

### Order of edits

`tim deps lift <package>` removes a hold for every repo. To release one service at a time, run `tim deps hold` again with the shorter `--repo` list; it replaces the old entry.

1. Put auth's openfeign hold back and fix dynamics-gateway's AWS hold.
2. For each service, take it off the 3.5 holds. A package has one hold entry with one range, so a moved service cannot also carry a different 4.2 hold while others wait. Until the last one moves, close any Dependabot 4.2 pull request by hand.
3. After each edit, run `tim deps dependabot <repo> --write` for that service and commit its `.github/dependabot.yml`. Check with `--check`.
4. After the last service, set the final ranges, change the two `line` values and regenerate all eight.

### Text to update afterwards

| File | What |
|---|---|
| `config/dependency-sets.json` | the tomcat and netty reasons above |
| `docs/dependency-updates.md:85` and `:205-228` | lines 10.1 and 4.1, and "Spring Boot 3.5 manages them down to 5.5.2 and 5.3.6". Boot 4.1's httpclient5 pair is newer than the 5.6.4 and 5.4.3 the SDK is built against |
| `docs/best-practices/java/` | `spring-boot.md:3` and `:1144`, `modern-java.md:3`, `aws-sdk-v2.md:3`, `openapi-springdoc.md:3`, `spring-data-mongodb.md:3` |
| `docs/repos/` | the framework line on the pages for address-book, auth, dynamics-gateway, ins-backend, plants-backend and stub |
| Each `pom.xml` | the description, where it says "Spring Boot 3.5 with Java 25" |

I found no `tim` code that depends on these values. The numbers in its tests are fixtures.

## 9. Suggested approach

1. **Before any upgrade:** add a payload test to each service on 3.5.16, covering normal and error responses, outgoing messages and stored documents. Merge it on its own.
2. **Before any upgrade:** clear deprecation warnings on 3.5.16.
3. **Canary.** `trade-imports-stub` is the gentlest: it is not a real service, and has MongoDB, Jackson code and MockMvc tests. It does not cover Spring Cloud, Azure or SQS.
4. **Upgrade the canary** to 4.1.4, with `use-jackson2-defaults`, the properties migrator set to fail, and the MongoDB keys renamed. Take the migrator out before merging.
5. **Then the plain MongoDB services:** address-book, plants-backend, animals-backend.
6. **Then Spring Cloud:** reference-data and auth.
7. **Last, the messaging services:** ins-backend and dynamics-gateway. They carry the Spring Cloud AWS, Netty and Azure risks.
8. **Later, one small step to 4.2,** once Spring Cloud AWS 4.3.0 is released.

Each service can move alone. They talk over HTTP and queues, so versions can differ if the JSON stays the same, which is what step 1 proves.

## 10. Unconfirmed

- The "`test` database" failure. It comes from reading Boot's source; the canary should prove it.
- Whether Spring Cloud AWS 4.2.2 works on Boot 4.1. Its README lists only 4.0.x.
- Whether dynamics-gateway needs Azure's Netty client on CDP. Its transport is a setting (`AzureServiceBusConfig.java:13`), and the workspace config describes "a websocket path only CDP runs".
- When the classic starters will be removed.
- Whether OpenRewrite removes our Tomcat and Netty pins cleanly.
- What Spring Data does with animals-backend's `BigDecimal` when no format is set (an error, or a different stored type).
- Two accounts I could not open (HTTP 403): the [Johns Hopkins port notes](https://jcs.ep.jhu.edu/content/html_single/springboot4-port-notes.html) and an [ITNEXT article](https://itnext.io/migrating-to-spring-boot-4-challenges-and-best-practices-ae57955a58e3). Nothing here relies on them.
- The OpenRewrite docs site returned empty pages, so recipe facts come from its GitHub source.
