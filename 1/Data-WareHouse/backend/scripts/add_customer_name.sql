-- Thêm cột tên khách hàng cho đơn hàng (phục vụ biểu đồ khách hàng mua nhiều nhất)
IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_NAME = 'Orders' AND COLUMN_NAME = 'customer_name'
)
BEGIN
    ALTER TABLE Orders ADD customer_name NVARCHAR(255) NULL;
    PRINT 'Added customer_name column to Orders';
END
ELSE
BEGIN
    PRINT 'customer_name column already exists';
END
