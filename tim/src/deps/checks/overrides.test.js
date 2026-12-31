import { describe, expect, test } from 'vitest'
import { literalOverridesIn } from './overrides.js'

const manifestOf = (contents) => ({
  file: 'package.json',
  text: `${JSON.stringify(contents, null, 2)}\n`
})

describe('#literalOverridesIn', () => {
  test('Should name each override that writes a version or an alias, with its path and line', () => {
    const manifest = manifestOf({
      dependencies: { joi: '18.3.2' },
      overrides: {
        'hapi-pulse': { joi: '18.3.2' },
        blankie: { '@hapi/joi': 'npm:joi@17.13.9' }
      }
    })

    const findings = literalOverridesIn(manifest)

    expect(findings).toEqual([
      {
        check: 'overrides',
        file: 'package.json',
        line: 7,
        text: '"joi": "18.3.2"',
        message:
          'npm overrides sets hapi-pulse > joi to 18.3.2. Dependabot never moves a version written in overrides: reference a root dependency, written "$<package>", instead.'
      },
      {
        check: 'overrides',
        file: 'package.json',
        line: 10,
        text: '"@hapi/joi": "npm:joi@17.13.9"',
        message:
          'npm overrides sets blankie > @hapi/joi to npm:joi@17.13.9. Dependabot never moves a version written in overrides: reference a root dependency, written "$<package>", instead.'
      }
    ])
  })

  test('Should accept an override that references a root dependency, the package itself included', () => {
    const manifest = manifestOf({
      dependencies: { joi: '18.3.2' },
      overrides: { 'hapi-pulse': { '.': '$hapi-pulse', joi: '$joi' } }
    })

    expect(literalOverridesIn(manifest)).toEqual([])
  })

  test('Should find nothing in a package.json with no overrides', () => {
    expect(literalOverridesIn(manifestOf({ name: 'x' }))).toEqual([])
  })
})
