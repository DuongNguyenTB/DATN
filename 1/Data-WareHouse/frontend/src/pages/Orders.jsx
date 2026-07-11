import { useState, useEffect, useMemo } from 'react';
import { useToast } from '@/contexts/ToastContext';
import { useAuth } from '@/contexts/AuthContext';
import api from '@/services/api';
import {
  PAYMENT_METHODS,
  PAYMENT_STATUSES,
  SHIPPING_METHODS,
  SHIPPING_TIMELINE,
  SHIPPING_RETURN,
  getPaymentMethodLabel,
  getPaymentStatusLabel,
  getPaymentStatusBadge,
  getShippingMethodLabel,
  getShippingStatusLabel,
  getShippingStatusBadge,
  getOrderStatusLabel,
  getOrderStatusBadge,
  getNextShippingStatus,
  canMarkReturn,
  getShippingFee,
  formatCurrency,
} from '@/utils/orderFulfillment';

const ORDER_TYPES = [
  { value: 'WHOLESALE', label: 'Bán sỉ' },
  { value: 'RETAIL', label: 'Bán lẻ' },
  { value: 'ECOMMERCE', label: 'Bán qua sàn TMĐT' },
];

const getOrderTypeLabel = (type) =>
  ORDER_TYPES.find((t) => t.value === type)?.label ?? type ?? '-';

const TYPE_DEFAULTS = {
  WHOLESALE: { paymentMethod: 'BANK', shippingMethod: 'PARTNER' },
  RETAIL: { paymentMethod: 'CASH', shippingMethod: 'PICKUP' },
  ECOMMERCE: { paymentMethod: 'EWALLET', shippingMethod: 'PARTNER' },
};

const EMPTY_FORM = {
  orderCode: '',
  type: 'WHOLESALE',
  customerId: '',
  deliveryAddress: '',
  paymentMethod: 'BANK',
  paymentStatus: 'UNPAID',
  paymentNote: '',
  subtotal: '',
  shippingMethod: 'PARTNER',
  shippingFee: '0',
  trackingCode: '',
  lines: [{ sku: '', quantity: 1 }],
};

const normalizeOrder = (o) => {
  if (!o) return {};
  return {
    id: o.id ?? o.ID ?? o.OrderID ?? o.orderId,
    orderCode: o.order_code ?? o.orderCode ?? o.OrderCode ?? o.OrderNo ?? '-',
    type: o.type ?? o.Type ?? o.OrderType ?? '-',
    status: o.status ?? o.Status ?? 'PENDING',
    customerId: o.customer_id ?? o.customerId ?? null,
    customerName: o.customer_name ?? o.customerName ?? '-',
    paymentMethod: o.payment_method ?? o.paymentMethod ?? null,
    paymentStatus: o.payment_status ?? o.paymentStatus ?? 'UNPAID',
    paymentNote: o.payment_note ?? o.paymentNote ?? '',
    subtotal: o.subtotal ?? null,
    shippingFee: o.shipping_fee ?? o.shippingFee ?? null,
    totalAmount: o.total_amount ?? o.totalAmount ?? null,
    shippingMethod: o.shipping_method ?? o.shippingMethod ?? null,
    shippingStatus: o.shipping_status ?? o.shippingStatus ?? 'PENDING',
    deliveryAddress: o.delivery_address ?? o.deliveryAddress ?? '',
    trackingCode: o.tracking_code ?? o.trackingCode ?? '',
    returnReason: o.return_reason ?? o.returnReason ?? '',
    returnedAt: o.returned_at ?? o.returnedAt ?? null,
    createdAt: o.created_at ?? o.createdAt ?? o.CreatedAt ?? o.OrderDate ?? new Date(),
  };
};

const normalizeLine = (l) => ({
  sku: l.sku ?? l.SKU ?? l.product_sku ?? l.ProductSKU ?? '-',
  name: l.name ?? l.Name ?? l.product_name ?? l.ProductName ?? '-',
  quantity: l.quantity ?? l.Quantity ?? l.qty ?? l.Qty ?? 0,
});

function ShippingTimeline({ status }) {
  if (status === 'RETURNED') {
    return (
      <div className="flex items-center justify-center py-3 px-4 rounded-lg bg-red-50 border border-red-200 text-red-800 text-sm font-medium">
        ↩ {SHIPPING_RETURN.label} — đơn hàng không còn trong quy trình giao bình thường
      </div>
    );
  }
  const current = SHIPPING_TIMELINE.find((s) => s.value === status)?.step ?? 0;
  return (
    <div className="flex items-start justify-between gap-1 mt-2 overflow-x-auto pb-1">
      {SHIPPING_TIMELINE.map((step) => {
        const done = step.step <= current;
        const active = step.step === current;
        return (
          <div key={step.value} className="flex-1 min-w-[72px] flex flex-col items-center text-center">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border-2 transition ${
                done ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-gray-300 text-gray-400'
              } ${active ? 'ring-4 ring-indigo-100' : ''}`}
            >
              {step.step + 1}
            </div>
            <p className={`text-[10px] sm:text-xs mt-1 leading-tight px-0.5 ${done ? 'text-indigo-700 font-medium' : 'text-gray-400'}`}>
              {step.label}
            </p>
          </div>
        );
      })}
    </div>
  );
}

export default function Orders() {
  const { addToast } = useToast();
  const { user } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [customers, setCustomers] = useState([]);
  const [viewingOrder, setViewingOrder] = useState(null);
  const [fulfillLoading, setFulfillLoading] = useState(false);
  const [fulfillDraft, setFulfillDraft] = useState({ trackingCode: '', paymentNote: '', returnReason: '' });

  const computedTotal = useMemo(() => {
    const sub = parseFloat(form.subtotal) || 0;
    const fee = parseFloat(form.shippingFee) || 0;
    return sub + fee;
  }, [form.subtotal, form.shippingFee]);

  useEffect(() => {
    loadOrders();
    loadCustomers();
  }, []);

  const loadCustomers = async () => {
    try {
      const res = await api.getCustomers();
      setCustomers(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      addToast(err.message || 'Không tải được danh sách khách hàng', 'error');
    }
  };

  const loadOrders = async () => {
    setLoading(true);
    try {
      const res = await api.getOrders();
      setOrders(res.data || []);
    } catch (err) {
      addToast(err.message || 'Lỗi tải danh sách đơn hàng', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleTypeChange = (type) => {
    const defaults = TYPE_DEFAULTS[type] || TYPE_DEFAULTS.WHOLESALE;
    const fee = getShippingFee(defaults.shippingMethod);
    setForm((f) => ({
      ...f,
      type,
      paymentMethod: defaults.paymentMethod,
      shippingMethod: defaults.shippingMethod,
      shippingFee: String(fee),
    }));
  };

  const handleCustomerChange = (customerId) => {
    const customer = customers.find((c) => String(c.CustomerID) === String(customerId));
    setForm((f) => ({
      ...f,
      customerId,
      deliveryAddress: customer?.Address || f.deliveryAddress,
    }));
  };

  const handleShippingMethodChange = (shippingMethod) => {
    const fee = getShippingFee(shippingMethod);
    setForm((f) => ({ ...f, shippingMethod, shippingFee: String(fee) }));
  };

  const handleLineChange = (index, field, value) => {
    const newLines = [...form.lines];
    newLines[index][field] = value;
    setForm({ ...form, lines: newLines });
  };

  const addLine = () => setForm({ ...form, lines: [...form.lines, { sku: '', quantity: 1 }] });
  const removeLine = (index) => setForm({ ...form, lines: form.lines.filter((_, i) => i !== index) });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormLoading(true);
    try {
      const linesWithIds = [];
      for (const line of form.lines) {
        if (!line.sku || line.quantity < 1) throw new Error('Vui lòng nhập SKU và số lượng hợp lệ');
        const pRes = await api.getProductByBarcode(line.sku);
        if (!pRes.data) throw new Error(`Không tìm thấy sản phẩm mã ${line.sku}`);
        linesWithIds.push({ productId: pRes.data.id, quantity: parseInt(line.quantity, 10) });
      }

      await api.createOrder({
        orderCode: form.orderCode.trim(),
        type: form.type,
        customerId: form.customerId ? parseInt(form.customerId, 10) : null,
        paymentMethod: form.paymentMethod,
        paymentStatus: form.paymentStatus,
        paymentNote: form.paymentNote.trim() || undefined,
        subtotal: form.subtotal ? parseFloat(form.subtotal) : undefined,
        shippingFee: form.shippingFee ? parseFloat(form.shippingFee) : undefined,
        totalAmount: computedTotal || undefined,
        shippingMethod: form.shippingMethod,
        deliveryAddress: form.deliveryAddress.trim() || undefined,
        trackingCode: form.trackingCode.trim() || undefined,
        lines: linesWithIds,
      });

      addToast('Tạo đơn hàng thành công!', 'success');
      setShowForm(false);
      setForm(EMPTY_FORM);
      loadOrders();
    } catch (err) {
      addToast(err.message || 'Lỗi tạo đơn hàng', 'error');
    } finally {
      setFormLoading(false);
    }
  };

  const viewDetails = async (id) => {
    try {
      const res = await api.getOrderDetails(id);
      const orderData = normalizeOrder(res.data?.order || res.data);
      setFulfillDraft({
        trackingCode: orderData.trackingCode || '',
        paymentNote: orderData.paymentNote || '',
        returnReason: orderData.returnReason || '',
      });
      setViewingOrder(res.data);
    } catch (err) {
      addToast(err.message || 'Lỗi tải chi tiết đơn hàng', 'error');
    }
  };

  const allocateOrder = async (id) => {
    if (!window.confirm('Hệ thống sẽ tự động tìm kiếm tồn kho FEFO và tạo các yêu cầu xuất kho. Tiếp tục?')) return;
    try {
      await api.allocateOrder(id);
      addToast('Đã tạo yêu cầu xuất kho — đơn chuyển sang đóng gói!', 'success');
      await viewDetails(id);
      loadOrders();
    } catch (err) {
      addToast(err.message || 'Lỗi xử lý đơn hàng', 'error');
    }
  };

  const updateFulfillment = async (orderId, patch) => {
    setFulfillLoading(true);
    try {
      const res = await api.updateOrderFulfillment(orderId, patch);
      addToast(res.message || 'Đã cập nhật', 'success');
      await viewDetails(orderId);
      loadOrders();
    } catch (err) {
      addToast(err.message || 'Lỗi cập nhật', 'error');
    } finally {
      setFulfillLoading(false);
    }
  };

  const saveTracking = (orderId) => {
    updateFulfillment(orderId, {
      trackingCode: fulfillDraft.trackingCode.trim(),
      paymentNote: fulfillDraft.paymentNote.trim(),
    });
  };

  const handleReturn = (orderId) => {
    const reason = fulfillDraft.returnReason.trim();
    if (!reason) {
      addToast('Vui lòng nhập lý do hoàn hàng', 'error');
      return;
    }
    if (!window.confirm('Xác nhận ghi nhận khách hoàn hàng? Trạng thái thanh toán sẽ chuyển sang "Đã hoàn tiền" nếu đơn đã thanh toán.')) return;
    updateFulfillment(orderId, { shippingStatus: 'RETURNED', returnReason: reason });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Quản lý Đơn Hàng</h1>
          <p className="text-sm text-gray-500 mt-1">Tạo đơn, theo dõi thanh toán & vận chuyển</p>
        </div>
        <button
          onClick={() => { setForm(EMPTY_FORM); setShowForm(true); setViewingOrder(null); }}
          className="btn btn-primary"
        >
          + Tạo Đơn Hàng
        </button>
      </div>

      {showForm && (
        <div className="card border-2 border-blue-200">
          <h2 className="text-lg font-bold text-gray-800 mb-1">Tạo Đơn Hàng Mới</h2>
          <p className="text-sm text-gray-500 mb-5">Điền thông tin đơn, thanh toán và giao hàng trong một lần</p>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Thông tin cơ bản */}
            <section className="rounded-lg border border-gray-200 p-4 bg-gray-50/50">
              <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs flex items-center justify-center">1</span>
                Thông tin đơn hàng
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Mã Đơn Hàng *</label>
                  <input type="text" required className="input-field" value={form.orderCode}
                    onChange={(e) => setForm({ ...form, orderCode: e.target.value })} placeholder="VD: ORD-202310-01" />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Loại Đơn</label>
                  <select className="input-field" value={form.type} onChange={(e) => handleTypeChange(e.target.value)}>
                    {ORDER_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Khách hàng</label>
                  <select className="input-field" value={form.customerId} onChange={(e) => handleCustomerChange(e.target.value)}>
                    <option value="">-- Chọn khách hàng --</option>
                    {customers.map((c) => (
                      <option key={c.CustomerID} value={c.CustomerID}>{c.CustomerName}</option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {/* Sản phẩm */}
            <section className="rounded-lg border border-gray-200 p-4">
              <div className="flex justify-between items-center mb-3">
                <h3 className="font-semibold text-gray-800 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs flex items-center justify-center">2</span>
                  Sản phẩm
                </h3>
                <button type="button" onClick={addLine} className="text-sm text-blue-600 hover:text-blue-800 font-medium">+ Thêm dòng</button>
              </div>
              <div className="space-y-3">
                {form.lines.map((line, idx) => (
                  <div key={idx} className="flex gap-2 items-center">
                    <input type="text" required placeholder="Nhập mã SKU" className="input-field flex-1"
                      value={line.sku} onChange={(e) => handleLineChange(idx, 'sku', e.target.value)} />
                    <input type="number" required min="1" className="input-field w-24"
                      value={line.quantity} onChange={(e) => handleLineChange(idx, 'quantity', e.target.value)} />
                    {form.lines.length > 1 && (
                      <button type="button" onClick={() => removeLine(idx)} className="text-red-500 hover:text-red-700 px-2">Xóa</button>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Thanh toán & Vận chuyển side by side */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <section className="rounded-lg border border-emerald-200 p-4 bg-emerald-50/30">
                <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs flex items-center justify-center">3</span>
                  💳 Thanh toán
                </h3>
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Phương thức</label>
                    <select className="input-field" value={form.paymentMethod}
                      onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}>
                      {PAYMENT_METHODS.map((m) => (
                        <option key={m.value} value={m.value}>{m.icon} {m.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Trạng thái</label>
                    <select className="input-field" value={form.paymentStatus}
                      onChange={(e) => setForm({ ...form, paymentStatus: e.target.value })}>
                      {PAYMENT_STATUSES.map((s) => (
                        <option key={s.value} value={s.value}>{s.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Tiền hàng (VNĐ)</label>
                    <input type="number" min="0" className="input-field" placeholder="Nhập tổng tiền hàng"
                      value={form.subtotal} onChange={(e) => setForm({ ...form, subtotal: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Ghi chú thanh toán</label>
                    <input type="text" className="input-field" placeholder="VD: CK Vietcombank, ref #123"
                      value={form.paymentNote} onChange={(e) => setForm({ ...form, paymentNote: e.target.value })} />
                  </div>
                </div>
              </section>

              <section className="rounded-lg border border-violet-200 p-4 bg-violet-50/30">
                <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-violet-600 text-white text-xs flex items-center justify-center">4</span>
                  🚚 Vận chuyển
                </h3>
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Hình thức giao</label>
                    <select className="input-field" value={form.shippingMethod}
                      onChange={(e) => handleShippingMethodChange(e.target.value)}>
                      {SHIPPING_METHODS.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}{m.fee > 0 ? ` (+${formatCurrency(m.fee)})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Phí vận chuyển (VNĐ)</label>
                    <input type="number" min="0" className="input-field"
                      value={form.shippingFee} onChange={(e) => setForm({ ...form, shippingFee: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Địa chỉ giao hàng</label>
                    <input type="text" className="input-field" placeholder="Tự điền khi chọn khách hàng"
                      value={form.deliveryAddress} onChange={(e) => setForm({ ...form, deliveryAddress: e.target.value })} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Mã vận đơn (nếu có)</label>
                    <input type="text" className="input-field" placeholder="VD: GHN123456789"
                      value={form.trackingCode} onChange={(e) => setForm({ ...form, trackingCode: e.target.value })} />
                  </div>
                </div>
              </section>
            </div>

            {/* Tổng kết */}
            <div className="rounded-lg bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 p-4 flex flex-wrap justify-between items-center gap-4">
              <div className="text-sm text-gray-600 space-y-1">
                <p>Tiền hàng: <strong>{formatCurrency(form.subtotal || 0)}</strong></p>
                <p>Phí ship: <strong>{formatCurrency(form.shippingFee || 0)}</strong></p>
              </div>
              <div className="text-right">
                <p className="text-xs text-gray-500 uppercase tracking-wide">Tổng thanh toán</p>
                <p className="text-2xl font-bold text-indigo-700">{formatCurrency(computedTotal)}</p>
              </div>
            </div>

            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setShowForm(false)}
                className="px-4 py-2.5 border border-gray-300 rounded-lg hover:bg-gray-50">Hủy</button>
              <button type="submit" disabled={formLoading} className="btn btn-primary min-w-[140px]">
                {formLoading ? 'Đang lưu...' : 'Lưu Đơn Hàng'}
              </button>
            </div>
          </form>
        </div>
      )}

      {viewingOrder && (() => {
        const orderData = normalizeOrder(viewingOrder.order || viewingOrder);
        const linesData = (viewingOrder.lines || viewingOrder.OrderLines || []).map(normalizeLine);
        const canManage = user?.role === 'ADMIN' || user?.role === 'MANAGER';
        const nextShip = getNextShippingStatus(orderData.shippingStatus);
        const showReturn = canManage && canMarkReturn(orderData.shippingStatus, orderData.status);

        return (
          <div className="card border-2 border-indigo-200">
            <div className="flex justify-between items-start mb-4 gap-4">
              <div>
                <h2 className="text-lg font-bold text-indigo-900">Chi Tiết: {orderData.orderCode}</h2>
                <p className="text-sm text-gray-500">{getOrderTypeLabel(orderData.type)} · {orderData.customerName}</p>
              </div>
              <button onClick={() => setViewingOrder(null)} className="text-gray-500 hover:text-gray-700 shrink-0">Đóng ✕</button>
            </div>

            {/* Timeline vận chuyển */}
            <div className="mb-6 p-4 rounded-lg bg-violet-50 border border-violet-100">
              <p className="text-sm font-medium text-violet-900 mb-3">Tiến trình giao hàng</p>
              <div className="relative">
                <ShippingTimeline status={orderData.shippingStatus} />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
              {/* Thanh toán */}
              <div className="rounded-lg border border-emerald-200 p-4 bg-emerald-50/40">
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-semibold text-emerald-900">💳 Thanh toán</h3>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getPaymentStatusBadge(orderData.paymentStatus)}`}>
                    {getPaymentStatusLabel(orderData.paymentStatus)}
                  </span>
                </div>
                <dl className="text-sm space-y-1 text-gray-700">
                  <div className="flex justify-between"><dt>Phương thức</dt><dd className="font-medium">{getPaymentMethodLabel(orderData.paymentMethod)}</dd></div>
                  <div className="flex justify-between"><dt>Tiền hàng</dt><dd>{formatCurrency(orderData.subtotal)}</dd></div>
                  <div className="flex justify-between"><dt>Phí ship</dt><dd>{formatCurrency(orderData.shippingFee)}</dd></div>
                  <div className="flex justify-between border-t border-emerald-200 pt-1 mt-1">
                    <dt className="font-semibold">Tổng cộng</dt>
                    <dd className="font-bold text-emerald-800">{formatCurrency(orderData.totalAmount)}</dd>
                  </div>
                  {orderData.paymentNote && <p className="text-xs text-gray-500 pt-1">Ghi chú: {orderData.paymentNote}</p>}
                </dl>
                {canManage && orderData.paymentStatus === 'UNPAID' && (
                  <button type="button" disabled={fulfillLoading}
                    onClick={() => updateFulfillment(orderData.id, { paymentStatus: 'PAID' })}
                    className="mt-3 w-full text-sm py-2 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50">
                    ✓ Xác nhận đã thanh toán
                  </button>
                )}
              </div>

              {/* Vận chuyển */}
              <div className="rounded-lg border border-violet-200 p-4 bg-violet-50/40">
                <h3 className="font-semibold text-violet-900 mb-2">🚚 Vận chuyển</h3>
                <dl className="text-sm space-y-1 text-gray-700 mb-3">
                  <div className="flex justify-between"><dt>Hình thức</dt><dd>{getShippingMethodLabel(orderData.shippingMethod)}</dd></div>
                  <div className="flex justify-between"><dt>Trạng thái</dt>
                    <dd>
                      <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getShippingStatusBadge(orderData.shippingStatus)}`}>
                        {getShippingStatusLabel(orderData.shippingStatus)}
                      </span>
                    </dd>
                  </div>
                  <div><dt className="text-gray-500">Địa chỉ</dt><dd>{orderData.deliveryAddress || '—'}</dd></div>
                </dl>
                {canManage && orderData.shippingStatus !== 'RETURNED' && (
                  <div className="space-y-2">
                    <input type="text" className="input-field text-sm" placeholder="Mã vận đơn"
                      value={fulfillDraft.trackingCode}
                      onChange={(e) => setFulfillDraft((d) => ({ ...d, trackingCode: e.target.value }))} />
                    <input type="text" className="input-field text-sm" placeholder="Ghi chú thanh toán / giao hàng"
                      value={fulfillDraft.paymentNote}
                      onChange={(e) => setFulfillDraft((d) => ({ ...d, paymentNote: e.target.value }))} />
                    <button type="button" disabled={fulfillLoading} onClick={() => saveTracking(orderData.id)}
                      className="w-full text-sm py-1.5 rounded border border-violet-300 text-violet-700 hover:bg-violet-100">
                      Lưu mã vận đơn & ghi chú
                    </button>
                    {nextShip && (
                      <button type="button" disabled={fulfillLoading}
                        onClick={() => updateFulfillment(orderData.id, { shippingStatus: nextShip.value })}
                        className="w-full text-sm py-2 rounded-lg bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-50">
                        → {nextShip.label}
                      </button>
                    )}
                    {showReturn && (
                      <div className="pt-2 mt-2 border-t border-red-200 space-y-2">
                        <p className="text-xs text-red-600 font-medium">Hoàn hàng</p>
                        <input type="text" className="input-field text-sm border-red-200"
                          placeholder="Lý do hoàn hàng (VD: hàng lỗi, khách không nhận...)"
                          value={fulfillDraft.returnReason}
                          onChange={(e) => setFulfillDraft((d) => ({ ...d, returnReason: e.target.value }))} />
                        <button type="button" disabled={fulfillLoading} onClick={() => handleReturn(orderData.id)}
                          className="w-full text-sm py-2 rounded-lg border-2 border-red-400 text-red-700 hover:bg-red-50 disabled:opacity-50">
                          ↩ Ghi nhận hoàn hàng
                        </button>
                      </div>
                    )}
                  </div>
                )}
                {orderData.shippingStatus === 'RETURNED' && orderData.returnReason && (
                  <div className="mt-3 p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
                    <p className="font-medium">Lý do hoàn hàng:</p>
                    <p>{orderData.returnReason}</p>
                    {orderData.returnedAt && (
                      <p className="text-xs text-red-600 mt-1">
                        Ngày hoàn: {new Date(orderData.returnedAt).toLocaleString('vi-VN')}
                      </p>
                    )}
                  </div>
                )}
                {orderData.trackingCode && (
                  <p className="mt-2 text-xs font-mono bg-white rounded px-2 py-1 border">
                    📦 {orderData.trackingCode}
                  </p>
                )}
              </div>
            </div>

            {/* Sản phẩm */}
            <h3 className="font-semibold text-gray-800 mb-2">Danh sách sản phẩm</h3>
            <div className="overflow-x-auto rounded-lg border border-gray-200 mb-4">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 text-gray-600 font-medium border-b">
                  <tr>
                    <th className="px-4 py-3">SKU</th>
                    <th className="px-4 py-3">Tên</th>
                    <th className="px-4 py-3 text-right">SL</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {linesData.map((line, idx) => (
                    <tr key={idx}>
                      <td className="px-4 py-3 font-medium">{line.sku}</td>
                      <td className="px-4 py-3">{line.name}</td>
                      <td className="px-4 py-3 text-right font-semibold">{line.quantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {orderData.status === 'PENDING' && canManage && (
              <div className="flex justify-end">
                <button onClick={() => allocateOrder(orderData.id)}
                  className="btn bg-indigo-600 hover:bg-indigo-700 text-white">
                  Xử lý xuất kho (FEFO)
                </button>
              </div>
            )}
          </div>
        );
      })()}

      {/* Bảng danh sách */}
      <div className="card p-0 overflow-hidden">
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-8 text-center text-gray-500">Đang tải...</div>
          ) : orders.length === 0 ? (
            <div className="p-8 text-center text-gray-500">Chưa có đơn hàng</div>
          ) : (
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-gray-50 text-gray-600 font-medium border-b">
                <tr>
                  <th className="px-4 py-3">Mã đơn</th>
                  <th className="px-4 py-3">Khách hàng</th>
                  <th className="px-4 py-3">Loại</th>
                  <th className="px-4 py-3">Thanh toán</th>
                  <th className="px-4 py-3">Vận chuyển</th>
                  <th className="px-4 py-3">Tổng tiền</th>
                  <th className="px-4 py-3">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {orders.map((raw) => {
                  const o = normalizeOrder(raw);
                  return (
                    <tr key={o.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 font-medium">{o.orderCode}</td>
                      <td className="px-4 py-3">{o.customerName || '—'}</td>
                      <td className="px-4 py-3">{ORDER_TYPES.find((t) => t.value === o.type)?.label ?? o.type}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getPaymentStatusBadge(o.paymentStatus)}`}>
                          {getPaymentStatusLabel(o.paymentStatus)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getShippingStatusBadge(o.shippingStatus)}`}>
                          {getShippingStatusLabel(o.shippingStatus)}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-medium">{formatCurrency(o.totalAmount)}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getOrderStatusBadge(o.status)}`}>
                          {getOrderStatusLabel(o.status)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => viewDetails(o.id)} className="text-blue-600 hover:text-blue-800 font-medium">
                          Chi tiết
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
