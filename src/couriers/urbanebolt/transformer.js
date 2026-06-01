'use strict';

function toUrbaneBoltManifest(order, customerCode) {
  return {
    customerCode,
    orderNumber: order.orderId,
    declaredValue: order.declaredValue || 0,
    itemDescription: order.itemDescription || 'General Goods',
    collectableValue: order.paymentMode === 'COD' ? (order.collectableValue || 0) : 0,
    height: order.dimensions?.height || 10,
    length: order.dimensions?.length || 10,
    breadth: order.dimensions?.breadth || 10,
    weight: order.weight || 0.5,
    pieces: order.pieces || 1,
    serviceType: order.serviceType || 'NDD',
    payMode: order.paymentMode || 'PPD',
    consName: order.consignee.name,
    consAddress: order.consignee.address,
    consCity: order.consignee.city,
    consState: order.consignee.state,
    consCountry: order.consignee.country || 'INDIA',
    consPincode: order.consignee.pincode,
    consMobile: order.consignee.mobile,
    consEmail: order.consignee.email || '',
    consAddressType: order.consignee.addressType || 'Home',
    shprName: order.shipper.name,
    shprAddress: order.shipper.address,
    shprCity: order.shipper.city,
    shprState: order.shipper.state,
    shprCountry: order.shipper.country || 'INDIA',
    shprPincode: order.shipper.pincode,
    shprMobile: order.shipper.mobile,
    shprEmail: order.shipper.email || '',
    shprAddressType: order.shipper.addressType || 'Seller',
    rtnName: order.returnAddress?.name || order.shipper.name,
    rtnAddress: order.returnAddress?.address || order.shipper.address,
    rtnCity: order.returnAddress?.city || order.shipper.city,
    rtnState: order.returnAddress?.state || order.shipper.state,
    rtnCountry: order.returnAddress?.country || order.shipper.country || 'INDIA',
    rtnPincode: order.returnAddress?.pincode || order.shipper.pincode,
    rtnMobile: order.returnAddress?.mobile || order.shipper.mobile,
    rtnEmail: order.returnAddress?.email || order.shipper.email || '',
    rtnAddressType: 'Seller',
    invoiceNumber: order.invoiceNumber || '',
    invoiceDate: order.invoiceDate || new Date().toISOString().split('T')[0],
    invoiceValue: order.invoiceValue || order.declaredValue || 0,
    itemQuantity: order.itemQuantity || 1,
  };
}

function fromUrbaneBoltManifestResponse(response) {
  if (Array.isArray(response) && response.length > 0) {
    const first = response[0];
    return {
      courierOrderId: first.shipment_id || first.order_id || null,
      awbNumber: first.awb || first.awb_number || null,
      rawResponse: response,
    };
  }
  if (response && typeof response === 'object') {
    return {
      courierOrderId: response.shipment_id || response.order_id || null,
      awbNumber: response.awb || response.awb_number || null,
      rawResponse: response,
    };
  }
  return { courierOrderId: null, awbNumber: null, rawResponse: response };
}

const STATUS_MAP = {
  'Created': 'CREATED',
  'Manifested': 'CREATED',
  'Pickup Scheduled': 'CREATED',
  'Picked Up': 'PICKED_UP',
  'In Transit': 'IN_TRANSIT',
  'Out for Delivery': 'OUT_FOR_DELIVERY',
  'Delivered': 'DELIVERED',
  'Cancelled': 'CANCELLED',
  'RTO': 'RTO',
  'RTO Initiated': 'RTO',
  'Failed': 'FAILED',
  'Undelivered': 'FAILED',
};

function normalizeStatus(courierStatus) {
  return STATUS_MAP[courierStatus] || 'IN_TRANSIT';
}

function fromUrbaneBoltTrackingResponse(rawResponse) {
  if (!rawResponse || typeof rawResponse !== 'object') {
    return { status: 'UNKNOWN', history: [], rawResponse };
  }

  const events = rawResponse.tracking_data || rawResponse.scans || rawResponse.events || [];
  const history = Array.isArray(events)
    ? events.map((e) => ({
        status: normalizeStatus(e.status || e.activity),
        description: e.status || e.activity || '',
        location: e.location || e.city || null,
        timestamp: e.timestamp || e.date || null,
        raw: e,
      }))
    : [];

  const currentStatus = normalizeStatus(
    rawResponse.current_status || rawResponse.status || (history.length > 0 ? history[0].description : 'UNKNOWN')
  );

  return { status: currentStatus, history, rawResponse };
}

module.exports = {
  toUrbaneBoltManifest,
  fromUrbaneBoltManifestResponse,
  fromUrbaneBoltTrackingResponse,
  normalizeStatus,
};
