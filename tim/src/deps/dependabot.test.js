import { describe, test, expect } from 'vitest'
import * as yaml from 'js-yaml'
import { renderDependabotConfig } from './dependabot.js'
import { imageReferenceOf } from './docker-images.js'
import { loadDependencySets } from './dependency-sets.js'
import {
  AXE_HOLD,
  HTTPCOMPONENTS_SET,
  OUTBOUND_PROXY_SET,
  SPRINGDOC_HOLD,
  CHECKOUT_WORKSPACE_ROOT,
  fixtureDependencySets,
  fixtureDependencySetsAdding,
  fixtureDependencySetsHolding
} from '../test-support/deps-workspace.js'

const JAVA_REPO = 'trade-imports-animals-backend'

const renderNamingEveryMember = (args) =>
  renderDependabotConfig({
    packageNames: args.dependencySets.sets.flatMap(({ members }) => members),
    ...args
  })

const renderMaven = (dependencySets = fixtureDependencySets()) =>
  renderNamingEveryMember({
    repo: JAVA_REPO,
    dependencySets,
    ecosystem: 'maven'
  })

const mavenSetsWith = (dependabot) => {
  const dependencySets = fixtureDependencySets()
  return {
    ...dependencySets,
    maven: {
      ...dependencySets.maven,
      dependabot: { ...dependencySets.maven.dependabot, ...dependabot }
    }
  }
}

const renderParsed = (dependencySets = fixtureDependencySets()) =>
  yaml.load(
    renderNamingEveryMember({
      repo: 'trade-imports-animals-frontend',
      dependencySets
    })
  )

const setIgnore = (dependencyName) => ({
  'dependency-name': dependencyName,
  'update-types': [
    'version-update:semver-major',
    'version-update:semver-minor',
    'version-update:semver-patch'
  ]
})

const npmUpdate = (config) =>
  config.updates.find((update) => update['package-ecosystem'] === 'npm')

const actionsUpdate = (config) =>
  config.updates.find(
    (update) => update['package-ecosystem'] === 'github-actions'
  )

describe('#renderDependabotConfig', () => {
  test('Should list a group per repo-scoped set before the patch-and-minor catch-all', () => {
    const config = renderParsed()

    expect(Object.keys(npmUpdate(config).groups)).toEqual([
      'eslint',
      'vitest',
      'patch-and-minor'
    ])
  })

  test('Should give a set group its members as patterns and every update type', () => {
    const config = renderParsed()

    expect(npmUpdate(config).groups.vitest).toEqual({
      'applies-to': 'version-updates',
      patterns: ['vitest', '@vitest/*']
    })
  })

  test('Should keep patch and minor bumps of everything else in one group', () => {
    const config = renderParsed()

    expect(npmUpdate(config).groups['patch-and-minor']).toEqual({
      'applies-to': 'version-updates',
      'update-types': ['patch', 'minor'],
      patterns: ['*']
    })
  })

  test('Should ignore every version update of each cross-repo set member, and nothing for a set with no members', () => {
    const config = renderParsed()

    expect(npmUpdate(config).ignore).toEqual([
      setIgnore('playwright'),
      setIgnore('playwright-core'),
      setIgnore('@playwright/*'),
      setIgnore('govuk-frontend')
    ])
  })

  test('Should leave out ignore when no cross-repo set has members', () => {
    const dependencySets = fixtureDependencySets()
    const repoSetsOnly = {
      ...dependencySets,
      sets: dependencySets.sets.filter((set) => set.scope === 'repo')
    }

    const config = renderParsed(repoSetsOnly)

    expect(npmUpdate(config)).not.toHaveProperty('ignore')
  })

  test('Should ignore the held versions of a package in a repo the hold lists, after the cross-repo sets', () => {
    const config = renderParsed(fixtureDependencySetsHolding([AXE_HOLD]))

    expect(npmUpdate(config).ignore).toEqual([
      setIgnore('playwright'),
      setIgnore('playwright-core'),
      setIgnore('@playwright/*'),
      setIgnore('govuk-frontend'),
      { 'dependency-name': '@axe-core/playwright', versions: ['4.14.x'] }
    ])
  })

  test('Should keep a hold beside the ignore a cross-repo set gives the same package', () => {
    const govukHold = {
      ...AXE_HOLD,
      package: 'govuk-frontend',
      versions: '6.7.x'
    }

    const config = renderParsed(fixtureDependencySetsHolding([govukHold]))

    expect(
      npmUpdate(config).ignore.filter(
        (entry) => entry['dependency-name'] === 'govuk-frontend'
      )
    ).toEqual([
      setIgnore('govuk-frontend'),
      { 'dependency-name': 'govuk-frontend', versions: ['6.7.x'] }
    ])
  })

  test('Should leave a repo the hold does not list unchanged', () => {
    const elsewhere = { ...AXE_HOLD, repos: ['tim'] }

    const text = renderNamingEveryMember({
      repo: 'trade-imports-animals-frontend',
      dependencySets: fixtureDependencySetsHolding([elsewhere])
    })

    expect(text).toBe(
      renderNamingEveryMember({
        repo: 'trade-imports-animals-frontend',
        dependencySets: fixtureDependencySets()
      })
    )
  })

  test('Should write the ignore list for a hold when no cross-repo set has members', () => {
    const dependencySets = fixtureDependencySetsHolding([AXE_HOLD])
    const repoSetsOnly = {
      ...dependencySets,
      sets: dependencySets.sets.filter((set) => set.scope === 'repo')
    }

    const config = renderParsed(repoSetsOnly)

    expect(npmUpdate(config).ignore).toEqual([
      { 'dependency-name': '@axe-core/playwright', versions: ['4.14.x'] }
    ])
  })

  test("Should write a hold's package, date, reason, failing test, what clears it and link as comments above its entry", () => {
    const text = renderNamingEveryMember({
      repo: 'trade-imports-animals-frontend',
      dependencySets: fixtureDependencySetsHolding([AXE_HOLD])
    })

    expect(text).toContain(
      [
        '      # held: @axe-core/playwright, since 2026-11-19',
        "      # axe 4.14 flags govuk-frontend's enhanced file upload button, which no",
        '      # govuk-frontend release fixes yet.',
        '      # Failing test: FIT accessibility tests (label-content-name-mismatch)',
        '      # Lift it with tim deps lift when a newer @axe-core/playwright or',
        '      # govuk-frontend clears it.',
        '      # https://github.com/DEFRA/trade-imports-animals-frontend/pull/492',
        "      - dependency-name: '@axe-core/playwright'",
        '        versions:',
        "          - '4.14.x'",
        ''
      ].join('\n')
    )
  })

  test('Should say only the held package clears a hold with no clashesWith, and write no link line without a link', () => {
    const { clashesWith, link, ...plainHold } = AXE_HOLD

    const text = renderNamingEveryMember({
      repo: 'trade-imports-animals-frontend',
      dependencySets: fixtureDependencySetsHolding([plainHold])
    })

    expect(text).toContain(
      [
        '      # Failing test: FIT accessibility tests (label-content-name-mismatch)',
        '      # Lift it with tim deps lift when a newer @axe-core/playwright clears',
        '      # it.',
        "      - dependency-name: '@axe-core/playwright'"
      ].join('\n')
    )
  })

  test('Should keep the npm schedule, limit and versioning strategy, with no allow', () => {
    const update = npmUpdate(renderParsed())

    expect({
      directory: update.directory,
      limit: update['open-pull-requests-limit'],
      schedule: update.schedule,
      versioningStrategy: update['versioning-strategy'],
      allow: update.allow
    }).toEqual({
      directory: '/',
      limit: 10,
      schedule: {
        interval: 'daily',
        time: '10:30',
        timezone: 'Europe/London'
      },
      versioningStrategy: 'increase',
      allow: undefined
    })
  })

  test('Should point npm at the given folder and GitHub Actions at each given folder', () => {
    const config = yaml.load(
      renderNamingEveryMember({
        repo: 'tim',
        dependencySets: fixtureDependencySets(),
        directories: { npm: ['/tim'], actions: ['/', '/.github/actions/*'] }
      })
    )

    expect({
      npm: npmUpdate(config).directory,
      actions: actionsUpdate(config).directories,
      actionsDirectory: actionsUpdate(config).directory
    }).toEqual({
      npm: '/tim',
      actions: ['/', '/.github/actions/*'],
      actionsDirectory: undefined
    })
  })

  test('Should apply the cooldown to npm and GitHub Actions', () => {
    const dependencySets = fixtureDependencySets()
    const fiveDays = {
      ...dependencySets,
      defaults: { ...dependencySets.defaults, cooldownDays: 5 }
    }

    const config = renderParsed(fiveDays)

    expect([
      npmUpdate(config).cooldown,
      actionsUpdate(config).cooldown
    ]).toEqual([{ 'default-days': 5 }, { 'default-days': 5 }])
  })

  test('Should keep the GitHub Actions update with its patch-and-minor group', () => {
    const update = actionsUpdate(renderParsed())

    expect({
      directory: update.directory,
      groups: update.groups,
      schedule: update.schedule
    }).toEqual({
      directory: '/',
      groups: {
        'patch-and-minor': {
          'applies-to': 'version-updates',
          'update-types': ['patch', 'minor'],
          patterns: ['*']
        }
      },
      schedule: {
        interval: 'daily',
        time: '10:30',
        timezone: 'Europe/London'
      }
    })
  })

  test("Should write each set's reason as a comment above its group", () => {
    const text = renderNamingEveryMember({
      repo: 'trade-imports-animals-frontend',
      dependencySets: fixtureDependencySets()
    })

    expect(text).toContain(
      '      # @vitest/coverage-v8 and the other @vitest packages pin the exact\n      # vitest version they were released with.\n      vitest:\n'
    )
  })

  test('Should name the command that regenerates the file in its header', () => {
    const text = renderNamingEveryMember({
      repo: 'trade-imports-animals-frontend',
      dependencySets: fixtureDependencySets()
    })

    expect(text.split('\n')[0]).toBe(
      '# Generated by `tim deps dependabot trade-imports-animals-frontend --write` from'
    )
  })
})

const mavenUpdate = (config) =>
  config.updates.find((update) => update['package-ecosystem'] === 'maven')

describe('#renderDependabotConfig for Maven', () => {
  test('Should give the Maven update its folder, limit, cooldown and schedule, with no groups, ignore or allow', () => {
    const config = yaml.load(renderMaven())

    expect(config.updates.map((update) => update['package-ecosystem'])).toEqual(
      ['maven', 'github-actions']
    )
    expect(mavenUpdate(config)).toEqual({
      'package-ecosystem': 'maven',
      directory: '/',
      'open-pull-requests-limit': 10,
      cooldown: { 'default-days': 7 },
      schedule: {
        interval: 'weekly',
        time: '10:30',
        timezone: 'Europe/London'
      },
      allow: undefined
    })
  })

  test('Should give GitHub Actions the Maven schedule and the cooldown, with no groups', () => {
    const config = yaml.load(renderMaven())

    expect(actionsUpdate(config)).toEqual({
      'package-ecosystem': 'github-actions',
      directory: '/',
      cooldown: { 'default-days': 7 },
      schedule: {
        interval: 'weekly',
        time: '10:30',
        timezone: 'Europe/London'
      }
    })
  })

  test('Should ignore the held versions of a Maven package in a repo the hold lists', () => {
    const config = yaml.load(
      renderMaven(fixtureDependencySetsHolding([SPRINGDOC_HOLD]))
    )

    expect(mavenUpdate(config).ignore).toEqual([
      {
        'dependency-name': 'org.springdoc:springdoc-openapi-starter-webmvc-ui',
        versions: ['[3.0.0,4.0.0)']
      }
    ])
  })

  test("Should write a Maven hold's package, date, reason, failing test, what clears it and link as comments above its entry", () => {
    const text = renderMaven(fixtureDependencySetsHolding([SPRINGDOC_HOLD]))

    expect(text).toContain(
      [
        '    # A held package stays at its current version: Dependabot does not propose',
        '    # the versions it breaks, security fixes among them.',
        '    ignore:',
        '      # held: org.springdoc:springdoc-openapi-starter-webmvc-ui, since 2026-11-27',
        '      # springdoc-openapi 3 needs Spring Boot 4, and the service runs Spring',
        '      # Boot 3.5.',
        '      # Failing test: E2E Tests',
        '      # Lift it with tim deps lift when a newer',
        '      # org.springdoc:springdoc-openapi-starter-webmvc-ui or',
        '      # org.springframework.boot:spring-boot-starter-parent clears it.',
        '      # https://github.com/DEFRA/trade-imports-animals-backend/pull/144',
        "      - dependency-name: 'org.springdoc:springdoc-openapi-starter-webmvc-ui'",
        '        versions:',
        "          - '[3.0.0,4.0.0)'",
        ''
      ].join('\n')
    )
  })

  test('Should leave the Maven update without ignore when the hold lists another repo', () => {
    const elsewhere = { ...SPRINGDOC_HOLD, repos: ['trade-imports-stub'] }

    const text = renderMaven(fixtureDependencySetsHolding([elsewhere]))

    expect(text).toBe(renderMaven())
  })

  test('Should leave an npm hold out of the Maven update, and a Maven hold out of the npm update', () => {
    const bothRepos = { ...AXE_HOLD, repos: [JAVA_REPO] }
    const springdocInFrontend = {
      ...SPRINGDOC_HOLD,
      repos: ['trade-imports-animals-frontend']
    }

    expect({
      maven: renderMaven(fixtureDependencySetsHolding([bothRepos])),
      npm: renderNamingEveryMember({
        repo: 'trade-imports-animals-frontend',
        dependencySets: fixtureDependencySetsHolding([springdocInFrontend])
      })
    }).toEqual({
      maven: renderMaven(),
      npm: renderNamingEveryMember({
        repo: 'trade-imports-animals-frontend',
        dependencySets: fixtureDependencySets()
      })
    })
  })

  test('Should group patch and minor bumps of Maven and GitHub Actions when the config asks', () => {
    const config = yaml.load(
      renderMaven(mavenSetsWith({ groupPatchAndMinor: true }))
    )

    const patchAndMinor = {
      'patch-and-minor': {
        'applies-to': 'version-updates',
        'update-types': ['patch', 'minor'],
        patterns: ['*']
      }
    }
    expect([mavenUpdate(config).groups, actionsUpdate(config).groups]).toEqual([
      patchAndMinor,
      patchAndMinor
    ])
  })

  test('Should list a group per Maven repo-scoped set, with every update type, before the patch-and-minor catch-all', () => {
    const withSet = fixtureDependencySetsAdding([HTTPCOMPONENTS_SET])
    const dependencySets = {
      ...withSet,
      maven: {
        ...withSet.maven,
        dependabot: { ...withSet.maven.dependabot, groupPatchAndMinor: true }
      }
    }

    const config = yaml.load(renderMaven(dependencySets))

    expect(mavenUpdate(config).groups).toEqual({
      'apache-httpcomponents': {
        'applies-to': 'version-updates',
        patterns: [
          'org.apache.httpcomponents.client5:*',
          'org.apache.httpcomponents.core5:*'
        ]
      },
      'patch-and-minor': {
        'applies-to': 'version-updates',
        'update-types': ['patch', 'minor'],
        patterns: ['*']
      }
    })
  })

  test('Should list only the Maven set groups when patch and minor bumps are not grouped', () => {
    const config = yaml.load(
      renderMaven(fixtureDependencySetsAdding([HTTPCOMPONENTS_SET]))
    )

    expect(Object.keys(mavenUpdate(config).groups)).toEqual([
      'apache-httpcomponents'
    ])
  })

  test("Should write a Maven set's reason as a comment above its group", () => {
    const text = renderMaven(fixtureDependencySetsAdding([HTTPCOMPONENTS_SET]))

    expect(text).toContain(
      '      # httpclient5 fails at runtime on an older httpcore5.\n      apache-httpcomponents:\n'
    )
  })

  test('Should leave a Maven set out of the npm update', () => {
    const text = renderNamingEveryMember({
      repo: 'trade-imports-animals-frontend',
      dependencySets: fixtureDependencySetsAdding([HTTPCOMPONENTS_SET])
    })

    expect(text).toBe(
      renderNamingEveryMember({
        repo: 'trade-imports-animals-frontend',
        dependencySets: fixtureDependencySets()
      })
    )
  })

  test('Should apply defaults.cooldownDays to Maven and GitHub Actions', () => {
    const dependencySets = fixtureDependencySets()
    const threeDays = {
      ...dependencySets,
      defaults: { ...dependencySets.defaults, cooldownDays: 3 }
    }

    const config = yaml.load(renderMaven(threeDays))

    expect([
      mavenUpdate(config).cooldown,
      actionsUpdate(config).cooldown
    ]).toEqual([{ 'default-days': 3 }, { 'default-days': 3 }])
  })

  test('Should name the Java repo in the header', () => {
    expect(renderMaven().split('\n')[0]).toBe(
      '# Generated by `tim deps dependabot trade-imports-animals-backend --write` from'
    )
  })
})

const dockerFile = (path, ecosystem, ...references) => ({
  path,
  ecosystem,
  images: references.map(imageReferenceOf).filter(Boolean)
})

const renderWithDocker = (
  dockerFiles,
  { dependencySets = fixtureDependencySets(), ecosystem = 'npm' } = {}
) =>
  renderNamingEveryMember({
    repo: 'trade-imports-performance-tests',
    dependencySets,
    ecosystem,
    dockerFiles
  })

const updateFor = (config, ecosystem) =>
  config.updates.find((update) => update['package-ecosystem'] === ecosystem)

const WEEKLY = { interval: 'weekly', time: '10:30', timezone: 'Europe/London' }

const playwrightMovingItsImage = () => {
  const dependencySets = fixtureDependencySets()
  return {
    ...dependencySets,
    sets: dependencySets.sets.map((set) =>
      set.name === 'playwright'
        ? { ...set, images: ['mcr.microsoft.com/playwright'] }
        : set
    )
  }
}

describe('#renderDependabotConfig for Docker images', () => {
  test('Should add a docker update for the folder of a Dockerfile, with the Docker limit and schedule and the cooldown, after GitHub Actions', () => {
    const config = yaml.load(
      renderWithDocker([dockerFile('Dockerfile', 'docker', 'grafana/k6:2.3.0')])
    )

    expect(config.updates.map((update) => update['package-ecosystem'])).toEqual(
      ['npm', 'github-actions', 'docker']
    )
    expect(updateFor(config, 'docker')).toEqual({
      'package-ecosystem': 'docker',
      directory: '/',
      'open-pull-requests-limit': 10,
      cooldown: { 'default-days': 7 },
      schedule: WEEKLY
    })
  })

  test('Should add a docker-compose update listing every folder that holds a Compose file, sorted', () => {
    const config = yaml.load(
      renderWithDocker([
        dockerFile(
          'docker/stack/infrastructure.compose.yml',
          'docker-compose',
          'redis:7.2.3'
        ),
        dockerFile('compose.yml', 'docker-compose', 'mongo:7.0.28')
      ])
    )

    expect(updateFor(config, 'docker-compose')).toEqual({
      'package-ecosystem': 'docker-compose',
      directories: ['/', '/docker/stack'],
      'open-pull-requests-limit': 10,
      cooldown: { 'default-days': 7 },
      schedule: WEEKLY
    })
  })

  test('Should add no Docker update for files whose images a set moves or a variable sets', () => {
    const text = renderWithDocker([
      dockerFile(
        'Dockerfile',
        'docker',
        'defradigital/node:3.2.13-node26.15.1'
      ),
      dockerFile(
        'compose.yml',
        'docker-compose',
        // eslint-disable-next-line no-template-curly-in-string -- the variable is the input under test
        'defradigital/trade-imports-stub:${TRADE_IMPORTS_STUB:-latest}'
      )
    ])

    expect(text).toBe(renderWithDocker([]))
  })

  test('Should group one image written in Compose files in two folders, so one pull request moves both', () => {
    const config = yaml.load(
      renderWithDocker([
        dockerFile(
          'compose.yml',
          'docker-compose',
          'redis:7.2.3',
          'mongo:7.0.28'
        ),
        dockerFile(
          'docker/stack/infrastructure.compose.yml',
          'docker-compose',
          'redis:7.2.3'
        )
      ])
    )

    expect(updateFor(config, 'docker-compose').groups).toEqual({
      redis: { 'applies-to': 'version-updates', patterns: ['redis'] }
    })
  })

  test('Should name a group by the image without its registry, the name Dependabot matches', () => {
    const config = yaml.load(
      renderWithDocker([
        dockerFile(
          'a/compose.yml',
          'docker-compose',
          'mcr.microsoft.com/mssql/server:2022-latest'
        ),
        dockerFile(
          'b/compose.yml',
          'docker-compose',
          'mcr.microsoft.com/mssql/server:2022-CU14-ubuntu-22.04'
        )
      ])
    )

    expect(updateFor(config, 'docker-compose').groups).toEqual({
      'mssql-server': {
        'applies-to': 'version-updates',
        patterns: ['mssql/server']
      }
    })
  })

  test('Should ignore an image a set moves when it sits beside one Dependabot moves, with the set reason as a comment', () => {
    const text = renderWithDocker(
      [
        dockerFile(
          'Dockerfile',
          'docker',
          'zaproxy/zap-stable:2.17.0',
          'mcr.microsoft.com/playwright:v1.66.1-jammy'
        )
      ],
      { dependencySets: playwrightMovingItsImage() }
    )

    expect(updateFor(yaml.load(text), 'docker').ignore).toEqual([
      setIgnore('playwright')
    ])
    expect(text).toContain(
      '      # playwright\n      # The frontends record traces that the tests repo and tim read, and a\n'
    )
  })

  test('Should put the docker and docker-compose updates in one multi-ecosystem group, with no pull request limit of their own, when one image is written in both', () => {
    const config = yaml.load(
      renderWithDocker([
        dockerFile('Dockerfile', 'docker', 'grafana/k6:2.3.0'),
        dockerFile(
          'compose.yml',
          'docker-compose',
          'grafana/k6:2.3.0',
          'nginx:1.29-alpine'
        )
      ])
    )

    expect({
      groups: config['multi-ecosystem-groups'],
      docker: updateFor(config, 'docker'),
      compose: updateFor(config, 'docker-compose')
    }).toEqual({
      groups: { 'docker-images': { schedule: WEEKLY } },
      docker: {
        'package-ecosystem': 'docker',
        directory: '/',
        cooldown: { 'default-days': 7 },
        'multi-ecosystem-group': 'docker-images',
        patterns: ['*']
      },
      compose: {
        'package-ecosystem': 'docker-compose',
        directory: '/',
        cooldown: { 'default-days': 7 },
        'multi-ecosystem-group': 'docker-images',
        patterns: ['*']
      }
    })
  })

  test('Should add Docker updates to a Maven repo too, with the default cooldown', () => {
    const config = yaml.load(
      renderWithDocker(
        [dockerFile('Dockerfile', 'docker', 'amazoncorretto:25-alpine')],
        { ecosystem: 'maven' }
      )
    )

    expect(config.updates.map((update) => update['package-ecosystem'])).toEqual(
      ['maven', 'github-actions', 'docker']
    )
  })
})

describe("#renderDependabotConfig for Docker images, with the workspace's own sets", () => {
  const workspaceSets = () => loadDependencySets(CHECKOUT_WORKSPACE_ROOT)

  test('Should ignore the DEFRA Node base image with the Node set, in a folder Dependabot scans', () => {
    const config = yaml.load(
      renderWithDocker(
        [
          dockerFile(
            'Dockerfile',
            'docker',
            'defradigital/node:3.2.13-node26.15.1',
            'grafana/k6:2.3.0'
          )
        ],
        { dependencySets: workspaceSets() }
      )
    )

    expect(
      updateFor(config, 'docker').ignore.map(
        (entry) => entry['dependency-name']
      )
    ).toEqual(['defradigital/node'])
  })

  test('Should add no Docker update for a Dockerfile built only from the DEFRA Node base image and the Playwright image', () => {
    const config = yaml.load(
      renderWithDocker(
        [
          dockerFile(
            'Dockerfile',
            'docker',
            'defradigital/node:3.2.13-node26.15.1',
            'mcr.microsoft.com/playwright:v1.66.1-jammy'
          )
        ],
        { dependencySets: workspaceSets() }
      )
    )

    expect(updateFor(config, 'docker')).toBeUndefined()
  })
})

const renderNaming = (packageNames) =>
  renderDependabotConfig({
    repo: 'trade-imports-animals-frontend',
    dependencySets: fixtureDependencySetsAdding([OUTBOUND_PROXY_SET]),
    packageNames
  })

describe('#renderDependabotConfig for the packages a repo names', () => {
  test('Should list a group only for each repo-scoped set a named package matches', () => {
    const config = yaml.load(renderNaming(['undici', '@vitest/coverage-v8']))

    expect(Object.keys(npmUpdate(config).groups)).toEqual([
      'vitest',
      'outbound-proxy',
      'patch-and-minor'
    ])
  })

  test('Should write no set group, set reason or set-ordering comment when no named package matches a set', () => {
    const text = renderNaming(['@hapi/hapi'])

    expect({
      groups: Object.keys(npmUpdate(yaml.load(text)).groups),
      mentionsProxy: text.includes(OUTBOUND_PROXY_SET.reason),
      mentionsSetOrder: text.includes(
        '# Dependabot puts a dependency in the first group'
      )
    }).toEqual({
      groups: ['patch-and-minor'],
      mentionsProxy: false,
      mentionsSetOrder: false
    })
  })
})

const TOMCAT_SET = {
  name: 'tomcat',
  members: ['org.apache.tomcat.embed:*', 'org.apache.tomcat:*'],
  scope: 'repo',
  policy: 'ci-is-enough',
  line: '10.1',
  reason: 'Spring Boot 3.5 supports only Tomcat 10.1.'
}

describe('#renderDependabotConfig for a Maven set that stays on one line', () => {
  test("Should ignore every release of each member from the line's next minor on, before the holds", () => {
    const dependencySets = fixtureDependencySetsAdding([TOMCAT_SET])

    const config = yaml.load(
      renderMaven({ ...dependencySets, holds: [SPRINGDOC_HOLD] })
    )

    expect(mavenUpdate(config).ignore).toEqual([
      {
        'dependency-name': 'org.apache.tomcat.embed:*',
        versions: ['[10.2,)']
      },
      { 'dependency-name': 'org.apache.tomcat:*', versions: ['[10.2,)'] },
      {
        'dependency-name': 'org.springdoc:springdoc-openapi-starter-webmvc-ui',
        versions: ['[3.0.0,4.0.0)']
      }
    ])
  })

  test('Should say why a line set is ignored, and name the set and its line above its entries', () => {
    const text = renderMaven(fixtureDependencySetsAdding([TOMCAT_SET]))

    expect(text).toContain(
      [
        "    # A set with a line stays on it: Dependabot proposes only that line's",
        '    # releases, security fixes among them.',
        '    ignore:',
        '      # tomcat stays on 10.1',
        "      - dependency-name: 'org.apache.tomcat.embed:*'"
      ].join('\n')
    )
  })

  test('Should still group a line set, so its members move in one pull request', () => {
    const config = yaml.load(
      renderMaven(fixtureDependencySetsAdding([TOMCAT_SET]))
    )

    expect(mavenUpdate(config).groups.tomcat).toEqual({
      'applies-to': 'version-updates',
      patterns: ['org.apache.tomcat.embed:*', 'org.apache.tomcat:*']
    })
  })
})

describe('#renderDependabotConfig for a Maven repo with npm projects', () => {
  test('Should add an npm update for the given folders between the Maven and GitHub Actions updates', () => {
    const config = yaml.load(
      renderDependabotConfig({
        repo: JAVA_REPO,
        dependencySets: fixtureDependencySets(),
        ecosystem: 'maven',
        directories: {
          maven: '/',
          npm: ['/.github/scripts'],
          actions: ['/']
        },
        packageNames: ['@defra/cdp-log-pipeline']
      })
    )

    expect(
      config.updates.map((update) => [
        update['package-ecosystem'],
        update.directory,
        update.schedule.interval
      ])
    ).toEqual([
      ['maven', '/', 'weekly'],
      ['npm', '/.github/scripts', 'daily'],
      ['github-actions', '/', 'weekly']
    ])
  })
})
