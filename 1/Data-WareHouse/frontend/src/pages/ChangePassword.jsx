import { useState } from 'react';
import { useToast } from '@/contexts/ToastContext';
import api from '@/services/api';

export default function ChangePassword() {
  const { addToast } = useToast();
  const [form, setForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.changePassword(
        form.currentPassword,
        form.newPassword,
        form.confirmPassword,
      );
      addToast(res.message || 'Đổi mật khẩu thành công!', 'success');
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      addToast(err.message || 'Lỗi đổi mật khẩu', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-lg space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-800">Đổi mật khẩu</h1>
        <p className="text-sm text-gray-500 mt-1">
          Cập nhật mật khẩu đăng nhập của bạn. Sau khi đổi, hãy dùng mật khẩu mới ở lần đăng nhập tiếp theo.
        </p>
      </div>

      <div className="card border-2 border-blue-100">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Mật khẩu hiện tại *</label>
            <input
              type="password"
              name="currentPassword"
              value={form.currentPassword}
              onChange={handleChange}
              required
              className="input-field"
              autoComplete="current-password"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Mật khẩu mới *</label>
            <input
              type="password"
              name="newPassword"
              value={form.newPassword}
              onChange={handleChange}
              required
              minLength={6}
              className="input-field"
              autoComplete="new-password"
            />
            <p className="text-xs text-gray-400 mt-1">Tối thiểu 6 ký tự</p>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Xác nhận mật khẩu mới *</label>
            <input
              type="password"
              name="confirmPassword"
              value={form.confirmPassword}
              onChange={handleChange}
              required
              minLength={6}
              className="input-field"
              autoComplete="new-password"
            />
          </div>
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Đang lưu...' : 'Lưu mật khẩu mới'}
          </button>
        </form>
      </div>
    </div>
  );
}
