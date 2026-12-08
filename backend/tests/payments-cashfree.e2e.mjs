import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import Order from '../src/models/Order.js';
import Product from '../src/models/Product.js';
import User from '../src/models/User.js';

const TEST_DB = 'craftveda_cashfree_e2e_test';
const MONGO_URI = `mongodb://localhost:27017/${TEST_DB}`;
const FORBIDDEN_DBS = new Set(['craftveda', 'craftveda_dev']);
if (FORBIDDEN_DBS.has(new URL(MONGO_URI).pathname.slice(1)) || !MONGO_URI.endsWith(`/${TEST_DB}`)) {
  throw new Error('Refusing to run payment tests against an unexpected database');
}

const ENV_KEYS = [
  'JWT_SECRET',
  'CASHFREE_APP_ID',
  'CASHFREE_SECRET_KEY',
  'CASHFREE_ENV',
  'CASHFREE_WEBHOOK_URL',
  'CLIENT_URL',
  'NODE_ENV'
];
const originalEnv = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));
const originalFetch = globalThis.fetch;
const providerOrders = new Map();
const providerPayments = new Map();
const createRequests = [];
let providerError = null;
let codProduct;
let server;
let token;
let user;
const productId = new mongoose.Types.ObjectId();
let baseUrl;
let failures = 0;

function setTestEnvironment() {
  process.env.JWT_SECRET = 'cashfree-e2e-jwt-secret';
  process.env.CASHFREE_APP_ID = 'mock-cashfree-app-id';
  process.env.CASHFREE_SECRET_KEY = 'mock-cashfree-secret';
  process.env.CASHFREE_ENV = 'sandbox';
  process.env.CLIENT_URL = 'http://localhost:3000';
  process.env.NODE_ENV = 'test';
  delete process.env.CASHFREE_WEBHOOK_URL;
}

function restoreEnvironment() {
  for (const key of ENV_KEYS) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' }
  });
}

function successPayment(order, paymentId) {
  return {
    cf_payment_id: paymentId,
    order_id: order.order_id,
    order_amount: order.order_amount,
    order_currency: 'INR',
    payment_amount: order.order_amount,
    payment_currency: 'INR',
    payment_status: 'SUCCESS',
    payment_time: new Date().toISOString()
  };
}

function mockCashfreeFetch(input, init = {}) {
  const url = new URL(typeof input === 'string' ? input : input.url);
  if (url.origin !== 'https://sandbox.cashfree.com') return originalFetch(input, init);

  const method = (init.method || 'GET').toUpperCase();
  const path = url.pathname;
  if (method === 'POST' && path === '/pg/orders') {
    const request = JSON.parse(init.body);
    createRequests.push({ headers: new Headers(init.headers), body: request });
    if (providerError) return jsonResponse(providerError.body, providerError.status);

    const providerOrder = {
      order_id: request.order_id,
      order_amount: request.order_amount,
      order_currency: request.order_currency,
      order_status: 'ACTIVE',
      payment_session_id: `session_${createRequests.length}`
    };
    providerOrders.set(request.order_id, providerOrder);
    providerPayments.set(request.order_id, []);
    return jsonResponse(providerOrder);
  }

  const match = /^\/pg\/orders\/([^/]+)(\/payments)?$/.exec(path);
  if (!match) return jsonResponse({ message: 'unmatched mock path' }, 404);
  const orderId = decodeURIComponent(match[1]);
  const providerOrder = providerOrders.get(orderId);
  if (!providerOrder) return jsonResponse({ message: 'mock order not found' }, 404);
  if (match[2]) return jsonResponse(providerPayments.get(orderId) || []);
  return jsonResponse(providerOrder);
}

async function request(method, path, body, authToken = token) {
  const response = await originalFetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      ...(authToken ? { authorization: `Bearer ${authToken}` } : {})
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  });
  let json = null;
  try {
    json = await response.json();
  } catch {
    // The test only parses JSON API responses.
  }
  return { status: response.status, json };
}

async function createOrder(total = 123.45) {
  return Order.create({
    user: user._id,
    items: [{ product: productId, quantity: 1, price: total }],
    shippingAddress: {
      street: '1 Test Road',
      city: 'Jaipur',
      state: 'Rajasthan',
      pincode: '302001'
    },
    subtotal: total,
    shippingCost: 0,
    tax: 0,
    total,
    paymentMethod: 'razorpay',
    paymentStatus: 'pending',
    orderStatus: 'pending'
  });
}

async function check(name, run) {
  try {
    await run();
    console.log(`PASS ${name}`);
  } catch (error) {
    failures += 1;
    console.error(`FAIL ${name}: ${error.message}`);
  }
}

async function clearTestDatabase() {
  const connection = await mongoose.createConnection(MONGO_URI).asPromise();
  if (connection.name !== TEST_DB) {
    await connection.close();
    throw new Error(`Refusing to clear unexpected database: ${connection.name}`);
  }
  await connection.dropDatabase();
  await connection.close();
}

async function main() {
  setTestEnvironment();
  await clearTestDatabase();
  await mongoose.connect(MONGO_URI);
  if (mongoose.connection.name !== TEST_DB) {
    throw new Error(`Refusing to use unexpected database: ${mongoose.connection.name}`);
  }

  user = await User.create({
    name: 'Cashfree E2E Customer',
    email: 'cashfree-e2e@example.test',
    password: 'Test@1234'
  });
  codProduct = await Product.create({
    name: 'COD E2E Product',
    description: 'Cash on Delivery test product',
    price: 120,
    category: 'pottery',
    craftType: 'Blue Pottery',
    stock: 2,
    artisan: new mongoose.Types.ObjectId()
  });
  token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '1h' });
  globalThis.fetch = mockCashfreeFetch;
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}/api`;

  await check('COD order still works without Cashfree keys or a phone number', async () => {
    delete process.env.CASHFREE_APP_ID;
    delete process.env.CASHFREE_SECRET_KEY;
    try {
      const result = await request('POST', '/orders', {
        items: [{ product: codProduct._id, quantity: 1 }],
        shippingAddress: {
          street: '1 Test Road',
          city: 'Jaipur',
          state: 'Rajasthan',
          pincode: '302001'
        },
        paymentMethod: 'cod'
      });
      assert.equal(result.status, 201, JSON.stringify(result.json));
      assert.equal(result.json.order.paymentMethod, 'cod');
      assert.equal(result.json.order.paymentStatus, 'pending');
      assert.equal(await Product.findById(codProduct._id).then((product) => product.stock), 1);
      assert.equal((await User.findById(user._id)).phone, undefined);
      assert.equal(createRequests.length, 0);
    } finally {
      process.env.CASHFREE_APP_ID = 'mock-cashfree-app-id';
      process.env.CASHFREE_SECRET_KEY = 'mock-cashfree-secret';
    }
  });

  const unconfiguredOrder = await createOrder();
  await check('invalid phone is rejected by the payment API', async () => {
    const result = await request('POST', '/payments/create-order', {
      referenceType: 'order',
      referenceId: unconfiguredOrder._id,
      phone: '12345'
    });
    assert.equal(result.status, 400);
    assert.equal((await Order.findById(unconfiguredOrder._id)).cashfreeAttemptCount, 0);
  });

  await check('missing Cashfree keys return friendly 503 without reserving an attempt', async () => {
    delete process.env.CASHFREE_APP_ID;
    delete process.env.CASHFREE_SECRET_KEY;
    const result = await request('POST', '/payments/create-order', {
      referenceType: 'order',
      referenceId: unconfiguredOrder._id,
      phone: '9876543210'
    });
    assert.equal(result.status, 503);
    assert.equal(result.json.message, 'Online payments are not configured');
    const stored = await Order.findById(unconfiguredOrder._id);
    assert.equal(stored.cashfreeAttemptCount, 0);
    process.env.CASHFREE_APP_ID = 'mock-cashfree-app-id';
    process.env.CASHFREE_SECRET_KEY = 'mock-cashfree-secret';
  });

  const order = await createOrder();
  let firstOrderId;
  await check('order creation uses database amount, 10-digit phone, and returns only checkout fields', async () => {
    const result = await request('POST', '/payments/create-order', {
      referenceType: 'order',
      referenceId: order._id,
      amount: 0.01,
      phone: '9876543210'
    });
    assert.equal(result.status, 200, JSON.stringify(result.json));
    assert.deepEqual(Object.keys(result.json).sort(), ['orderId', 'paymentSessionId']);
    firstOrderId = result.json.orderId;
    assert.equal(firstOrderId, `cv_${order._id}_1`);
    assert.equal(result.json.paymentSessionId, 'session_1');
    assert.equal(createRequests[0].body.order_amount, order.total);
    assert.equal(createRequests[0].body.order_currency, 'INR');
    assert.equal(createRequests[0].body.customer_details.customer_phone, '9876543210');
    assert.equal(createRequests[0].headers.get('x-api-version'), '2026-01-01');
    assert.equal(createRequests[0].body.order_meta.notify_url, undefined);
    const storedUser = await User.findById(user._id);
    assert.equal(storedUser.phone, '9876543210');
  });

  await check('retry reuses an ACTIVE Cashfree order and its payment session', async () => {
    const result = await request('POST', '/payments/create-order', {
      referenceType: 'order',
      referenceId: order._id,
      phone: '9876543210'
    });
    assert.equal(result.status, 200);
    assert.equal(result.json.orderId, firstOrderId);
    assert.equal(result.json.paymentSessionId, 'session_1');
    assert.equal(createRequests.length, 1);
  });

  await check('pending and failed verification leave the order unpaid', async () => {
    providerPayments.set(firstOrderId, [{
      ...successPayment(providerOrders.get(firstOrderId), 'cf-pending'),
      payment_status: 'PENDING'
    }]);
    let result = await request('POST', '/payments/verify', {
      referenceType: 'order',
      referenceId: order._id
    });
    assert.equal(result.status, 409);

    providerPayments.set(firstOrderId, [{
      ...successPayment(providerOrders.get(firstOrderId), 'cf-failed'),
      payment_status: 'FAILED'
    }]);
    result = await request('POST', '/payments/verify', {
      referenceType: 'order',
      referenceId: order._id
    });
    assert.equal(result.status, 409);
    const stored = await Order.findById(order._id);
    assert.equal(stored.paymentStatus, 'pending');
    assert.equal(stored.orderStatus, 'pending');
  });

  let secondOrderId;
  await check('failed attempt creates the next deterministic Cashfree order id', async () => {
    const result = await request('POST', '/payments/create-order', {
      referenceType: 'order',
      referenceId: order._id,
      phone: '9876543210'
    });
    assert.equal(result.status, 200, JSON.stringify(result.json));
    secondOrderId = result.json.orderId;
    assert.equal(secondOrderId, `cv_${order._id}_2`);
    assert.equal(createRequests.length, 2);
    assert.equal(createRequests[1].body.order_amount, order.total);
  });

  await check('successful server verification marks the order paid and confirmed', async () => {
    const providerOrder = providerOrders.get(secondOrderId);
    providerOrder.order_status = 'PAID';
    providerOrders.set(secondOrderId, providerOrder);
    providerPayments.set(secondOrderId, [successPayment(providerOrder, 'cf-payment-success')]);
    const result = await request('POST', '/payments/verify', {
      referenceType: 'order',
      referenceId: order._id
    });
    assert.equal(result.status, 200, JSON.stringify(result.json));
    assert.equal(result.json.success, true);
    assert.equal(result.json.order.paymentStatus, 'paid');
    assert.equal(result.json.order.orderStatus, 'confirmed');
    assert.equal(result.json.order.cashfreeOrderId, secondOrderId);
    assert.equal(result.json.order.cashfreePaymentId, 'cf-payment-success');
  });

  const webhookEvent = {
    type: 'PAYMENT_SUCCESS_WEBHOOK',
    data: {
      order: {
        order_id: secondOrderId,
        order_amount: order.total,
        order_currency: 'INR'
      },
      payment: successPayment(providerOrders.get(secondOrderId), 'cf-payment-success')
    }
  };
  const rawBody = Buffer.from(JSON.stringify(webhookEvent));
  const timestamp = String(Date.now());
  const signature = crypto
    .createHmac('sha256', process.env.CASHFREE_SECRET_KEY)
    .update(timestamp)
    .update(rawBody)
    .digest('base64');
  const sendWebhook = (webhookSignature) => originalFetch(`${baseUrl}/payments/webhook`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-webhook-timestamp': timestamp,
      'x-webhook-signature': webhookSignature
    },
    body: rawBody
  });

  await check('bad webhook signature is rejected', async () => {
    const response = await sendWebhook('invalid-signature');
    assert.equal(response.status, 400);
    const stored = await Order.findById(order._id);
    assert.equal(stored.paymentStatus, 'paid');
  });

  await check('duplicate signed webhook is idempotent', async () => {
    const first = await sendWebhook(signature);
    const second = await sendWebhook(signature);
    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    const stored = await Order.findById(order._id);
    assert.equal(stored.paymentStatus, 'paid');
    assert.equal(stored.cashfreePaymentId, 'cf-payment-success');
  });

  await check('Cashfree error response is not exposed and secrets are redacted in logs', async () => {
    const errorOrder = await createOrder();
    const previousError = console.error;
    const logs = [];
    console.error = (...parts) => logs.push(parts.join(' '));
    providerError = {
      status: 401,
      body: { message: 'invalid mock-cashfree-secret' }
    };
    process.env.CASHFREE_WEBHOOK_URL = 'https://hooks.example.com/cashfree';
    try {
      const result = await request('POST', '/payments/create-order', {
        referenceType: 'order',
        referenceId: errorOrder._id,
        phone: '9876543210'
      });
      assert.equal(result.status, 502);
      assert.match(result.json.message, /temporarily unavailable/i);
      assert.doesNotMatch(JSON.stringify(result.json), /invalid mock-cashfree-secret|mock-cashfree-secret/);
      assert.doesNotMatch(logs.join(' '), /mock-cashfree-secret/);
      assert.equal(createRequests.at(-1).body.order_meta.notify_url, 'https://hooks.example.com/cashfree');
    } finally {
      console.error = previousError;
      providerError = null;
      delete process.env.CASHFREE_WEBHOOK_URL;
    }
  });
}

try {
  await main();
} catch (error) {
  failures += 1;
  console.error(`FATAL ${error.message}`);
} finally {
  globalThis.fetch = originalFetch;
  restoreEnvironment();
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  if (mongoose.connection.readyState) {
    if (mongoose.connection.name !== TEST_DB) {
      failures += 1;
      console.error(`Refusing to drop unexpected database: ${mongoose.connection.name}`);
    } else {
      await mongoose.connection.dropDatabase();
    }
    await mongoose.disconnect();
  }
}

if (failures) process.exitCode = 1;
else console.log('Cashfree payment E2E passed');
