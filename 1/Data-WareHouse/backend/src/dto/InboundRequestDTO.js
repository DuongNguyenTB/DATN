class InboundRequestDTO {
    constructor(data) {
        this.barcode = data.barcode;
        this.binCode = data.binCode; // Mã vị trí ô kệ
        this.quantity = parseInt(data.quantity, 10);
        this.batchNo = data.batchNo || 'N/A';
        this.expiryDate = data.expiryDate || null;
        const sid = data.supplierId != null && data.supplierId !== '' ? parseInt(data.supplierId, 10) : null;
        this.supplierId = Number.isNaN(sid) ? null : sid;
    }

    // Hàm kiểm tra tính hợp lệ cơ bản
    isValid() {
        if (!this.barcode ||!this.binCode || isNaN(this.quantity) || this.quantity <= 0) {
            return false;
        }
        return true;
    }
}

module.exports = InboundRequestDTO;