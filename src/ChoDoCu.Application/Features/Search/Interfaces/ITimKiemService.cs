using ChoDoCu.Application.Features.Search.DTOs;

namespace ChoDoCu.Application.Features.Search.Interfaces;

public interface ITimKiemService
{
    /// <summary>Ghi lại từ khóa người dùng đã tìm (gọi khi FE gọi API tìm bài đăng có đăng nhập).</summary>
    Task GhiLaiAsync(int idNguoiDung, string tuKhoa);
    Task<List<LichSuTimKiemResponse>> LichSuGanNhatAsync(int idNguoiDung, int soLuong = 10);
    Task XoaLichSuAsync(int idNguoiDung, string? tuKhoa);
    /// <summary>Từ khóa được tìm nhiều nhất trong 30 ngày qua.</summary>
    Task<List<TuKhoaPhoBienResponse>> PhoBienAsync(int soLuong = 8);
    /// <summary>Gợi ý tiêu đề tin đã duyệt chứa chuỗi q (tối thiểu 2 ký tự).</summary>
    Task<List<string>> GoiYAsync(string? q, int soLuong = 8);
}
