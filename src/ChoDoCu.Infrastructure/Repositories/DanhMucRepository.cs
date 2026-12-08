using ChoDoCu.Domain.Entities;
using ChoDoCu.Domain.Interfaces;
using ChoDoCu.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace ChoDoCu.Infrastructure.Repositories;

public class DanhMucRepository : Repository<DanhMuc>, IDanhMucRepository
{
    public DanhMucRepository(ApplicationDbContext context) : base(context) { }

    public async Task<IReadOnlyList<DanhMuc>> GetCayDanhMucAsync() =>
        await _dbSet.AsNoTracking()
            .Include(d => d.DanhMucCons)
            .Where(d => d.IdDanhMucCha == null)
            .OrderBy(d => d.TenDanhMuc)
            .ToListAsync();

    public async Task<IReadOnlyList<ThuocTinh>> GetThuocTinhDanhMucAsync(int idDanhMuc) =>
        await _context.DanhMucThuocTinhs.AsNoTracking()
            .Where(x => x.IdDanhMuc == idDanhMuc && x.ThuocTinh.TrangThai == "HoatDong")
            .Select(x => x.ThuocTinh)
            .OrderBy(x => x.ThuTu)
            .ThenBy(x => x.Id)
            .ToListAsync();

    public Task<bool> CoDanhMucConAsync(int idDanhMuc) =>
        _dbSet.AnyAsync(d => d.IdDanhMucCha == idDanhMuc);
}
