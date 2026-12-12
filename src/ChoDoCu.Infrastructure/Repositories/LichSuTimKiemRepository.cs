using ChoDoCu.Domain.Entities;
using ChoDoCu.Domain.Interfaces;
using ChoDoCu.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace ChoDoCu.Infrastructure.Repositories;

public class LichSuTimKiemRepository : Repository<LichSuTimKiem>, ILichSuTimKiemRepository
{
    public LichSuTimKiemRepository(ApplicationDbContext context) : base(context) { }

    public async Task<IReadOnlyList<(string TuKhoa, DateTime NgayTao)>> LichSuGanNhatAsync(int idNguoiDung, int soLuong)
    {
        var rows = await _dbSet.AsNoTracking()
            .Where(x => x.IdNguoiDung == idNguoiDung)
            .GroupBy(x => x.TuKhoa)
            .Select(g => new { TuKhoa = g.Key, NgayTao = g.Max(x => x.NgayTao) })
            .OrderByDescending(x => x.NgayTao)
            .Take(soLuong)
            .ToListAsync();
        return rows.Select(x => (x.TuKhoa, x.NgayTao)).ToList();
    }

    public Task<int> XoaAsync(int idNguoiDung, string? tuKhoa)
    {
        var query = _dbSet.Where(x => x.IdNguoiDung == idNguoiDung);
        if (!string.IsNullOrWhiteSpace(tuKhoa))
        {
            var kw = tuKhoa.Trim();
            query = query.Where(x => x.TuKhoa == kw);
        }
        return query.ExecuteDeleteAsync();
    }

    public async Task<IReadOnlyList<(string TuKhoa, int SoLan)>> PhoBienAsync(DateTime tuNgay, int soLuong)
    {
        var rows = await _dbSet.AsNoTracking()
            .Where(x => x.NgayTao >= tuNgay)
            .GroupBy(x => x.TuKhoa)
            .Select(g => new { TuKhoa = g.Key, SoLan = g.Count() })
            .OrderByDescending(x => x.SoLan)
            .ThenBy(x => x.TuKhoa)
            .Take(soLuong)
            .ToListAsync();
        return rows.Select(x => (x.TuKhoa, x.SoLan)).ToList();
    }
}
