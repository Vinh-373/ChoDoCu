namespace ChoDoCu.Application.Features.Dashboard.DTOs;

public record AdminDashboardKpisResponse(
    int BaiDangMoi,
    int NguoiDungMoi,
    int BaoCaoMoi,
    decimal DoanhThu);

public record AdminDashboardMonthResponse(int Thang, int NguoiDung, int BaiDang, decimal DoanhThu);

public record AdminDashboardCategoryResponse(string TenDanhMuc, int SoBaiDang, decimal TyLe);

public record AdminDashboardOverviewResponse(
    int TongBaiDangHeThong,
    int TongNguoiDungHeThong,
    IReadOnlyList<AdminDashboardMonthResponse> TheoThang,
    IReadOnlyList<AdminDashboardCategoryResponse> TheoDanhMuc);

public record AdminDashboardTransactionResponse(
    int Id,
    string MaGiaoDich,
    string TenNguoiDung,
    string TenDichVu,
    decimal SoTien,
    string TrangThai,
    DateTime NgayTao);

public record AdminDashboardActivityResponse(
    int Id,
    string TieuDe,
    string NoiDung,
    string TrangThai,
    DateTime NgayTao);
