import { execa } from 'execa'
import { describe, expect, test } from 'vitest'
import { blobIdOf } from './blob-id.js'

describe('#blobIdOf', () => {
  test('Should give the id git hash-object gives the same bytes', async () => {
    const content = 'type: radios\nbutton: Continue\n— with a dash\n'

    const { stdout } = await execa('git', ['hash-object', '--stdin'], {
      input: content
    })

    expect(blobIdOf(content)).toBe(stdout.trim())
  })
})
