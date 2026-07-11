/*
  Bổ sung cột cho Nhập kho (nhà cung cấp) và Xuất kho (khách hàng, địa chỉ)
  Chạy trên SmartWarehouseDB — an toàn chạy nhiều lần (IF NOT EXISTS).
*/
USE SmartWarehouseDB;
GO

/* Nhà cung cấp trên phiếu nhập kho */
IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_NAME = 'Invoices' AND COLUMN_NAME = 'supplier_id'
)
BEGIN
    ALTER TABLE dbo.Invoices ADD supplier_id INT NULL;
    PRINT N'[OK] Đã thêm cột Invoices.supplier_id';
END
ELSE
    PRINT N'[SKIP] Cột Invoices.supplier_id đã tồn tại';
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_Invoices_Suppliers')
BEGIN
    -- Bỏ qua FK nếu bảng Suppliers dùng tên cột khác SupplierID
    IF EXISTS (
        SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_NAME = 'Suppliers' AND COLUMN_NAME = 'SupplierID'
    )
    BEGIN
        ALTER TABLE dbo.Invoices
            ADD CONSTRAINT FK_Invoices_Suppliers
            FOREIGN KEY (supplier_id) REFERENCES dbo.Suppliers(SupplierID);
        PRINT N'[OK] Đã tạo FK_Invoices_Suppliers';
    END
    ELSE IF EXISTS (
        SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_NAME = 'Suppliers' AND COLUMN_NAME = 'id'
    )
    BEGIN
        ALTER TABLE dbo.Invoices
            ADD CONSTRAINT FK_Invoices_Suppliers
            FOREIGN KEY (supplier_id) REFERENCES dbo.Suppliers(id);
        PRINT N'[OK] Đã tạo FK_Invoices_Suppliers (id)';
    END
END
GO

/* Khách hàng & địa chỉ giao trên yêu cầu xuất kho */
IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_NAME = 'OutboundRequests' AND COLUMN_NAME = 'customer_id'
)
BEGIN
    ALTER TABLE dbo.OutboundRequests ADD customer_id INT NULL;
    PRINT N'[OK] Đã thêm cột OutboundRequests.customer_id';
END
GO

IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_NAME = 'OutboundRequests' AND COLUMN_NAME = 'delivery_address'
)
BEGIN
    ALTER TABLE dbo.OutboundRequests ADD delivery_address NVARCHAR(500) NULL;
    PRINT N'[OK] Đã thêm cột OutboundRequests.delivery_address';
END
GO

IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_OutboundRequests_Customers')
BEGIN
    ALTER TABLE dbo.OutboundRequests
        ADD CONSTRAINT FK_OutboundRequests_Customers
        FOREIGN KEY (customer_id) REFERENCES dbo.Customers(id);
    PRINT N'[OK] Đã tạo FK_OutboundRequests_Customers';
END
GO

PRINT N'Hoàn tất migration inbound/outbound fields.';
GO
