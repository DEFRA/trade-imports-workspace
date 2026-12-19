import {
  feature,
  scalar
} from '../../../../../../bridge/fulfilment-bindings.js'
import { arrivalDate } from '../../../../obligations/sections/arrival.js'

export const evaluationBindings = feature('arrival-date', [
  scalar({ field: 'arrivalDate', obligation: arrivalDate })
])
