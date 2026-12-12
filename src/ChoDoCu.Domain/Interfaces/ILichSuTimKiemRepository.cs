using ChoDoCu.Domain.Entities;

namespace ChoDoCu.Domain.Interfaces;

public interface ILichSuTimKiemRepository : IRepository<LichSuTimKiem>
{
    /// <summary>Từ khóa đã tìm của người dùng, không trùng, mới nhất trước.</summary>
    Task<IReadOnlyList<(string TuKhoa, DateTime NgayTao)>> LichSuGanNhatAsync(int idNguoiDung, int soLuong);
    /// <summary>Xóa một từ khóa (không phân biệt hoa thường) hoặc toàn bộ lịch sử khi tuKhoa rỗng.</summary>
    Task<int> XoaAsync(int idNguoiDung, string? tuKhoa);
    /// <summary>Từ khóa được tìm nhiều nhất kể từ một thời điểm.</summary>
    Task<IReadOnlyList<(string TuKhoa, int SoLan)>> PhoBienAsync(DateTime tuNgay, int soLuong);
}
