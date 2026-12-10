using ChoDoCu.Domain.Entities;

namespace ChoDoCu.Domain.Interfaces;

using ChoDoCu.Domain.Models;

public interface IThanhToanRepository : IRepository<ThanhToan>
{
    Task<ThanhToan?> GetKemMuaDichVuTheoMaNgoaiAsync(string maGiaoDichNgoai);
    Task<ThanhToan?> GetCuaNguoiDungAsync(int idThanhToan, int idNguoiDung);
    Task<AdminThanhToanQueryResult> DanhSachQuanTriAsync(string? tuKhoa, string? trangThai,
        int? idPhuongThucTT, DateTime? tuNgay, DateTime? denNgay, int page, int pageSize,
        CancellationToken cancellationToken = default);
    Task<AdminThanhToanDetail?> ChiTietQuanTriAsync(int idThanhToan,
        CancellationToken cancellationToken = default);
    Task<AdminThanhToanSummary> TongQuanQuanTriAsync(CancellationToken cancellationToken = default);
}
