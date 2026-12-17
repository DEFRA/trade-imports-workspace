import { describe, expect, test } from 'vitest'
import { useSnapshotFixture } from '../../test-support/snapshot-fixture.js'

const fixture = useSnapshotFixture()

const FEATURES = 'src/server/app/sets/demo-set/journeys/linear/features'

const resultOf = (run) => JSON.parse(run.stdout.trim())

const engineeringRetitlesOrigin = () =>
  fixture.commitToMain({
    changes: [
      {
        path: `${FEATURES}/origin/copy/copy.en.js`,
        transform: (text) =>
          text.replace(/title: '[^']*'/, "title: 'Where was it sent from?'")
      }
    ],
    message: 'engineering changes'
  })

const takeAndMoveOnto = async ({ json }) => {
  await fixture.takeAndCommitJourney()
  const commit = await engineeringRetitlesOrigin()
  return {
    commit,
    run: await fixture.runTim(['move', fixture.journey, '--to', commit], {
      json
    })
  }
}

describe('tim prototype move --help', () => {
  test('shows the description, the journey, --to and an example', async () => {
    const { stdout, exitCode } = await fixture.runTim(['move', '--help'], {
      json: false
    })

    expect(exitCode).toBe(0)
    expect(stdout).toContain('<journey>')
    expect(stdout).toContain('--to <commit>')
    expect(stdout).toContain('Move a journey onto a newer commit')
    expect(stdout).toContain('Example:')
  })

  test('lists every refusal the move makes before it writes', async () => {
    const { stdout } = await fixture.runTim(['move', '--help'], {
      json: false
    })
    const description = stdout.replace(/\s+/g, ' ')

    expect(description).toContain('a journey with no record')
    expect(description).toContain('not a git checkout')
    expect(description).toContain('a set with no capture settings')
    expect(description).toContain('a commit it cannot find')
  })
})

describe('tim prototype move', () => {
  test('gives the journey, both commits, the new commit, the page counts and the clashes in the result', async () => {
    const { commit, run } = await takeAndMoveOnto({ json: true })

    const head = (await fixture.prototypeGit('rev-parse', 'HEAD')).trim()
    expect(run.exitCode).toBe(0)
    expect(resultOf(run).result).toEqual({
      journey: fixture.journey,
      from: fixture.firstSha,
      to: commit,
      commit: head,
      pages: expect.objectContaining({ takenNew: 1, merged: 0 }),
      clashes: 0,
      files: expect.any(Number)
    })
  })

  test('says in plain text what moved, the clash count, how to undo it and that Not built yet is stale', async () => {
    const { commit, run } = await takeAndMoveOnto({ json: false })

    const head = (await fixture.prototypeGit('rev-parse', 'HEAD')).trim()
    expect(run.exitCode).toBe(0)
    expect(run.stdout).toContain(
      `Moved ${fixture.journey} from ${fixture.firstSha.slice(0, 7)} to ${commit.slice(0, 7)} in one commit, ${head.slice(0, 7)}.`
    )
    expect(run.stdout).toContain('Clashes, your version kept: 0.')
    expect(run.stdout).toContain(
      'To undo it, run git revert -m 1 HEAD in the design prototype.'
    )
    expect(run.stdout).toContain(
      'The Not built yet list still names the old commit. Run tim prototype not-built-yet to work it out again.'
    )
  })

  test('is refused with commander error when the journey is missing', async () => {
    const run = await fixture.runTim(['move'], { json: false })

    expect(run.exitCode).not.toBe(0)
    expect(run.stderr).toContain("missing required argument 'journey'")
  })

  test('refuses an empty --to and asks for a commit', async () => {
    await fixture.takeAndCommitJourney()
    const head = await fixture.prototypeGit('rev-parse', 'HEAD')

    const run = await fixture.runTim(['move', fixture.journey, '--to', ''])

    expect(run.exitCode).not.toBe(0)
    expect(resultOf(run).errors[0].message).toContain(
      'Name the commit to move onto.'
    )
    expect(await fixture.prototypeGit('rev-parse', 'HEAD')).toBe(head)
  })

  test('refuses the commit the journey is already at, writes nothing and exits non-zero', async () => {
    await fixture.takeAndCommitJourney()
    const head = await fixture.prototypeGit('rev-parse', 'HEAD')
    const filesBefore = fixture.prototypeFiles()

    const run = await fixture.runTim([
      'move',
      fixture.journey,
      '--to',
      fixture.firstSha
    ])

    expect(run.exitCode).not.toBe(0)
    expect(resultOf(run).errors[0].message).toContain(
      `${fixture.journey} is already at ${fixture.firstSha}`
    )
    expect(await fixture.prototypeGit('rev-parse', 'HEAD')).toBe(head)
    expect(fixture.prototypeFiles()).toEqual(filesBefore)
  })
})
