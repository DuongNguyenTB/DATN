/*
================================================================================
  SCRIPT BỔ SUNG DATABASE CHO 3 CHỨC NĂNG MỚI
  Smart Warehouse - Chạy trên SQL Server (SSMS hoặc sqlcmd)

  TÓM TẮT:
  ┌─────────────────────────────────────┬──────────────────────────────────┐
  │ Chức năng                           │ Cần thêm DB?                     │
  ├─────────────────────────────────────┼──────────────────────────────────┤
  │ 1. Nhập kho hàng loạt từ Excel      │ KHÔNG — dùng bảng có sẵn         │
  │ 2. Biểu đồ Dashboard (6 biểu đồ)    │ KHÔNG bảng mới — dùng bảng có sẵn│
  │ 3. Quản lý Khách hàng               │ CÓ — bảng Customers + cột Orders │
  └─────────────────────────────────────┴──────────────────────────────────┘

  Bảng đã có sẵn (theo hình) — KHÔNG cần tạo thêm:
    Products, Categories, Inventories, StockLogs, Invoices, InvoiceDetails,
    Orders, OrderLines, Suppliers, Users, ...

  Chức năng Excel nhập kho dùng:
    Products → Invoices → InvoiceDetails → Inventories → StockLogs

  Biểu đồ Dashboard dùng:
    Categories, Products, Inventories, StockLogs, Orders, OrderLines, Customers

  Script này an toàn chạy nhiều lần (IF NOT EXISTS).
================================================================================
*/

USE SmartWarehouseDB;  -- Đổi tên DB nếu khác
GO

/* ============================================================================
   PHẦN 1: BẢNG CUSTOMERS (Quản lý khách hàng)
   - Nếu bạn đã có bảng Customers trong SSMS → script sẽ bỏ qua CREATE
   - Nếu bảng có nhưng thiếu cột → script tự thêm cột thiếu
   ============================================================================ */

IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.TABLES
    WHERE TABLE_NAME = 'Customers' AND TABLE_SCHEMA = 'dbo'
)
BEGIN
    CREATE TABLE dbo.Customers (
        id           INT IDENTITY(1,1) NOT NULL,
        name         NVARCHAR(255)     NOT NULL,
        contact_name NVARCHAR(255)     NULL,
        phone        NVARCHAR(50)      NULL,
        email        NVARCHAR(255)     NULL,
        address      NVARCHAR(500)     NULL,
        created_at   DATETIME2         NOT NULL CONSTRAINT DF_Customers_created_at DEFAULT (GETDATE()),
        CONSTRAINT PK_Customers PRIMARY KEY CLUSTERED (id)
    );
    PRINT N'[OK] Đã tạo bảng dbo.Customers';
END
ELSE
    PRINT N'[SKIP] Bảng dbo.Customers đã tồn tại';
GO

-- Bổ sung cột nếu bảng Customers cũ thiếu cột
IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Customers' AND COLUMN_NAME='name')
    ALTER TABLE dbo.Customers ADD name NVARCHAR(255) NULL;
IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Customers' AND COLUMN_NAME='contact_name')
    ALTER TABLE dbo.Customers ADD contact_name NVARCHAR(255) NULL;
IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Customers' AND COLUMN_NAME='phone')
    ALTER TABLE dbo.Customers ADD phone NVARCHAR(50) NULL;
IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Customers' AND COLUMN_NAME='email')
    ALTER TABLE dbo.Customers ADD email NVARCHAR(255) NULL;
IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Customers' AND COLUMN_NAME='address')
    ALTER TABLE dbo.Customers ADD address NVARCHAR(500) NULL;
IF NOT EXISTS (SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME='Customers' AND COLUMN_NAME='created_at')
    ALTER TABLE dbo.Customers ADD created_at DATETIME2 NOT NULL CONSTRAINT DF_Customers_created_at2 DEFAULT (GETDATE());
GO

/* ============================================================================
   PHẦN 2: CỘT LIÊN KẾT TRÊN BẢNG ORDERS
   - customer_id  : FK → Customers (chọn KH khi tạo đơn SALE)
   - customer_name: dự phòng (nếu nhập tên tay, không qua bảng Customers)
   ============================================================================ */

IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_NAME = 'Orders' AND COLUMN_NAME = 'customer_id'
)
BEGIN
    ALTER TABLE dbo.Orders ADD customer_id INT NULL;
    PRINT N'[OK] Đã thêm cột Orders.customer_id';
END
ELSE
    PRINT N'[SKIP] Cột Orders.customer_id đã tồn tại';
GO

IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_NAME = 'Orders' AND COLUMN_NAME = 'customer_name'
)
BEGIN
    ALTER TABLE dbo.Orders ADD customer_name NVARCHAR(255) NULL;
    PRINT N'[OK] Đã thêm cột Orders.customer_name';
END
ELSE
    PRINT N'[SKIP] Cột Orders.customer_name đã tồn tại';
GO

/* Ràng buộc FK (tùy chọn — bật nếu muốn đảm bảo toàn vẹn dữ liệu) */
IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys WHERE name = 'FK_Orders_Customers'
)
BEGIN
    ALTER TABLE dbo.Orders
        ADD CONSTRAINT FK_Orders_Customers
        FOREIGN KEY (customer_id) REFERENCES dbo.Customers(id);
    PRINT N'[OK] Đã tạo FK_Orders_Customers';
END
ELSE
    PRINT N'[SKIP] FK_Orders_Customers đã tồn tại';
GO

/* Index hỗ trợ biểu đồ "Khách hàng mua nhiều nhất" */
IF NOT EXISTS (
    SELECT 1 FROM sys.indexes WHERE name = 'IX_Orders_customer_id' AND object_id = OBJECT_ID('dbo.Orders')
)
BEGIN
    CREATE NONCLUSTERED INDEX IX_Orders_customer_id
        ON dbo.Orders (customer_id)
        INCLUDE (order_code, type, status, created_at);
    PRINT N'[OK] Đã tạo index IX_Orders_customer_id';
END
GO

/* ============================================================================
   PHẦN 3: DỮ LIỆU MẪU (TÙY CHỌN — xóa nếu không cần)
   ============================================================================ */
IF NOT EXISTS (SELECT 1 FROM dbo.Customers)
BEGIN
    INSERT INTO dbo.Customers (name, contact_name, phone, email, address)
    VALUES
        (N'Công ty TNHH ABC',       N'Nguyễn Văn A', '0901234567', 'abc@email.com',  N'Hà Nội'),
        (N'Cửa hàng XYZ',           N'Trần Thị B',   '0912345678', 'xyz@email.com',  N'TP.HCM'),
        (N'Khách lẻ - Lê Văn C',    N'Lê Văn C',     '0923456789', 'lec@email.com',  N'Đà Nẵng');
    PRINT N'[OK] Đã thêm 3 khách hàng mẫu';
END
GO

/* ============================================================================
   KIỂM TRA KẾT QUẢ
   ============================================================================ */
PRINT N'';
PRINT N'========== KẾT QUẢ KIỂM TRA ==========';

SELECT 'Customers' AS [Bảng], COUNT(*) AS [Số dòng] FROM dbo.Customers;

SELECT
    COLUMN_NAME   AS [Cột Orders],
    DATA_TYPE     AS [Kiểu],
    IS_NULLABLE   AS [Nullable]
FROM INFORMATION_SCHEMA.COLUMNS
WHERE TABLE_NAME = 'Orders'
  AND COLUMN_NAME IN ('customer_id', 'customer_name')
ORDER BY COLUMN_NAME;

PRINT N'';
PRINT N'Hoàn tất! Không cần thêm bảng mới cho Excel nhập kho và Dashboard.';
GO
