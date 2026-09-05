const EXECUTION_ERROR_CODES = Object.freeze({
  WORKER_UNAVAILABLE: 'EXECUTION_WORKER_UNAVAILABLE',
  WORKER_REJECTED: 'EXECUTION_WORKER_REJECTED',
  RATE_LIMITED: 'EXECUTION_RATE_LIMITED',
  TIMEOUT: 'EXECUTION_TIMEOUT',
  UNSUPPORTED_LANGUAGE: 'EXECUTION_UNSUPPORTED_LANGUAGE',
});

const executionError = (code, message, options = {}) => {
  const error = new Error(message);
  error.code = code;
  if (options.cause) error.cause = options.cause;
  if (options.status) error.status = options.status;
  return error;
};

module.exports = { EXECUTION_ERROR_CODES, executionError };
