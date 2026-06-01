'use strict';

const {
  toUrbaneBoltManifest,
  fromUrbaneBoltManifestResponse,
  fromUrbaneBoltTrackingResponse,
  normalizeStatus,
} = require('../../src/couriers/urbanebolt/transformer');

const sampleOrder = {
  orderId: 'ORD-123',
  weight: 1.2,
  paymentMode: 'COD',
  collectableValue: 500,
  declaredValue: 500,
  dimensions: { height: 10, length: 15, breadth: 12 },
  consignee: {
    name: 'Jane Smith',
    address: '78 MG Road',
    city: 'Bangalore',
    state: 'Karnataka',
    pincode: '560001',
    mobile: '9000000001',
    email: 'jane@example.com',
  },
  shipper: {
    name: 'Test Seller',
    address: '99 Warehouse Lane',
    city: 'Mumbai',
    state: 'Maharashtra',
    pincode: '400001',
    mobile: '9000000002',
    email: 'seller@test.com',
  },
};

describe('toUrbaneBoltManifest', () => {
  it('maps orderId to orderNumber', () => {
    const payload = toUrbaneBoltManifest(sampleOrder, 'CUST001');
    expect(payload.orderNumber).toBe('ORD-123');
  });

  it('includes customerCode', () => {
    const payload = toUrbaneBoltManifest(sampleOrder, 'CUST001');
    expect(payload.customerCode).toBe('CUST001');
  });

  it('maps COD payment mode correctly', () => {
    const payload = toUrbaneBoltManifest(sampleOrder, 'CUST001');
    expect(payload.payMode).toBe('COD');
    expect(payload.collectableValue).toBe(500);
  });

  it('sets collectableValue to 0 for prepaid orders', () => {
    const prepaid = { ...sampleOrder, paymentMode: 'PPD', collectableValue: 100 };
    const payload = toUrbaneBoltManifest(prepaid, 'CUST001');
    expect(payload.collectableValue).toBe(0);
  });

  it('uses shipper details as return address when no returnAddress is specified', () => {
    const payload = toUrbaneBoltManifest(sampleOrder, 'CUST001');
    expect(payload.rtnName).toBe(sampleOrder.shipper.name);
    expect(payload.rtnPincode).toBe(sampleOrder.shipper.pincode);
  });

  it('uses explicit returnAddress when provided', () => {
    const withReturn = {
      ...sampleOrder,
      returnAddress: { name: 'Returns Hub', address: 'Hub St', city: 'Pune', state: 'MH', pincode: '411001', mobile: '9000000099' },
    };
    const payload = toUrbaneBoltManifest(withReturn, 'CUST001');
    expect(payload.rtnName).toBe('Returns Hub');
  });
});

describe('fromUrbaneBoltManifestResponse', () => {
  it('extracts awbNumber from array response', () => {
    const response = [{ awb: '200000001234', shipment_id: 'UEB-001' }];
    const result = fromUrbaneBoltManifestResponse(response);
    expect(result.awbNumber).toBe('200000001234');
    expect(result.courierOrderId).toBe('UEB-001');
  });

  it('handles object response format', () => {
    const response = { awb_number: '200000005678', order_id: 'UEB-002' };
    const result = fromUrbaneBoltManifestResponse(response);
    expect(result.awbNumber).toBe('200000005678');
  });

  it('returns nulls for unrecognized response shape', () => {
    const result = fromUrbaneBoltManifestResponse(null);
    expect(result.awbNumber).toBeNull();
    expect(result.courierOrderId).toBeNull();
  });
});

describe('normalizeStatus', () => {
  it('maps known UrbaneBolt statuses to our internal statuses', () => {
    expect(normalizeStatus('Picked Up')).toBe('PICKED_UP');
    expect(normalizeStatus('Delivered')).toBe('DELIVERED');
    expect(normalizeStatus('Cancelled')).toBe('CANCELLED');
    expect(normalizeStatus('In Transit')).toBe('IN_TRANSIT');
  });

  it('falls back to IN_TRANSIT for unknown statuses', () => {
    expect(normalizeStatus('Some Weird Status')).toBe('IN_TRANSIT');
  });
});

describe('fromUrbaneBoltTrackingResponse', () => {
  it('extracts current status and history from tracking response', () => {
    const raw = {
      current_status: 'In Transit',
      tracking_data: [
        { status: 'Picked Up', location: 'Mumbai', timestamp: '2024-01-01T10:00:00Z' },
        { status: 'In Transit', location: 'Hub', timestamp: '2024-01-02T10:00:00Z' },
      ],
    };
    const result = fromUrbaneBoltTrackingResponse(raw);
    expect(result.status).toBe('IN_TRANSIT');
    expect(result.history).toHaveLength(2);
  });

  it('handles empty or null response gracefully', () => {
    const result = fromUrbaneBoltTrackingResponse(null);
    expect(result.status).toBe('UNKNOWN');
    expect(result.history).toEqual([]);
  });
});
