/*
  Gỡ role ADMIN — chuyển toàn quyền sang MANAGER.
  Chạy trên SQL Server sau khi cập nhật code.
*/
USE SmartWarehouseDB;  -- Đổi tên DB nếu khác
GO

UPDATE dbo.Users
SET role = 'MANAGER'
WHERE UPPER(LTRIM(RTRIM(role))) = 'ADMIN';
GO

PRINT N'[OK] Đã chuyển user ADMIN → MANAGER';
GO
