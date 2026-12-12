using ChoDoCu.Domain.Entities;
using ChoDoCu.Domain.Interfaces;
using ChoDoCu.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;
using ChoDoCu.Domain.Enums;
using ChoDoCu.Domain.Models;

namespace ChoDoCu.Infrastructure.Repositories;

public class ThanhToanRepository : Repository<ThanhToan>, IThanhToanRepository
{
    public ThanhToanRepository(ApplicationDbContext context) : base(context) { }

    public Task<ThanhToan?> GetKemMuaDichVuTheoMaNgoaiAsync(string maGiaoDichNgoai) =>
        _dbSet
            .Include(x => x.MuaDichVu)
                .ThenInclude(x => x.DichVu)
            .Include(x => x.PhuongThucTT)
            .FirstOrDefaultAsync(x => x.MaGiaoDichNgoai == maGiaoDichNgoai);

    public Task<ThanhToan?> GetCuaNguoiDungAsync(int idThanhToan, int idNguoiDung) =>
        _dbSet.AsNoTracking()
            .Include(x => x.MuaDichVu)
            .FirstOrDefaultAsync(x => x.Id == idThanhToan && x.MuaDichVu.IdNguoiDung == idNguoiDung);

    public async Task<AdminThanhToanQueryResult> DanhSachQuanTriAsync(string? tuKhoa, string? trangThai,
        int? idPhuongThucTT, DateTime? tuNgay, DateTime? denNgay, int page, int pageSize,
        CancellationToken cancellationToken = default)
    {
        var query = _dbSet.AsNoTracking();
        if (!string.IsNullOrWhiteSpace(trangThai)
            && Enum.TryParse<TrangThaiThanhToan>(trangThai, true, out var parsedStatus))
            query = query.Where(x => x.TrangThai == parsedStatus);
        if (idPhuongThucTT is int methodId) query = query.Where(x => x.IdPhuongThucTT == methodId);
        if (tuNgay is DateTime from) query = query.Where(x => x.NgayTao >= from);
        if (denNgay is DateTime to) query = query.Where(x => x.NgayTao < to.Date.AddDays(1));
        if (!string.IsNullOrWhiteSpace(tuKhoa))
        {
            var keyword = tuKhoa.Trim();
            query = query.Where(x => (x.MaGiaoDichNgoai != null && x.MaGiaoDichNgoai.Contains(keyword))
                || (x.MaGiaoDichCongTT != null && x.MaGiaoDichCongTT.Contains(keyword))
                || x.MuaDichVu.DichVu.TenDichVu.Contains(keyword)
                || x.MuaDichVu.NguoiDung.HoTen.Contains(keyword)
                || x.MuaDichVu.NguoiDung.SoDienThoai.Contains(keyword));
        }
        var total = await query.CountAsync(cancellationToken);
        var successful = await query.CountAsync(x => x.TrangThai == TrangThaiThanhToan.ThanhCong, cancellationToken);
        var pending = await query.CountAsync(x => x.TrangThai == TrangThaiThanhToan.ChoXuLy, cancellationToken);
        var failed = await query.CountAsync(x => x.TrangThai == TrangThaiThanhToan.ThatBai, cancellationToken);
        var revenue = await query.Where(x => x.TrangThai == TrangThaiThanhToan.ThanhCong)
            .Select(x => (decimal?)x.TongTien).SumAsync(cancellationToken) ?? 0m;
        var items = await query.OrderByDescending(x => x.NgayTao)
            .Skip((page - 1) * pageSize).Take(pageSize)
            .Select(x => new AdminThanhToanRow(x.Id, x.MaGiaoDichNgoai ?? $"GD-{x.Id}",
                x.MaGiaoDichCongTT, x.MuaDichVu.DichVu.TenDichVu, x.MuaDichVu.NguoiDung.HoTen,
                x.MuaDichVu.NguoiDung.SoDienThoai, x.TongTien, x.PhuongThucTT.TenPhuongThuc,
                x.TrangThai, x.NgayTao, x.NgayThanhToan)).ToListAsync(cancellationToken);
        return new AdminThanhToanQueryResult(items, total, pending, successful, failed, revenue);
    }

    public Task<AdminThanhToanDetail?> ChiTietQuanTriAsync(int idThanhToan,
        CancellationToken cancellationToken = default) =>
        _dbSet.AsNoTracking().Where(x => x.Id == idThanhToan)
            .Select(x => new AdminThanhToanDetail(x.Id, x.MaGiaoDichNgoai ?? $"GD-{x.Id}",
                x.MaGiaoDichCongTT, x.MaPhanHoiCongTT, x.MuaDichVu.DichVu.TenDichVu,
                x.MuaDichVu.DichVu.Gia, x.MuaDichVu.DichVu.ThoiGianDichVu,
                x.MuaDichVu.DichVu.LuotDang, x.MuaDichVu.DichVu.LuotDay,
                x.MuaDichVu.NguoiDung.HoTen, x.MuaDichVu.NguoiDung.Email ?? string.Empty,
                x.MuaDichVu.NguoiDung.SoDienThoai, x.PhuongThucTT.TenPhuongThuc,
                x.TongTien, x.TrangThai, x.NgayTao, x.NgayThanhToan,
                x.MuaDichVu.NgayMua, x.MuaDichVu.NgayHetHan))
            .FirstOrDefaultAsync(cancellationToken);

    public async Task<AdminThanhToanSummary> TongQuanQuanTriAsync(CancellationToken cancellationToken = default)
    {
        var query = _dbSet.AsNoTracking();
        var total = await query.CountAsync(cancellationToken);
        var successful = await query.CountAsync(x => x.TrangThai == TrangThaiThanhToan.ThanhCong, cancellationToken);
        var pending = await query.CountAsync(x => x.TrangThai == TrangThaiThanhToan.ChoXuLy, cancellationToken);
        var failed = await query.CountAsync(x => x.TrangThai == TrangThaiThanhToan.ThatBai, cancellationToken);
        var revenue = await query.Where(x => x.TrangThai == TrangThaiThanhToan.ThanhCong)
            .Select(x => (decimal?)x.TongTien).SumAsync(cancellationToken) ?? 0m;
        return new AdminThanhToanSummary(total, pending, successful, failed, revenue);
    }
}
