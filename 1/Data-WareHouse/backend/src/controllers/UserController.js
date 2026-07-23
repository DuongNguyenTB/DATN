const UserDAO = require('../dao/UserDAO');

const ALLOWED_ROLES = ['STAFF', 'MANAGER'];

class UserController {
    static async list(req, res, next) {
        try {
            const rows = await UserDAO.getAll();
            const data = rows.map((u) => ({
                id: u.id,
                username: u.username,
                fullName: u.full_name,
                role: (u.role || 'STAFF').toUpperCase(),
                isActive: !!u.is_active,
            }));
            res.status(200).json({ status: 'success', data });
        } catch (error) {
            next(error);
        }
    }

    static async create(req, res, next) {
        try {
            const { username, fullName, role } = req.body;
            const uname = (username || '').trim();
            const name = (fullName || '').trim();
            const normalizedRole = String(role || 'STAFF').toUpperCase();

            if (!uname || !name) {
                return res.status(400).json({
                    status: 'error',
                    message: 'Vui lòng nhập Username và Họ tên.',
                });
            }
            if (!ALLOWED_ROLES.includes(normalizedRole)) {
                return res.status(400).json({
                    status: 'error',
                    message: 'Role chỉ được phép là STAFF hoặc MANAGER.',
                });
            }

            const existing = await UserDAO.findByUsername(uname);
            if (existing) {
                return res.status(409).json({
                    status: 'error',
                    message: 'Username đã tồn tại.',
                });
            }

            const defaultPassword = UserDAO.getDefaultPassword();
            const created = await UserDAO.create({
                username: uname,
                fullName: name,
                role: normalizedRole,
                passwordHash: defaultPassword,
            });

            res.status(201).json({
                status: 'success',
                message: `Đã tạo tài khoản. Mật khẩu mặc định: ${defaultPassword}`,
                data: {
                    id: created.id,
                    username: created.username,
                    fullName: created.full_name,
                    role: (created.role || '').toUpperCase(),
                    isActive: !!created.is_active,
                    defaultPassword,
                },
            });
        } catch (error) {
            next(error);
        }
    }

    static async toggleActive(req, res, next) {
        try {
            const id = parseInt(req.params.id, 10);
            if (Number.isNaN(id)) {
                return res.status(400).json({ status: 'error', message: 'ID không hợp lệ.' });
            }
            if (req.user?.id === id) {
                return res.status(400).json({
                    status: 'error',
                    message: 'Bạn không thể khóa tài khoản đang đăng nhập.',
                });
            }

            const user = await UserDAO.findById(id);
            if (!user) {
                return res.status(404).json({ status: 'error', message: 'Không tìm thấy tài khoản.' });
            }

            const nextActive = !user.is_active;
            await UserDAO.setActive(id, nextActive);

            res.status(200).json({
                status: 'success',
                message: nextActive ? 'Đã mở khóa tài khoản.' : 'Đã khóa tài khoản.',
                data: { id, isActive: nextActive },
            });
        } catch (error) {
            next(error);
        }
    }

    static async resetPassword(req, res, next) {
        try {
            const id = parseInt(req.params.id, 10);
            if (Number.isNaN(id)) {
                return res.status(400).json({ status: 'error', message: 'ID không hợp lệ.' });
            }

            const user = await UserDAO.findById(id);
            if (!user) {
                return res.status(404).json({ status: 'error', message: 'Không tìm thấy tài khoản.' });
            }

            const defaultPassword = UserDAO.getDefaultPassword();
            await UserDAO.resetPassword(id, defaultPassword);

            res.status(200).json({
                status: 'success',
                message: `Đã reset mật khẩu về: ${defaultPassword}`,
                data: { id, defaultPassword },
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = UserController;
