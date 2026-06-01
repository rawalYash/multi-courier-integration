'use strict';

const axios = require('axios');
const BaseCourier = require('../BaseCourier');
const { toUrbaneBoltManifest, fromUrbaneBoltManifestResponse, fromUrbaneBoltTrackingResponse } = require('./transformer');
const { mapCourierError, isAuthError, isRetryable } = require('../../utils/errorMapper');
const { withRetry } = require('../../utils/retryHelper');
const logger = require('../../utils/logger');

class UrbaneBoltCourier extends BaseCourier {
  constructor(config) {
    super(config);
    this.name = 'urbanebolt';
    this.token = null;
    this.tokenExpiry = null;

    this.httpClient = axios.create({
      baseURL: config.baseUrl,
      timeout: config.timeoutMs,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  async authenticate() {
    const res = await this.httpClient.post('/api/v1/auth/getToken/', {
      username: this.config.username,
      password: this.config.password,
    });

    const data = res.data;
    const token = data?.token || data?.access || data?.access_token || data?.data?.token;

    if (!token) {
      logger.error('UrbaneBolt auth response missing token', { responseData: data });
      throw Object.assign(new Error('UrbaneBolt authentication did not return a token'), {
        isAuthError: true,
        isRetryable: false,
      });
    }

    this.token = token;
    // refresh 1h before actual 24h expiry
    this.tokenExpiry = Date.now() + 23 * 60 * 60 * 1000;
    logger.info('UrbaneBolt token refreshed');
    return token;
  }

  async ensureAuthenticated() {
    if (!this.token || Date.now() >= this.tokenExpiry) {
      await this.authenticate();
    }
  }

  authHeaders() {
    return { Authorization: `Bearer ${this.token}` };
  }

  async _request(method, url, data, params) {
    await this.ensureAuthenticated();

    const makeRequest = async () => {
      try {
        const res = await this.httpClient.request({
          method,
          url,
          data,
          params,
          headers: this.authHeaders(),
        });
        return res.data;
      } catch (err) {
        const status = err.response?.status;
        const mapped = mapCourierError(status, err.response?.data);
        const normalized = Object.assign(new Error(mapped.message), {
          code: mapped.code,
          httpStatus: status,
          isAuthError: isAuthError(status),
          isRetryable: isRetryable(status),
          courierResponse: err.response?.data,
        });
        throw normalized;
      }
    };

    return withRetry(makeRequest, {
      maxRetries: this.config.maxRetries,
      delayMs: this.config.retryDelayMs,
      onAuthError: () => this.authenticate(),
      context: { courier: 'urbanebolt', method, url },
    });
  }

  async createShipment(normalizedOrder) {
    const payload = [toUrbaneBoltManifest(normalizedOrder, this.config.customerCode)];
    logger.info('UrbaneBolt createShipment', { orderId: normalizedOrder.orderId });
    const rawResponse = await this._request('POST', '/api/v1/services/manifest/', payload);
    return fromUrbaneBoltManifestResponse(rawResponse);
  }

  async trackShipment(awbNumber) {
    logger.info('UrbaneBolt trackShipment', { awbNumber });
    const rawResponse = await this._request('GET', '/api/v1/services/tracking-pub/', null, { awb: awbNumber });
    return fromUrbaneBoltTrackingResponse(rawResponse);
  }

  async cancelShipment(awbNumber) {
    logger.info('UrbaneBolt cancelShipment', { awbNumber });
    const rawResponse = await this._request('POST', '/api/v1/services/cancel/', { awbs: awbNumber });
    return { success: true, rawResponse };
  }
}

module.exports = UrbaneBoltCourier;
