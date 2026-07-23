import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import api from '@/services/api';

const EMPTY_FORM = {
  username: '',
  fullName: '',
  role: 'STAFF',
};

const DEFAULT_PASSWORD = 'hashed_pw_123';

export default function Users() {
  const { user, hasRole } = useAuth();
  const { addToast } = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [formLoading, setFormLoading] = useState(false);
  const [actionId, setActionId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);

  useEffect(() => {
    if (hasRole('MANAGER')) loadUsers();
    else setLoading(false);
  }, [hasRole]);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const res = await api.getUsers();
      setUsers(res.data || []);
    } catch (err) {
      addToast(err.message || 'Lỗi tải danh sách tài khoản', 'error');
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
      const res = await api.createUser({
        username: form.username.trim(),
        fullName: form.fullName.trim(),
        role: form.role,
      });
      addToast(res.message || 'Thêm tài khoản thành công!', 'success');
      setShowForm(false);
      setForm(EMPTY_FORM);
      await loadUsers();
    } catch (err) {
      addToast(err.message || 'Lỗi thêm tài khoản', 'error');
    } finally {
      setFormLoading(false);
    }
  };

  const handleToggle = async (row) => {
    if (user?.id === row.id) {
      addToast('Bạn không thể khóa tài khoản đang đăng nhập.', 'error');
      return;
    }
    const action = row.isActive ? 'khóa' : 'mở khóa';
    if (!window.confirm(`Bạn có chắc muốn ${action} tài khoản "${row.username}"?`)) return;

    setActionId(row.id);
    try {
      const res = await api.toggleUserActive(row.id);
      addToast(res.message || 'Cập nhật thành công!', 'success');
      await loadUsers();
    } catch (err) {
      addToast(err.message || 'Lỗi cập nhật tài khoản', 'error');
    } finally {
      setActionId(null);
    }
  };

  const handleReset = async (row) => {
    if (!window.confirm(`Reset mật khẩu của "${row.username}" về mặc định (${DEFAULT_PASSWORD})?`)) return;

    setActionId(row.id);
    try {
      const res = await api.resetUserPassword(row.id);
      addToast(res.message || 'Đã reset mật khẩu!', 'success');
    } catch (err) {
      addToast(err.message || 'Lỗi reset mật khẩu', 'error');
    } finally {
      setActionId(null);
    }
  };

  if (!hasRole('MANAGER')) {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold text-gray-800">Quản lý Tài khoản</h1>
        <div className="card bg-yellow-50 border-yellow-200 text-yellow-700 text-center py-8">
          Chỉ MANAGER mới có quyền truy cập trang này.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-800">Quản lý Tài khoản</h1>
        <button onClick={() => setShowForm(!showForm)} className="btn-primary">
          {showForm ? 'Đóng' : '+ Thêm mới'}
        </button>
      </div>

      {showForm && (
        <div className="card border-2 border-blue-200">
          <h2 className="font-semibold text-gray-700 mb-2">Thêm tài khoản mới</h2>
          <p className="text-sm text-gray-500 mb-4">
            Mật khẩu mặc định: <code className="bg-gray-100 px-1 rounded">{DEFAULT_PASSWORD}</code>
          </p>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Username *</label>
              <input
                type="text"
                name="username"
                value={form.username}
                onChange={handleChange}
                required
                className="input-field"
                placeholder="vd: nv01"
                autoComplete="off"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Họ tên *</label>
              <input
                type="text"
                name="fullName"
                value={form.fullName}
                onChange={handleChange}
                required
                className="input-field"
                placeholder="Họ và tên"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
              <select name="role" value={form.role} onChange={handleChange} className="input-field">
                <option value="STAFF">STAFF</option>
                <option value="MANAGER">MANAGER</option>
              </select>
            </div>
            <div className="md:col-span-3 flex gap-3">
              <button type="submit" className="btn-primary" disabled={formLoading}>
                {formLoading ? 'Đang lưu...' : 'Lưu'}
              </button>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="px-4 py-2.5 border border-gray-300 rounded-lg hover:bg-gray-50 transition"
              >
                Hủy
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="card overflow-hidden">
        <h2 className="font-semibold text-gray-700 mb-4">Danh sách tài khoản</h2>
        {loading ? (
          <div className="text-center py-8 text-gray-400">Đang tải...</div>
        ) : users.length === 0 ? (
          <div className="text-center py-8 text-gray-400">Chưa có tài khoản nào.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50">
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Họ tên</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Username</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Role</th>
                  <th className="text-left px-4 py-3 font-semibold text-gray-600">Trạng thái</th>
                  <th className="text-right px-4 py-3 font-semibold text-gray-600">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {users.map((row) => {
                  const busy = actionId === row.id;
                  const isSelf = user?.id === row.id;
                  return (
                    <tr key={row.id} className="hover:bg-gray-50 transition">
                      <td className="px-4 py-3 font-medium text-gray-800">{row.fullName || '—'}</td>
                      <td className="px-4 py-3 font-mono text-gray-600">{row.username}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`px-2 py-0.5 rounded text-xs font-medium ${
                            row.role === 'MANAGER'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          {row.role}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {row.isActive ? (
                          <span className="text-green-600 font-medium">Đang hoạt động</span>
                        ) : (
                          <span className="text-red-600 font-medium">Đã khóa</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={busy || isSelf}
                          onClick={() => handleToggle(row)}
                          className={`px-3 py-1.5 text-sm rounded-lg mr-2 transition disabled:opacity-40 ${
                            row.isActive
                              ? 'bg-red-500 text-white hover:bg-red-600'
                              : 'bg-green-500 text-white hover:bg-green-600'
                          }`}
                          title={isSelf ? 'Không thể khóa chính mình' : ''}
                        >
                          {row.isActive ? 'Khóa' : 'Mở khóa'}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleReset(row)}
                          className="px-3 py-1.5 text-sm bg-yellow-500 text-white rounded-lg hover:bg-yellow-600 transition disabled:opacity-40"
                        >
                          Reset MK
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
