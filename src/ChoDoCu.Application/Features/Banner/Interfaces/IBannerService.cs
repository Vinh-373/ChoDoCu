using ChoDoCu.Application.Features.Banner.DTOs;

namespace ChoDoCu.Application.Features.Banner.Interfaces;

public interface IBannerService
{
    /// <summary>Danh sách banner; mặc định chỉ lấy banner đang kích hoạt (dùng cho trang công khai).</summary>
    Task<List<BannerResponse>> DanhSachAsync(string? viTri, bool chiHoatDong = true);
    Task<BannerResponse> CapNhatTrangThaiAsync(int id, string trangThai);
    Task<BannerResponse> TaoAsync(TaoBannerRequest request);
    Task XoaAsync(int id);
}
