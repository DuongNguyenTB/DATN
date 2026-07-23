/*
  Thêm cột is_active cho bảng Users (khóa / mở khóa tài khoản).
  Chạy trên SQL Server trước khi dùng chức năng Quản lý Tài khoản.
*/
USE SmartWarehouseDB;  -- Đổi tên DB nếu khác
GO

IF NOT EXISTS (
    SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
    WHERE TABLE_NAME = 'Users' AND COLUMN_NAME = 'is_active'
)
BEGIN
    ALTER TABLE dbo.Users ADD is_active BIT NOT NULL
        CONSTRAINT DF_Users_is_active DEFAULT (1);
    PRINT N'[OK] Đã thêm cột Users.is_active (mặc định = 1)';
END
ELSE
    PRINT N'[SKIP] Cột Users.is_active đã tồn tại';
GO
