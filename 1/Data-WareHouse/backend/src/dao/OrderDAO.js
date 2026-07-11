const { sql, connectDB } = require('../config/dbConfig');

class OrderDAO {
    static async listAll() {
        const pool = await connectDB();
        const result = await pool.query(`
            SELECT o.id, o.order_code, o.type, o.status, o.created_at, o.customer_id,
                   o.payment_method, o.payment_status, o.subtotal, o.shipping_fee,
                   o.total_amount, o.shipping_method, o.shipping_status,
                   o.delivery_address, o.tracking_code, o.payment_note,
                   o.return_reason, o.returned_at,
                   c.name AS customer_name
            FROM Orders o
            LEFT JOIN Customers c ON c.id = o.customer_id
            ORDER BY o.created_at DESC
        `);
        return result.recordset;
    }

    static async findById(id) {
        const pool = await connectDB();
        const result = await pool.request()
            .input('Id', sql.Int, id)
            .query(`
                SELECT o.id, o.order_code, o.type, o.status, o.created_at, o.customer_id,
                       o.payment_method, o.payment_status, o.subtotal, o.shipping_fee,
                       o.total_amount, o.shipping_method, o.shipping_status,
                       o.delivery_address, o.tracking_code, o.payment_note,
                   o.return_reason, o.returned_at,
                       c.name AS customer_name
                FROM Orders o
                LEFT JOIN Customers c ON c.id = o.customer_id
                WHERE o.id = @Id
            `);
        return result.recordset[0] || null;
    }

    static async getOrderLines(orderId) {
        const pool = await connectDB();
        const result = await pool.request()
            .input('OrderId', sql.Int, orderId)
            .query(`
                SELECT ol.id, ol.order_id, ol.product_id, ol.quantity, p.sku, p.name 
                FROM OrderLines ol
                JOIN Products p ON p.id = ol.product_id
                WHERE ol.order_id = @OrderId
            `);
        return result.recordset;
    }

    static async create(orderCode, type, status, lines, customerId = null, fulfillment = {}) {
        const pool = await connectDB();
        const transaction = new sql.Transaction(pool);
        try {
            await transaction.begin();
            
            const req = new sql.Request(transaction);
            req.input('Code', sql.VarChar, orderCode);
            req.input('Type', sql.VarChar, type);
            req.input('Status', sql.VarChar, status);
            req.input('CustomerId', sql.Int, customerId || null);
            req.input('PaymentMethod', sql.VarChar, fulfillment.paymentMethod || null);
            req.input('PaymentStatus', sql.VarChar, fulfillment.paymentStatus || 'UNPAID');
            req.input('Subtotal', sql.Decimal(18, 2), fulfillment.subtotal ?? null);
            req.input('ShippingFee', sql.Decimal(18, 2), fulfillment.shippingFee ?? null);
            req.input('TotalAmount', sql.Decimal(18, 2), fulfillment.totalAmount ?? null);
            req.input('ShippingMethod', sql.VarChar, fulfillment.shippingMethod || null);
            req.input('ShippingStatus', sql.VarChar, fulfillment.shippingStatus || 'PENDING');
            req.input('DeliveryAddress', sql.NVarChar, fulfillment.deliveryAddress || null);
            req.input('TrackingCode', sql.NVarChar, fulfillment.trackingCode || null);
            req.input('PaymentNote', sql.NVarChar, fulfillment.paymentNote || null);

            const orderResult = await req.query(`
                    INSERT INTO Orders (
                        order_code, type, status, customer_id, created_at,
                        payment_method, payment_status, subtotal, shipping_fee, total_amount,
                        shipping_method, shipping_status, delivery_address, tracking_code, payment_note
                    ) 
                    OUTPUT INSERTED.id 
                    VALUES (
                        @Code, @Type, @Status, @CustomerId, GETDATE(),
                        @PaymentMethod, @PaymentStatus, @Subtotal, @ShippingFee, @TotalAmount,
                        @ShippingMethod, @ShippingStatus, @DeliveryAddress, @TrackingCode, @PaymentNote
                    )
                `);
            const orderId = orderResult.recordset[0].id;

            for (const line of lines) {
                const lineReq = new sql.Request(transaction);
                await lineReq
                    .input('OrderId', sql.Int, orderId)
                    .input('ProductId', sql.Int, line.productId)
                    .input('Qty', sql.Int, line.quantity)
                    .query(`
                        INSERT INTO OrderLines (order_id, product_id, quantity) 
                        VALUES (@OrderId, @ProductId, @Qty)
                    `);
            }
            await transaction.commit();
            return orderId;
        } catch (error) {
            await transaction.rollback();
            throw error;
        }
    }

    static async updateStatus(id, status) {
        const pool = await connectDB();
        const result = await pool.request()
            .input('Id', sql.Int, id)
            .input('Status', sql.VarChar, status)
            .query(`
                UPDATE Orders 
                SET status = @Status 
                WHERE id = @Id
            `);
        return result.rowsAffected[0] > 0;
    }

    static async updateFulfillment(id, fields) {
        const pool = await connectDB();
        const sets = [];
        const request = pool.request().input('Id', sql.Int, id);

        if (fields.paymentStatus != null) {
            request.input('PaymentStatus', sql.VarChar, fields.paymentStatus);
            sets.push('payment_status = @PaymentStatus');
        }
        if (fields.shippingStatus != null) {
            request.input('ShippingStatus', sql.VarChar, fields.shippingStatus);
            sets.push('shipping_status = @ShippingStatus');
        }
        if (fields.trackingCode !== undefined) {
            request.input('TrackingCode', sql.NVarChar, fields.trackingCode || null);
            sets.push('tracking_code = @TrackingCode');
        }
        if (fields.paymentNote !== undefined) {
            request.input('PaymentNote', sql.NVarChar, fields.paymentNote || null);
            sets.push('payment_note = @PaymentNote');
        }
        if (fields.deliveryAddress !== undefined) {
            request.input('DeliveryAddress', sql.NVarChar, fields.deliveryAddress || null);
            sets.push('delivery_address = @DeliveryAddress');
        }
        if (fields.returnReason !== undefined) {
            request.input('ReturnReason', sql.NVarChar, fields.returnReason || null);
            sets.push('return_reason = @ReturnReason');
        }
        if (fields.returnedAt !== undefined) {
            request.input('ReturnedAt', sql.DateTime2, fields.returnedAt || null);
            sets.push('returned_at = @ReturnedAt');
        }

        if (sets.length === 0) return false;

        const result = await request.query(`
            UPDATE Orders SET ${sets.join(', ')} WHERE id = @Id
        `);
        return result.rowsAffected[0] > 0;
    }
}

module.exports = OrderDAO;