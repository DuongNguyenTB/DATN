/**
 * Chạy migration bổ sung cột thanh toán & vận chuyển trên bảng Orders.
 * Usage: node scripts/runPaymentShippingMigration.js
 */
const { sql, connectDB } = require('../src/config/dbConfig');

const STATEMENTS = [
    `IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Orders' AND COLUMN_NAME='payment_method')
        ALTER TABLE dbo.Orders ADD payment_method VARCHAR(20) NULL;`,
    `IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Orders' AND COLUMN_NAME='payment_status')
        ALTER TABLE dbo.Orders ADD payment_status VARCHAR(20) NOT NULL CONSTRAINT DF_Orders_payment_status DEFAULT ('UNPAID');`,
    `IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Orders' AND COLUMN_NAME='subtotal')
        ALTER TABLE dbo.Orders ADD subtotal DECIMAL(18,2) NULL;`,
    `IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Orders' AND COLUMN_NAME='shipping_fee')
        ALTER TABLE dbo.Orders ADD shipping_fee DECIMAL(18,2) NULL;`,
    `IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Orders' AND COLUMN_NAME='total_amount')
        ALTER TABLE dbo.Orders ADD total_amount DECIMAL(18,2) NULL;`,
    `IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Orders' AND COLUMN_NAME='shipping_method')
        ALTER TABLE dbo.Orders ADD shipping_method VARCHAR(20) NULL;`,
    `IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Orders' AND COLUMN_NAME='shipping_status')
        ALTER TABLE dbo.Orders ADD shipping_status VARCHAR(20) NOT NULL CONSTRAINT DF_Orders_shipping_status DEFAULT ('PENDING');`,
    `IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Orders' AND COLUMN_NAME='delivery_address')
        ALTER TABLE dbo.Orders ADD delivery_address NVARCHAR(500) NULL;`,
    `IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Orders' AND COLUMN_NAME='tracking_code')
        ALTER TABLE dbo.Orders ADD tracking_code NVARCHAR(100) NULL;`,
    `IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Orders' AND COLUMN_NAME='payment_note')
        ALTER TABLE dbo.Orders ADD payment_note NVARCHAR(500) NULL;`,
    `IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Orders' AND COLUMN_NAME='return_reason')
        ALTER TABLE dbo.Orders ADD return_reason NVARCHAR(500) NULL;`,
    `IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Orders' AND COLUMN_NAME='returned_at')
        ALTER TABLE dbo.Orders ADD returned_at DATETIME2 NULL;`,
];

async function main() {
    const pool = await connectDB();
    if (!pool) {
        console.error('Không kết nối được SQL Server. Kiểm tra file .env');
        process.exit(1);
    }

    console.log('Đang chạy migration thanh toán & vận chuyển...');
    for (const stmt of STATEMENTS) {
        await pool.request().query(stmt);
    }

    const check = await pool.request().query(`
        SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_NAME = 'Orders'
          AND COLUMN_NAME IN (
            'payment_method','payment_status','payment_note',
            'subtotal','shipping_fee','total_amount',
            'shipping_method','shipping_status','delivery_address','tracking_code'
          )
        ORDER BY COLUMN_NAME
    `);

    console.log('Các cột đã có trên Orders:');
    check.recordset.forEach((r) => console.log('  ✓', r.COLUMN_NAME));
    console.log('\nMigration hoàn tất! Khởi động lại backend và thử lại.');
    await sql.close();
}

main().catch((err) => {
    console.error('Migration thất bại:', err.message);
    process.exit(1);
});
