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

    public async Task<int> CountAsync(string? trangThai = null, bool chiDanhMucChinh = false)
    {
        var query = _dbSet.AsNoTracking().AsQueryable();
        if (trangThai is not null) query = query.Where(x => x.TrangThai == trangThai);
        if (chiDanhMucChinh) query = query.Where(x => x.IdDanhMucCha == null);
        return await query.CountAsync();
    }

    public async Task<bool> CoDanhMucChaNgungHoatDongAsync(int? idDanhMucCha)
    {
        var seen = new HashSet<int>();
        var currentId = idDanhMucCha;
        while (currentId.HasValue && seen.Add(currentId.Value))
        {
            var parent = await _dbSet.AsNoTracking()
                .Where(x => x.Id == currentId.Value)
                .Select(x => new { x.IdDanhMucCha, x.TrangThai })
                .FirstOrDefaultAsync();
            if (parent is null) return false;
            if (parent.TrangThai != "HoatDong") return true;
            currentId = parent.IdDanhMucCha;
        }
        return false;
    }

    public async Task CapNhatTrangThaiCayAsync(int idDanhMuc, string trangThai)
    {
        var categories = await _dbSet.ToListAsync();
        var selected = categories.FirstOrDefault(x => x.Id == idDanhMuc);
        if (selected is null) return;

        selected.TrangThai = trangThai;
        if (trangThai != "NgungHoatDong") return;

        var childrenByParent = categories
            .Where(x => x.IdDanhMucCha.HasValue)
            .GroupBy(x => x.IdDanhMucCha!.Value)
            .ToDictionary(group => group.Key, group => group.ToList());
        var visited = new HashSet<int> { idDanhMuc };
        var pending = new Stack<int>();
        pending.Push(idDanhMuc);
        while (pending.TryPop(out var parentId))
        {
            if (!childrenByParent.TryGetValue(parentId, out var children)) continue;
            foreach (var child in children)
            {
                if (!visited.Add(child.Id)) continue;
                child.TrangThai = "NgungHoatDong";
                pending.Push(child.Id);
            }
        }
    }

    public async Task<IReadOnlyList<ThuocTinh>> GetThuocTinhDanhMucAsync(int idDanhMuc) =>
        await _context.DanhMucThuocTinhs.AsNoTracking()
            .Where(x => x.IdDanhMuc == idDanhMuc && x.ThuocTinh.TrangThai == "HoatDong")
            .Select(x => x.ThuocTinh)
            .OrderBy(x => x.ThuTu)
            .ThenBy(x => x.Id)
            .ToListAsync();

    public async Task<IReadOnlyList<ThuocTinh>> GetThuocTinhAsync() =>
        await _context.ThuocTinhs.AsNoTracking()
            .Where(x => x.TrangThai == "HoatDong")
            .OrderBy(x => x.TenThuocTinh)
            .ToListAsync();

    public async Task AddThuocTinhAsync(ThuocTinh thuocTinh)
    {
        await _context.ThuocTinhs.AddAsync(thuocTinh);
    }

    public async Task GanThuocTinhAsync(int idDanhMuc, IReadOnlyCollection<int> idsThuocTinh)
    {
        var existing = await _context.DanhMucThuocTinhs
            .Include(x => x.ThuocTinh)
            .Where(x => x.IdDanhMuc == idDanhMuc)
            .ToListAsync();
        var selected = idsThuocTinh.ToHashSet();
        _context.DanhMucThuocTinhs.RemoveRange(existing.Where(x => x.ThuocTinh.TrangThai == "HoatDong" && !selected.Contains(x.IdThuocTinh)));
        var assigned = existing.Select(x => x.IdThuocTinh).ToHashSet();
        foreach (var id in selected.Except(assigned))
            _context.DanhMucThuocTinhs.Add(new DanhMucThuocTinh { IdDanhMuc = idDanhMuc, IdThuocTinh = id });
    }

    public Task<bool> CoDanhMucConAsync(int idDanhMuc) =>
        _dbSet.AnyAsync(d => d.IdDanhMucCha == idDanhMuc);
}
