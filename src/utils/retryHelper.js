'use strict';

const logger = require('./logger');

async function withRetry(fn, { maxRetries = 3, delayMs = 1000, onAuthError, context = {} } = {}) {
  let lastError;

  for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastError = err;
      const isAuthFailure = err.isAuthError === true;
      const shouldRetry = attempt <= maxRetries && (err.isRetryable === true || isAuthFailure);

      if (!shouldRetry) break;

      if (isAuthFailure && typeof onAuthError === 'function') {
        logger.warn('Courier auth error, re-authenticating before retry', { ...context, attempt });
        try {
          await onAuthError();
        } catch (authErr) {
          logger.error('Re-authentication failed', { ...context, error: authErr.message });
          throw authErr;
        }
      }

      const backoff = delayMs * Math.pow(2, attempt - 1);
      logger.warn('Retrying after error', { ...context, attempt, nextRetryMs: backoff, error: err.message });
      await sleep(backoff);
    }
  }

  throw lastError;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

module.exports = { withRetry };
