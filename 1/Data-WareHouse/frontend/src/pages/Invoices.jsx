import { useState, useEffect, useCallback, useRef } from 'react';
import { useToast } from '@/contexts/ToastContext';
import api from '@/services/api';
import { exportInvoicePdf } from '@/utils/invoicePdf';

const TYPE_CONFIG = {
  IN: {
    title: 'Hoá đơn nhập kho',
    label: 'Phiếu nhập',
    fetch: (params) => api.getInboundInvoices(params),
  },
  OUT: {
    title: 'Hoá đơn xuất kho',
    label: 'Phiếu xuất',
    fetch: (params) => api.getOutboundInvoices(params),
  },
};

const EMPTY_FILTERS = { fromDate: '', toDate: '', search: '' };

function normalizeInvoice(row) {
  return {
    id: row.id,
    invoiceCode: row.invoice_code ?? row.invoiceCode ?? '-',
    type: row.type,
    status: row.status ?? 'COMPLETED',
    createdAt: row.created_at ?? row.createdAt,
    createdBy: row.created_by ?? row.createdBy ?? '-',
    totalQty: Number(row.total_qty ?? row.totalQty ?? 0),
    lineCount: Number(row.line_count ?? row.lineCount ?? 0),
  };
}

function normalizeLine(line) {
  return {
    sku: line.sku ?? '-',
    productName: line.product_name ?? line.productName ?? line.name ?? '-',
    binCode: line.bin_code ?? line.binCode ?? '-',
    quantity: Number(line.quantity ?? 0),
    batchNo: line.batch_no ?? line.batchNo ?? '-',
    expiryDate: line.expiry_date ?? line.expiryDate ?? null,
    unit: line.unit ?? '',
  };
}

export default function Invoices() {
  const { addToast } = useToast();
  const [activeTab, setActiveTab] = useState('IN');
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const pdfTargetRef = useRef(null);

  const config = TYPE_CONFIG[activeTab];
  const hasFilters = filters.fromDate || filters.toDate || filters.search;

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(filters.search), 400);
    return () => clearTimeout(timer);
  }, [filters.search]);

  const loadInvoices = useCallback(async () => {
    setLoading(true);
    try {
      const params = {
        fromDate: filters.fromDate || undefined,
        toDate: filters.toDate || undefined,
        search: debouncedSearch || undefined,
      };
      const res = await config.fetch(params);
      setInvoices((res.data || []).map(normalizeInvoice));
    } catch (err) {
      addToast(err.message || 'Không tải được danh sách hoá đơn', 'error');
    } finally {
      setLoading(false);
    }
  }, [config, filters.fromDate, filters.toDate, debouncedSearch, addToast]);

  useEffect(() => {
    loadInvoices();
    setDetail(null);
  }, [activeTab, loadInvoices]);

  const viewDetail = async (id) => {
    setDetailLoading(true);
    try {
      const res = await api.getInvoiceDetail(id);
      const inv = res.data?.invoice || res.data;
      const lines = (res.data?.lines || []).map(normalizeLine);
      setDetail({ ...normalizeInvoice(inv), lines });
    } catch (err) {
      addToast(err.message || 'Không tải được chi tiết hoá đơn', 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleExportPdf = async () => {
    if (!detail || !pdfTargetRef.current) return;
    setPdfLoading(true);
    try {
      await exportInvoicePdf(pdfTargetRef.current, detail.invoiceCode);
      addToast('Đã xuất file PDF', 'success');
    } catch (err) {
      addToast(err.message || 'Lỗi xuất PDF', 'error');
    } finally {
      setPdfLoading(false);
    }
  };

  const clearFilters = () => setFilters(EMPTY_FILTERS);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <h1 className="text-2xl font-bold text-gray-800">Quản lý Hoá đơn</h1>
        <button onClick={loadInvoices} className="btn-primary text-sm" disabled={loading}>
          ↻ Làm mới
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit print:hidden">
        <button
          onClick={() => { setActiveTab('IN'); setFilters(EMPTY_FILTERS); }}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
            activeTab === 'IN' ? 'bg-white shadow text-green-600' : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          📥 Hoá đơn nhập
        </button>
        <button
          onClick={() => { setActiveTab('OUT'); setFilters(EMPTY_FILTERS); }}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
            activeTab === 'OUT' ? 'bg-white shadow text-red-600' : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          📤 Hoá đơn xuất
        </button>
      </div>

      {/* Filters */}
      <div className="card print:hidden">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Từ ngày</label>
            <input
              type="date"
              value={filters.fromDate}
              onChange={(e) => setFilters({ ...filters, fromDate: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Đến ngày</label>
            <input
              type="date"
              value={filters.toDate}
              min={filters.fromDate || undefined}
              onChange={(e) => setFilters({ ...filters, toDate: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-1">Tìm mã phiếu</label>
            <input
              type="text"
              value={filters.search}
              onChange={(e) => setFilters({ ...filters, search: e.target.value })}
              placeholder="VD: IN-123456 hoặc OUT-..."
              className="input-field"
            />
          </div>
        </div>
        {hasFilters && (
          <button onClick={clearFilters} className="mt-3 text-sm text-gray-500 hover:text-gray-700">
            ✕ Xóa bộ lọc
          </button>
        )}
      </div>

      {/* Detail panel */}
      {detail && (
        <div className={`card border-2 ${activeTab === 'IN' ? 'border-green-200' : 'border-red-200'} invoice-print-area`}>
          <div className="flex justify-between items-start mb-4 print:hidden">
            <div>
              <h2 className="text-lg font-bold text-gray-800">
                {config.label}: {detail.invoiceCode}
              </h2>
              <p className="text-sm text-gray-500">
                Ngày tạo: {new Date(detail.createdAt).toLocaleString('vi-VN')} · Người tạo: {detail.createdBy}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleExportPdf}
                disabled={pdfLoading || detailLoading}
                className="text-sm px-3 py-1.5 border border-red-200 text-red-600 rounded-lg hover:bg-red-50 disabled:opacity-50"
              >
                {pdfLoading ? 'Đang tạo PDF...' : '📄 Xuất PDF'}
              </button>
              <button
                onClick={() => window.print()}
                className="text-sm px-3 py-1.5 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                🖨 In
              </button>
              <button onClick={() => setDetail(null)} className="text-gray-500 hover:text-gray-700 px-2">
                Đóng
              </button>
            </div>
          </div>

          <div ref={pdfTargetRef} className="bg-white p-4 rounded-lg">
            <div className="mb-4">
              <h2 className="text-lg font-bold text-gray-800">{config.title}</h2>
              <p className="text-sm text-gray-600">Mã phiếu: <strong>{detail.invoiceCode}</strong></p>
              <p className="text-sm text-gray-600">Ngày tạo: {new Date(detail.createdAt).toLocaleString('vi-VN')}</p>
              <p className="text-sm text-gray-600">Người lập: {detail.createdBy}</p>
            </div>

          {detailLoading ? (
            <p className="text-gray-400 text-center py-6">Đang tải chi tiết...</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-gray-200">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="text-left px-4 py-2 font-semibold text-gray-600">SKU</th>
                    <th className="text-left px-4 py-2 font-semibold text-gray-600">Tên sản phẩm</th>
                    <th className="text-left px-4 py-2 font-semibold text-gray-600">Vị trí</th>
                    <th className="text-right px-4 py-2 font-semibold text-gray-600">Số lượng</th>
                    <th className="text-left px-4 py-2 font-semibold text-gray-600">Số lô</th>
                    <th className="text-left px-4 py-2 font-semibold text-gray-600">Hạn dùng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {detail.lines.map((line, idx) => (
                    <tr key={idx}>
                      <td className="px-4 py-2 font-mono">{line.sku}</td>
                      <td className="px-4 py-2">{line.productName}</td>
                      <td className="px-4 py-2 font-mono">{line.binCode}</td>
                      <td className="px-4 py-2 text-right font-semibold">
                        {line.quantity.toLocaleString()} {line.unit}
                      </td>
                      <td className="px-4 py-2">{line.batchNo}</td>
                      <td className="px-4 py-2">
                        {line.expiryDate ? new Date(line.expiryDate).toLocaleDateString('vi-VN') : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-gray-50 font-semibold">
                    <td colSpan={3} className="px-4 py-2 text-right">Tổng cộng:</td>
                    <td className="px-4 py-2 text-right">
                      {detail.lines.reduce((s, l) => s + l.quantity, 0).toLocaleString()}
                    </td>
                    <td colSpan={2} />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
          </div>
        </div>
      )}

      {/* List */}
      <div className="card overflow-hidden print:hidden">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-semibold text-gray-700">{config.title}</h2>
          {!loading && (
            <span className="text-sm text-gray-400">{invoices.length} phiếu</span>
          )}
        </div>
        {loading ? (
          <div className="text-center py-8 text-gray-400">Đang tải...</div>
        ) : invoices.length === 0 ? (
          <div className="text-center py-8 text-gray-400">
            {hasFilters
              ? 'Không tìm thấy hoá đơn phù hợp bộ lọc.'
              : `Chưa có ${activeTab === 'IN' ? 'hoá đơn nhập' : 'hoá đơn xuất'} nào.`}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50">
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Mã phiếu</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Ngày tạo</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Người tạo</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600">Số dòng</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600">Tổng SL</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-gray-50 transition">
                    <td className="px-4 py-3 font-mono font-medium text-gray-800">{inv.invoiceCode}</td>
                    <td className="px-4 py-3">{new Date(inv.createdAt).toLocaleString('vi-VN')}</td>
                    <td className="px-4 py-3">{inv.createdBy}</td>
                    <td className="px-4 py-3 text-right">{inv.lineCount}</td>
                    <td className="px-4 py-3 text-right font-semibold">{inv.totalQty.toLocaleString()}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => viewDetail(inv.id)}
                        className="text-blue-600 hover:text-blue-800 font-medium"
                      >
                        Xem chi tiết
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
