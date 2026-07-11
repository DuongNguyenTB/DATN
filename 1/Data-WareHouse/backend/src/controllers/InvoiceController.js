const InvoiceDAO = require('../dao/InvoiceDAO');
const { successResponse } = require('../utils/apiResponse');

class InvoiceController {
    static parseFilters(query) {
        return {
            fromDate: query.fromDate || null,
            toDate: query.toDate || null,
            search: query.search || query.q || '',
        };
    }

    static async listInbound(req, res, next) {
        try {
            const data = await InvoiceDAO.listByType('IN', InvoiceController.parseFilters(req.query));
            return successResponse(res, 200, 'Tải danh sách hoá đơn nhập thành công', data);
        } catch (error) {
            next(error);
        }
    }

    static async listOutbound(req, res, next) {
        try {
            const data = await InvoiceDAO.listByType('OUT', InvoiceController.parseFilters(req.query));
            return successResponse(res, 200, 'Tải danh sách hoá đơn xuất thành công', data);
        } catch (error) {
            next(error);
        }
    }

    static async getDetail(req, res, next) {
        try {
            const id = parseInt(req.params.id, 10);
            if (Number.isNaN(id)) {
                return res.status(400).json({ status: 'error', message: 'Mã hoá đơn không hợp lệ' });
            }
            const data = await InvoiceDAO.findById(id);
            if (!data) {
                return res.status(404).json({ status: 'error', message: 'Không tìm thấy hoá đơn' });
            }
            return successResponse(res, 200, 'Tải chi tiết hoá đơn thành công', data);
        } catch (error) {
            next(error);
        }
    }
}

module.exports = InvoiceController;
