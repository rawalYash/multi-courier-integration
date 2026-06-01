# cURL Examples — Multi-Courier Integration Platform

## Health Check
```bash
curl http://localhost:3000/health
```

## Create Order (UrbaneBolt)
```bash
curl -X POST http://localhost:3000/api/v1/orders \
  -H "Content-Type: application/json" \
  -d '{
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
      "mobile": "9876543211",
      "email": "ship@acme.com"
    }
  }'
```

## Create Order (MockCourier — no real API call)
```bash
curl -X POST http://localhost:3000/api/v1/orders \
  -H "Content-Type: application/json" \
  -d '{
    "courier_partner": "mockcourier",
    "orderId": "MOCK-ORDER-001",
    "weight": 0.5,
    "paymentMode": "PPD",
    "declaredValue": 100,
    "itemDescription": "Books",
    "consignee": {
      "name": "Alice",
      "address": "789 Park Ave",
      "city": "Bangalore",
      "state": "Karnataka",
      "pincode": "560001",
      "mobile": "9000000001"
    },
    "shipper": {
      "name": "Bob Seller",
      "address": "1 Commerce St",
      "city": "Hyderabad",
      "state": "Telangana",
      "pincode": "500001",
      "mobile": "9000000002"
    }
  }'
```

## Track Order
```bash
curl http://localhost:3000/api/v1/orders/MY-ORDER-001/track
```

## Cancel Order
```bash
curl -X POST http://localhost:3000/api/v1/orders/MY-ORDER-001/cancel
```

## Bulk Create Orders
```bash
curl -X POST http://localhost:3000/api/v1/orders/bulk \
  -H "Content-Type: application/json" \
  -d '{
    "orders": [
      {
        "courier_partner": "urbanebolt",
        "orderId": "BULK-001",
        "weight": 1.0,
        "paymentMode": "PPD",
        "declaredValue": 200,
        "itemDescription": "Clothes",
        "consignee": { "name": "Alice", "address": "1 Main St", "city": "Pune", "state": "Maharashtra", "pincode": "411001", "mobile": "9111111111" },
        "shipper": { "name": "Seller", "address": "2 Warehouse Rd", "city": "Mumbai", "state": "Maharashtra", "pincode": "400001", "mobile": "9222222222" }
      },
      {
        "courier_partner": "mockcourier",
        "orderId": "BULK-002",
        "weight": 2.5,
        "paymentMode": "COD",
        "collectableValue": 750,
        "declaredValue": 750,
        "itemDescription": "Shoes",
        "consignee": { "name": "Bob", "address": "3 Lake Rd", "city": "Chennai", "state": "Tamil Nadu", "pincode": "600001", "mobile": "9333333333" },
        "shipper": { "name": "Brand Store", "address": "4 Factory Lane", "city": "Surat", "state": "Gujarat", "pincode": "395001", "mobile": "9444444444" }
      }
    ]
  }'
```

## Get Batch Status
```bash
curl http://localhost:3000/api/v1/orders/batches/<batch_id>
```

## Error Examples

### Unknown courier_partner
```bash
curl -X POST http://localhost:3000/api/v1/orders \
  -H "Content-Type: application/json" \
  -d '{"courier_partner": "fedex", "orderId": "TEST-001"}'
# Returns 400 with list of supported couriers
```

### Missing required fields
```bash
curl -X POST http://localhost:3000/api/v1/orders \
  -H "Content-Type: application/json" \
  -d '{"courier_partner": "urbanebolt"}'
# Returns 400 with field-level error details
```
