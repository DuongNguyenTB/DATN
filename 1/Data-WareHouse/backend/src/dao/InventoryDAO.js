const { sql, connectDB } = require('../config/dbConfig');

class InventoryDAO {
    // 1. Xử lý Nhập kho (Inbound) với Giao dịch ACID
    static async processInbound(inboundData, userId) {
        const pool = await connectDB();
        const transaction = new sql.Transaction(pool);

        try {
            await transaction.begin();
            const request = new sql.Request(transaction);

            // Bước 1: Lấy ID Sản phẩm từ Barcode (Sửa lỗi truy cập mảng)
            const productRes = await request
              .input('Barcode', sql.VarChar, inboundData.barcode)
              .query(`SELECT id FROM Products WHERE barcode = @Barcode`);
            
            if (productRes.recordset.length === 0) throw new Error('Sản phẩm không tồn tại!');
            const productId = productRes.recordset[0].id;

            // Bước 2: Tạo phiếu nhập (Invoices)
            request.input('UserId', sql.Int, userId);
            request.input('SupplierId', sql.Int, inboundData.supplierId || null);
            const invoiceRes = await request.query(`
                    INSERT INTO Invoices (invoice_code, type, user_id, supplier_id, created_at) 
                    OUTPUT INSERTED.id 
                    VALUES (CONCAT('IN-', REPLACE(STR(CAST(RAND()*1000000 AS INT), 6), ' ', '0')), 'IN', @UserId, @SupplierId, GETDATE())
                `);
            const invoiceId = invoiceRes.recordset[0].id;

            // Bước 3: Ghi chi tiết phiếu nhập (Bổ sung ExpiryDate)
            await request
              .input('InvoiceId', sql.Int, invoiceId)
              .input('ProductId', sql.Int, productId)
              .input('BinCode', sql.VarChar, inboundData.binCode)
              .input('Quantity', sql.Int, inboundData.quantity)
              .input('BatchNo', sql.VarChar, inboundData.batchNo)
              .input('ExpiryDate', sql.DateTime, inboundData.expiryDate)
              .query(`
                    INSERT INTO InvoiceDetails (invoice_id, product_id, bin_code, quantity, batch_no, expiry_date) 
                    VALUES (@InvoiceId, @ProductId, @BinCode, @Quantity, @BatchNo, @ExpiryDate)
                `);

            // Bước 4: Logic cộng dồn tồn kho (Xử lý trường hợp ô kệ mới chưa có hàng)
            await request.query(`
                IF EXISTS (SELECT 1 FROM Inventories WHERE product_id = @ProductId AND bin_code = @BinCode)
                    UPDATE Inventories SET quantity = quantity + @Quantity, last_updated = GETDATE()
                    WHERE product_id = @ProductId AND bin_code = @BinCode
                ELSE
                    INSERT INTO Inventories (product_id, bin_code, quantity, last_updated)
                    VALUES (@ProductId, @BinCode, @Quantity, GETDATE())
            `);

            // Bước 5: Ghi nhật ký biến động tài sản (StockLogs)
            await request.query(`
                INSERT INTO StockLogs (product_id, bin_code, action_type, quantity_changed, created_at)
                VALUES (@ProductId, @BinCode, 'IN', @Quantity, GETDATE())
            `);

            await transaction.commit();
            return invoiceId;

        } catch (error) {
            await transaction.rollback();
            throw new Error('Lỗi giao dịch nhập kho: ' + error.message);
        }
    }

    // 2. Xử lý Điều chuyển nội bộ (Internal Transfer)
    static async transferStock(data, userId) {
        const pool = await connectDB();
        const transaction = new sql.Transaction(pool);
        try {
            await transaction.begin();
            const request = new sql.Request(transaction);

            // Gán tham số cho toàn bộ giao dịch
            request.input('SrcBin', sql.VarChar, data.sourceBin);
            request.input('DestBin', sql.VarChar, data.destBin);
            request.input('SKU', sql.VarChar, data.sku);
            request.input('Qty', sql.Int, data.quantity);

            // 1. Trừ tồn kho ở vị trí Nguồn
            const updateSrc = await request.query(`
                UPDATE i SET i.quantity = i.quantity - @Qty 
                FROM Inventories i JOIN Products p ON p.id = i.product_id 
                WHERE i.bin_code = @SrcBin AND p.sku = @SKU
            `);
            if (updateSrc.rowsAffected === 0) throw new Error('Không tìm thấy sản phẩm tại vị trí nguồn!');

            // 2. Cộng tồn kho ở vị trí Đích (Sử dụng logic Upsert)
            await request.query(`
                DECLARE @PID INT = (SELECT id FROM Products WHERE sku = @SKU);
                IF EXISTS (SELECT 1 FROM Inventories WHERE product_id = @PID AND bin_code = @DestBin)
                    UPDATE Inventories SET quantity = quantity + @Qty WHERE product_id = @PID AND bin_code = @DestBin
                ELSE
                    INSERT INTO Inventories (product_id, bin_code, quantity) VALUES (@PID, @DestBin, @Qty)
            `);

            // 3. Ghi log song song cho cả vị trí nguồn và đích
            await request.query(`
                DECLARE @PID2 INT = (SELECT id FROM Products WHERE sku = @SKU);
                INSERT INTO StockLogs (product_id, bin_code, action_type, quantity_changed) 
                VALUES (@PID2, @SrcBin, 'TRANSFER', -@Qty), (@PID2, @DestBin, 'TRANSFER', @Qty)
            `);

            await transaction.commit();
            return true;
        } catch (error) {
            await transaction.rollback();
            throw new Error('Lỗi điều chuyển: ' + error.message);
        }
    }

    // 3. Nhập kho hàng loạt từ danh sách (Excel)
    static async processBulkInbound(items, userId, supplierId = null) {
        if (!Array.isArray(items) || items.length === 0) {
            throw new Error('Danh sách nhập kho trống');
        }

        const pool = await connectDB();
        const transaction = new sql.Transaction(pool);
        const results = { success: 0, failed: [], invoiceId: null };

        try {
            await transaction.begin();
            const request = new sql.Request(transaction);

            request.input('UserId', sql.Int, userId);
            request.input('SupplierId', sql.Int, supplierId || null);
            const invoiceRes = await request.query(`
                    INSERT INTO Invoices (invoice_code, type, user_id, supplier_id, created_at)
                    OUTPUT INSERTED.id
                    VALUES (CONCAT('IN-', REPLACE(STR(CAST(RAND()*1000000 AS INT), 6), ' ', '0')), 'IN', @UserId, @SupplierId, GETDATE())
                `);
            const invoiceId = invoiceRes.recordset[0].id;
            results.invoiceId = invoiceId;

            for (let i = 0; i < items.length; i++) {
                const row = items[i];
                const lineNo = i + 1;
                try {
                    const inboundData = {
                        barcode: String(row.barcode || row.Barcode || '').trim(),
                        binCode: String(row.binCode || row.bin_code || row.BinCode || '').trim(),
                        quantity: parseInt(row.quantity ?? row.Quantity, 10),
                        batchNo: row.batchNo || row.batch_no || row.BatchNo || 'N/A',
                        expiryDate: row.expiryDate || row.expiry_date || row.ExpiryDate || null,
                    };

                    if (!inboundData.barcode || !inboundData.binCode || isNaN(inboundData.quantity) || inboundData.quantity <= 0) {
                        results.failed.push({ line: lineNo, barcode: inboundData.barcode, error: 'Dữ liệu không hợp lệ' });
                        continue;
                    }

                    const lineReq = new sql.Request(transaction);
                    const productRes = await lineReq
                        .input('Barcode', sql.VarChar, inboundData.barcode)
                        .query('SELECT id FROM Products WHERE barcode = @Barcode');

                    if (productRes.recordset.length === 0) {
                        results.failed.push({ line: lineNo, barcode: inboundData.barcode, error: 'Sản phẩm không tồn tại' });
                        continue;
                    }
                    const productId = productRes.recordset[0].id;

                    await lineReq
                        .input('InvoiceId', sql.Int, invoiceId)
                        .input('ProductId', sql.Int, productId)
                        .input('BinCode', sql.VarChar, inboundData.binCode)
                        .input('Quantity', sql.Int, inboundData.quantity)
                        .input('BatchNo', sql.VarChar, inboundData.batchNo)
                        .input('ExpiryDate', sql.DateTime, inboundData.expiryDate)
                        .query(`
                            INSERT INTO InvoiceDetails (invoice_id, product_id, bin_code, quantity, batch_no, expiry_date)
                            VALUES (@InvoiceId, @ProductId, @BinCode, @Quantity, @BatchNo, @ExpiryDate)
                        `);

                    await lineReq.query(`
                        IF EXISTS (SELECT 1 FROM Inventories WHERE product_id = @ProductId AND bin_code = @BinCode)
                            UPDATE Inventories SET quantity = quantity + @Quantity, last_updated = GETDATE()
                            WHERE product_id = @ProductId AND bin_code = @BinCode
                        ELSE
                            INSERT INTO Inventories (product_id, bin_code, quantity, last_updated)
                            VALUES (@ProductId, @BinCode, @Quantity, GETDATE())
                    `);

                    await lineReq.query(`
                        INSERT INTO StockLogs (product_id, bin_code, action_type, quantity_changed, created_at)
                        VALUES (@ProductId, @BinCode, 'IN', @Quantity, GETDATE())
                    `);

                    results.success += 1;
                } catch (rowErr) {
                    results.failed.push({ line: lineNo, barcode: row.barcode, error: rowErr.message });
                }
            }

            if (results.success === 0) {
                await transaction.rollback();
                throw new Error('Không có dòng nào nhập thành công');
            }

            await transaction.commit();
            return results;
        } catch (error) {
            if (transaction._aborted !== true) {
                try { await transaction.rollback(); } catch (_) { /* ignore */ }
            }
            throw new Error('Lỗi giao dịch nhập kho hàng loạt: ' + error.message);
        }
    }
}

module.exports = InventoryDAO;