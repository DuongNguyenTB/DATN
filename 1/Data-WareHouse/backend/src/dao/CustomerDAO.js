const { sql, connectDB } = require('../config/dbConfig');

class CustomerDAO {
    static async getAll() {
        const pool = await connectDB();
        const result = await pool.request().query(`
            SELECT
                id AS CustomerID,
                name AS CustomerName,
                contact_name AS ContactPerson,
                phone AS Phone,
                email AS Email,
                address AS Address,
                created_at AS CreatedAt
            FROM Customers
            ORDER BY name ASC
        `);
        return result.recordset;
    }

    static async findById(id) {
        const pool = await connectDB();
        const result = await pool.request()
            .input('Id', sql.Int, id)
            .query(`
                SELECT id AS CustomerID, name AS CustomerName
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
                INSERT INTO Customers (name, contact_name, phone, email, address)
                VALUES (@Name, @ContactName, @Phone, @Email, @Address)
            `);
    }
}

module.exports = CustomerDAO;
