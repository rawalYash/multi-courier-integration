'use strict';

const { withRetry } = require('../../src/utils/retryHelper');

describe('withRetry', () => {
  it('returns the result immediately when the function succeeds on first try', async () => {
    const fn = jest.fn().mockResolvedValue('success');
    const result = await withRetry(fn, { maxRetries: 3, delayMs: 1 });
    expect(result).toBe('success');
    expect(fn).toHaveBeenCalledTimes(1);
  });

  it('retries on retryable errors and succeeds on second attempt', async () => {
    const retryableError = Object.assign(new Error('Server Error'), { isRetryable: true });
    const fn = jest.fn()
      .mockRejectedValueOnce(retryableError)
      .mockResolvedValueOnce('recovered');

    const result = await withRetry(fn, { maxRetries: 3, delayMs: 1 });
    expect(result).toBe('recovered');
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('throws after exhausting all retries', async () => {
    const retryableError = Object.assign(new Error('Persistent failure'), { isRetryable: true });
    const fn = jest.fn().mockRejectedValue(retryableError);

    await expect(withRetry(fn, { maxRetries: 2, delayMs: 1 })).rejects.toThrow('Persistent failure');
    expect(fn).toHaveBeenCalledTimes(3); // 1 initial + 2 retries
  });

  it('does NOT retry non-retryable errors', async () => {
    const validationError = Object.assign(new Error('Bad input'), { isRetryable: false });
    const fn = jest.fn().mockRejectedValue(validationError);

    await expect(withRetry(fn, { maxRetries: 3, delayMs: 1 })).rejects.toThrow('Bad input');
    expect(fn).toHaveBeenCalledTimes(1); // no retries
  });

  it('calls onAuthError and retries when an auth error occurs', async () => {
    const authError = Object.assign(new Error('Unauthorized'), { isAuthError: true, isRetryable: false });
    const onAuthError = jest.fn().mockResolvedValue(undefined);
    const fn = jest.fn()
      .mockRejectedValueOnce(authError)
      .mockResolvedValueOnce('success after reauth');

    const result = await withRetry(fn, { maxRetries: 2, delayMs: 1, onAuthError });
    expect(result).toBe('success after reauth');
    expect(onAuthError).toHaveBeenCalledTimes(1);
  });
});
