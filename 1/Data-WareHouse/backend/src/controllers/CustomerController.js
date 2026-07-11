const CustomerDAO = require('../dao/CustomerDAO');

class CustomerController {
    static async list(req, res, next) {
        try {
            const data = await CustomerDAO.getAll();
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
}

module.exports = CustomerController;
