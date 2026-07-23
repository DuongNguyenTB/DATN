require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const sql = require('mssql');

const cfg = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    server: process.env.DB_SERVER,
    port: parseInt(process.env.DB_PORT, 10) || 1433,
    options: { encrypt: false, trustServerCertificate: true },
};

async function addColumnIfMissing(pool, table, constraint) {
    const check = await pool.request().query(`
        SELECT 1 AS x FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_NAME = '${table}' AND COLUMN_NAME = 'is_active'
    `);
    if (check.recordset.length) {
        console.log(`[SKIP] ${table}.is_active da ton tai`);
        return;
    }
    await pool.request().query(`
        ALTER TABLE dbo.${table} ADD is_active BIT NOT NULL
            CONSTRAINT ${constraint} DEFAULT (1)
    `);
    console.log(`[OK] Da them ${table}.is_active`);
}

(async () => {
    const pool = await sql.connect(cfg);
    await addColumnIfMissing(pool, 'Customers', 'DF_Customers_is_active');
    await addColumnIfMissing(pool, 'Suppliers', 'DF_Suppliers_is_active');
    await pool.close();
    console.log('Migration OK');
})().catch((e) => {
    console.error(e.message);
    process.exit(1);
});
