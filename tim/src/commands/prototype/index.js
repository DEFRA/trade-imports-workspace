import { register as registerSetup } from './setup.js'
import { registerCopy } from './copy.js'
import { registerHandoff } from './handoff.js'
import { registerMove } from './move.js'
import { registerNotBuiltYet } from './not-built-yet.js'
import { registerRealChanges } from './real-changes.js'
import { registerSnapshot } from './snapshot.js'
import { registerTakeTheirs } from './take-theirs.js'
import { registerWords } from './words.js'

export const register = (program, { timVersion }) => {
  const prototype = program
    .command('prototype')
    .description(
      'Commands for a designer working on the plants prototype or the design prototype from the workspace'
    )

  registerSetup(prototype, { timVersion })
  registerHandoff(prototype, { timVersion })
  registerSnapshot(prototype, { timVersion })
  registerCopy(prototype, { timVersion })
  registerMove(prototype, { timVersion })
  registerTakeTheirs(prototype, { timVersion })
  registerNotBuiltYet(prototype, { timVersion })
  registerRealChanges(prototype, { timVersion })
  registerWords(prototype, { timVersion })
}
