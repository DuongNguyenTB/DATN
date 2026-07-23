const SupplierDAO = require('../dao/SupplierDAO');

class SupplierController {
    static async list(req, res, next) {
        try {
            const activeOnly = req.query.activeOnly === '1' || req.query.activeOnly === 'true';
            const rows = await SupplierDAO.getAll({ activeOnly });
            const data = rows.map((s) => ({
                SupplierID: s.SupplierID,
                SupplierName: s.SupplierName,
                ContactPerson: s.ContactPerson,
                Phone: s.Phone,
                Email: s.Email,
                Address: s.Address,
                isActive: !!s.is_active,
            }));
            res.status(200).json({ status: 'success', data });
        } catch (error) {
            next(error);
        }
    }

    static async add(req, res, next) {
        try {
            if (!req.body?.SupplierName?.trim()) {
                return res.status(400).json({ status: 'error', message: 'Tên nhà cung cấp là bắt buộc' });
            }
            await SupplierDAO.create(req.body);
            res.status(201).json({ status: 'success', message: 'Thêm NCC thành công!' });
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

            const supplier = await SupplierDAO.findById(id);
            if (!supplier) {
                return res.status(404).json({ status: 'error', message: 'Không tìm thấy nhà cung cấp.' });
            }

            const nextActive = !supplier.is_active;
            await SupplierDAO.setActive(id, nextActive);

            res.status(200).json({
                status: 'success',
                message: nextActive ? 'Đã kích hoạt nhà cung cấp.' : 'Đã ẩn nhà cung cấp.',
                data: { id, isActive: nextActive },
            });
        } catch (error) {
            next(error);
        }
    }
}

module.exports = SupplierController;
