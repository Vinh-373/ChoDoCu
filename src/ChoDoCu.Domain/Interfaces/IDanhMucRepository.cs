using ChoDoCu.Domain.Entities;

namespace ChoDoCu.Domain.Interfaces;

public interface IDanhMucRepository : IRepository<DanhMuc>
{
    /// <summary>Toàn bộ cây danh mục (cha + con), dùng cho trang chủ / menu lọc.</summary>
    Task<IReadOnlyList<DanhMuc>> GetCayDanhMucAsync();
    Task<int> CountAsync(string? trangThai = null, bool chiDanhMucChinh = false);
    Task<bool> CoDanhMucChaNgungHoatDongAsync(int? idDanhMucCha);
    Task CapNhatTrangThaiCayAsync(int idDanhMuc, string trangThai);
    Task<IReadOnlyList<ThuocTinh>> GetThuocTinhDanhMucAsync(int idDanhMuc);
    Task<IReadOnlyList<ThuocTinh>> GetThuocTinhAsync();
    Task AddThuocTinhAsync(ThuocTinh thuocTinh);
    Task GanThuocTinhAsync(int idDanhMuc, IReadOnlyCollection<int> idsThuocTinh);
    Task<bool> CoDanhMucConAsync(int idDanhMuc);
}
