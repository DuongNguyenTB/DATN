import { useState, useRef, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { useToast } from '@/contexts/ToastContext';
import BarcodeScannerModal from '@/components/BarcodeScannerModal';
import api from '@/services/api';

const EXCEL_COLUMNS = ['barcode', 'binCode', 'quantity', 'batchNo', 'expiryDate'];
const COLUMN_ALIASES = {
  barcode: ['barcode', 'mã vạch', 'ma vach', 'mã barcode'],
  binCode: ['bincode', 'bin_code', 'mã vị trí', 'ma vi tri', 'bin', 'vị trí'],
  quantity: ['quantity', 'số lượng', 'so luong', 'sl', 'qty'],
  batchNo: ['batchno', 'batch_no', 'số lô', 'so lo', 'lô', 'batch'],
  expiryDate: ['expirydate', 'expiry_date', 'ngày hết hạn', 'ngay het han', 'hạn dùng'],
};

function normalizeHeader(h) {
  return String(h || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

function mapExcelRow(row, headerMap) {
  const mapped = {};
  for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
    const colKey = headerMap[field];
    if (colKey != null && row[colKey] != null && row[colKey] !== '') {
      mapped[field] = row[colKey];
    }
  }
  return mapped;
}

function parseExcelFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const wb = XLSX.read(e.target.result, { type: 'array', cellDates: true });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
        if (!rows.length) {
          reject(new Error('File Excel không có dữ liệu'));
          return;
        }
        const headers = Object.keys(rows[0]);
        const headerMap = {};
        for (const field of EXCEL_COLUMNS) {
          const match = headers.find((h) => {
            const norm = normalizeHeader(h);
            return COLUMN_ALIASES[field].some((a) => norm === a || norm.includes(a));
          });
          if (match) headerMap[field] = match;
        }
        if (!headerMap.barcode || !headerMap.binCode || !headerMap.quantity) {
          reject(new Error('File thiếu cột bắt buộc: barcode, binCode (mã vị trí), quantity (số lượng)'));
          return;
        }
        const items = rows
          .map((row) => mapExcelRow(row, headerMap))
          .filter((r) => r.barcode && r.binCode && r.quantity);
        resolve(items);
      } catch (err) {
        reject(err);
      }
    };
    reader.onerror = () => reject(new Error('Không đọc được file'));
    reader.readAsArrayBuffer(file);
  });
}

function downloadTemplate() {
  const ws = XLSX.utils.aoa_to_sheet([
    ['barcode', 'binCode', 'quantity', 'batchNo', 'expiryDate'],
    ['8938501234567', 'A-01-01', 10, 'BATCH-001', '2026-12-31'],
    ['8938501234568', 'A-01-02', 5, 'BATCH-002', ''],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'NhapKho');
  XLSX.writeFile(wb, 'mau_nhap_kho.xlsx');
}

export default function Inbound() {
  const { addToast } = useToast();

  // Inbound form
  const [inForm, setInForm] = useState({
    barcode: '',
    binCode: '',
    quantity: '',
    batchNo: '',
    expiryDate: '',
    supplierId: '',
  });
  const [suppliers, setSuppliers] = useState([]);
  const [inLoading, setInLoading] = useState(false);
  const [inResult, setInResult] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);

  // Transfer form
  const [trForm, setTrForm] = useState({
    sku: '',
    sourceBin: '',
    destBin: '',
    quantity: '',
  });
  const [trLoading, setTrLoading] = useState(false);
  const [trResult, setTrResult] = useState(null);

  // Excel import
  const [excelItems, setExcelItems] = useState([]);
  const [excelLoading, setExcelLoading] = useState(false);
  const [excelResult, setExcelResult] = useState(null);
  const [excelSupplierId, setExcelSupplierId] = useState('');

  const fileInputRef = useRef(null);

  useEffect(() => {
    api.getSuppliers(true)
      .then((res) => setSuppliers(Array.isArray(res.data) ? res.data : []))
      .catch(() => setSuppliers([]));
  }, []);

  const [activeTab, setActiveTab] = useState('inbound');

  const handleInbound = async (e) => {
    e.preventDefault();
    setInLoading(true);
    setInResult(null);
    try {
      const payload = {
        barcode: inForm.barcode,
        binCode: inForm.binCode,
        quantity: Number(inForm.quantity),
        batchNo: inForm.batchNo || undefined,
        expiryDate: inForm.expiryDate || undefined,
        supplierId: inForm.supplierId ? Number(inForm.supplierId) : undefined,
      };
      const res = await api.inboundScan(payload);
      setInResult(res);
      addToast('Nhập kho thành công!', 'success');
      setInForm({ barcode: '', binCode: '', quantity: '', batchNo: '', expiryDate: '', supplierId: '' });
    } catch (err) {
      addToast(err.message || 'Lỗi nhập kho', 'error');
    } finally {
      setInLoading(false);
    }
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    setTrLoading(true);
    setTrResult(null);
    try {
      const payload = {
        sku: trForm.sku,
        sourceBin: trForm.sourceBin,
        destBin: trForm.destBin,
        quantity: Number(trForm.quantity),
      };
      const res = await api.transferStock(payload);
      setTrResult(res);
      addToast('Chuyển kho thành công!', 'success');
      setTrForm({ sku: '', sourceBin: '', destBin: '', quantity: '' });
    } catch (err) {
      addToast(err.message || 'Lỗi chuyển kho', 'error');
    } finally {
      setTrLoading(false);
    }
  };

  const handleExcelSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setExcelResult(null);
    try {
      const items = await parseExcelFile(file);
      setExcelItems(items);
      addToast(`Đã đọc ${items.length} dòng từ file Excel`, 'success');
    } catch (err) {
      addToast(err.message || 'Lỗi đọc file Excel', 'error');
      setExcelItems([]);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleBulkInbound = async () => {
    if (!excelItems.length) {
      addToast('Chưa có dữ liệu để nhập', 'error');
      return;
    }
    setExcelLoading(true);
    setExcelResult(null);
    try {
      const res = await api.bulkInbound(excelItems, excelSupplierId ? Number(excelSupplierId) : undefined);
      setExcelResult(res.data);
      addToast(res.message || 'Nhập kho hàng loạt thành công!', 'success');
      setExcelItems([]);
    } catch (err) {
      addToast(err.message || 'Lỗi nhập kho hàng loạt', 'error');
    } finally {
      setExcelLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-800">Nhập kho & Chuyển kho</h1>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-lg p-1 w-fit">
        <button
          onClick={() => setActiveTab('inbound')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
            activeTab === 'inbound' ? 'bg-white shadow text-blue-600' : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          📥 Nhập kho (Inbound)
        </button>
        <button
          onClick={() => setActiveTab('transfer')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
            activeTab === 'transfer' ? 'bg-white shadow text-blue-600' : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          🔄 Chuyển kho (Transfer)
        </button>
        <button
          onClick={() => setActiveTab('excel')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
            activeTab === 'excel' ? 'bg-white shadow text-blue-600' : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          📊 Nhập từ Excel
        </button>
      </div>

      {/* Inbound Tab */}
      {activeTab === 'inbound' && (
        <div className="card">
          <h2 className="font-semibold text-gray-700 mb-4">📥 Quét nhập kho</h2>
          <form onSubmit={handleInbound} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Barcode *</label>
              <div className="flex flex-col gap-3 md:flex-row">
                <input
                  type="text"
                  value={inForm.barcode}
                  onChange={(e) => setInForm({ ...inForm, barcode: e.target.value })}
                  required
                  className="input-field"
                  placeholder="Quét hoặc nhập barcode"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setScannerOpen(true)}
                  className="rounded-lg border border-blue-200 px-4 py-2.5 font-medium text-blue-600 transition hover:bg-blue-50"
                >
                  Quét camera
                </button>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Mã vị trí (Bin) *</label>
              <input
                type="text"
                value={inForm.binCode}
                onChange={(e) => setInForm({ ...inForm, binCode: e.target.value })}
                required
                className="input-field"
                placeholder="VD: A-01-01"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Số lượng *</label>
              <input
                type="number"
                min="1"
                value={inForm.quantity}
                onChange={(e) => setInForm({ ...inForm, quantity: e.target.value })}
                required
                className="input-field"
                placeholder="Số lượng nhập"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Số lô (Batch)</label>
              <input
                type="text"
                value={inForm.batchNo}
                onChange={(e) => setInForm({ ...inForm, batchNo: e.target.value })}
                className="input-field"
                placeholder="VD: BATCH-2025-001"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Nhà cung cấp</label>
              <select
                className="input-field"
                value={inForm.supplierId}
                onChange={(e) => setInForm({ ...inForm, supplierId: e.target.value })}
              >
                <option value="">-- Chọn nhà cung cấp --</option>
                {suppliers.map((s) => (
                  <option key={s.SupplierID} value={s.SupplierID}>
                    {s.SupplierName}
                  </option>
                ))}
              </select>
              {suppliers.length === 0 && (
                <p className="text-xs text-gray-500 mt-1">
                  Chưa có nhà cung cấp. Thêm tại trang{' '}
                  <a href="/suppliers" className="text-blue-600 hover:underline">Nhà cung cấp</a>.
                </p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Ngày hết hạn</label>
              <input
                type="date"
                value={inForm.expiryDate}
                onChange={(e) => setInForm({ ...inForm, expiryDate: e.target.value })}
                className="input-field"
              />
            </div>
            <div className="flex items-end">
              <button type="submit" className="btn-primary w-full" disabled={inLoading}>
                {inLoading ? 'Đang xử lý...' : '📥 Nhập kho'}
              </button>
            </div>
          </form>

          {inResult && (
            <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg">
              <p className="font-semibold text-green-700">✅ {inResult.message || 'Nhập kho thành công!'}</p>
              {inResult.data && (
                <pre className="text-xs text-green-600 mt-2 overflow-x-auto">
                  {JSON.stringify(inResult.data, null, 2)}
                </pre>
              )}
            </div>
          )}
        </div>
      )}

      {/* Transfer Tab */}
      {activeTab === 'transfer' && (
        <div className="card">
          <h2 className="font-semibold text-gray-700 mb-4">🔄 Chuyển kho nội bộ</h2>
          <form onSubmit={handleTransfer} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">SKU *</label>
              <input
                type="text"
                value={trForm.sku}
                onChange={(e) => setTrForm({ ...trForm, sku: e.target.value })}
                required
                className="input-field"
                placeholder="Mã SKU"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Số lượng *</label>
              <input
                type="number"
                min="1"
                value={trForm.quantity}
                onChange={(e) => setTrForm({ ...trForm, quantity: e.target.value })}
                required
                className="input-field"
                placeholder="Số lượng chuyển"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Bin nguồn *</label>
              <input
                type="text"
                value={trForm.sourceBin}
                onChange={(e) => setTrForm({ ...trForm, sourceBin: e.target.value })}
                required
                className="input-field"
                placeholder="VD: A-01-01"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Bin đích *</label>
              <input
                type="text"
                value={trForm.destBin}
                onChange={(e) => setTrForm({ ...trForm, destBin: e.target.value })}
                required
                className="input-field"
                placeholder="VD: B-02-03"
              />
            </div>
            <div className="md:col-span-2">
              <button type="submit" className="btn-primary" disabled={trLoading}>
                {trLoading ? 'Đang xử lý...' : '🔄 Chuyển kho'}
              </button>
            </div>
          </form>

          {trResult && (
            <div className="mt-6 p-4 bg-green-50 border border-green-200 rounded-lg">
              <p className="font-semibold text-green-700">✅ {trResult.message || 'Chuyển kho thành công!'}</p>
              {trResult.data && (
                <pre className="text-xs text-green-600 mt-2 overflow-x-auto">
                  {JSON.stringify(trResult.data, null, 2)}
                </pre>
              )}
            </div>
          )}
        </div>
      )}

      {/* Excel Import Tab */}
      {activeTab === 'excel' && (
        <div className="card">
          <h2 className="font-semibold text-gray-700 mb-2">📊 Nhập kho hàng loạt từ Excel</h2>
          <p className="text-sm text-gray-500 mb-4">
            Tải file mẫu, điền thông tin sản phẩm (barcode, mã vị trí, số lượng) rồi upload để nhập kho nhiều dòng cùng lúc.
          </p>

          <div className="flex flex-wrap gap-3 mb-6 items-end">
            <div className="min-w-[220px]">
              <label className="block text-sm font-medium text-gray-700 mb-1">Nhà cung cấp (áp dụng cả lô)</label>
              <select
                className="input-field"
                value={excelSupplierId}
                onChange={(e) => setExcelSupplierId(e.target.value)}
              >
                <option value="">-- Chọn nhà cung cấp --</option>
                {suppliers.map((s) => (
                  <option key={s.SupplierID} value={s.SupplierID}>
                    {s.SupplierName}
                  </option>
                ))}
              </select>
            </div>
            <button type="button" onClick={downloadTemplate} className="rounded-lg border border-green-200 px-4 py-2.5 font-medium text-green-700 transition hover:bg-green-50">
              ⬇ Tải file mẫu Excel
            </button>
            <label className="rounded-lg border border-blue-200 px-4 py-2.5 font-medium text-blue-600 transition hover:bg-blue-50 cursor-pointer">
              📁 Chọn file Excel
              <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv" onChange={handleExcelSelect} className="hidden" />
            </label>
            {excelItems.length > 0 && (
              <button type="button" onClick={handleBulkInbound} disabled={excelLoading} className="btn-primary">
                {excelLoading ? 'Đang nhập kho...' : `📥 Nhập ${excelItems.length} dòng`}
              </button>
            )}
          </div>

          {excelItems.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-gray-200 mb-4">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50">
                    <th className="text-left px-4 py-2 font-semibold text-gray-600">#</th>
                    <th className="text-left px-4 py-2 font-semibold text-gray-600">Barcode</th>
                    <th className="text-left px-4 py-2 font-semibold text-gray-600">Mã vị trí</th>
                    <th className="text-right px-4 py-2 font-semibold text-gray-600">SL</th>
                    <th className="text-left px-4 py-2 font-semibold text-gray-600">Số lô</th>
                    <th className="text-left px-4 py-2 font-semibold text-gray-600">Hạn dùng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {excelItems.map((row, idx) => (
                    <tr key={idx} className="hover:bg-gray-50">
                      <td className="px-4 py-2 text-gray-400">{idx + 1}</td>
                      <td className="px-4 py-2 font-mono">{row.barcode}</td>
                      <td className="px-4 py-2 font-mono">{row.binCode}</td>
                      <td className="px-4 py-2 text-right font-semibold">{row.quantity}</td>
                      <td className="px-4 py-2">{row.batchNo || '-'}</td>
                      <td className="px-4 py-2">{row.expiryDate ? String(row.expiryDate).slice(0, 10) : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {excelResult && (
            <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
              <p className="font-semibold text-green-700">
                ✅ Nhập thành công {excelResult.success} dòng
                {excelResult.failed?.length > 0 && ` — ${excelResult.failed.length} dòng lỗi`}
              </p>
              {excelResult.failed?.length > 0 && (
                <ul className="mt-2 text-sm text-red-600 space-y-1">
                  {excelResult.failed.map((f, i) => (
                    <li key={i}>Dòng {f.line} ({f.barcode}): {f.error}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      <BarcodeScannerModal
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={(value) => setInForm((prev) => ({ ...prev, barcode: value }))}
        title="Quét barcode nhập kho bằng camera"
      />
    </div>
  );
}
