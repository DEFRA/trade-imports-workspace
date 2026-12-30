const MODULE_NOT_FOUND_CODES = ['ERR_MODULE_NOT_FOUND', 'MODULE_NOT_FOUND']

export const isModuleNotFound = (error) =>
  MODULE_NOT_FOUND_CODES.includes(error?.code)
