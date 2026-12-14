SET XACT_ABORT ON;
BEGIN TRANSACTION;

IF EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE object_id = OBJECT_ID(N'dbo.AspNetUsers')
      AND name = N'IX_AspNetUsers_soDienThoai'
)
    DROP INDEX [IX_AspNetUsers_soDienThoai] ON [dbo].[AspNetUsers];

CREATE UNIQUE INDEX [IX_AspNetUsers_soDienThoai]
    ON [dbo].[AspNetUsers] ([soDienThoai])
    WHERE [soDienThoai] <> N'';

IF OBJECT_ID(N'dbo.__EFMigrationsHistory') IS NOT NULL
   AND NOT EXISTS (
       SELECT 1 FROM dbo.__EFMigrationsHistory
       WHERE MigrationId = N'20261214120000_FilterEmptyPhoneNumberIndex'
   )
    INSERT INTO dbo.__EFMigrationsHistory (MigrationId, ProductVersion)
    VALUES (N'20261214120000_FilterEmptyPhoneNumberIndex', N'10.0.12');

COMMIT TRANSACTION;
