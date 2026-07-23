const API_BASE = '/api/v1';

class ApiService {
  constructor() {
    this._getToken = () => localStorage.getItem('wh_token');
  }

  _headers() {
    const h = { 'Content-Type': 'application/json' };
    const token = this._getToken();
    if (token) h['Authorization'] = `Bearer ${token}`;
    return h;
  }

  async _request(method, endpoint, body = null) {
    const options = { method, headers: this._headers() };
    if (body) options.body = JSON.stringify(body);

    const res = await fetch(`${API_BASE}${endpoint}`, options);
    const data = await res.json();

    if (res.status === 401) {
      localStorage.removeItem('wh_token');
      localStorage.removeItem('wh_user');
      window.location.href = '/login';
      throw new Error('Phiên đăng nhập đã hết hạn');
    }

    if (data.status === 'error') throw new Error(data.message);
    return data;
  }

  // Auth
  login(username, password) {
    return this._request('POST', '/auth/login', { username, password });
  }

  changePassword(currentPassword, newPassword, confirmPassword) {
    return this._request('POST', '/auth/change-password', {
      currentPassword,
      newPassword,
      confirmPassword,
    });
  }

  // Products
  getProductByBarcode(barcode) {
    return this._request('GET', `/products/barcode/${encodeURIComponent(barcode)}`);
  }
  createProduct(product) {
    return this._request('POST', '/products', product);
  }
  updateProduct(id, data) {
    return this._request('PUT', `/products/${id}`, data);
  }
  deleteProduct(id) {
    return this._request('DELETE', `/products/${id}`);
  }

  // Suppliers
  getSuppliers(activeOnly = false) {
    const q = activeOnly ? '?activeOnly=1' : '';
    return this._request('GET', `/suppliers${q}`);
  }
  createSupplier(supplier) {
    return this._request('POST', '/suppliers', supplier);
  }
  toggleSupplierActive(id) {
    return this._request('PATCH', `/suppliers/${encodeURIComponent(id)}/toggle-active`, {});
  }

  // Customers
  getCustomers(activeOnly = false) {
    const q = activeOnly ? '?activeOnly=1' : '';
    return this._request('GET', `/customers${q}`);
  }
  createCustomer(customer) {
    return this._request('POST', '/customers', customer);
  }
  toggleCustomerActive(id) {
    return this._request('PATCH', `/customers/${encodeURIComponent(id)}/toggle-active`, {});
  }

  // Inventory
  processInbound(data) {
    return this._request('POST', '/inventory/inbound', data);
  }
  processTransfer(data) {
    return this._request('POST', '/inventory/transfer', data);
  }
  inboundScan(data) {
    return this.processInbound(data);
  }
  transferStock(data) {
    return this.processTransfer(data);
  }

  // Outbound
  getPickingSuggestion(sku) {
    return this._request('GET', `/outbound/suggest/${encodeURIComponent(sku)}`);
  }
  suggestOutbound(sku) {
    return this.getPickingSuggestion(sku);
  }
  processOutbound(data) {
    return this._request('POST', '/outbound/confirm', data);
  }
  confirmOutbound(data) {
    return this.processOutbound(data);
  }

  createOutboundRequest(data) {
    return this._request('POST', '/outbound/request', data);
  }
  getMyOutboundRequests() {
    return this._request('GET', '/outbound/my-requests');
  }
  getOutboundRequestsForApproval(status = 'PENDING') {
    const q = `?status=${encodeURIComponent(status)}`;
    return this._request('GET', `/outbound/requests${q}`);
  }
  approveOutboundRequest(id) {
    return this._request('POST', `/outbound/requests/${encodeURIComponent(id)}/approve`, {});
  }
  rejectOutboundRequest(id, note) {
    return this._request('POST', `/outbound/requests/${encodeURIComponent(id)}/reject`, { note });
  }

  // Audit
  getBinInventory(binCode) {
    return this._request('GET', `/audit/bin/${encodeURIComponent(binCode)}`);
  }
  processAdjustment(data) {
    return this._request('POST', '/audit/adjust', data);
  }

  // Analytics
  runForecast(sku, alpha = 0.3) {
    return this._request('GET', `/analytics/forecast/${encodeURIComponent(sku)}?alpha=${alpha}`);
  }
  getForecast(sku, alpha = 0.3) {
    return this.runForecast(sku, alpha);
  }
  getDashboardSummary() {
    return this._request('GET', '/analytics/summary');
  }

  getLowStockList(limit = 20) {
    const q = limit ? `?limit=${encodeURIComponent(String(limit))}` : '';
    return this._request('GET', `/analytics/low-stock${q}`);
  }

  getDashboardCharts() {
    return this._request('GET', '/analytics/dashboard-charts');
  }

  bulkInbound(items, supplierId) {
    const body = { items };
    if (supplierId != null) body.supplierId = supplierId;
    return this._request('POST', '/inventory/inbound/bulk', body);
  }

  // Invoices
  getInboundInvoices(params = {}) {
    return this._request('GET', `/invoices/inbound${this._buildQuery(params)}`);
  }
  getOutboundInvoices(params = {}) {
    return this._request('GET', `/invoices/outbound${this._buildQuery(params)}`);
  }
  getInvoiceDetail(id) {
    return this._request('GET', `/invoices/${encodeURIComponent(id)}`);
  }

  _buildQuery(params) {
    const q = new URLSearchParams();
    if (params.fromDate) q.set('fromDate', params.fromDate);
    if (params.toDate) q.set('toDate', params.toDate);
    if (params.search?.trim()) q.set('search', params.search.trim());
    const s = q.toString();
    return s ? `?${s}` : '';
  }

  // Orders
  getOrders() {
    return this._request('GET', '/orders');
  }
  getOrderDetails(id) {
    return this._request('GET', `/orders/${encodeURIComponent(id)}`);
  }
  createOrder(data) {
    return this._request('POST', '/orders', data);
  }
  allocateOrder(id) {
    return this._request('POST', `/orders/${encodeURIComponent(id)}/allocate`, {});
  }
  updateOrderFulfillment(id, data) {
    return this._request('PATCH', `/orders/${encodeURIComponent(id)}/fulfillment`, data);
  }

  // Users (MANAGER)
  getUsers() {
    return this._request('GET', '/users');
  }
  createUser(data) {
    return this._request('POST', '/users', data);
  }
  toggleUserActive(id) {
    return this._request('PATCH', `/users/${encodeURIComponent(id)}/toggle-active`, {});
  }
  resetUserPassword(id) {
    return this._request('POST', `/users/${encodeURIComponent(id)}/reset-password`, {});
  }
}

export default new ApiService();
