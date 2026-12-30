import {
  feature,
  scalar
} from '../../../../../../bridge/fulfilment-bindings.js'
import {
  contactEmail,
  contactName,
  notes
} from '../../../../obligations/sections/arrival.js'

export const evaluationBindings = feature('contact-details', [
  scalar({ field: 'contactName', obligation: contactName }),
  scalar({ field: 'contactEmail', obligation: contactEmail }),
  scalar({ field: 'notes', obligation: notes })
])
