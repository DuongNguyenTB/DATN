/**
 * Bổ sung cột customer_id, delivery_address cho OutboundRequests
 * và supplier_id cho Invoices (xuất/nhập kho).
 * Usage: node scripts/runInboundOutboundMigration.js
 */
const { sql, connectDB } = require('../src/config/dbConfig');

const STATEMENTS = [
    `IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Invoices' AND COLUMN_NAME='supplier_id')
        ALTER TABLE dbo.Invoices ADD supplier_id INT NULL;`,
    `IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='OutboundRequests' AND COLUMN_NAME='customer_id')
        ALTER TABLE dbo.OutboundRequests ADD customer_id INT NULL;`,
    `IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='OutboundRequests' AND COLUMN_NAME='delivery_address')
        ALTER TABLE dbo.OutboundRequests ADD delivery_address NVARCHAR(500) NULL;`,
];

async function main() {
    const pool = await connectDB();
    if (!pool) {
        console.error('Không kết nối được SQL Server. Kiểm tra file .env');
        process.exit(1);
    }

    console.log('Đang chạy migration inbound/outbound fields...');
    for (const stmt of STATEMENTS) {
        await pool.request().query(stmt);
    }

    const fkCheck = await pool.request().query(`
        SELECT 1 AS ok FROM sys.foreign_keys WHERE name = 'FK_OutboundRequests_Customers'
    `);
    if (!fkCheck.recordset.length) {
        const colCheck = await pool.request().query(`
            SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
            WHERE TABLE_NAME = 'Customers' AND COLUMN_NAME IN ('id', 'CustomerID')
        `);
        const cols = colCheck.recordset.map((r) => r.COLUMN_NAME);
        if (cols.includes('id')) {
            try {
                await pool.request().query(`
                    ALTER TABLE dbo.OutboundRequests
                        ADD CONSTRAINT FK_OutboundRequests_Customers
                        FOREIGN KEY (customer_id) REFERENCES dbo.Customers(id);
                `);
                console.log('  ✓ FK_OutboundRequests_Customers');
            } catch (e) {
                console.warn('  (bỏ qua FK OutboundRequests → Customers:', e.message, ')');
            }
        }
    }

    const check = await pool.request().query(`
        SELECT TABLE_NAME, COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
        WHERE (TABLE_NAME = 'OutboundRequests' AND COLUMN_NAME IN ('customer_id', 'delivery_address'))
           OR (TABLE_NAME = 'Invoices' AND COLUMN_NAME = 'supplier_id')
        ORDER BY TABLE_NAME, COLUMN_NAME
    `);

    console.log('Các cột đã có:');
    check.recordset.forEach((r) => console.log(`  ✓ ${r.TABLE_NAME}.${r.COLUMN_NAME}`));
    console.log('\nMigration hoàn tất! Khởi động lại backend và thử lại trang Xuất kho.');
    await sql.close();
}

main().catch((err) => {
    console.error('Migration thất bại:', err.message);
    process.exit(1);
});
