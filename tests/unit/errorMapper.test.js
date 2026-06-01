'use strict';

const { mapCourierError, isAuthError, isRetryable } = require('../../src/utils/errorMapper');

describe('mapCourierError', () => {
  it('maps 400 to INVALID_REQUEST', () => {
    const mapped = mapCourierError(400);
    expect(mapped.code).toBe('INVALID_REQUEST');
  });

  it('maps 404 to ORDER_NOT_FOUND', () => {
    const mapped = mapCourierError(404);
    expect(mapped.code).toBe('ORDER_NOT_FOUND');
  });

  it('maps 500 to COURIER_SERVER_ERROR', () => {
    const mapped = mapCourierError(500);
    expect(mapped.code).toBe('COURIER_SERVER_ERROR');
  });

  it('uses a generic code for unmapped status codes', () => {
    const mapped = mapCourierError(418);
    expect(mapped.code).toBe('COURIER_ERROR');
  });
});

describe('isAuthError', () => {
  it('identifies 401 as an auth error', () => {
    expect(isAuthError(401)).toBe(true);
  });

  it('identifies 403 as an auth error', () => {
    expect(isAuthError(403)).toBe(true);
  });

  it('does not treat 400 as an auth error', () => {
    expect(isAuthError(400)).toBe(false);
  });
});

describe('isRetryable', () => {
  it('marks 5xx errors as retryable', () => {
    expect(isRetryable(500)).toBe(true);
    expect(isRetryable(503)).toBe(true);
  });

  it('marks 429 as retryable', () => {
    expect(isRetryable(429)).toBe(true);
  });

  it('does not mark 4xx (except 429 and 408) as retryable', () => {
    expect(isRetryable(400)).toBe(false);
    expect(isRetryable(404)).toBe(false);
  });
});
