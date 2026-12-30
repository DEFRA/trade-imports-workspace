import { describe, test, expect, afterEach } from 'vitest'
import { readFileSync, rmSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import {
  holdEcosystemOf,
  loadDependencySets,
  mavenReposInScope,
  reposInScope,
  writeHolds
} from './dependency-sets.js'
import {
  AXE_HOLD,
  HTTPCOMPONENTS_SET,
  MOJ_SASS_IMPORTER_APPROVAL,
  SPRINGDOC_APPROVAL,
  SPRINGDOC_HOLD,
  CHECKOUT_WORKSPACE_ROOT,
  createDepsWorkspace,
  fixtureDependencySets,
  fixtureDependencySetsAdding,
  fixtureDependencySetsApproving,
  fixtureDependencySetsHolding,
  fixtureDependencySetsText
} from '../test-support/deps-workspace.js'

let root

afterEach(() => {
  if (root) rmSync(root, { recursive: true, force: true })
  root = undefined
})

const setsWith = (change) => change(fixtureDependencySets())

describe('#loadDependencySets', () => {
  test("Should accept the workspace's own config/dependency-sets.json", () => {
    const { sets } = loadDependencySets(CHECKOUT_WORKSPACE_ROOT)

    expect(sets.length).toBeGreaterThan(0)
  })

  test('Should read each set with its name, scope and policy', () => {
    root = createDepsWorkspace()

    const { sets } = loadDependencySets(root)

    expect(
      sets.map(({ name, scope, policy }) => ({ name, scope, policy }))
    ).toEqual([
      { name: 'eslint', scope: 'repo', policy: 'ci-is-enough' },
      { name: 'vitest', scope: 'repo', policy: 'ci-is-enough' },
      { name: 'playwright', scope: 'cross-repo', policy: 'ci-is-enough' },
      {
        name: 'govuk-frontend',
        scope: 'cross-repo',
        policy: 'changelog-driven'
      },
      { name: 'node', scope: 'cross-repo', policy: 'ci-is-enough' }
    ])
  })

  test('Should read the runtime of the node set: its images, tag pattern, major policy and repos', () => {
    root = createDepsWorkspace()

    const { sets } = loadDependencySets(root)

    expect(sets.find(({ name }) => name === 'node').runtime).toEqual({
      images: ['defradigital/node', 'defradigital/node-development'],
      tagPattern:
        '^(?<image>\\d+\\.\\d+\\.\\d+)-node(?<node>\\d+\\.\\d+\\.\\d+)$',
      parkedMajorFlagAfterDays: 60,
      majorPolicy: 'changelog-driven',
      securityReleasesSkipCooldown: true,
      repos: { stack: 'node', include: ['tim'], exclude: [] }
    })
  })

  const nodeSetWithRuntime = (change) =>
    setsWith((config) => ({
      ...config,
      sets: config.sets.map((set) =>
        set.name === 'node' ? { ...set, runtime: change(set.runtime) } : set
      )
    }))

  test.each([
    [
      'a tag pattern that is not a regular expression',
      (runtime) => ({ ...runtime, tagPattern: '^(?<image>' }),
      'sets.4.runtime.tagPattern must be a regular expression'
    ],
    [
      'a tag pattern that does not capture the Node version',
      (runtime) => ({ ...runtime, tagPattern: '^(?<image>\\d+)$' }),
      'sets.4.runtime.tagPattern must capture the image release as (?<image>…) and the Node version as (?<node>…)'
    ],
    [
      'a parked major flag of no days',
      (runtime) => ({ ...runtime, parkedMajorFlagAfterDays: 0 }),
      'sets.4.runtime.parkedMajorFlagAfterDays must be a whole number of days above 0'
    ],
    [
      'no repos',
      ({ repos, ...runtime }) => runtime,
      'sets.4.runtime.repos Invalid input: expected object, received undefined'
    ],
    [
      'a field it does not know',
      (runtime) => ({ ...runtime, cooldownDays: 0 }),
      'sets.4.runtime Unrecognized key: "cooldownDays"'
    ]
  ])('Should refuse a runtime with %s', (_case, change, message) => {
    root = createDepsWorkspace({ dependencySets: nodeSetWithRuntime(change) })

    expect(() => loadDependencySets(root)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message: `config/dependency-sets.json: ${message}`
      })
    )
  })

  test('Should refuse a set whose scope is neither repo nor cross-repo, naming where', () => {
    root = createDepsWorkspace({
      dependencySets: setsWith((config) => ({
        ...config,
        sets: [{ ...config.sets[0], scope: 'workspace' }]
      }))
    })

    expect(() => loadDependencySets(root)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message: expect.stringMatching(
          /^config\/dependency-sets\.json: sets\.0\.scope /
        )
      })
    )
  })

  test('Should refuse a member that is not an npm package name', () => {
    root = createDepsWorkspace({
      dependencySets: setsWith((config) => ({
        ...config,
        sets: [{ ...config.sets[0], members: ["eslint'"] }]
      }))
    })

    expect(() => loadDependencySets(root)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message:
          'config/dependency-sets.json: sets.0.members.0 must be an npm package name or a Maven groupId:artifactId, with * as a wildcard'
      })
    )
  })

  test('Should read a repo-scoped set of Maven groupId:artifactId patterns', () => {
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsAdding([HTTPCOMPONENTS_SET])
    })

    const { sets } = loadDependencySets(root)

    expect(sets.at(-1)).toEqual(HTTPCOMPONENTS_SET)
  })

  test('Should refuse a set that mixes npm and Maven members', () => {
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsAdding([
        { ...HTTPCOMPONENTS_SET, members: ['vitest', 'org.example:*'] }
      ])
    })

    expect(() => loadDependencySets(root)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message:
          'config/dependency-sets.json: sets.5.members must all be npm package names or all be Maven groupId:artifactId patterns'
      })
    )
  })

  test('Should refuse a cross-repo set of Maven members', () => {
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsAdding([
        { ...HTTPCOMPONENTS_SET, scope: 'cross-repo' }
      ])
    })

    expect(() => loadDependencySets(root)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message:
          'config/dependency-sets.json: sets.5.scope must be repo for a set of Maven packages: Dependabot moves them as one group in each repo'
      })
    )
  })

  test('Should read a Maven set whose groupId holds a wildcard', () => {
    const jacksonSet = {
      ...HTTPCOMPONENTS_SET,
      name: 'jackson',
      members: ['com.fasterxml.jackson.*:*']
    }
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsAdding([jacksonSet])
    })

    const { sets } = loadDependencySets(root)

    expect(sets.at(-1)).toEqual(jacksonSet)
  })

  test('Should read the Docker images a set moves', () => {
    const playwrightImage = setsWith((config) => ({
      ...config,
      sets: config.sets.map((set) =>
        set.name === 'playwright'
          ? { ...set, images: ['mcr.microsoft.com/playwright'] }
          : set
      )
    }))
    root = createDepsWorkspace({ dependencySets: playwrightImage })

    const { sets } = loadDependencySets(root)

    expect(sets.find(({ name }) => name === 'playwright').images).toEqual([
      'mcr.microsoft.com/playwright'
    ])
  })

  test('Should refuse a set image with a tag, naming where', () => {
    root = createDepsWorkspace({
      dependencySets: setsWith((config) => ({
        ...config,
        sets: [{ ...config.sets[0], images: ['grafana/k6:2.3.0'] }]
      }))
    })

    expect(() => loadDependencySets(root)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message:
          'config/dependency-sets.json: sets.0.images.0 must be a Docker image with no tag, such as mcr.microsoft.com/playwright'
      })
    )
  })

  test('Should read the Docker schedule and pull request limit', () => {
    root = createDepsWorkspace()

    const { docker } = loadDependencySets(root)

    expect(docker).toEqual({
      dependabot: {
        schedule: {
          interval: 'weekly',
          time: '10:30',
          timezone: 'Europe/London'
        },
        openPullRequestsLimit: 10
      }
    })
  })

  test('Should read the repos whose actions may be used at @main, and none when the file names none', () => {
    const named = createDepsWorkspace({
      dependencySets: setsWith((config) => ({
        ...config,
        actions: { mainBranchAllowed: ['DEFRA/cdp-build-action'] }
      }))
    })
    root = createDepsWorkspace()

    const allowed = [
      loadDependencySets(named).actions,
      loadDependencySets(root).actions
    ]
    rmSync(named, { recursive: true, force: true })

    expect(allowed).toEqual([
      { mainBranchAllowed: ['DEFRA/cdp-build-action'] },
      { mainBranchAllowed: [] }
    ])
  })

  test('Should refuse a repo allowed @main that is not a GitHub owner/name', () => {
    root = createDepsWorkspace({
      dependencySets: setsWith((config) => ({
        ...config,
        actions: { mainBranchAllowed: ['cdp-build-action'] }
      }))
    })

    expect(() => loadDependencySets(root)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message:
          'config/dependency-sets.json: actions.mainBranchAllowed.0 must be a GitHub owner/name, such as DEFRA/cdp-build-action'
      })
    )
  })

  test('Should refuse a Maven cooldown of its own, since Maven takes defaults.cooldownDays', () => {
    root = createDepsWorkspace({
      dependencySets: setsWith((config) => ({
        ...config,
        maven: {
          ...config.maven,
          dependabot: { ...config.maven.dependabot, cooldownDays: 3 }
        }
      }))
    })

    expect(() => loadDependencySets(root)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message:
          'config/dependency-sets.json: maven.dependabot Unrecognized key: "cooldownDays"'
      })
    )
  })

  test('Should refuse two sets with the same name', () => {
    root = createDepsWorkspace({
      dependencySets: setsWith((config) => ({
        ...config,
        sets: [config.sets[0], config.sets[0]]
      }))
    })

    expect(() => loadDependencySets(root)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message:
          'config/dependency-sets.json: two sets are called "eslint". Give each set its own name.'
      })
    )
  })

  test('Should read each hold with every field it records', () => {
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsHolding([AXE_HOLD])
    })

    const { holds } = loadDependencySets(root)

    expect(holds).toEqual([AXE_HOLD])
  })

  test('Should read a Maven hold on a groupId:artifactId at a Maven range', () => {
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsHolding([SPRINGDOC_HOLD])
    })

    const { holds } = loadDependencySets(root)

    expect(holds).toEqual([SPRINGDOC_HOLD])
  })

  test('Should refuse a file with no maven section', () => {
    const { maven, ...withoutMaven } = fixtureDependencySets()
    root = createDepsWorkspace({ dependencySets: withoutMaven })

    expect(() => loadDependencySets(root)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message: expect.stringMatching(/^config\/dependency-sets\.json: maven /)
      })
    )
  })

  test('Should accept a hold without clashesWith or link', () => {
    const { clashesWith, link, ...plainHold } = AXE_HOLD
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsHolding([plainHold])
    })

    const { holds } = loadDependencySets(root)

    expect(holds).toEqual([plainHold])
  })

  test.each([
    [
      'a wildcard package',
      { package: '@axe-core/*' },
      'holds.0.package must be an exact npm package name, or a Maven groupId:artifactId'
    ],
    [
      'a Maven coordinate with a wildcard',
      { package: 'org.springdoc:springdoc-openapi*' },
      'holds.0.package must be an exact npm package name, or a Maven groupId:artifactId'
    ],
    [
      'a Maven coordinate held at an npm range',
      { package: 'org.springdoc:springdoc-openapi-common', versions: '3.x' },
      'holds.0.versions must be a Maven version range, such as [3.0.0,4.0.0)'
    ],
    [
      'an npm package held at a Maven range',
      { versions: '[4.14.0,4.15.0)' },
      'holds.0.versions must be a version range npm understands, such as 4.14.x'
    ],
    [
      'versions with a quote mark',
      { versions: "4.14.x'" },
      'holds.0.versions must be a Dependabot version range, such as 4.14.x, with no quote marks'
    ],
    [
      'versions npm cannot read as a range',
      { versions: 'four point fourteen' },
      'holds.0.versions must be a version range npm understands, such as 4.14.x'
    ],
    ['no repos', { repos: [] }, 'holds.0.repos must name at least one repo'],
    [
      'an empty failing test',
      { failingTest: '' },
      'holds.0.failingTest must name the test or check the new version breaks'
    ],
    [
      'a link that is not a URL',
      { link: 'pr 492' },
      'holds.0.link must be a URL'
    ],
    [
      'a since that is not a date',
      { since: '19 Nov' },
      'holds.0.since must be YYYY-MM-DD'
    ]
  ])('Should refuse a hold with %s, naming where', (_case, change, message) => {
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsHolding([{ ...AXE_HOLD, ...change }])
    })

    expect(() => loadDependencySets(root)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message: `config/dependency-sets.json: ${message}`
      })
    )
  })

  test('Should refuse a file with no holds list', () => {
    const { holds, ...withoutHolds } = fixtureDependencySets()
    root = createDepsWorkspace({ dependencySets: withoutHolds })

    expect(() => loadDependencySets(root)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message: expect.stringMatching(/^config\/dependency-sets\.json: holds /)
      })
    )
  })

  test('Should refuse two holds on one package', () => {
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsHolding([AXE_HOLD, AXE_HOLD])
    })

    expect(() => loadDependencySets(root)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message:
          'config/dependency-sets.json: @axe-core/playwright is held twice. Keep one hold per package.'
      })
    )
  })

  test('Should read no approved changes from a file without the list', () => {
    root = createDepsWorkspace()

    const { approvedChanges } = loadDependencySets(root)

    expect(approvedChanges).toEqual([])
  })

  test('Should read each approved change with every field it records', () => {
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsApproving([
        MOJ_SASS_IMPORTER_APPROVAL,
        SPRINGDOC_APPROVAL
      ])
    })

    const { approvedChanges } = loadDependencySets(root)

    expect(approvedChanges).toEqual([
      MOJ_SASS_IMPORTER_APPROVAL,
      SPRINGDOC_APPROVAL
    ])
  })

  test.each([
    [
      'a wildcard package',
      { package: '@ministryofjustice/*' },
      'approvedChanges.0.package must be an exact npm package name, or a Maven groupId:artifactId'
    ],
    [
      'versions npm cannot read as a range',
      { versions: 'thirteen' },
      'approvedChanges.0.versions must be a version range npm understands, such as 4.14.x'
    ],
    [
      'versions with a quote mark',
      { versions: "13.x'" },
      'approvedChanges.0.versions must be a version range, such as 13.x, with no quote marks'
    ],
    [
      'no repos',
      { repos: [] },
      'approvedChanges.0.repos must name at least one repo'
    ],
    [
      'an empty change',
      { change: '' },
      'approvedChanges.0.change must say exactly what change is approved'
    ],
    [
      'an empty in-place pattern',
      { inPlacePattern: '' },
      'approvedChanges.0.inPlacePattern must be a fixed string the repo holds once the change is in it'
    ],
    [
      'no approver',
      { approvedBy: '' },
      'approvedChanges.0.approvedBy must name the person who approved it'
    ],
    [
      'an approval date that is not a date',
      { approvedOn: '15 Dec' },
      'approvedChanges.0.approvedOn must be YYYY-MM-DD'
    ],
    [
      'an empty reason',
      { reason: '' },
      'approvedChanges.0.reason must say why the change is approved'
    ]
  ])(
    'Should refuse an approved change with %s, naming where',
    (_case, change, message) => {
      root = createDepsWorkspace({
        dependencySets: fixtureDependencySetsApproving([
          { ...MOJ_SASS_IMPORTER_APPROVAL, ...change }
        ])
      })

      expect(() => loadDependencySets(root)).toThrow(
        expect.objectContaining({
          code: 'PARSE',
          message: `config/dependency-sets.json: ${message}`
        })
      )
    }
  )

  test('Should refuse an approved change with a field it does not know', () => {
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsApproving([
        { ...MOJ_SASS_IMPORTER_APPROVAL, alsoApproves: 'anything' }
      ])
    })

    expect(() => loadDependencySets(root)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message: expect.stringMatching(
          /^config\/dependency-sets\.json: approvedChanges\.0 /
        )
      })
    )
  })

  test('Should report a missing file as not found', () => {
    root = createDepsWorkspace()
    unlinkSync(join(root, 'config', 'dependency-sets.json'))

    expect(() => loadDependencySets(root)).toThrow(
      expect.objectContaining({
        code: 'NOT_FOUND',
        message: `Can't find config/dependency-sets.json at ${join(root, 'config', 'dependency-sets.json')}.`
      })
    )
  })
})

describe('#writeHolds', () => {
  const fileText = () =>
    readFileSync(join(root, 'config', 'dependency-sets.json'), 'utf8')

  test('Should write the holds and leave every other field as it was', () => {
    root = createDepsWorkspace()

    writeHolds(root, [AXE_HOLD])

    expect(JSON.parse(fileText())).toEqual(
      fixtureDependencySetsHolding([AXE_HOLD])
    )
  })

  test('Should give back the committed fixture text byte for byte when the holds are emptied again', () => {
    root = createDepsWorkspace({
      dependencySetsText: fixtureDependencySetsText()
    })

    writeHolds(root, [AXE_HOLD])
    writeHolds(root, [])

    expect(fileText()).toBe(fixtureDependencySetsText())
  })

  test('Should refuse a malformed hold and leave the file as it was', () => {
    root = createDepsWorkspace()
    const original = fileText()

    expect(() => writeHolds(root, [{ ...AXE_HOLD, since: 'today' }])).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message: 'config/dependency-sets.json: holds.0.since must be YYYY-MM-DD'
      })
    )
    expect(fileText()).toBe(original)
  })
})

describe('#reposInScope', () => {
  test('Should take the flagged repos, add the included ones and drop the excluded ones, sorted', () => {
    root = createDepsWorkspace({
      dependencySets: setsWith((config) => ({
        ...config,
        defaults: {
          ...config.defaults,
          repos: {
            fromReposJson: 'npmUpgradeDefault',
            include: ['tim', 'trade-imports-plants-prototype'],
            exclude: ['trade-imports-plants-prototype']
          }
        }
      }))
    })

    const inScope = reposInScope(root, loadDependencySets(root))

    expect(inScope).toEqual(['tim', 'trade-imports-animals-frontend'])
  })
})

describe('#mavenReposInScope', () => {
  test('Should take the repos on the stack, add the included ones and drop the excluded ones, sorted', () => {
    root = createDepsWorkspace({
      dependencySets: setsWith((config) => ({
        ...config,
        maven: {
          ...config.maven,
          repos: {
            stack: 'java',
            include: ['trade-imports-stub', 'trade-imports-plants-prototype'],
            exclude: ['trade-imports-plants-prototype']
          }
        }
      }))
    })

    const inScope = mavenReposInScope(root, loadDependencySets(root))

    expect(inScope).toEqual([
      'trade-imports-animals-backend',
      'trade-imports-stub'
    ])
  })
})

describe('#holdEcosystemOf', () => {
  test.each([
    ['org.springdoc:springdoc-openapi-starter-webmvc-ui', 'maven'],
    ['@axe-core/playwright', 'npm'],
    ['stylelint', 'npm']
  ])('Should say %s is held through %s', (packageName, ecosystem) => {
    expect(holdEcosystemOf(packageName)).toBe(ecosystem)
  })
})

const WRAPPER_EXCEPTION = {
  kind: 'maven-wrapper',
  movedBy: 'A person, with ./mvnw wrapper:wrapper.',
  reason: 'Dependabot reads only pom.xml.'
}

const FLOATING_FLOCI_EXCEPTION = {
  kind: 'floating-image',
  image: 'hectorvent/floci:latest-aws',
  movedBy: 'Nothing: it floats.',
  reason: 'No versioned -aws tag exists.'
}

describe('#loadDependencySets for a Maven set on one line', () => {
  test('Should read the line a Maven set stays on', () => {
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsAdding([
        { ...HTTPCOMPONENTS_SET, line: '5.4' }
      ])
    })

    const { sets } = loadDependencySets(root)

    expect(sets.at(-1).line).toBe('5.4')
  })

  test('Should refuse a line that is not major.minor, naming where', () => {
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsAdding([
        { ...HTTPCOMPONENTS_SET, line: '5.x' }
      ])
    })

    expect(() => loadDependencySets(root)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message:
          'config/dependency-sets.json: sets.5.line must be a major.minor line, such as 10.1'
      })
    )
  })

  test('Should refuse a line on a set of npm packages', () => {
    root = createDepsWorkspace({
      dependencySets: fixtureDependencySetsAdding([
        {
          name: 'joi',
          members: ['joi'],
          scope: 'repo',
          policy: 'ci-is-enough',
          line: '18.0',
          reason: 'One joi.'
        }
      ])
    })

    expect(() => loadDependencySets(root)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message:
          'config/dependency-sets.json: sets.5.line is only for a set of Maven packages'
      })
    )
  })
})

describe('#loadDependencySets for npm projects in a Java repo', () => {
  test('Should read the packages that give a Java repo an npm update, and none when the file names none', () => {
    const dependencySets = fixtureDependencySets()
    root = createDepsWorkspace({
      dependencySets: {
        ...dependencySets,
        maven: {
          ...dependencySets.maven,
          npmProjectsNaming: ['@defra/cdp-log-pipeline']
        }
      }
    })
    const withNames = loadDependencySets(root).maven.npmProjectsNaming
    rmSync(root, { recursive: true, force: true })
    root = createDepsWorkspace()

    const withoutNames = loadDependencySets(root).maven.npmProjectsNaming

    expect({ withNames, withoutNames }).toEqual({
      withNames: ['@defra/cdp-log-pipeline'],
      withoutNames: []
    })
  })
})

describe('#loadDependencySets for accepted unmoved pins', () => {
  test('Should read each accepted unmoved pin, and none when the file names none', () => {
    root = createDepsWorkspace({
      dependencySets: {
        ...fixtureDependencySets(),
        acceptedUnmovedPins: [WRAPPER_EXCEPTION, FLOATING_FLOCI_EXCEPTION]
      }
    })
    const accepted = loadDependencySets(root).acceptedUnmovedPins
    rmSync(root, { recursive: true, force: true })
    root = createDepsWorkspace()

    const none = loadDependencySets(root).acceptedUnmovedPins

    expect({ accepted, none }).toEqual({
      accepted: [WRAPPER_EXCEPTION, FLOATING_FLOCI_EXCEPTION],
      none: []
    })
  })

  test('Should refuse an accepted floating image with no tag, naming where', () => {
    root = createDepsWorkspace({
      dependencySets: {
        ...fixtureDependencySets(),
        acceptedUnmovedPins: [
          { ...FLOATING_FLOCI_EXCEPTION, image: 'hectorvent/floci' }
        ]
      }
    })

    expect(() => loadDependencySets(root)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message:
          'config/dependency-sets.json: acceptedUnmovedPins.0.image must be an image and its tag, such as hectorvent/floci:latest-aws'
      })
    )
  })

  test('Should refuse an accepted unmoved pin with no reason, naming where', () => {
    root = createDepsWorkspace({
      dependencySets: {
        ...fixtureDependencySets(),
        acceptedUnmovedPins: [{ ...WRAPPER_EXCEPTION, reason: '' }]
      }
    })

    expect(() => loadDependencySets(root)).toThrow(
      expect.objectContaining({
        code: 'PARSE',
        message:
          'config/dependency-sets.json: acceptedUnmovedPins.0.reason must say why no bot moves it'
      })
    )
  })
})
