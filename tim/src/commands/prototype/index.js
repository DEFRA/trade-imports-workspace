import { register as registerSetup } from './setup.js'
import { registerHandoff } from './handoff.js'
import { registerSnapshot } from './snapshot.js'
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
  registerWords(prototype, { timVersion })
}
