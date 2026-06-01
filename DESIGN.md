# DESIGN.md — Multi-Courier Integration Platform

## Architecture

### Pattern: Strategy / Adapter

Each courier is an **adapter** that implements the `BaseCourier` interface (Strategy pattern). The `CourierRegistry` acts as a factory — controllers and services only interact with the registry, never with courier implementations directly.

```
Controller → Service → CourierRegistry.getCourier(partner) → ConcreteAdapter → Courier API
```

This satisfies the "open/closed" principle: new couriers are additions, not modifications.

### Request Flow

```
Client → POST /api/v1/orders
       → Validator middleware (field validation, courier_partner check)
       → orderController.createOrder
       → orderService.createOrder
         → persist Order doc (status=CREATED)
         → CourierRegistry.getCourier('urbanebolt')
         → UrbaneBoltCourier.createShipment(normalizedOrder)
           → transformer.toUrbaneBoltManifest (schema conversion)
           → POST /api/v1/services/manifest/ (with retry + auth refresh)
           → transformer.fromUrbaneBoltManifestResponse
         → update Order (awbNumber, courierOrderId, status)
         → append TrackingHistory event
       → 201 response with awbNumber
```

## Database Schema

### Order collection

| Field | Type | Notes |
|---|---|---|
| orderId | String (unique) | Idempotency key — our internal reference |
| courierPartner | String | e.g. "urbanebolt" |
| awbNumber | String | Tracking number from courier |
| courierOrderId | String | Courier's internal shipment ID |
| currentStatus | Enum | CREATED / PICKED_UP / IN_TRANSIT / DELIVERED / CANCELLED / FAILED |
| orderData | Mixed | Full normalized order payload |
| courierRequest | Mixed | Exact payload sent to courier (audit) |
| courierResponse | Mixed | Exact response from courier (audit) |
| lastError | String | Error message when status=FAILED |
| batchId | String | Set for bulk orders |
| createdAt / updatedAt | Date | Mongoose timestamps |

### TrackingHistory collection (append-only)

| Field | Type | Notes |
|---|---|---|
| orderId | String | FK to Order |
| awbNumber | String | Indexed for courier-side lookups |
| courierPartner | String | |
| status | String | Normalized status |
| statusDescription | String | Human-readable description |
| location | String | City/hub name |
| eventTimestamp | Date | When the courier recorded this event |
| rawPayload | Mixed | Full event from courier (debug/reconcile) |

### Batch collection

| Field | Type | Notes |
|---|---|---|
| batchId | String (unique) | UUID |
| totalOrders / successCount / failureCount | Number | |
| status | Enum | PENDING / PROCESSING / COMPLETED / PARTIAL |
| results | Array | Per-order success/failure details |

## Bulk Processing: Design Choice & Trade-offs

**Decision:** Synchronous fan-out with `Promise.allSettled` + `p-limit` concurrency cap.

**How it works:** The `/bulk` endpoint receives up to 100 orders, fans them out concurrently (max 10 at a time by default), waits for all to settle, then returns the full per-order result set. HTTP response is sent after all orders are processed.

**Why this approach:**
- Simple to reason about: no message queue infrastructure needed for the assignment scope
- Partial success is naturally handled via `Promise.allSettled`
- Idempotency is enforced at the `createOrder` level (duplicate orderId returns existing record)
- Response time is bounded by the slowest 10 orders in the last batch of concurrent calls

**Trade-offs vs. background queue (Bull/Redis):**
| | Sync fan-out (current) | Background queue |
|---|---|---|
| Response latency | Waits for all 100 orders | Returns batchId immediately (<10ms) |
| Failure recovery | Caller must retry the whole batch | Queue can retry individual jobs |
| Infrastructure | MongoDB only | Requires Redis |
| Observability | Batch doc in MongoDB | Queue dashboard + dead-letter queue |

**For production at scale:** replace the fan-out in `createBulkOrders` with a Bull queue. The `batchId` mechanism is already in place — the API contract doesn't change.

## Error Handling Strategy

1. **Validation errors** → caught by `express-validator` before hitting business logic → 400 with field-level detail
2. **Unknown courier** → `CourierRegistry.getCourier` throws with supported list → 400
3. **Courier 4xx** → `errorMapper` normalizes to internal code → never leak raw courier error → 400/404/409
4. **Courier 5xx/timeout** → `withRetry` with exponential backoff (configurable) → persist failure → 500
5. **Auth failure (401/403)** → automatic `authenticate()` + one retry → transparent to caller
6. **Mongo duplicate key** → idempotency path → returns existing order or 409

## Token Management

UrbaneBolt uses short-lived Bearer tokens. The `UrbaneBoltCourier` adapter:
- Caches the token in memory with a 23-hour TTL (actual expiry is 24h)
- Auto-refreshes before expiry via `ensureAuthenticated()`
- On 401 mid-request: calls `authenticate()` and retries once via `onAuthError` hook in `withRetry`

## Assumptions

- UrbaneBolt's manifest endpoint returns the AWB in `awb` or `awb_number` field (UAT docs show "No response body" — inferred from field names in request examples)
- `serviceType` values are SDD (Same Day Delivery) and NDD (Next Day Delivery)
- Payment modes are COD (Cash on Delivery) and PPD (Prepaid)
- A single token is shared across all concurrent requests to a courier (token is re-entrant safe since we only refresh, not invalidate)
