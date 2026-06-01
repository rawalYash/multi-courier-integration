'use strict';

const COURIER_ERROR_MAP = {
  400: { code: 'INVALID_REQUEST', message: 'The order request contains invalid data' },
  401: { code: 'COURIER_AUTH_FAILED', message: 'Courier authentication failed' },
  403: { code: 'COURIER_FORBIDDEN', message: 'Access denied by courier' },
  404: { code: 'ORDER_NOT_FOUND', message: 'Order not found with the courier' },
  409: { code: 'DUPLICATE_ORDER', message: 'Order already exists with the courier' },
  422: { code: 'UNPROCESSABLE_ORDER', message: 'Order could not be processed by the courier' },
  429: { code: 'RATE_LIMITED', message: 'Courier rate limit exceeded, please retry' },
  500: { code: 'COURIER_SERVER_ERROR', message: 'Courier service encountered an internal error' },
  502: { code: 'COURIER_UNAVAILABLE', message: 'Courier service is temporarily unavailable' },
  503: { code: 'COURIER_UNAVAILABLE', message: 'Courier service is temporarily unavailable' },
  504: { code: 'COURIER_TIMEOUT', message: 'Courier service did not respond in time' },
};

function mapCourierError(status) {
  return COURIER_ERROR_MAP[status] || { code: 'COURIER_ERROR', message: 'An error occurred with the courier service', httpStatus: status };
}

function isAuthError(status) {
  return status === 401 || status === 403;
}

function isRetryable(status) {
  return status >= 500 || status === 429 || status === 408;
}

module.exports = { mapCourierError, isAuthError, isRetryable };
