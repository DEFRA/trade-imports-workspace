import {
  feature,
  scalar
} from '../../../../../../bridge/fulfilment-bindings.js'
import { originCountry } from '../../../../obligations/sections/arrival.js'

export const evaluationBindings = feature('origin', [
  scalar({ field: 'originCountry', obligation: originCountry })
])
