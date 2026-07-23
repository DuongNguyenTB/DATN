const { sql, connectDB } = require('../config/dbConfig');

const DEFAULT_PASSWORD = 'hashed_pw_123';

class UserDAO {
    static getDefaultPassword() {
        return DEFAULT_PASSWORD;
    }

    static async getAll() {
        const pool = await connectDB();
        const result = await pool.request().query(`
            SELECT
                id,
                username,
                full_name,
                role,
                ISNULL(is_active, 1) AS is_active
            FROM Users
            ORDER BY id ASC
        `);
        return result.recordset;
    }

    static async findById(id) {
        const pool = await connectDB();
        const result = await pool.request()
            .input('Id', sql.Int, id)
            .query(`
                SELECT id, username, full_name, role, ISNULL(is_active, 1) AS is_active
                FROM Users WHERE id = @Id
            `);
        return result.recordset[0] || null;
    }

    static async findByUsername(username) {
        const pool = await connectDB();
        const result = await pool.request()
            .input('Username', sql.VarChar, username)
            .query(`
                SELECT id, username, full_name, role, password_hash,
                       ISNULL(is_active, 1) AS is_active
                FROM Users WHERE username = @Username
            `);
        return result.recordset[0] || null;
    }

    static async create({ username, fullName, role, passwordHash }) {
        const pool = await connectDB();
        const result = await pool.request()
            .input('Username', sql.VarChar, username)
            .input('FullName', sql.NVarChar, fullName)
            .input('Role', sql.VarChar, role)
            .input('PasswordHash', sql.VarChar, passwordHash)
            .query(`
                INSERT INTO Users (username, full_name, role, password_hash, is_active)
                OUTPUT INSERTED.id, INSERTED.username, INSERTED.full_name, INSERTED.role, INSERTED.is_active
                VALUES (@Username, @FullName, @Role, @PasswordHash, 1)
            `);
        return result.recordset[0];
    }

    static async setActive(id, isActive) {
        const pool = await connectDB();
        const result = await pool.request()
            .input('Id', sql.Int, id)
            .input('IsActive', sql.Bit, isActive ? 1 : 0)
            .query(`
                UPDATE Users SET is_active = @IsActive
                WHERE id = @Id;
                SELECT @@ROWCOUNT AS affected;
            `);
        return result.recordset[0]?.affected > 0;
    }

    static async resetPassword(id, passwordHash) {
        const pool = await connectDB();
        const result = await pool.request()
            .input('Id', sql.Int, id)
            .input('PasswordHash', sql.VarChar, passwordHash)
            .query(`
                UPDATE Users SET password_hash = @PasswordHash
                WHERE id = @Id;
                SELECT @@ROWCOUNT AS affected;
            `);
        return result.recordset[0]?.affected > 0;
    }

    static async updatePassword(id, passwordHash) {
        return this.resetPassword(id, passwordHash);
    }
}

module.exports = UserDAO;
