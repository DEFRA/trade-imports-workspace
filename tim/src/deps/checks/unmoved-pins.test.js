import { describe, expect, test } from 'vitest'
import { unmovedPinsIn } from './unmoved-pins.js'

const WRAPPER = {
  file: '.mvn/wrapper/maven-wrapper.properties',
  text: [
    'wrapperVersion=3.3.4',
    'distributionType=only-script',
    'distributionUrl=https://repo.maven.apache.org/maven2/org/apache/maven/apache-maven/3.10.3/apache-maven-3.10.3-bin.zip',
    'distributionSha256Sum=2de8fb0ea3128cf57d070602a2aa05821647943e1e09bd36f29eb1f7b2bd935d',
    ''
  ].join('\n')
}

const COMPOSE = {
  file: 'compose.yml',
  ecosystem: 'docker-compose',
  text: [
    'services:',
    '  floci:',
    '    image: hectorvent/floci:latest-aws',
    '  aws:',
    '    image: amazon/aws-cli',
    '  mongo:',
    '    image: mongo:7.0.50',
    '  redis:',
    '    image: "redis:latest"',
    '  sql:',
    '    image: mcr.microsoft.com/mssql/server:2022-latest',
    '  pinned:',
    '    image: busybox@sha256:abc123',
    `  app:`,
    `    image: defradigital/app:\${TAG:-latest}`,
    ''
  ].join('\n')
}

const DOCKERFILE = {
  file: 'Dockerfile',
  ecosystem: 'docker',
  text: [
    'FROM amazoncorretto:25.0.5-alpine3.24 AS corretto',
    'FROM corretto AS build',
    'FROM python:alpine AS tools',
    ''
  ].join('\n')
}

const LOG_CHECK = {
  file: '.github/scripts/package.json',
  text: '{\n  "dependencies": { "@defra/cdp-log-pipeline": "0.1.0" }\n}\n'
}

const noFiles = { wrapperFiles: [], packageJsonFiles: [], dockerFiles: [] }

const placesOf = (findings) =>
  findings.map(({ file, line, text }) => `${file}:${line} ${text}`)

describe('#unmovedPinsIn', () => {
  test("Should name the Maven release the wrapper downloads, on its distributionUrl line, saying Dependabot's maven ecosystem reads only pom.xml", () => {
    const findings = unmovedPinsIn(
      { ...noFiles, wrapperFiles: [WRAPPER] },
      ['/'],
      []
    )

    expect(
      findings.map(({ check, line, message }) => ({ check, line, message }))
    ).toEqual([
      {
        check: 'unmoved-pins',
        line: 3,
        message:
          "The Maven wrapper pins the Maven release it downloads, and no bot moves it: Dependabot's maven ecosystem reads only pom.xml."
      }
    ])
  })

  test('Should name a package.json in a folder no npm update covers, and leave one in a covered folder alone', () => {
    const findings = unmovedPinsIn(
      {
        ...noFiles,
        packageJsonFiles: [LOG_CHECK, { file: 'package.json', text: '{}\n' }]
      },
      ['/'],
      []
    )

    expect(findings.map(({ file, message }) => ({ file, message }))).toEqual([
      {
        file: '.github/scripts/package.json',
        message:
          'No Dependabot npm update covers /.github/scripts, so nothing moves the versions this package.json pins. Have tim deps dependabot give the folder an npm update (maven.npmProjectsNaming in config/dependency-sets.json), or remove the project.'
      }
    ])
  })

  test('Should name each image with no tag, no version number in its tag or a latest tag, leaving out a digest, a variable tag and an earlier build stage', () => {
    const findings = unmovedPinsIn(
      { ...noFiles, dockerFiles: [COMPOSE, DOCKERFILE] },
      ['/'],
      []
    )

    expect(placesOf(findings)).toEqual([
      'compose.yml:3 image: hectorvent/floci:latest-aws',
      'compose.yml:5 image: amazon/aws-cli',
      'compose.yml:9 image: "redis:latest"',
      'compose.yml:11 image: mcr.microsoft.com/mssql/server:2022-latest',
      'Dockerfile:3 FROM python:alpine AS tools'
    ])
  })

  test('Should name each Node version a Dockerfile writes out of the reach of tim deps node move, leaving out ARG PARENT_VERSION, an ARG built from it and a Compose file', () => {
    const dockerfile = {
      file: 'Dockerfile',
      ecosystem: 'docker',
      text: [
        'ARG PARENT_VERSION=3.2.8-node26.13.1',
        'ARG FRONTEND_NODE_VERSION=26.13.1',
        `ARG BUILD_PARENT_VERSION=\${PARENT_VERSION}`,
        'FROM node:26.13.1-bookworm-slim AS node',
        'FROM --platform=linux/amd64 defradigital/node:3.2.8-node26.13.1 AS pinned',
        `FROM defradigital/node:\${PARENT_VERSION} AS production`,
        ''
      ].join('\n')
    }
    const compose = {
      file: 'compose.yml',
      ecosystem: 'docker-compose',
      text: 'services:\n  app:\n    image: node:26.13.1-bookworm-slim\n'
    }

    const findings = unmovedPinsIn(
      { ...noFiles, dockerFiles: [dockerfile, compose] },
      ['/'],
      []
    )

    expect(placesOf(findings)).toEqual([
      'Dockerfile:2 ARG FRONTEND_NODE_VERSION=26.13.1',
      'Dockerfile:4 FROM node:26.13.1-bookworm-slim AS node',
      'Dockerfile:5 FROM --platform=linux/amd64 defradigital/node:3.2.8-node26.13.1 AS pinned'
    ])
    expect(findings[0].message).toBe(
      'This line writes a Node version that tim deps node move cannot move, so a Node move would leave it behind. Derive it from ARG PARENT_VERSION.'
    )
  })

  test('Should say a floating image names no version and how to pin it', () => {
    const [finding] = unmovedPinsIn(
      { ...noFiles, dockerFiles: [COMPOSE] },
      ['/'],
      []
    )

    expect(finding.message).toBe(
      'hectorvent/floci:latest-aws names no version, so no bot moves it and each pull takes whatever was published last. Pin a version tag, which Dependabot moves.'
    )
  })

  test('Should leave out the Maven wrapper and each floating image the accepted list names, and nothing else', () => {
    const findings = unmovedPinsIn(
      { ...noFiles, wrapperFiles: [WRAPPER], dockerFiles: [COMPOSE] },
      ['/'],
      [
        { kind: 'maven-wrapper', movedBy: 'A person.', reason: 'No bot.' },
        {
          kind: 'floating-image',
          image: 'hectorvent/floci:latest-aws',
          movedBy: 'Nothing.',
          reason: 'No versioned tag.'
        }
      ]
    )

    expect(placesOf(findings)).toEqual([
      'compose.yml:5 image: amazon/aws-cli',
      'compose.yml:9 image: "redis:latest"',
      'compose.yml:11 image: mcr.microsoft.com/mssql/server:2022-latest'
    ])
  })
})
