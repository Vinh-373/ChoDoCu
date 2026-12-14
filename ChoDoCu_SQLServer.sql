/* ==========================================================
   ChoDoCu - SQL Server schema script
   Generated from EF Core migrations (ApplicationDbContext)
   Date: 2026-11-14
   ========================================================== */

IF DB_ID(N'ChoDoCu') IS NULL
    CREATE DATABASE [ChoDoCu];
GO

USE [ChoDoCu];
GO

IF OBJECT_ID(N'[__EFMigrationsHistory]') IS NULL
BEGIN
    CREATE TABLE [__EFMigrationsHistory] (
        [MigrationId] nvarchar(150) NOT NULL,
        [ProductVersion] nvarchar(32) NOT NULL,
        CONSTRAINT [PK___EFMigrationsHistory] PRIMARY KEY ([MigrationId])
    );
END;
GO

BEGIN TRANSACTION;
CREATE SEQUENCE [dbo].[maTinSequence] AS int START WITH 0 INCREMENT BY 1 MAXVALUE 99999 NO CYCLE;

CREATE TABLE [AspNetRoles] (
    [id] int NOT NULL IDENTITY,
    [name] nvarchar(256) NULL,
    [normalizedName] nvarchar(256) NULL,
    [concurrencyStamp] nvarchar(max) NULL,
    CONSTRAINT [PK_AspNetRoles] PRIMARY KEY ([id])
);

CREATE TABLE [banner] (
    [idBanner] int NOT NULL IDENTITY,
    [hinhAnh] nvarchar(500) NULL,
    [viTri] nvarchar(100) NULL,
    [trangThai] nvarchar(50) NOT NULL,
    [ngaySua] datetime2 NULL,
    CONSTRAINT [PK_banner] PRIMARY KEY ([idBanner])
);

CREATE TABLE [cauHinhHeThong] (
    [idCauHinh] int NOT NULL IDENTITY,
    [khoa] nvarchar(100) NOT NULL,
    [giaTri] nvarchar(500) NOT NULL,
    CONSTRAINT [PK_cauHinhHeThong] PRIMARY KEY ([idCauHinh])
);

CREATE TABLE [danhMuc] (
    [idDanhMuc] int NOT NULL IDENTITY,
    [idDanhMucCha] int NULL,
    [tenDanhMuc] nvarchar(255) NOT NULL,
    [anhDanhMuc] nvarchar(255) NULL,
    [trangThai] nvarchar(50) NOT NULL,
    [ngayTao] datetime2 NOT NULL,
    CONSTRAINT [PK_danhMuc] PRIMARY KEY ([idDanhMuc]),
    CONSTRAINT [FK_danhMuc_danhMuc_idDanhMucCha] FOREIGN KEY ([idDanhMucCha]) REFERENCES [danhMuc] ([idDanhMuc]) ON DELETE NO ACTION
);

CREATE TABLE [dichVu] (
    [idDichVu] int NOT NULL IDENTITY,
    [tenDichVu] nvarchar(255) NOT NULL,
    [gia] decimal(18,2) NOT NULL,
    [thoiGianDichVu] int NOT NULL,
    [luotDay] int NOT NULL,
    [luotDang] int NOT NULL,
    [ngayTao] datetime2 NOT NULL,
    [trangThai] nvarchar(50) NOT NULL,
    CONSTRAINT [PK_dichVu] PRIMARY KEY ([idDichVu])
);

CREATE TABLE [hang] (
    [idHang] int NOT NULL IDENTITY,
    [tenHang] nvarchar(255) NULL,
    [logo] nvarchar(500) NULL,
    [trangThai] nvarchar(50) NOT NULL,
    CONSTRAINT [PK_hang] PRIMARY KEY ([idHang])
);

CREATE TABLE [phuongThucThanhToan] (
    [idPhuongThucTT] int NOT NULL IDENTITY,
    [tenPhuongThuc] nvarchar(100) NOT NULL,
    [moTa] nvarchar(500) NULL,
    [trangThai] nvarchar(50) NOT NULL,
    [ngayTao] datetime2 NOT NULL,
    CONSTRAINT [PK_phuongThucThanhToan] PRIMARY KEY ([idPhuongThucTT])
);

CREATE TABLE [thanhPho] (
    [idThanhPho] int NOT NULL IDENTITY,
    [tenThanhPho] nvarchar(255) NOT NULL,
    CONSTRAINT [PK_thanhPho] PRIMARY KEY ([idThanhPho])
);

CREATE TABLE [AspNetRoleClaims] (
    [id] int NOT NULL IDENTITY,
    [roleId] int NOT NULL,
    [claimType] nvarchar(max) NULL,
    [claimValue] nvarchar(max) NULL,
    CONSTRAINT [PK_AspNetRoleClaims] PRIMARY KEY ([id]),
    CONSTRAINT [FK_AspNetRoleClaims_AspNetRoles_roleId] FOREIGN KEY ([roleId]) REFERENCES [AspNetRoles] ([id]) ON DELETE CASCADE
);

CREATE TABLE [thuocTinhSanPham] (
    [idThuocTinh] int NOT NULL IDENTITY,
    [idDanhMuc] int NULL,
    [idThuocTinhCha] int NULL,
    [tenThuocTinh] nvarchar(255) NOT NULL,
    [kieuDuLieu] nvarchar(20) NOT NULL DEFAULT N'Text',
    [danhSachGiaTriLuaChon] nvarchar(max) NOT NULL DEFAULT ('[]'),
    [batBuoc] bit NOT NULL DEFAULT CAST(0 AS bit),
    [thuTu] int NOT NULL DEFAULT 0,
    [trangThai] nvarchar(50) NOT NULL,
    [ngayTao] datetime2 NOT NULL,
    CONSTRAINT [PK_thuocTinhSanPham] PRIMARY KEY ([idThuocTinh]),
    CONSTRAINT [FK_thuocTinhSanPham_danhMuc_idDanhMuc] FOREIGN KEY ([idDanhMuc]) REFERENCES [danhMuc] ([idDanhMuc]) ON DELETE NO ACTION,
    CONSTRAINT [FK_thuocTinhSanPham_thuocTinhSanPham_idThuocTinhCha] FOREIGN KEY ([idThuocTinhCha]) REFERENCES [thuocTinhSanPham] ([idThuocTinh]) ON DELETE NO ACTION
);

CREATE TABLE [dongSanPham] (
    [idDongSanPham] int NOT NULL IDENTITY,
    [tenDongSanPham] nvarchar(255) NULL,
    [trangThai] nvarchar(50) NOT NULL,
    [idHang] int NOT NULL,
    [idDanhMuc] int NOT NULL,
    CONSTRAINT [PK_dongSanPham] PRIMARY KEY ([idDongSanPham]),
    CONSTRAINT [FK_dongSanPham_danhMuc_idDanhMuc] FOREIGN KEY ([idDanhMuc]) REFERENCES [danhMuc] ([idDanhMuc]) ON DELETE NO ACTION,
    CONSTRAINT [FK_dongSanPham_hang_idHang] FOREIGN KEY ([idHang]) REFERENCES [hang] ([idHang]) ON DELETE NO ACTION
);

CREATE TABLE [phuongXa] (
    [idPhuongXa] int NOT NULL IDENTITY,
    [idThanhPho] int NOT NULL,
    [tenPhuongXa] nvarchar(255) NOT NULL,
    CONSTRAINT [PK_phuongXa] PRIMARY KEY ([idPhuongXa]),
    CONSTRAINT [FK_phuongXa_thanhPho_idThanhPho] FOREIGN KEY ([idThanhPho]) REFERENCES [thanhPho] ([idThanhPho]) ON DELETE NO ACTION
);

CREATE TABLE [dongCuThe] (
    [idDongCuThe] int NOT NULL IDENTITY,
    [tenDongCuThe] nvarchar(255) NULL,
    [trangThai] nvarchar(50) NOT NULL,
    [idDongSanPham] int NOT NULL,
    CONSTRAINT [PK_dongCuThe] PRIMARY KEY ([idDongCuThe]),
    CONSTRAINT [FK_dongCuThe_dongSanPham_idDongSanPham] FOREIGN KEY ([idDongSanPham]) REFERENCES [dongSanPham] ([idDongSanPham]) ON DELETE NO ACTION
);

CREATE TABLE [AspNetUsers] (
    [idNguoiDung] int NOT NULL IDENTITY,
    [anhNguoiDung] nvarchar(255) NULL,
    [tenGianHang] nvarchar(max) NULL,
    [diaChiChiTiet] nvarchar(max) NULL,
    [gioiThieu] nvarchar(max) NULL,
    [idThanhPho] int NULL,
    [idPhuongXa] int NULL,
    [hoTen] nvarchar(255) NOT NULL,
    [soDienThoai] nvarchar(20) NOT NULL,
    [ngaySinh] datetime2 NOT NULL,
    [gioiTinh] nvarchar(20) NOT NULL,
    [luotDang] int NOT NULL,
    [luotDay] int NOT NULL,
    [ngayTao] datetime2 NOT NULL,
    [trangThai] nvarchar(50) NOT NULL,
    [userName] nvarchar(255) NULL,
    [normalizedUserName] nvarchar(256) NULL,
    [email] nvarchar(255) NOT NULL,
    [normalizedEmail] nvarchar(256) NULL,
    [emailConfirmed] bit NOT NULL,
    [passWord] nvarchar(255) NULL,
    [securityStamp] nvarchar(max) NULL,
    [concurrencyStamp] nvarchar(max) NULL,
    [phoneNumber] nvarchar(max) NULL,
    [phoneNumberConfirmed] bit NOT NULL,
    [twoFactorEnabled] bit NOT NULL,
    [lockoutEnd] datetimeoffset NULL,
    [lockoutEnabled] bit NOT NULL,
    [accessFailedCount] int NOT NULL,
    CONSTRAINT [PK_AspNetUsers] PRIMARY KEY ([idNguoiDung]),
    CONSTRAINT [FK_AspNetUsers_phuongXa_idPhuongXa] FOREIGN KEY ([idPhuongXa]) REFERENCES [phuongXa] ([idPhuongXa]) ON DELETE NO ACTION,
    CONSTRAINT [FK_AspNetUsers_thanhPho_idThanhPho] FOREIGN KEY ([idThanhPho]) REFERENCES [thanhPho] ([idThanhPho]) ON DELETE NO ACTION
);

CREATE TABLE [sanPham] (
    [idSanPham] int NOT NULL IDENTITY,
    [idDanhMuc] int NOT NULL,
    [idHang] int NULL,
    [idDongSanPham] int NULL,
    [idDongCuThe] int NULL,
    [tenSanPham] nvarchar(255) NOT NULL,
    [giaTien] decimal(18,2) NOT NULL,
    [moTa] nvarchar(max) NOT NULL,
    CONSTRAINT [PK_sanPham] PRIMARY KEY ([idSanPham]),
    CONSTRAINT [FK_sanPham_danhMuc_idDanhMuc] FOREIGN KEY ([idDanhMuc]) REFERENCES [danhMuc] ([idDanhMuc]) ON DELETE NO ACTION,
    CONSTRAINT [FK_sanPham_dongCuThe_idDongCuThe] FOREIGN KEY ([idDongCuThe]) REFERENCES [dongCuThe] ([idDongCuThe]) ON DELETE NO ACTION,
    CONSTRAINT [FK_sanPham_dongSanPham_idDongSanPham] FOREIGN KEY ([idDongSanPham]) REFERENCES [dongSanPham] ([idDongSanPham]) ON DELETE NO ACTION,
    CONSTRAINT [FK_sanPham_hang_idHang] FOREIGN KEY ([idHang]) REFERENCES [hang] ([idHang]) ON DELETE NO ACTION
);

CREATE TABLE [AspNetUserClaims] (
    [id] int NOT NULL IDENTITY,
    [userId] int NOT NULL,
    [claimType] nvarchar(max) NULL,
    [claimValue] nvarchar(max) NULL,
    CONSTRAINT [PK_AspNetUserClaims] PRIMARY KEY ([id]),
    CONSTRAINT [FK_AspNetUserClaims_AspNetUsers_userId] FOREIGN KEY ([userId]) REFERENCES [AspNetUsers] ([idNguoiDung]) ON DELETE CASCADE
);

CREATE TABLE [AspNetUserLogins] (
    [loginProvider] nvarchar(450) NOT NULL,
    [providerKey] nvarchar(450) NOT NULL,
    [providerDisplayName] nvarchar(max) NULL,
    [userId] int NOT NULL,
    CONSTRAINT [PK_AspNetUserLogins] PRIMARY KEY ([loginProvider], [providerKey]),
    CONSTRAINT [FK_AspNetUserLogins_AspNetUsers_userId] FOREIGN KEY ([userId]) REFERENCES [AspNetUsers] ([idNguoiDung]) ON DELETE CASCADE
);

CREATE TABLE [AspNetUserRoles] (
    [userId] int NOT NULL,
    [roleId] int NOT NULL,
    CONSTRAINT [PK_AspNetUserRoles] PRIMARY KEY ([userId], [roleId]),
    CONSTRAINT [FK_AspNetUserRoles_AspNetRoles_roleId] FOREIGN KEY ([roleId]) REFERENCES [AspNetRoles] ([id]) ON DELETE CASCADE,
    CONSTRAINT [FK_AspNetUserRoles_AspNetUsers_userId] FOREIGN KEY ([userId]) REFERENCES [AspNetUsers] ([idNguoiDung]) ON DELETE CASCADE
);

CREATE TABLE [AspNetUserTokens] (
    [userId] int NOT NULL,
    [loginProvider] nvarchar(450) NOT NULL,
    [name] nvarchar(450) NOT NULL,
    [value] nvarchar(max) NULL,
    CONSTRAINT [PK_AspNetUserTokens] PRIMARY KEY ([userId], [loginProvider], [name]),
    CONSTRAINT [FK_AspNetUserTokens_AspNetUsers_userId] FOREIGN KEY ([userId]) REFERENCES [AspNetUsers] ([idNguoiDung]) ON DELETE CASCADE
);

CREATE TABLE [hoiThoai] (
    [idHoiThoai] int NOT NULL IDENTITY,
    [idNguoiDung1] int NOT NULL,
    [idNguoiDung2] int NOT NULL,
    [ngayTao] datetime2 NOT NULL,
    [tinNhanCuoi] datetime2 NULL,
    CONSTRAINT [PK_hoiThoai] PRIMARY KEY ([idHoiThoai]),
    CONSTRAINT [FK_hoiThoai_AspNetUsers_idNguoiDung1] FOREIGN KEY ([idNguoiDung1]) REFERENCES [AspNetUsers] ([idNguoiDung]) ON DELETE NO ACTION,
    CONSTRAINT [FK_hoiThoai_AspNetUsers_idNguoiDung2] FOREIGN KEY ([idNguoiDung2]) REFERENCES [AspNetUsers] ([idNguoiDung]) ON DELETE NO ACTION
);

CREATE TABLE [lichSuTimKiem] (
    [idLichSu] int NOT NULL IDENTITY,
    [idNguoiDung] int NOT NULL,
    [tuKhoa] nvarchar(255) NOT NULL,
    [ngayTao] datetime2 NOT NULL,
    CONSTRAINT [PK_lichSuTimKiem] PRIMARY KEY ([idLichSu]),
    CONSTRAINT [FK_lichSuTimKiem_AspNetUsers_idNguoiDung] FOREIGN KEY ([idNguoiDung]) REFERENCES [AspNetUsers] ([idNguoiDung]) ON DELETE NO ACTION
);

CREATE TABLE [muaDichVu] (
    [idMuaDichVu] int NOT NULL IDENTITY,
    [idDichVu] int NOT NULL,
    [idNguoiDung] int NOT NULL,
    [ngayMua] datetime2 NOT NULL,
    [ngayHetHan] datetime2 NULL,
    [trangThai] nvarchar(50) NOT NULL,
    CONSTRAINT [PK_muaDichVu] PRIMARY KEY ([idMuaDichVu]),
    CONSTRAINT [FK_muaDichVu_AspNetUsers_idNguoiDung] FOREIGN KEY ([idNguoiDung]) REFERENCES [AspNetUsers] ([idNguoiDung]) ON DELETE NO ACTION,
    CONSTRAINT [FK_muaDichVu_dichVu_idDichVu] FOREIGN KEY ([idDichVu]) REFERENCES [dichVu] ([idDichVu]) ON DELETE NO ACTION
);

CREATE TABLE [thongBao] (
    [idThongBao] int NOT NULL IDENTITY,
    [idNguoiDung] int NOT NULL,
    [tieuDe] nvarchar(255) NOT NULL,
    [noiDung] nvarchar(1000) NULL,
    [ngayTao] datetime2 NOT NULL,
    [trangThai] nvarchar(50) NOT NULL,
    CONSTRAINT [PK_thongBao] PRIMARY KEY ([idThongBao]),
    CONSTRAINT [FK_thongBao_AspNetUsers_idNguoiDung] FOREIGN KEY ([idNguoiDung]) REFERENCES [AspNetUsers] ([idNguoiDung]) ON DELETE NO ACTION
);

CREATE TABLE [baiDang] (
    [idBaiDang] int NOT NULL IDENTITY,
    [maTin] nvarchar(7) NOT NULL,
    [idNguoiDung] int NOT NULL,
    [idSanPham] int NOT NULL,
    [idDanhMuc] int NOT NULL,
    [idThanhPho] int NOT NULL,
    [idPhuongXa] int NULL,
    [idDichVu] int NULL,
    [tieuDe] nvarchar(70) NOT NULL,
    [noiDung] nvarchar(max) NOT NULL,
    [moTa] nvarchar(1500) NOT NULL,
    [gia] decimal(18,2) NOT NULL,
    [coThuongLuong] bit NOT NULL,
    [giaChotNhanh] bit NOT NULL,
    [quanHuyen] nvarchar(255) NOT NULL,
    [diaChi] nvarchar(255) NOT NULL,
    [diaChiChiTiet] nvarchar(255) NOT NULL,
    [soDienThoaiLienHe] nvarchar(20) NOT NULL,
    [choPhepChat] bit NOT NULL,
    [luotXem] int NOT NULL DEFAULT 0,
    [ngayDang] datetime2 NOT NULL,
    [ngayCapNhat] datetime2 NOT NULL DEFAULT (GETDATE()),
    [ngayDayTin] datetime2 NULL,
    [ngayHetHan] datetime2 NULL,
    [lyDoTuChoi] nvarchar(1000) NULL,
    [trangThai] nvarchar(50) NOT NULL,
    [uuTien] datetime2 NULL,
    CONSTRAINT [PK_baiDang] PRIMARY KEY ([idBaiDang]),
    CONSTRAINT [FK_baiDang_AspNetUsers_idNguoiDung] FOREIGN KEY ([idNguoiDung]) REFERENCES [AspNetUsers] ([idNguoiDung]) ON DELETE NO ACTION,
    CONSTRAINT [FK_baiDang_danhMuc_idDanhMuc] FOREIGN KEY ([idDanhMuc]) REFERENCES [danhMuc] ([idDanhMuc]) ON DELETE NO ACTION,
    CONSTRAINT [FK_baiDang_dichVu_idDichVu] FOREIGN KEY ([idDichVu]) REFERENCES [dichVu] ([idDichVu]) ON DELETE NO ACTION,
    CONSTRAINT [FK_baiDang_phuongXa_idPhuongXa] FOREIGN KEY ([idPhuongXa]) REFERENCES [phuongXa] ([idPhuongXa]) ON DELETE NO ACTION,
    CONSTRAINT [FK_baiDang_sanPham_idSanPham] FOREIGN KEY ([idSanPham]) REFERENCES [sanPham] ([idSanPham]) ON DELETE NO ACTION,
    CONSTRAINT [FK_baiDang_thanhPho_idThanhPho] FOREIGN KEY ([idThanhPho]) REFERENCES [thanhPho] ([idThanhPho]) ON DELETE NO ACTION
);

CREATE TABLE [sanPham_thuocTinh] (
    [idSanPham] int NOT NULL,
    [idThuocTinh] int NOT NULL,
    [giaTri] nvarchar(255) NULL,
    CONSTRAINT [PK_sanPham_thuocTinh] PRIMARY KEY ([idSanPham], [idThuocTinh]),
    CONSTRAINT [FK_sanPham_thuocTinh_sanPham_idSanPham] FOREIGN KEY ([idSanPham]) REFERENCES [sanPham] ([idSanPham]) ON DELETE CASCADE,
    CONSTRAINT [FK_sanPham_thuocTinh_thuocTinhSanPham_idThuocTinh] FOREIGN KEY ([idThuocTinh]) REFERENCES [thuocTinhSanPham] ([idThuocTinh]) ON DELETE NO ACTION
);

CREATE TABLE [tinNhan] (
    [idTinNhan] int NOT NULL IDENTITY,
    [idHoiThoai] int NOT NULL,
    [idNguoiGui] int NOT NULL,
    [noiDung] nvarchar(2000) NOT NULL,
    [daXem] bit NOT NULL,
    [ngayTao] datetime2 NOT NULL,
    CONSTRAINT [PK_tinNhan] PRIMARY KEY ([idTinNhan]),
    CONSTRAINT [FK_tinNhan_AspNetUsers_idNguoiGui] FOREIGN KEY ([idNguoiGui]) REFERENCES [AspNetUsers] ([idNguoiDung]) ON DELETE NO ACTION,
    CONSTRAINT [FK_tinNhan_hoiThoai_idHoiThoai] FOREIGN KEY ([idHoiThoai]) REFERENCES [hoiThoai] ([idHoiThoai]) ON DELETE CASCADE
);

CREATE TABLE [thanhToan] (
    [idThanhToan] int NOT NULL IDENTITY,
    [idMuaDichVu] int NOT NULL,
    [idPhuongThucTT] int NOT NULL,
    [maGiaoDichNgoai] nvarchar(100) NULL,
    [maGiaoDichCongTT] nvarchar(100) NULL,
    [maPhanHoiCongTT] nvarchar(50) NULL,
    [tongTien] decimal(18,2) NOT NULL,
    [trangThai] nvarchar(50) NOT NULL,
    [ngayTao] datetime2 NOT NULL,
    [ngayThanhToan] datetime2 NULL,
    CONSTRAINT [PK_thanhToan] PRIMARY KEY ([idThanhToan]),
    CONSTRAINT [FK_thanhToan_muaDichVu_idMuaDichVu] FOREIGN KEY ([idMuaDichVu]) REFERENCES [muaDichVu] ([idMuaDichVu]) ON DELETE NO ACTION,
    CONSTRAINT [FK_thanhToan_phuongThucThanhToan_idPhuongThucTT] FOREIGN KEY ([idPhuongThucTT]) REFERENCES [phuongThucThanhToan] ([idPhuongThucTT]) ON DELETE NO ACTION
);

CREATE TABLE [anhSanPham] (
    [idAnhSanPham] int NOT NULL IDENTITY,
    [idBaiDang] int NOT NULL,
    [url] nvarchar(500) NOT NULL,
    CONSTRAINT [PK_anhSanPham] PRIMARY KEY ([idAnhSanPham]),
    CONSTRAINT [FK_anhSanPham_baiDang_idBaiDang] FOREIGN KEY ([idBaiDang]) REFERENCES [baiDang] ([idBaiDang]) ON DELETE CASCADE
);

CREATE TABLE [baoCao] (
    [idBaoCao] int NOT NULL IDENTITY,
    [idNguoiDung] int NOT NULL,
    [idBaiDang] int NOT NULL,
    [noiDung] nvarchar(1000) NULL,
    [ngayTao] datetime2 NOT NULL,
    [trangThai] nvarchar(50) NOT NULL,
    CONSTRAINT [PK_baoCao] PRIMARY KEY ([idBaoCao]),
    CONSTRAINT [FK_baoCao_AspNetUsers_idNguoiDung] FOREIGN KEY ([idNguoiDung]) REFERENCES [AspNetUsers] ([idNguoiDung]) ON DELETE NO ACTION,
    CONSTRAINT [FK_baoCao_baiDang_idBaiDang] FOREIGN KEY ([idBaiDang]) REFERENCES [baiDang] ([idBaiDang]) ON DELETE CASCADE
);

CREATE TABLE [hinhAnhBaiDang] (
    [idBaiDang] int NOT NULL,
    [thuTu] int NOT NULL,
    [duongDan] nvarchar(500) NOT NULL,
    [laVideo] bit NOT NULL,
    [laAnhBia] bit NOT NULL,
    CONSTRAINT [PK_hinhAnhBaiDang] PRIMARY KEY ([idBaiDang], [thuTu]),
    CONSTRAINT [FK_hinhAnhBaiDang_baiDang_idBaiDang] FOREIGN KEY ([idBaiDang]) REFERENCES [baiDang] ([idBaiDang]) ON DELETE CASCADE
);

CREATE TABLE [yeuThich] (
    [idYeuThich] int NOT NULL IDENTITY,
    [idNguoiDung] int NOT NULL,
    [idBaiDang] int NOT NULL,
    [ngayTao] datetime2 NOT NULL,
    CONSTRAINT [PK_yeuThich] PRIMARY KEY ([idYeuThich]),
    CONSTRAINT [FK_yeuThich_AspNetUsers_idNguoiDung] FOREIGN KEY ([idNguoiDung]) REFERENCES [AspNetUsers] ([idNguoiDung]) ON DELETE NO ACTION,
    CONSTRAINT [FK_yeuThich_baiDang_idBaiDang] FOREIGN KEY ([idBaiDang]) REFERENCES [baiDang] ([idBaiDang]) ON DELETE CASCADE
);

CREATE INDEX [IX_anhSanPham_idBaiDang] ON [anhSanPham] ([idBaiDang]);

CREATE INDEX [IX_AspNetRoleClaims_roleId] ON [AspNetRoleClaims] ([roleId]);

CREATE UNIQUE INDEX [RoleNameIndex] ON [AspNetRoles] ([normalizedName]) WHERE [normalizedName] IS NOT NULL;

CREATE INDEX [IX_AspNetUserClaims_userId] ON [AspNetUserClaims] ([userId]);

CREATE INDEX [IX_AspNetUserLogins_userId] ON [AspNetUserLogins] ([userId]);

CREATE INDEX [IX_AspNetUserRoles_roleId] ON [AspNetUserRoles] ([roleId]);

CREATE INDEX [EmailIndex] ON [AspNetUsers] ([normalizedEmail]);

CREATE UNIQUE INDEX [IX_AspNetUsers_email] ON [AspNetUsers] ([email]);

CREATE INDEX [IX_AspNetUsers_idPhuongXa] ON [AspNetUsers] ([idPhuongXa]);

CREATE INDEX [IX_AspNetUsers_idThanhPho] ON [AspNetUsers] ([idThanhPho]);

CREATE UNIQUE INDEX [IX_AspNetUsers_soDienThoai] ON [AspNetUsers] ([soDienThoai]) WHERE [soDienThoai] <> N'';

CREATE UNIQUE INDEX [IX_AspNetUsers_userName] ON [AspNetUsers] ([userName]) WHERE [userName] IS NOT NULL;

CREATE UNIQUE INDEX [IX_cauHinhHeThong_khoa] ON [cauHinhHeThong] ([khoa]);

INSERT INTO [cauHinhHeThong] ([khoa], [giaTri]) VALUES (N'ThoiGianDayTinGio', N'72');

CREATE UNIQUE INDEX [UserNameIndex] ON [AspNetUsers] ([normalizedUserName]) WHERE [normalizedUserName] IS NOT NULL;

CREATE INDEX [IX_baiDang_idDanhMuc] ON [baiDang] ([idDanhMuc]);

CREATE INDEX [IX_baiDang_idDichVu] ON [baiDang] ([idDichVu]);

CREATE INDEX [IX_baiDang_idNguoiDung] ON [baiDang] ([idNguoiDung]);

CREATE INDEX [IX_baiDang_idPhuongXa] ON [baiDang] ([idPhuongXa]);

CREATE UNIQUE INDEX [IX_baiDang_idSanPham] ON [baiDang] ([idSanPham]);

CREATE INDEX [IX_baiDang_idThanhPho] ON [baiDang] ([idThanhPho]);

CREATE UNIQUE INDEX [IX_baiDang_maTin] ON [baiDang] ([maTin]);

CREATE INDEX [IX_baiDang_trangThai_ngayDang] ON [baiDang] ([trangThai], [ngayDang]);

CREATE INDEX [IX_baoCao_idBaiDang] ON [baoCao] ([idBaiDang]);

CREATE INDEX [IX_baoCao_idNguoiDung] ON [baoCao] ([idNguoiDung]);

CREATE INDEX [IX_danhMuc_idDanhMucCha] ON [danhMuc] ([idDanhMucCha]);

CREATE INDEX [IX_dongCuThe_idDongSanPham] ON [dongCuThe] ([idDongSanPham]);

CREATE INDEX [IX_dongSanPham_idDanhMuc] ON [dongSanPham] ([idDanhMuc]);

CREATE INDEX [IX_dongSanPham_idHang] ON [dongSanPham] ([idHang]);

CREATE UNIQUE INDEX [IX_hoiThoai_idNguoiDung1_idNguoiDung2] ON [hoiThoai] ([idNguoiDung1], [idNguoiDung2]);

CREATE INDEX [IX_hoiThoai_idNguoiDung2] ON [hoiThoai] ([idNguoiDung2]);

CREATE INDEX [IX_lichSuTimKiem_idNguoiDung_ngayTao] ON [lichSuTimKiem] ([idNguoiDung], [ngayTao]);

CREATE INDEX [IX_muaDichVu_idDichVu] ON [muaDichVu] ([idDichVu]);

CREATE INDEX [IX_muaDichVu_idNguoiDung] ON [muaDichVu] ([idNguoiDung]);

CREATE INDEX [IX_phuongXa_idThanhPho] ON [phuongXa] ([idThanhPho]);

CREATE INDEX [IX_sanPham_idDanhMuc] ON [sanPham] ([idDanhMuc]);

CREATE INDEX [IX_sanPham_idDongCuThe] ON [sanPham] ([idDongCuThe]);

CREATE INDEX [IX_sanPham_idDongSanPham] ON [sanPham] ([idDongSanPham]);

CREATE INDEX [IX_sanPham_idHang] ON [sanPham] ([idHang]);

CREATE INDEX [IX_sanPham_thuocTinh_idThuocTinh] ON [sanPham_thuocTinh] ([idThuocTinh]);

CREATE UNIQUE INDEX [IX_thanhPho_tenThanhPho] ON [thanhPho] ([tenThanhPho]);

CREATE INDEX [IX_thanhToan_idMuaDichVu] ON [thanhToan] ([idMuaDichVu]);

CREATE INDEX [IX_thanhToan_idPhuongThucTT] ON [thanhToan] ([idPhuongThucTT]);

CREATE UNIQUE INDEX [IX_thanhToan_maGiaoDichNgoai] ON [thanhToan] ([maGiaoDichNgoai]) WHERE [maGiaoDichNgoai] IS NOT NULL;

CREATE INDEX [IX_thongBao_idNguoiDung_trangThai] ON [thongBao] ([idNguoiDung], [trangThai]);

CREATE INDEX [IX_thuocTinhSanPham_idDanhMuc] ON [thuocTinhSanPham] ([idDanhMuc]);

CREATE INDEX [IX_thuocTinhSanPham_idThuocTinhCha] ON [thuocTinhSanPham] ([idThuocTinhCha]);

CREATE INDEX [IX_tinNhan_idHoiThoai_ngayTao] ON [tinNhan] ([idHoiThoai], [ngayTao]);

CREATE INDEX [IX_tinNhan_idNguoiGui] ON [tinNhan] ([idNguoiGui]);

CREATE INDEX [IX_yeuThich_idBaiDang] ON [yeuThich] ([idBaiDang]);

CREATE UNIQUE INDEX [IX_yeuThich_idNguoiDung_idBaiDang] ON [yeuThich] ([idNguoiDung], [idBaiDang]);

INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261031002938_CreateIntial', N'10.0.12');

COMMIT;
GO

BEGIN TRANSACTION;
INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
VALUES (N'20261031035234_initialcreate', N'10.0.12');

COMMIT;
GO

