export const PAYMENT_METHODS = [
  { value: 'COD', label: 'COD — Thu tiền khi giao', icon: '📦' },
  { value: 'BANK', label: 'Chuyển khoản ngân hàng', icon: '🏦' },
  { value: 'CASH', label: 'Tiền mặt tại quầy', icon: '💵' },
  { value: 'EWALLET', label: 'Ví điện tử (MoMo, ZaloPay...)', icon: '📱' },
];

export const PAYMENT_STATUSES = [
  { value: 'UNPAID', label: 'Chưa thanh toán', badge: 'bg-amber-100 text-amber-800' },
  { value: 'PAID', label: 'Đã thanh toán', badge: 'bg-green-100 text-green-800' },
  { value: 'REFUNDED', label: 'Đã hoàn tiền', badge: 'bg-red-100 text-red-800' },
];

export const SHIPPING_METHODS = [
  { value: 'PICKUP', label: 'Khách đến lấy tại kho', fee: 0 },
  { value: 'STANDARD', label: 'Giao tiêu chuẩn (2–5 ngày)', fee: 30000 },
  { value: 'EXPRESS', label: 'Giao nhanh (24h)', fee: 50000 },
  { value: 'PARTNER', label: 'Đối tác / sàn TMĐT giao', fee: 0 },
];

/** Timeline giao hàng bình thường (5 bước) */
export const SHIPPING_TIMELINE = [
  { value: 'PENDING', label: 'Chờ xử lý', step: 0 },
  { value: 'PACKING', label: 'Đang đóng gói', step: 1 },
  { value: 'SHIPPED', label: 'Đã giao cho ĐVVC', step: 2 },
  { value: 'IN_TRANSIT', label: 'Đang trên đường giao', step: 3 },
  { value: 'DELIVERED', label: 'Giao thành công', step: 4 },
];

/** Trạng thái hoàn hàng — ngoài timeline */
export const SHIPPING_RETURN = {
  value: 'RETURNED',
  label: 'Khách hoàn hàng',
  badge: 'bg-red-100 text-red-800',
};

export const SHIPPING_STATUSES = [...SHIPPING_TIMELINE, SHIPPING_RETURN];

export const ORDER_STATUSES = [
  { value: 'PENDING', label: 'Chờ xử lý', badge: 'bg-yellow-100 text-yellow-800' },
  { value: 'PROCESSING', label: 'Đang xử lý', badge: 'bg-blue-100 text-blue-800' },
  { value: 'COMPLETED', label: 'Hoàn tất', badge: 'bg-green-100 text-green-800' },
  { value: 'RETURNED', label: 'Hoàn hàng', badge: 'bg-red-100 text-red-800' },
];

export const getPaymentMethodLabel = (v) =>
  PAYMENT_METHODS.find((m) => m.value === v)?.label ?? v ?? '-';

export const getPaymentStatusLabel = (v) =>
  PAYMENT_STATUSES.find((s) => s.value === v)?.label ?? v ?? '-';

export const getPaymentStatusBadge = (v) =>
  PAYMENT_STATUSES.find((s) => s.value === v)?.badge ?? 'bg-gray-100 text-gray-800';

export const getShippingMethodLabel = (v) =>
  SHIPPING_METHODS.find((m) => m.value === v)?.label ?? v ?? '-';

export const getShippingStatusLabel = (v) =>
  SHIPPING_STATUSES.find((s) => s.value === v)?.label ?? v ?? '-';

export const getShippingStatusBadge = (v) => {
  if (v === 'RETURNED') return SHIPPING_RETURN.badge;
  if (v === 'DELIVERED') return 'bg-green-100 text-green-800';
  if (v === 'IN_TRANSIT') return 'bg-sky-100 text-sky-800';
  if (v === 'SHIPPED') return 'bg-indigo-100 text-indigo-800';
  if (v === 'PACKING') return 'bg-violet-100 text-violet-800';
  return 'bg-gray-100 text-gray-600';
};

export const getOrderStatusLabel = (v) =>
  ORDER_STATUSES.find((s) => s.value === v)?.label ?? v ?? '-';

export const getOrderStatusBadge = (v) =>
  ORDER_STATUSES.find((s) => s.value === v)?.badge ?? 'bg-gray-100 text-gray-800';

export const getShippingFee = (method) =>
  SHIPPING_METHODS.find((m) => m.value === method)?.fee ?? 0;

export const getNextShippingStatus = (current) => {
  if (!current || current === 'RETURNED') return null;
  const idx = SHIPPING_TIMELINE.findIndex((s) => s.value === current);
  if (idx === -1 || idx >= SHIPPING_TIMELINE.length - 1) return null;
  return SHIPPING_TIMELINE[idx + 1];
};

export const canMarkReturn = (shippingStatus, orderStatus) =>
  orderStatus !== 'RETURNED' &&
  shippingStatus !== 'RETURNED' &&
  ['SHIPPED', 'IN_TRANSIT', 'DELIVERED', 'PACKING'].includes(shippingStatus);

export const formatCurrency = (amount) => {
  const n = Number(amount);
  if (Number.isNaN(n)) return '—';
  return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(n);
};
