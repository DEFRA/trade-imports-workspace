import { describe, test, expect } from 'vitest'
import { mergePolicyFor, parentRangesOf, setOfPackage } from './policy.js'
import {
  AXE_HOLD,
  SPRINGDOC_HOLD,
  fixtureDependencySets,
  fixtureDependencySetsHolding
} from '../test-support/deps-workspace.js'

const policyOf = (packageName, from, to) =>
  mergePolicyFor({
    dependencySets: fixtureDependencySets(),
    packageName,
    from,
    to
  })

describe('#mergePolicyFor', () => {
  test('Should give a minor of a package in a ci-is-enough set that set and policy', () => {
    const { set, scope, policy } = policyOf('vitest', '4.1.0', '4.2.0')

    expect({ set, scope, policy }).toEqual({
      set: 'vitest',
      scope: 'repo',
      policy: 'ci-is-enough'
    })
  })

  test('Should match a scoped wildcard member to its set', () => {
    expect(policyOf('@vitest/coverage-v8', '4.1.0', '4.1.1').set).toBe('vitest')
  })

  test('Should match a prefix wildcard member to its set', () => {
    expect(policyOf('eslint-plugin-n', '17.1.0', '17.2.0').set).toBe('eslint')
  })

  test('Should match no set for a name that only starts with a member', () => {
    expect(policyOf('eslintx', '1.1.0', '1.2.0').set).toBeNull()
  })

  test('Should make a major of a package in a ci-is-enough set changelog-driven', () => {
    const { jump, policy } = policyOf('eslint', '9.30.0', '10.0.0')

    expect({ jump, policy }).toEqual({
      jump: 'major',
      policy: 'changelog-driven'
    })
  })

  test('Should make a major of a package in no set changelog-driven', () => {
    expect(policyOf('chai', '5.2.0', '6.0.0').policy).toBe('changelog-driven')
  })

  test('Should give a major the policy for majors in the sets file', () => {
    const dependencySets = fixtureDependencySets()
    dependencySets.defaults.majorPolicy = 'ci-is-enough'

    const { policy } = mergePolicyFor({
      dependencySets,
      packageName: 'chai',
      from: '5.2.0',
      to: '6.0.0'
    })

    expect(policy).toBe('ci-is-enough')
  })

  test('Should make a patch in a changelog-driven set changelog-driven, with its cross-repo scope', () => {
    const { scope, policy } = policyOf('govuk-frontend', '6.5.0', '6.5.1')

    expect({ scope, policy }).toEqual({
      scope: 'cross-repo',
      policy: 'changelog-driven'
    })
  })

  test('Should make a minor of a package in no set ci-is-enough', () => {
    expect(policyOf('lodash', '4.16.0', '4.17.0')).toEqual({
      package: 'lodash',
      from: '4.16.0',
      to: '4.17.0',
      jump: 'minor',
      set: null,
      scope: null,
      hold: null,
      policy: 'ci-is-enough',
      reason: 'lodash is in no set, and a minor upgrade needs only green CI.'
    })
  })

  test('Should make a patch of a package in no set ci-is-enough', () => {
    const { jump, policy } = policyOf('lodash', '4.17.20', '4.17.21')

    expect({ jump, policy }).toEqual({ jump: 'patch', policy: 'ci-is-enough' })
  })

  test('Should make a 0.x minor changelog-driven even in a ci-is-enough set', () => {
    const { set, policy } = policyOf('neostandard', '0.13.0', '0.14.0')

    expect({ set, policy }).toEqual({
      set: 'eslint',
      policy: 'changelog-driven'
    })
  })

  test('Should make a 0.x patch take its set policy', () => {
    expect(policyOf('neostandard', '0.13.0', '0.13.1').policy).toBe(
      'ci-is-enough'
    )
  })

  test('Should make a prerelease target changelog-driven', () => {
    const { jump, policy } = policyOf('vitest', '4.1.0', '4.2.0-beta.1')

    expect({ jump, policy }).toEqual({
      jump: 'prerelease',
      policy: 'changelog-driven'
    })
  })

  test("Should give a set member the set's reason", () => {
    expect(policyOf('vitest', '4.1.0', '4.2.0').reason).toBe(
      'vitest is in the vitest set. @vitest/coverage-v8 and the other @vitest packages pin the exact vitest version they were released with.'
    )
  })

  describe('with a hold on @axe-core/playwright 4.14.x in the animals frontend', () => {
    const heldPolicyOf = (to, repo) =>
      mergePolicyFor({
        dependencySets: fixtureDependencySetsHolding([AXE_HOLD]),
        packageName: AXE_HOLD.package,
        from: '4.13.0',
        to,
        repo
      })

    test('Should make a target in the held range held, naming the hold', () => {
      const { hold, policy, reason } = heldPolicyOf(
        '4.14.1',
        'trade-imports-animals-frontend'
      )

      expect({ hold, policy, reason }).toEqual({
        hold: AXE_HOLD,
        policy: 'held',
        reason: `@axe-core/playwright 4.14.1 is in the range 4.14.x held since 2026-11-19. ${AXE_HOLD.reason} Run tim deps holds to see the hold.`
      })
    })

    test('Should count the hold when no repo is given', () => {
      expect(heldPolicyOf('4.14.0').policy).toBe('held')
    })

    test('Should leave a target past the held range to its usual policy', () => {
      const { hold, policy } = heldPolicyOf(
        '4.15.0',
        'trade-imports-animals-frontend'
      )

      expect({ hold, policy }).toEqual({ hold: null, policy: 'ci-is-enough' })
    })

    test('Should leave a repo the hold does not cover to its usual policy', () => {
      expect(heldPolicyOf('4.14.0', 'tim').policy).toBe('ci-is-enough')
    })
  })

  describe('with a Maven hold on springdoc-openapi [3.0.0,4.0.0) in the animals backend', () => {
    const heldPolicyOf = (to, repo) =>
      mergePolicyFor({
        dependencySets: fixtureDependencySetsHolding([SPRINGDOC_HOLD]),
        packageName: SPRINGDOC_HOLD.package,
        from: '2.8.9',
        to,
        repo
      })

    test('Should make a target in the held Maven range held, naming the hold', () => {
      const { hold, policy, reason } = heldPolicyOf(
        '3.2.1',
        'trade-imports-animals-backend'
      )

      expect({ hold, policy, reason }).toEqual({
        hold: SPRINGDOC_HOLD,
        policy: 'held',
        reason: `${SPRINGDOC_HOLD.package} 3.2.1 is in the range [3.0.0,4.0.0) held since 2026-11-27. ${SPRINGDOC_HOLD.reason} Run tim deps holds to see the hold.`
      })
    })

    test('Should leave a minor below the held Maven range to its usual policy', () => {
      const { hold, policy } = heldPolicyOf(
        '2.9.0',
        'trade-imports-animals-backend'
      )

      expect({ hold, policy }).toEqual({ hold: null, policy: 'ci-is-enough' })
    })

    test('Should leave a target past the held Maven range to the policy for majors', () => {
      const { hold, policy } = heldPolicyOf(
        '4.0.0',
        'trade-imports-animals-backend'
      )

      expect({ hold, policy }).toEqual({
        hold: null,
        policy: 'changelog-driven'
      })
    })

    test('Should leave a repo the Maven hold does not cover to its usual policy', () => {
      expect(heldPolicyOf('3.2.1', 'trade-imports-stub').policy).toBe(
        'changelog-driven'
      )
    })
  })

  test('Should accept versions with a leading v', () => {
    const { from, to } = policyOf('lodash', 'v4.17.20', 'v4.17.21')

    expect({ from, to }).toEqual({ from: '4.17.20', to: '4.17.21' })
  })

  test('Should refuse a range as a usage error', () => {
    expect(() => policyOf('lodash', '^4.17.20', '4.17.21')).toThrow(
      expect.objectContaining({
        code: 'USAGE',
        message:
          '--from must be an exact version, such as 4.2.0, 5.9.0.7382 or an action\'s v4. You gave "^4.17.20".'
      })
    )
  })

  test('Should read a Maven version with a fourth number, comparing it after the first three', () => {
    const { from, to, jump, policy } = policyOf(
      'org.sonarsource.scanner.maven:sonar-maven-plugin',
      '5.9.0.7382',
      '5.10.0.1234'
    )

    expect({ from, to, jump, policy }).toEqual({
      from: '5.9.0.7382',
      to: '5.10.0.1234',
      jump: 'minor',
      policy: 'ci-is-enough'
    })
  })

  test('Should call a move in the fourth number alone a patch', () => {
    expect(
      policyOf(
        'org.sonarsource.scanner.maven:sonar-maven-plugin',
        '5.9.0.7382',
        '5.9.0.7390'
      ).jump
    ).toBe('patch')
  })

  test("Should make an action's move from v4 to v7 a changelog-driven major", () => {
    const { from, to, jump, policy } = policyOf('actions/checkout', 'v4', '7')

    expect({ from, to, jump, policy }).toEqual({
      from: '4',
      to: '7',
      jump: 'major',
      policy: 'changelog-driven'
    })
  })

  test('Should make a step to the next Spring Cloud release train in the same year changelog-driven', () => {
    const { jump, policy, reason } = policyOf(
      'org.springframework.cloud:spring-cloud-dependencies',
      '2025.0.1',
      '2025.1.0'
    )

    expect({ jump, policy, reason }).toEqual({
      jump: 'minor',
      policy: 'changelog-driven',
      reason:
        '2025.0.1 to 2025.1.0 moves Spring Cloud from the 2025.0 release train to 2025.1. Each train is a new set of Spring Cloud projects, so read its release notes before you merge it.'
    })
  })

  test("Should make a step to a new year's Spring Cloud release train changelog-driven whatever the policy for majors", () => {
    const dependencySets = fixtureDependencySets()
    dependencySets.defaults.majorPolicy = 'ci-is-enough'

    const { policy } = mergePolicyFor({
      dependencySets,
      packageName: 'org.springframework.cloud:spring-cloud-dependencies',
      from: '2025.1.2',
      to: '2026.0.0'
    })

    expect(policy).toBe('changelog-driven')
  })

  test('Should leave a patch within a Spring Cloud release train ci-is-enough', () => {
    expect(
      policyOf(
        'org.springframework.cloud:spring-cloud-dependencies',
        '2025.0.0',
        '2025.0.1'
      ).policy
    ).toBe('ci-is-enough')
  })

  test('Should treat a semver Spring Cloud minor before the calendar trains as an ordinary minor', () => {
    expect(
      policyOf(
        'org.springframework.cloud:spring-cloud-starter-openfeign',
        '4.1.0',
        '4.2.0'
      ).policy
    ).toBe('ci-is-enough')
  })

  test('Should refuse a target that is not later as a usage error', () => {
    expect(() => policyOf('lodash', '4.17.21', '4.17.21')).toThrow(
      expect.objectContaining({
        code: 'USAGE',
        message:
          '--to must be a later version than --from. You gave 4.17.21 to 4.17.21.'
      })
    )
  })
})

describe('#mergePolicyFor with the parents of a package no project names', () => {
  const transitivePolicyOf = (parents) =>
    mergePolicyFor({
      dependencySets: fixtureDependencySets(),
      packageName: 'minimatch',
      from: '10.2.6',
      to: '11.0.18',
      parents
    })

  test('Should make a major ci-is-enough when every parent accepts the target, naming each parent', () => {
    const { policy, reason } = transitivePolicyOf([
      { package: 'glob', range: '^10.0.0 || ^11.0.0' },
      { package: '@typescript-eslint/typescript-estree', range: '>=10' }
    ])

    expect({ policy, reason }).toEqual({
      policy: 'ci-is-enough',
      reason:
        '10.2.6 to 11.0.18 is a major upgrade of minimatch, which no package.json in the repo names, and every package that depends on it already accepts 11.0.18: glob (^10.0.0 || ^11.0.0), @typescript-eslint/typescript-estree (>=10).'
    })
  })

  test('Should make a major changelog-driven when one parent does not accept the target, naming that parent', () => {
    const { policy, reason } = transitivePolicyOf([
      { package: 'glob', range: '^11.0.0' },
      { package: 'testcontainers', range: '^9.0.0' }
    ])

    expect({ policy, reason }).toEqual({
      policy: 'changelog-driven',
      reason:
        '10.2.6 to 11.0.18 is a major upgrade of minimatch, which no package.json in the repo names, but testcontainers (^9.0.0) does not accept 11.0.18.'
    })
  })

  test('Should leave a minor to its usual policy whatever the parents accept', () => {
    const { policy } = mergePolicyFor({
      dependencySets: fixtureDependencySets(),
      packageName: 'minimatch',
      from: '10.2.6',
      to: '10.3.0',
      parents: [{ package: 'glob', range: '^9.0.0' }]
    })

    expect(policy).toBe('ci-is-enough')
  })
})

describe('#parentRangesOf', () => {
  test('Should give each installed package that depends on the package, with its range', () => {
    const lockfile = {
      packages: {
        '': { devDependencies: { eslint: '^9.0.0' } },
        'node_modules/glob': { dependencies: { minimatch: '^11.0.0' } },
        'node_modules/eslint/node_modules/@eslint/config-array': {
          peerDependencies: { minimatch: '>=10' }
        },
        'node_modules/minimatch': { version: '11.0.18' }
      }
    }

    expect(parentRangesOf(lockfile, 'minimatch')).toEqual([
      { package: 'glob', range: '^11.0.0' },
      { package: '@eslint/config-array', range: '>=10' }
    ])
  })

  test.each([
    ['the root project', ''],
    ['a workspace', 'packages/tools']
  ])('Should give null when %s names the package', (_, projectPath) => {
    const lockfile = {
      packages: {
        [projectPath]: { devDependencies: { minimatch: '^11.0.0' } },
        'node_modules/glob': { dependencies: { minimatch: '^11.0.0' } }
      }
    }

    expect(parentRangesOf(lockfile, 'minimatch')).toBeNull()
  })

  test('Should give null when no installed package depends on the package', () => {
    expect(parentRangesOf({ packages: { '': {} } }, 'minimatch')).toBeNull()
  })

  test('Should give null for a missing lockfile', () => {
    expect(parentRangesOf(null, 'minimatch')).toBeNull()
  })
})

describe('#setOfPackage', () => {
  test('Should match a member with regex characters in it literally', () => {
    const sets = [{ name: 'dotted', members: ['a.b'] }]

    expect(setOfPackage(sets, 'axb')).toBeUndefined()
  })
})
