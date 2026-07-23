import { useState, useEffect } from 'react';
import { useToast } from '@/contexts/ToastContext';
import api from '@/services/api';

const EMPTY_FORM = {
  CustomerName: '',
  ContactPerson: '',
  Phone: '',
  Email: '',
  Address: '',
};

export default function Customers() {
  const { addToast } = useToast();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [actionId, setActionId] = useState(null);

  useEffect(() => {
    loadCustomers();
  }, []);

  const loadCustomers = async () => {
    setLoading(true);
    try {
      const res = await api.getCustomers();
      setCustomers(res.data || []);
    } catch (err) {
      addToast(err.message || 'Lỗi tải danh sách khách hàng', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormLoading(true);
    try {
      await api.createCustomer({
        CustomerName: form.CustomerName.trim(),
        ContactPerson: form.ContactPerson.trim(),
        Phone: form.Phone.trim(),
        Email: form.Email.trim(),
        Address: form.Address.trim(),
      });
      addToast('Thêm khách hàng thành công!', 'success');
      setShowForm(false);
      setForm(EMPTY_FORM);
      await loadCustomers();
    } catch (err) {
      addToast(err.message || 'Lỗi thêm khách hàng', 'error');
    } finally {
      setFormLoading(false);
    }
  };

  const handleToggle = async (row) => {
    const action = row.isActive ? 'ẩn' : 'kích hoạt lại';
    if (!window.confirm(`Bạn có chắc muốn ${action} khách hàng "${row.CustomerName}"?`)) return;

    setActionId(row.CustomerID);
    try {
      const res = await api.toggleCustomerActive(row.CustomerID);
      addToast(res.message || 'Cập nhật thành công!', 'success');
      await loadCustomers();
    } catch (err) {
      addToast(err.message || 'Lỗi cập nhật khách hàng', 'error');
    } finally {
      setActionId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Khách hàng</h1>
        <button onClick={() => setShowForm(!showForm)} className="btn-primary">
          {showForm ? 'Đóng' : '+ Thêm khách hàng'}
        </button>
      </div>

      {showForm && (
        <div className="card border-2 border-blue-200">
          <h2 className="font-semibold text-gray-700 mb-4">➕ Thêm khách hàng mới</h2>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Tên khách hàng *</label>
              <input
                type="text"
                name="CustomerName"
                value={form.CustomerName}
                onChange={handleChange}
                required
                className="input-field"
                placeholder="Tên khách hàng / công ty"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Người liên hệ</label>
              <input
                type="text"
                name="ContactPerson"
                value={form.ContactPerson}
                onChange={handleChange}
                className="input-field"
                placeholder="Họ và tên"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Số điện thoại</label>
              <input
                type="text"
                name="Phone"
                value={form.Phone}
                onChange={handleChange}
                className="input-field"
                placeholder="Số điện thoại"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <input
                type="email"
                name="Email"
                value={form.Email}
                onChange={handleChange}
                className="input-field"
                placeholder="Email"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Địa chỉ</label>
              <input
                type="text"
                name="Address"
                value={form.Address}
                onChange={handleChange}
                className="input-field"
                placeholder="Địa chỉ"
              />
            </div>
            <div className="md:col-span-2 flex gap-3">
              <button type="submit" className="btn-primary" disabled={formLoading}>
                {formLoading ? 'Đang lưu...' : 'Lưu'}
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="px-4 py-2.5 border border-gray-300 rounded-lg hover:bg-gray-50 transition">
                Hủy
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card overflow-hidden">
        <h2 className="font-semibold text-gray-700 mb-4">📋 Danh sách khách hàng</h2>
        {loading ? (
          <div className="text-center py-8 text-gray-400">Đang tải...</div>
        ) : customers.length === 0 ? (
          <div className="text-center py-8 text-gray-400">Chưa có khách hàng nào.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50">
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">ID</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Tên khách hàng</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Người liên hệ</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">SĐT</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Email</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Địa chỉ</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Trạng thái</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {customers.map((c) => {
                  const busy = actionId === c.CustomerID;
                  return (
                  <tr key={c.CustomerID} className={`hover:bg-gray-50 transition ${!c.isActive ? 'opacity-60 bg-gray-50' : ''}`}>
                    <td className="px-4 py-3 font-mono text-gray-500">{c.CustomerID}</td>
                    <td className="px-4 py-3 font-medium text-gray-800">{c.CustomerName}</td>
                    <td className="px-4 py-3">{c.ContactPerson || '-'}</td>
                    <td className="px-4 py-3">{c.Phone || '-'}</td>
                    <td className="px-4 py-3">{c.Email || '-'}</td>
                    <td className="px-4 py-3 max-w-[200px] truncate">{c.Address || '-'}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-1 rounded-full text-xs font-medium ${c.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-200 text-gray-600'}`}>
                        {c.isActive ? 'Đang dùng' : 'Đã ẩn'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleToggle(c)}
                        className={`px-3 py-1.5 text-sm rounded-lg transition disabled:opacity-40 ${
                          c.isActive
                            ? 'bg-red-500 text-white hover:bg-red-600'
                            : 'bg-green-500 text-white hover:bg-green-600'
                        }`}
                      >
                        {c.isActive ? 'Ẩn' : 'Kích hoạt'}
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
