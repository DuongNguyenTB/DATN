-- Bảng Khách hàng
IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME = 'Customers')
BEGIN
    CREATE TABLE Customers (
        id INT IDENTITY(1,1) PRIMARY KEY,
        name NVARCHAR(255) NOT NULL,
        contact_name NVARCHAR(255) NULL,
        phone NVARCHAR(50) NULL,
        email NVARCHAR(255) NULL,
        address NVARCHAR(500) NULL,
        created_at DATETIME2 NOT NULL DEFAULT GETDATE()
    );
    PRINT 'Created Customers table';
END
ELSE
BEGIN
    PRINT 'Customers table already exists';
END

-- Liên kết đơn hàng với khách hàng
IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_NAME = 'Orders' AND COLUMN_NAME = 'customer_id'
)
BEGIN
    ALTER TABLE Orders ADD customer_id INT NULL;
    PRINT 'Added customer_id column to Orders';
END
ELSE
BEGIN
    PRINT 'customer_id column already exists';
END
