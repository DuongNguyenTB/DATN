const { sql, connectDB } = require('../config/dbConfig');

class InvoiceDAO {
    static async listByType(type, filters = {}) {
        const pool = await connectDB();
        const request = pool.request()
            .input('Type', sql.VarChar, type);

        const conditions = ['i.type = @Type'];
        const search = String(filters.search || '').trim();
        const fromDate = filters.fromDate || null;
        const toDate = filters.toDate || null;

        if (search) {
            request.input('Search', sql.NVarChar, `%${search}%`);
            conditions.push('i.invoice_code LIKE @Search');
        }
        if (fromDate) {
            request.input('FromDate', sql.Date, fromDate);
            conditions.push('CAST(i.created_at AS DATE) >= @FromDate');
        }
        if (toDate) {
            request.input('ToDate', sql.Date, toDate);
            conditions.push('CAST(i.created_at AS DATE) <= @ToDate');
        }

        const result = await request.query(`
                SELECT
                    i.id,
                    i.invoice_code,
                    i.type,
                    i.status,
                    i.created_at,
                    i.user_id,
                    u.full_name AS created_by,
                    ISNULL(agg.total_qty, 0) AS total_qty,
                    ISNULL(agg.line_count, 0) AS line_count
                FROM Invoices i
                LEFT JOIN Users u ON u.id = i.user_id
                LEFT JOIN (
                    SELECT invoice_id,
                           SUM(quantity) AS total_qty,
                           COUNT(*) AS line_count
                    FROM InvoiceDetails
                    GROUP BY invoice_id
                ) agg ON agg.invoice_id = i.id
                WHERE ${conditions.join(' AND ')}
                ORDER BY i.created_at DESC
            `);
        return result.recordset;
    }

    static async findById(id) {
        const pool = await connectDB();
        const headerRes = await pool.request()
            .input('Id', sql.Int, id)
            .query(`
                SELECT
                    i.id,
                    i.invoice_code,
                    i.type,
                    i.status,
                    i.created_at,
                    i.user_id,
                    u.full_name AS created_by,
                    u.username AS created_username
                FROM Invoices i
                LEFT JOIN Users u ON u.id = i.user_id
                WHERE i.id = @Id
            `);

        if (!headerRes.recordset.length) return null;

        const linesRes = await pool.request()
            .input('InvoiceId', sql.Int, id)
            .query(`
                SELECT
                    d.id,
                    d.bin_code,
                    d.quantity,
                    d.batch_no,
                    d.expiry_date,
                    p.sku,
                    p.name AS product_name,
                    p.unit
                FROM InvoiceDetails d
                JOIN Products p ON p.id = d.product_id
                WHERE d.invoice_id = @InvoiceId
                ORDER BY d.id ASC
            `);

        return {
            invoice: headerRes.recordset[0],
            lines: linesRes.recordset,
        };
    }

    static async createOutboundInvoice(transaction, { userId, sku, binCode, quantity }) {
        const req = new sql.Request(transaction);

        const productRes = await req
            .input('SKU', sql.VarChar, sku)
            .query('SELECT id FROM Products WHERE sku = @SKU');

        if (!productRes.recordset.length) {
            throw new Error('Sản phẩm không tồn tại');
        }
        const productId = productRes.recordset[0].id;

        const invoiceRes = await req
            .input('UserId', sql.Int, userId)
            .query(`
                INSERT INTO Invoices (invoice_code, type, user_id, created_at)
                OUTPUT INSERTED.id, INSERTED.invoice_code
                VALUES (
                    CONCAT('OUT-', REPLACE(STR(CAST(RAND()*1000000 AS INT), 6), ' ', '0')),
                    'OUT',
                    @UserId,
                    GETDATE()
                )
            `);

        const invoiceId = invoiceRes.recordset[0].id;
        const invoiceCode = invoiceRes.recordset[0].invoice_code;

        await req
            .input('InvoiceId', sql.Int, invoiceId)
            .input('ProductId', sql.Int, productId)
            .input('BinCode', sql.VarChar, binCode)
            .input('Quantity', sql.Int, quantity)
            .query(`
                INSERT INTO InvoiceDetails (invoice_id, product_id, bin_code, quantity, batch_no, expiry_date)
                VALUES (@InvoiceId, @ProductId, @BinCode, @Quantity, 'N/A', NULL)
            `);

        return { invoiceId, invoiceCode };
    }
}

module.exports = InvoiceDAO;
