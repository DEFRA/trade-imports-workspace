import { describe, expect, test } from 'vitest'
import { stackImageMismatchesIn } from './stack-images.js'

const STACK = [
  {
    file: 'docker/stack/infrastructure.compose.yml',
    text: [
      'services:',
      '  floci:',
      '    image: floci/floci:2.7.0',
      '  sqlserver:',
      '    image: mcr.microsoft.com/mssql/server:2022-CU14-ubuntu-22.04',
      '  backend:',
      `    image: defradigital/trade-imports-animals-backend:\${TAG:-latest}`,
      ''
    ].join('\n')
  }
]

const testImage = (name, reference) => ({
  file: `src/test/resources/containers/${name}.Dockerfile`,
  text: `FROM ${reference}\n`
})

describe('#stackImageMismatchesIn', () => {
  test('Should name a test image whose tag differs from the one the stack runs, with both places', () => {
    const findings = stackImageMismatchesIn(
      [
        testImage('floci', 'floci/floci:2.8.0'),
        testImage('sqlserver', 'mcr.microsoft.com/mssql/server:2022-latest')
      ],
      STACK
    )

    expect(findings).toEqual([
      {
        check: 'stack-images',
        file: 'src/test/resources/containers/floci.Dockerfile',
        line: 1,
        text: 'FROM floci/floci:2.8.0',
        message:
          'The tests run floci/floci:2.8.0, but the workspace stack runs floci/floci:2.7.0 (docker/stack/infrastructure.compose.yml:3). Move both to one version.'
      },
      {
        check: 'stack-images',
        file: 'src/test/resources/containers/sqlserver.Dockerfile',
        line: 1,
        text: 'FROM mcr.microsoft.com/mssql/server:2022-latest',
        message:
          'The tests run mcr.microsoft.com/mssql/server:2022-latest, but the workspace stack runs mcr.microsoft.com/mssql/server:2022-CU14-ubuntu-22.04 (docker/stack/infrastructure.compose.yml:5). Move both to one version.'
      }
    ])
  })

  test('Should accept a test image on the stack tag, and leave out an image the stack does not run', () => {
    const findings = stackImageMismatchesIn(
      [
        testImage('floci', 'floci/floci:2.7.0'),
        testImage('mongo', 'mongo:7.0.50')
      ],
      STACK
    )

    expect(findings).toEqual([])
  })
})
