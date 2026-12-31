import { describe, expect, test } from 'vitest'
import { rangedSetMembersIn } from './set-ranges.js'

const SETS = [
  {
    name: 'playwright',
    members: ['playwright', 'playwright-core', '@playwright/*'],
    scope: 'cross-repo'
  },
  { name: 'govuk-frontend', members: ['govuk-frontend'], scope: 'cross-repo' },
  { name: 'vitest', members: ['vitest', '@vitest/*'], scope: 'repo' }
]

const manifestOf = (contents) => ({
  file: 'package.json',
  text: `${JSON.stringify(contents, null, 2)}\n`
})

describe('#rangedSetMembersIn', () => {
  test('Should name each cross-repo set member declared with a range, with its section and line', () => {
    const manifest = manifestOf({
      dependencies: { 'govuk-frontend': '^6.6.0' },
      devDependencies: { '@playwright/test': '~1.66.1', vitest: '^4.2.0' }
    })

    const findings = rangedSetMembersIn(manifest, SETS)

    expect(findings).toEqual([
      {
        check: 'set-ranges',
        file: 'package.json',
        line: 3,
        text: '"govuk-frontend": "^6.6.0"',
        message:
          'govuk-frontend is in the cross-repo set govuk-frontend, but dependencies declares it as ^6.6.0. Write the exact version the set is on.'
      },
      {
        check: 'set-ranges',
        file: 'package.json',
        line: 6,
        text: '"@playwright/test": "~1.66.1",',
        message:
          '@playwright/test is in the cross-repo set playwright, but devDependencies declares it as ~1.66.1. Write the exact version the set is on.'
      }
    ])
  })

  test('Should accept a cross-repo set member written as an exact version', () => {
    const manifest = manifestOf({
      dependencies: { 'govuk-frontend': '6.6.0' },
      devDependencies: { playwright: '1.66.1' }
    })

    expect(rangedSetMembersIn(manifest, SETS)).toEqual([])
  })
})
