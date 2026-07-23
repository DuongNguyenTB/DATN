const CustomerDAO = require('../dao/CustomerDAO');

class CustomerController {
    static async list(req, res, next) {
        try {
            const activeOnly = req.query.activeOnly === '1' || req.query.activeOnly === 'true';
            const rows = await CustomerDAO.getAll({ activeOnly });
            const data = rows.map((c) => ({
                CustomerID: c.CustomerID,
                CustomerName: c.CustomerName,
                ContactPerson: c.ContactPerson,
                Phone: c.Phone,
                Email: c.Email,
                Address: c.Address,
                CreatedAt: c.CreatedAt,
                isActive: !!c.is_active,
            }));
            res.status(200).json({ status: 'success', data });
        } catch (error) {
            next(error);
        }
    }

    static async add(req, res, next) {
        try {
            if (!req.body?.CustomerName?.trim()) {
                return res.status(400).json({ status: 'error', message: 'Tên khách hàng là bắt buộc' });
            }
            await CustomerDAO.create(req.body);
            res.status(201).json({ status: 'success', message: 'Thêm khách hàng thành công!' });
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

            const customer = await CustomerDAO.findById(id);
            if (!customer) {
                return res.status(404).json({ status: 'error', message: 'Không tìm thấy khách hàng.' });
            }

            const nextActive = !customer.is_active;
            await CustomerDAO.setActive(id, nextActive);

            res.status(200).json({
                status: 'success',
                message: nextActive ? 'Đã kích hoạt khách hàng.' : 'Đã ẩn khách hàng.',
                data: { id, isActive: nextActive },
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = CustomerController;
