import crypto from 'node:crypto';
import ApiError from './ApiError.js';

export const CASHFREE_API_VERSION = '2026-01-01';
export const PAYMENT_CURRENCY = 'INR';
const REQUEST_TIMEOUT_MS = 15_000;
const NOT_CONFIGURED = 'Online payments are not configured';
const PROVIDER_UNAVAILABLE = 'Online payment service is temporarily unavailable. Please try again.';

export class CashfreeRequestError extends ApiError {
  constructor(providerStatus) {
    super(502, PROVIDER_UNAVAILABLE);
    this.providerStatus = providerStatus;
  }
}

function getCredentials() {
  const appId = process.env.CASHFREE_APP_ID;
  const secretKey = process.env.CASHFREE_SECRET_KEY;
  const environment = process.env.CASHFREE_ENV;

  if (!appId || !secretKey || !['sandbox', 'production'].includes(environment)) {
    throw new ApiError(503, NOT_CONFIGURED);
  }

  return {
    appId,
    secretKey,
    baseUrl: environment === 'sandbox'
      ? 'https://sandbox.cashfree.com/pg'
      : 'https://api.cashfree.com/pg'
  };
}

function redactSecrets(value, appId, secretKey) {
  let result = String(value);
  for (const secret of [appId, secretKey]) {
    if (secret) result = result.split(secret).join('[REDACTED]');
  }
  return result.slice(0, 1000);
}

function logProviderFailure(operation, status, details, appId, secretKey) {
  console.error('[cashfree] Request failed', {
    operation,
    status,
    details: redactSecrets(details, appId, secretKey)
  });
}

export function assertCashfreeConfigured() {
  getCredentials();
}

export async function cashfreeRequest(method, path, { body, operation } = {}) {
  const credentials = getCredentials();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  const headers = {
    'x-client-id': credentials.appId,
    'x-client-secret': credentials.secretKey,
    'x-api-version': CASHFREE_API_VERSION,
    accept: 'application/json'
  };
  if (body !== undefined) headers['content-type'] = 'application/json';

  try {
    const response = await fetch(`${credentials.baseUrl}${path}`, {
      method,
      headers,
      signal: controller.signal,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {})
    });
    const responseText = await response.text();
    let responseBody = null;
    try {
      responseBody = responseText ? JSON.parse(responseText) : null;
    } catch {
      responseBody = responseText;
    }

    if (!response.ok) {
      logProviderFailure(
        operation || `${method} ${path}`,
        response.status,
        typeof responseBody === 'string' ? responseBody : JSON.stringify(responseBody),
        credentials.appId,
        credentials.secretKey
      );
      throw new CashfreeRequestError(response.status);
    }

    if (!responseBody || typeof responseBody !== 'object') {
      logProviderFailure(
        operation || `${method} ${path}`,
        response.status,
        'Cashfree returned an invalid response body',
        credentials.appId,
        credentials.secretKey
      );
      throw new CashfreeRequestError(response.status);
    }

    return responseBody;
  } catch (error) {
    if (error instanceof ApiError) throw error;

    const details = controller.signal.aborted
      ? `Request timed out after ${REQUEST_TIMEOUT_MS}ms`
      : error?.message || 'Unknown network error';
    logProviderFailure(
      operation || `${method} ${path}`,
      'network',
      details,
      credentials.appId,
      credentials.secretKey
    );
    throw new CashfreeRequestError(null);
  } finally {
    clearTimeout(timeout);
  }
}

export function cashfreeAmount(amount) {
  const value = Number(amount);
  if (!Number.isFinite(value) || value <= 0) {
    throw new ApiError(400, 'Order amount is invalid');
  }
  const paise = Math.round((value + Number.EPSILON) * 100);
  if (!Number.isSafeInteger(paise) || paise <= 0) {
    throw new ApiError(400, 'Order amount is invalid');
  }
  return paise / 100;
}

export function nextCashfreeOrderId(record) {
  const attempt = Number(record.cashfreeAttemptCount || 0) + 1;
  return `cv_${record._id}_${attempt}`;
}

export function parseCashfreeOrderId(orderId) {
  if (typeof orderId !== 'string') return null;
  const match = /^cv_([a-f\d]{24})_(\d+)$/i.exec(orderId);
  if (!match) return null;
  return { referenceId: match[1], attempt: Number(match[2]) };
}

export function isCashfreeWebhookSignatureValid(signature, timestamp, rawBody, secretKey) {
  if (
    typeof signature !== 'string' ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(signature) ||
    typeof timestamp !== 'string' ||
    !/^\d+$/.test(timestamp) ||
    !Buffer.isBuffer(rawBody) ||
    typeof secretKey !== 'string' ||
    !secretKey
  ) {
    return false;
  }

  const expected = crypto
    .createHmac('sha256', secretKey)
    .update(timestamp)
    .update(rawBody)
    .digest();
  const provided = Buffer.from(signature, 'base64');
  return provided.length === expected.length && crypto.timingSafeEqual(provided, expected);
}
