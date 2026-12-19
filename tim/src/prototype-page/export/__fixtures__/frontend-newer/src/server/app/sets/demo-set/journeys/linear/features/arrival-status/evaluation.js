import {
  feature,
  scalar
} from '../../../../../../bridge/fulfilment-bindings.js'
import {
  arrivalStatus,
  commodityType
} from '../../../../obligations/sections/arrival.js'

export const evaluationBindings = feature('arrival-status', [
  scalar({ field: 'arrivalStatus', obligation: arrivalStatus }),
  scalar({ field: 'commodityType', obligation: commodityType })
])
