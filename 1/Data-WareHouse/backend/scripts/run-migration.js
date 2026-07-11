const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const sql = require('mssql');

const cfg = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    server: process.env.DB_SERVER,
    port: parseInt(process.env.DB_PORT, 10) || 1433,
    options: { encrypt: false, trustServerCertificate: true },
};

(async () => {
    const pool = await sql.connect(cfg);
    const script = fs.readFileSync(path.join(__dirname, process.argv[2] || 'create_customers.sql'), 'utf8');
    await pool.request().batch(script);
    console.log('Migration OK');
    await pool.close();
})();
