const { sql, connectDB } = require('../config/dbConfig');

class CustomerDAO {
    static async getAll({ activeOnly = false } = {}) {
        const pool = await connectDB();
        const where = activeOnly ? 'WHERE ISNULL(is_active, 1) = 1' : '';
        const result = await pool.request().query(`
            SELECT
                id AS CustomerID,
                name AS CustomerName,
                contact_name AS ContactPerson,
                phone AS Phone,
                email AS Email,
                address AS Address,
                created_at AS CreatedAt,
                ISNULL(is_active, 1) AS is_active
            FROM Customers
            ${where}
            ORDER BY name ASC
        `);
        return result.recordset;
    }

    static async findById(id) {
        const pool = await connectDB();
        const result = await pool.request()
            .input('Id', sql.Int, id)
            .query(`
                SELECT id AS CustomerID, name AS CustomerName,
                       ISNULL(is_active, 1) AS is_active
                FROM Customers WHERE id = @Id
            `);
        return result.recordset[0] || null;
    }

    static async create(data) {
        const pool = await connectDB();
        await pool.request()
            .input('Name', sql.NVarChar, data.CustomerName)
            .input('ContactName', sql.NVarChar, data.ContactPerson || null)
            .input('Phone', sql.VarChar, data.Phone || null)
            .input('Email', sql.VarChar, data.Email || null)
            .input('Address', sql.NVarChar, data.Address || null)
            .query(`
                INSERT INTO Customers (name, contact_name, phone, email, address, is_active)
                VALUES (@Name, @ContactName, @Phone, @Email, @Address, 1)
            `);
    }

    static async setActive(id, isActive) {
        const pool = await connectDB();
        const result = await pool.request()
            .input('Id', sql.Int, id)
            .input('IsActive', sql.Bit, isActive ? 1 : 0)
            .query(`
                UPDATE Customers SET is_active = @IsActive
                WHERE id = @Id;
                SELECT @@ROWCOUNT AS affected;
            `);
        return result.recordset[0]?.affected > 0;
    }
}

module.exports = CustomerDAO;
