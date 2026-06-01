# Multi-Courier Integration Platform

A production-quality backend service that provides a **unified, courier-agnostic API** for creating, tracking, and cancelling shipments. Currently integrates with UrbaneBolt, with a MockCourier demonstrating the plug-in architecture.

## Architecture Overview

The platform uses the **Strategy / Adapter pattern**: every courier is an adapter that implements `BaseCourier`. Adding a new courier requires creating one file and registering it — zero changes to existing routes, controllers, or services.

```
src/
├── config/          # env config, database connection
├── controllers/     # request parsing, response shaping
├── couriers/
│   ├── BaseCourier.js        # interface contract
│   ├── CourierRegistry.js    # register adapters here
│   ├── urbanebolt/           # UrbaneBolt adapter + transformer
│   └── mockcourier/          # Bonus: MockCourier adapter
├── middleware/      # validators, error handler
├── models/          # Order, TrackingHistory, Batch (Mongoose)
├── routes/          # Express routes
├── services/        # business logic (orderService)
└── utils/           # logger, retryHelper, errorMapper
```

## Quick Start

### Prerequisites
- Node.js 18+
- Docker + Docker Compose (for MongoDB)

### 1. Clone and install dependencies

```bash
git clone <repo-url>
cd multi-courier-integration
npm install
```

### 2. Set up environment variables

```bash
cp .env.example .env
# Edit .env with your UrbaneBolt credentials if needed
```

### 3. Start MongoDB via Docker

```bash
docker compose up mongodb -d
```

### 4. Start the server

```bash
npm run dev          # development (nodemon, auto-restart)
npm start            # production
```

The server starts on **http://localhost:3000**

## Running Tests

Tests use an in-memory MongoDB instance (no Docker needed).

```bash
npm test                    # run all tests once
npm run test:watch          # watch mode
npm run test:coverage       # with coverage report
```

## Environment Variables

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | Server port |
| `MONGODB_URI` | `mongodb://localhost:27017/courier_platform` | MongoDB connection string |
| `URBANEBOLT_BASE_URL` | `https://uat.urbanebolt.in` | UrbaneBolt API base URL |
| `URBANEBOLT_USERNAME` | — | UrbaneBolt API username |
| `URBANEBOLT_PASSWORD` | — | UrbaneBolt API password |
| `URBANEBOLT_CUSTOMER_CODE` | — | UrbaneBolt customer code |
| `URBANEBOLT_TIMEOUT_MS` | `15000` | Per-request timeout in ms |
| `URBANEBOLT_MAX_RETRIES` | `3` | Max retries on 5xx/timeout |
| `URBANEBOLT_RETRY_DELAY_MS` | `1000` | Base retry delay (doubles each attempt) |
| `BULK_CONCURRENCY_LIMIT` | `10` | Max concurrent courier calls in bulk |
| `BULK_MAX_ORDERS` | `100` | Max orders per bulk request |

## API Reference

### Create Order

```http
POST /api/v1/orders
Content-Type: application/json

{
  "courier_partner": "urbanebolt",
  "orderId": "MY-ORDER-001",
  "weight": 1.5,
  "paymentMode": "COD",
  "collectableValue": 500,
  "declaredValue": 500,
  "itemDescription": "Electronics",
  "serviceType": "NDD",
  "dimensions": { "height": 10, "length": 15, "breadth": 10 },
  "consignee": {
    "name": "John Doe",
    "address": "123 Main St",
    "city": "Mumbai",
    "state": "Maharashtra",
    "pincode": "400001",
    "mobile": "9876543210",
    "email": "john@example.com"
  },
  "shipper": {
    "name": "Acme Corp",
    "address": "456 Industrial Area",
    "city": "Delhi",
    "state": "Delhi",
    "pincode": "110001",
    "mobile": "9876543211"
  }
}
```

**Response 201:**
```json
{
  "success": true,
  "data": {
    "orderId": "MY-ORDER-001",
    "awbNumber": "200000001234",
    "courierOrderId": "UEB-ORD-001",
    "courierPartner": "urbanebolt",
    "status": "CREATED",
    "createdAt": "2024-01-01T10:00:00.000Z"
  }
}
```

### Track Order

```http
GET /api/v1/orders/MY-ORDER-001/track
```

### Cancel Order

```http
POST /api/v1/orders/MY-ORDER-001/cancel
```

### Bulk Create Orders

```http
POST /api/v1/orders/bulk
Content-Type: application/json

{
  "orders": [
    { "courier_partner": "urbanebolt", "orderId": "BULK-001", ... },
    { "courier_partner": "mockcourier", "orderId": "BULK-002", ... }
  ]
}
```

**Response 201 / 207 (partial success):**
```json
{
  "success": true,
  "data": {
    "batchId": "uuid-...",
    "status": "COMPLETED",
    "summary": { "total": 2, "succeeded": 2, "failed": 0 },
    "results": [
      { "orderId": "BULK-001", "success": true, "awbNumber": "200000001235" },
      { "orderId": "BULK-002", "success": true, "awbNumber": "MCK1234567890" }
    ]
  }
}
```

### Error Response Shape

All errors use this normalized shape:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "fields": [{ "field": "orderId", "message": "orderId is required" }]
  }
}
```

## How to Add a New Courier

1. **Create the adapter:**

```bash
mkdir src/couriers/delhivery
```

```js
// src/couriers/delhivery/DelhiveryCourier.js
const BaseCourier = require('../BaseCourier');

class DelhiveryCourier extends BaseCourier {
  constructor(config) {
    super(config);
    this.name = 'delhivery';
  }

  async createShipment(order) { /* ... */ }
  async trackShipment(awbNumber) { /* ... */ }
  async cancelShipment(awbNumber) { /* ... */ }
}

module.exports = DelhiveryCourier;
```

2. **Register it in `CourierRegistry.js`:**

```js
const DelhiveryCourier = require('./delhivery/DelhiveryCourier');
registry.set('delhivery', new DelhiveryCourier(config.couriers.delhivery));
```

3. **Add credentials to `.env`:**

```env
DELHIVERY_BASE_URL=https://track.delhivery.com
DELHIVERY_API_KEY=your_key_here
```

4. **Done.** All existing routes and services work without any changes.

## Design Decisions

See [DESIGN.md](./DESIGN.md) for architecture decisions, database schema, and trade-offs.
