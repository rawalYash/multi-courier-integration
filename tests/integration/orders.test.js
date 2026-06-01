'use strict';

const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { app } = require('../../src/app');
const Order = require('../../src/models/Order');
const TrackingHistory = require('../../src/models/TrackingHistory');
const Batch = require('../../src/models/Batch');

// We mock the courier adapters so tests don't hit real external APIs
jest.mock('../../src/couriers/urbanebolt/UrbaneBoltCourier', () => {
  return jest.fn().mockImplementation(() => ({
    name: 'urbanebolt',
    createShipment: jest.fn().mockResolvedValue({
      courierOrderId: 'UEB-ORD-001',
      awbNumber: '200000001234',
      rawResponse: { awb: '200000001234', shipment_id: 'UEB-ORD-001' },
    }),
    trackShipment: jest.fn().mockResolvedValue({
      status: 'IN_TRANSIT',
      history: [
        {
          status: 'CREATED',
          description: 'Shipment created',
          location: 'Mumbai',
          timestamp: new Date().toISOString(),
        },
      ],
      rawResponse: { current_status: 'IN_TRANSIT' },
    }),
    cancelShipment: jest.fn().mockResolvedValue({
      success: true,
      rawResponse: { cancelled: true },
    }),
  }));
});

jest.mock('../../src/couriers/mockcourier/MockCourier', () => {
  return jest.fn().mockImplementation(() => ({
    name: 'mockcourier',
    createShipment: jest.fn().mockResolvedValue({
      courierOrderId: 'MCK-ORD-001',
      awbNumber: 'MCK1234567890',
      rawResponse: { mock: true },
    }),
    trackShipment: jest.fn().mockResolvedValue({
      status: 'IN_TRANSIT',
      history: [],
      rawResponse: { mock: true },
    }),
    cancelShipment: jest.fn().mockResolvedValue({
      success: true,
      rawResponse: { mock: true },
    }),
  }));
});

let mongoServer;

const validOrderPayload = {
  courier_partner: 'urbanebolt',
  orderId: 'TEST-ORDER-001',
  weight: 1.5,
  paymentMode: 'PPD',
  declaredValue: 500,
  itemDescription: 'Electronics',
  dimensions: { height: 10, length: 15, breadth: 10 },
  consignee: {
    name: 'John Doe',
    address: '123 Main St',
    city: 'Mumbai',
    state: 'Maharashtra',
    pincode: '400001',
    mobile: '9876543210',
    email: 'john@example.com',
  },
  shipper: {
    name: 'Acme Corp',
    address: '456 Industrial Area',
    city: 'Delhi',
    state: 'Delhi',
    pincode: '110001',
    mobile: '9876543211',
    email: 'ship@acme.com',
  },
};

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
});

afterEach(async () => {
  await Order.deleteMany({});
  await TrackingHistory.deleteMany({});
  await Batch.deleteMany({});
});

// ── POST /api/v1/orders ───────────────────────────────────────────────────────

describe('POST /api/v1/orders', () => {
  it('creates an order and returns awbNumber', async () => {
    const res = await request(app).post('/api/v1/orders').send(validOrderPayload);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.awbNumber).toBe('200000001234');
    expect(res.body.data.orderId).toBe('TEST-ORDER-001');
    expect(res.body.data.courierPartner).toBe('urbanebolt');
  });

  it('is idempotent — submitting the same orderId twice returns the same record', async () => {
    await request(app).post('/api/v1/orders').send(validOrderPayload);
    const res = await request(app).post('/api/v1/orders').send(validOrderPayload);

    expect(res.status).toBe(201);
    // Should return existing order, not create a duplicate
    const count = await Order.countDocuments({ orderId: 'TEST-ORDER-001' });
    expect(count).toBe(1);
  });

  it('rejects unknown courier_partner with list of supported couriers', async () => {
    const res = await request(app)
      .post('/api/v1/orders')
      .send({ ...validOrderPayload, courier_partner: 'nonexistentcourier' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('returns 400 with field-level errors when required fields are missing', async () => {
    const res = await request(app).post('/api/v1/orders').send({
      courier_partner: 'urbanebolt',
      // orderId missing, consignee missing, shipper missing
    });

    expect(res.status).toBe(400);
    expect(res.body.error.fields).toBeDefined();
    expect(res.body.error.fields.length).toBeGreaterThan(0);
    // Specific field errors should name which fields failed
    const fieldNames = res.body.error.fields.map((f) => f.field);
    expect(fieldNames).toContain('orderId');
  });

  it('validates weight must be a positive number', async () => {
    const res = await request(app)
      .post('/api/v1/orders')
      .send({ ...validOrderPayload, orderId: 'TEST-002', weight: -1 });

    expect(res.status).toBe(400);
    const fieldNames = res.body.error.fields.map((f) => f.field);
    expect(fieldNames).toContain('weight');
  });

  it('accepts mockcourier as a valid courier partner', async () => {
    const res = await request(app)
      .post('/api/v1/orders')
      .send({ ...validOrderPayload, orderId: 'TEST-MOCK-001', courier_partner: 'mockcourier' });

    expect(res.status).toBe(201);
    expect(res.body.data.courierPartner).toBe('mockcourier');
  });
});

// ── GET /api/v1/orders/:order_id/track ────────────────────────────────────────

describe('GET /api/v1/orders/:order_id/track', () => {
  it('returns tracking info for an existing order', async () => {
    // Create the order first
    await request(app).post('/api/v1/orders').send(validOrderPayload);

    const res = await request(app).get('/api/v1/orders/TEST-ORDER-001/track');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.orderId).toBe('TEST-ORDER-001');
    expect(res.body.data.currentStatus).toBeDefined();
    expect(Array.isArray(res.body.data.trackingHistory)).toBe(true);
  });

  it('returns 404 for an order that does not exist', async () => {
    const res = await request(app).get('/api/v1/orders/GHOST-ORDER/track');

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('ORDER_NOT_FOUND');
  });
});

// ── POST /api/v1/orders/:order_id/cancel ─────────────────────────────────────

describe('POST /api/v1/orders/:order_id/cancel', () => {
  it('cancels an order that is in CREATED status', async () => {
    await request(app).post('/api/v1/orders').send(validOrderPayload);
    const res = await request(app).post('/api/v1/orders/TEST-ORDER-001/cancel');

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('CANCELLED');
  });

  it('is idempotent — cancelling an already-cancelled order returns 200', async () => {
    await request(app).post('/api/v1/orders').send(validOrderPayload);
    await request(app).post('/api/v1/orders/TEST-ORDER-001/cancel');
    const res = await request(app).post('/api/v1/orders/TEST-ORDER-001/cancel');

    expect(res.status).toBe(200);
  });

  it('returns 404 when cancelling an order that does not exist', async () => {
    const res = await request(app).post('/api/v1/orders/GHOST-ORDER/cancel');
    expect(res.status).toBe(404);
  });

  // Simulates trying to cancel after courier has already picked up the package
  it('prevents cancellation when order is IN_TRANSIT', async () => {
    await Order.create({
      orderId: 'INTRANSIT-001',
      courierPartner: 'urbanebolt',
      awbNumber: '200000009999',
      currentStatus: 'IN_TRANSIT',
      orderData: {},
    });

    const res = await request(app).post('/api/v1/orders/INTRANSIT-001/cancel');
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CANCEL_NOT_ALLOWED');
  });
});

// ── POST /api/v1/orders/bulk ──────────────────────────────────────────────────

describe('POST /api/v1/orders/bulk', () => {
  const buildBulkOrder = (n) => ({
    ...validOrderPayload,
    orderId: `BULK-ORDER-${n}`,
  });

  it('processes multiple orders and returns per-order results', async () => {
    const orders = [buildBulkOrder(1), buildBulkOrder(2), buildBulkOrder(3)];
    const res = await request(app).post('/api/v1/orders/bulk').send({ orders });

    expect(res.status).toBe(201);
    expect(res.body.data.summary.total).toBe(3);
    expect(res.body.data.summary.succeeded).toBe(3);
    expect(res.body.data.results).toHaveLength(3);
    expect(res.body.data.batchId).toBeDefined();
  });

  it('handles partial failure and returns 207 Multi-Status', async () => {
    // Pre-create one order to trigger idempotency — this succeeds, not fails
    // To actually trigger failure we need the mock to throw once
    const { getCourier } = require('../../src/couriers/CourierRegistry');
    const courier = getCourier('urbanebolt');

    // Make the second call fail
    courier.createShipment
      .mockResolvedValueOnce({ courierOrderId: 'UEB-1', awbNumber: 'AWB-1', rawResponse: {} })
      .mockRejectedValueOnce(Object.assign(new Error('Courier down'), { code: 'COURIER_SERVER_ERROR' }))
      .mockResolvedValueOnce({ courierOrderId: 'UEB-3', awbNumber: 'AWB-3', rawResponse: {} });

    const orders = [buildBulkOrder(10), buildBulkOrder(11), buildBulkOrder(12)];
    const res = await request(app).post('/api/v1/orders/bulk').send({ orders });

    expect(res.status).toBe(207);
    expect(res.body.data.summary.succeeded).toBe(2);
    expect(res.body.data.summary.failed).toBe(1);

    const failedResult = res.body.data.results.find((r) => !r.success);
    expect(failedResult.errorCode).toBeDefined();
    expect(failedResult.errorMessage).toBeDefined();
  });

  it('rejects bulk requests with more than 100 orders', async () => {
    const orders = Array.from({ length: 101 }, (_, i) => buildBulkOrder(i + 100));
    const res = await request(app).post('/api/v1/orders/bulk').send({ orders });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects an empty orders array', async () => {
    const res = await request(app).post('/api/v1/orders/bulk').send({ orders: [] });
    expect(res.status).toBe(400);
  });
});

// ── GET /health ────────────────────────────────────────────────────────────────

describe('GET /health', () => {
  it('returns 200 ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });
});
