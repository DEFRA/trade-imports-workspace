import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { pomCoordinates } from './pom.js'

const gatewayPom = readFileSync(
  new URL('./fixtures/dynamics-gateway-pom.xml', import.meta.url),
  'utf8'
)

const fromProperty = (kind, property, line) => ({ kind, property, line })

describe('#pomCoordinates', () => {
  test("Should list every versioned coordinate of a Java service's pom.xml, with where its version is set", () => {
    expect(pomCoordinates(gatewayPom)).toEqual([
      {
        package: 'org.springframework.boot:spring-boot-starter-parent',
        current: '3.5.16',
        source: { kind: 'parent', line: 11 }
      },
      {
        package: 'software.amazon.awssdk:bom',
        current: '2.59.11',
        source: fromProperty('bom', 'aws-sdk.version', 28)
      },
      {
        package: 'com.azure:azure-sdk-bom',
        current: '1.3.10',
        source: fromProperty('bom', 'azure-sdk-bom.version', 29)
      },
      {
        package: 'com.azure:azure-core-amqp',
        current: '2.13.0',
        source: fromProperty('dependency', 'azure-core-amqp.version', 30)
      },
      {
        package: 'org.projectlombok:lombok',
        current: '1.18.48',
        source: fromProperty('dependency', 'lombok.version', 33)
      },
      {
        package: 'co.elastic.logging:logback-ecs-encoder',
        current: '1.8.0',
        source: fromProperty('dependency', 'logback-ecs-encoder.version', 34)
      },
      {
        package: 'org.springdoc:springdoc-openapi-starter-webmvc-ui',
        current: '2.10.1',
        source: { kind: 'dependency', line: 102 }
      },
      {
        package: 'software.amazon.cloudwatchlogs:aws-embedded-metrics',
        current: '4.2.0',
        source: fromProperty('dependency', 'aws-embedded-metrics.version', 35)
      },
      {
        package: 'io.awspring.cloud:spring-cloud-aws-starter-sqs',
        current: '3.4.2',
        source: fromProperty('dependency', 'spring-cloud-aws.version', 32)
      },
      {
        package: 'com.azure:azure-messaging-servicebus',
        current: '7.19.1',
        source: fromProperty(
          'dependency',
          'azure-messaging-servicebus.version',
          31
        )
      },
      {
        package: 'io.floci:testcontainers-floci',
        current: '2.17.0',
        source: { kind: 'dependency', line: 164 }
      },
      {
        package: 'com.puppycrawl.tools:checkstyle',
        current: '14.4.0',
        source: { kind: 'dependency', line: 267 }
      },
      {
        package: 'org.jacoco:jacoco-maven-plugin',
        current: '0.8.16',
        source: fromProperty('plugin', 'jacoco.version', 37)
      },
      {
        package: 'org.apache.maven.plugins:maven-compiler-plugin',
        current: '3.16.0',
        source: fromProperty('plugin', 'maven-compiler-plugin.version', 38)
      },
      {
        package: 'org.sonarsource.scanner.maven:sonar-maven-plugin',
        current: '5.9.0.7382',
        source: fromProperty('plugin', 'sonar-maven-plugin.version', 39)
      },
      {
        package: 'org.apache.maven.plugins:maven-checkstyle-plugin',
        current: '3.6.0',
        source: { kind: 'plugin', line: 262 }
      },
      {
        package: 'org.testcontainers:testcontainers-bom',
        current: '1.21.4',
        source: fromProperty('managed-override', 'testcontainers.version', 36)
      }
    ])
  })

  test('Should not take a Spring Boot property as an override when no Spring Boot parent or BOM is there', () => {
    const pom = `<project>
  <properties>
    <testcontainers.version>1.21.4</testcontainers.version>
  </properties>
</project>`

    expect(pomCoordinates(pom)).toEqual([])
  })

  test('Should leave out a property the POM itself uses for a coordinate', () => {
    const pom = `<project>
  <parent>
    <groupId>org.springframework.boot</groupId>
    <artifactId>spring-boot-starter-parent</artifactId>
    <version>3.5.16</version>
  </parent>
  <properties>
    <testcontainers.version>2.0.5</testcontainers.version>
  </properties>
  <dependencyManagement>
    <dependencies>
      <dependency>
        <groupId>org.testcontainers</groupId>
        <artifactId>testcontainers-bom</artifactId>
        <version>\${testcontainers.version}</version>
        <type>pom</type>
        <scope>import</scope>
      </dependency>
    </dependencies>
  </dependencyManagement>
</project>`

    expect(pomCoordinates(pom).map(({ source }) => source.kind)).toEqual([
      'parent',
      'bom'
    ])
  })

  test('Should leave out a version in a comment, and one it cannot resolve', () => {
    const pom = `<project>
  <dependencies>
    <!-- <dependency><groupId>a</groupId><artifactId>b</artifactId><version>1.0.0</version></dependency> -->
    <dependency>
      <groupId>org.example</groupId>
      <artifactId>internal</artifactId>
      <version>\${project.version}</version>
    </dependency>
  </dependencies>
</project>`

    expect(pomCoordinates(pom)).toEqual([])
  })

  test('Should read an exclusion as no part of its dependency', () => {
    const pom = `<project>
  <dependencies>
    <dependency>
      <groupId>org.example</groupId>
      <artifactId>kept</artifactId>
      <version>1.2.3</version>
      <exclusions>
        <exclusion><groupId>org.other</groupId><artifactId>dropped</artifactId></exclusion>
      </exclusions>
    </dependency>
  </dependencies>
</project>`

    expect(pomCoordinates(pom)).toEqual([
      {
        package: 'org.example:kept',
        current: '1.2.3',
        source: { kind: 'dependency', line: 6 }
      }
    ])
  })
})
