/*
  Thêm cột is_active cho Customers và Suppliers (ẩn / hiện thay vì xóa cứng).
  Chạy bằng: node scripts/run_customer_supplier_is_active.js
*/
USE SmartWarehouseDB;
GO

IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_NAME = 'Customers' AND COLUMN_NAME = 'is_active'
)
BEGIN
    ALTER TABLE dbo.Customers ADD is_active BIT NOT NULL
        CONSTRAINT DF_Customers_is_active DEFAULT (1);
END
GO

IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_NAME = 'Suppliers' AND COLUMN_NAME = 'is_active'
)
BEGIN
    ALTER TABLE dbo.Suppliers ADD is_active BIT NOT NULL
        CONSTRAINT DF_Suppliers_is_active DEFAULT (1);
END
GO
