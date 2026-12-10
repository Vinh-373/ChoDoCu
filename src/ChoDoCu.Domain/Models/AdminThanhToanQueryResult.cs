using ChoDoCu.Domain.Enums;

namespace ChoDoCu.Domain.Models;

public sealed record AdminThanhToanRow(
    int Id, string MaGiaoDich, string? MaGiaoDichCongTT, string TenDichVu,
    string TenNguoiDung, string SoDienThoai, decimal TongTien,
    string TenPhuongThuc, TrangThaiThanhToan TrangThai, DateTime NgayTao, DateTime? NgayThanhToan);

public sealed record AdminThanhToanQueryResult(
    IReadOnlyList<AdminThanhToanRow> Items, int TotalItems, int ChoXuLy,
    int ThanhCong, int ThatBai, decimal DoanhThu);

public sealed record AdminThanhToanSummary(
    int TongThanhToan, int ChoXuLy, int ThanhCong, int ThatBai, decimal DoanhThu);

public sealed record AdminThanhToanDetail(
    int Id, string MaGiaoDich, string? MaGiaoDichCongTT, string? MaPhanHoiCongTT,
    string TenDichVu, decimal GiaDichVu, int ThoiGianDichVu, int LuotDang, int LuotDay,
    string TenNguoiDung, string Email, string SoDienThoai, string TenPhuongThuc,
    decimal TongTien, TrangThaiThanhToan TrangThai, DateTime NgayTao, DateTime? NgayThanhToan,
    DateTime NgayMua, DateTime? NgayHetHan);
