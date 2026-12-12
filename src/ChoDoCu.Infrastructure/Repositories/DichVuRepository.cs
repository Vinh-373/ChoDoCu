using ChoDoCu.Domain.Entities;
using ChoDoCu.Domain.Interfaces;
using ChoDoCu.Domain.Enums;
using ChoDoCu.Domain.Models;
using ChoDoCu.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace ChoDoCu.Infrastructure.Repositories;

public class DichVuRepository : Repository<DichVu>, IDichVuRepository
{
    public DichVuRepository(ApplicationDbContext context) : base(context) { }

    public async Task<IReadOnlyList<DichVu>> DanhSachDangHoatDongAsync() =>
        await _dbSet.AsNoTracking()
            .Where(x => x.TrangThai == "HoatDong")
            .OrderBy(x => x.Gia)
            .ToListAsync();

    public async Task<IReadOnlyList<DichVu>> DanhSachQuanTriAsync() =>
        await _dbSet.AsNoTracking()
            .OrderBy(x => x.Gia)
            .ToListAsync();

    public Task<int> DemLuotMuaThanhCongAsync() =>
        _context.ThanhToans.AsNoTracking()
            .CountAsync(x => x.TrangThai == TrangThaiThanhToan.ThanhCong);

    public async Task<DichVuMuaThongKe> LayGoiDuocMuaNhieuNhatAsync()
    {
        var result = await (
            from payment in _context.ThanhToans.AsNoTracking()
            join purchase in _context.MuaDichVus.AsNoTracking()
                on payment.IdMuaDichVu equals purchase.Id
            join service in _context.DichVus.AsNoTracking()
                on purchase.IdDichVu equals service.Id
            where payment.TrangThai == TrangThaiThanhToan.ThanhCong
            group payment by new { service.Id, service.TenDichVu } into paymentsByService
            orderby paymentsByService.Count() descending, paymentsByService.Key.Id
            select new DichVuMuaThongKe(paymentsByService.Key.TenDichVu, paymentsByService.Count())
        ).FirstOrDefaultAsync();

        return result ?? new DichVuMuaThongKe(null, 0);
    }

    public async Task<IReadOnlyList<DichVuDoanhThuThangThongKe>> LayDoanhThuTheoThangAsync(DateTime tuNgay, DateTime denNgay) =>
        await _context.ThanhToans.AsNoTracking()
            .Where(payment => payment.TrangThai == TrangThaiThanhToan.ThanhCong
                && payment.NgayThanhToan.HasValue
                && payment.NgayThanhToan.Value >= tuNgay
                && payment.NgayThanhToan.Value < denNgay)
            .GroupBy(payment => payment.NgayThanhToan!.Value.Month)
            .OrderBy(month => month.Key)
            .Select(month => new DichVuDoanhThuThangThongKe(
                month.Key,
                month.Sum(payment => payment.TongTien),
                month.Count()))
            .ToListAsync();
}
