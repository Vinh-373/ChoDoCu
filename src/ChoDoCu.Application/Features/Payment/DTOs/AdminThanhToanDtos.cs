namespace ChoDoCu.Application.Features.Payment.DTOs;

public sealed record AdminThanhToanItemResponse(
    int IdThanhToan,
    string MaGiaoDich,
    string? MaGiaoDichCongTT,
    string TenDichVu,
    string TenNguoiDung,
    string SoDienThoai,
    decimal TongTien,
    string TenPhuongThuc,
    string TrangThai,
    DateTime NgayTao,
    DateTime? NgayThanhToan);

public sealed record AdminThanhToanPageResponse(
    IReadOnlyList<AdminThanhToanItemResponse> Items,
    int Page,
    int PageSize,
    int TotalItems,
    int TotalPages,
    int TongThanhToan,
    int ChoXuLy,
    int ThanhCong,
    int ThatBai,
    decimal DoanhThu);

public sealed record AdminThanhToanDetailResponse(
    int IdThanhToan,
    string MaGiaoDich,
    string? MaGiaoDichCongTT,
    string? MaPhanHoiCongTT,
    string TenDichVu,
    decimal GiaDichVu,
    int ThoiGianDichVu,
    int LuotDang,
    int LuotDay,
    string TenNguoiDung,
    string Email,
    string SoDienThoai,
    string TenPhuongThuc,
    decimal TongTien,
    string TrangThai,
    DateTime NgayTao,
    DateTime? NgayThanhToan,
    DateTime NgayMua,
    DateTime? NgayHetHan);
