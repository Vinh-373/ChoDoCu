IF OBJECT_ID(N'dbo.cauHinhHeThong', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.cauHinhHeThong (
        idCauHinh int IDENTITY(1,1) NOT NULL CONSTRAINT PK_cauHinhHeThong PRIMARY KEY,
        khoa nvarchar(100) NOT NULL,
        giaTri nvarchar(500) NOT NULL
    );
END;

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE object_id = OBJECT_ID(N'dbo.cauHinhHeThong')
      AND name = N'IX_cauHinhHeThong_khoa'
)
    CREATE UNIQUE INDEX IX_cauHinhHeThong_khoa ON dbo.cauHinhHeThong (khoa);

IF NOT EXISTS (SELECT 1 FROM dbo.cauHinhHeThong WHERE khoa = N'ThoiGianDayTinGio')
    INSERT INTO dbo.cauHinhHeThong (khoa, giaTri) VALUES (N'ThoiGianDayTinGio', N'72');
