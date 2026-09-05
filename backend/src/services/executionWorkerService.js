const axios = require('axios');
const { EXECUTION_ERROR_CODES, executionError } = require('../utils/executionErrors');

const WORKER_URL = (process.env.EXECUTION_WORKER_URL || '').replace(/\/$/, '');
const WORKER_TOKEN = process.env.EXECUTION_WORKER_TOKEN || '';
const WORKER_TIMEOUT_MS = Number(process.env.EXECUTION_WORKER_TIMEOUT_MS || 7000);

const isWorkerConfigured = () => Boolean(WORKER_URL && WORKER_TOKEN);

const executeInWorker = async ({ sourceCode, language, stdin = '' }) => {
  if (!isWorkerConfigured()) return null;

  let response;
  try {
    response = await axios.post(
      `${WORKER_URL}/execute`,
      { sourceCode, language, stdin },
      {
        timeout: WORKER_TIMEOUT_MS,
        headers: {
          Authorization: `Bearer ${WORKER_TOKEN}`,
          'Content-Type': 'application/json',
        },
        validateStatus: (status) => status >= 200 && status < 500,
      }
    );
  } catch (error) {
    throw executionError(
      error.code === 'ECONNABORTED' ? EXECUTION_ERROR_CODES.TIMEOUT : EXECUTION_ERROR_CODES.WORKER_UNAVAILABLE,
      error.message || 'Execution worker is unavailable.',
      { cause: error }
    );
  }

  if (response.status >= 400) {
    const code = response.data?.code || (
      response.status === 429
        ? EXECUTION_ERROR_CODES.RATE_LIMITED
        : response.status >= 500
          ? EXECUTION_ERROR_CODES.WORKER_UNAVAILABLE
          : EXECUTION_ERROR_CODES.WORKER_REJECTED
    );
    throw executionError(code, response.data?.error || 'Execution worker rejected the request.', { status: response.status });
  }

  return response.data?.result || null;
};

module.exports = { isWorkerConfigured, executeInWorker };
