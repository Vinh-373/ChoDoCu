using ChoDoCu.Domain.Entities;
using ChoDoCu.Domain.Enums;
using ChoDoCu.Domain.Interfaces;
using ChoDoCu.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace ChoDoCu.Infrastructure.Repositories;

public class MuaDichVuRepository : Repository<MuaDichVu>, IMuaDichVuRepository
{
    public MuaDichVuRepository(ApplicationDbContext context) : base(context) { }

    public Task<MuaDichVu?> GetKemDichVuAsync(int id) =>
        _dbSet.Include(x => x.DichVu).FirstOrDefaultAsync(x => x.Id == id);

    public async Task<IReadOnlyList<MuaDichVu>> LichSuTheoNguoiDungAsync(int idNguoiDung) =>
        await _dbSet
            .AsNoTracking()
            .Where(x => x.IdNguoiDung == idNguoiDung)
            .Include(x => x.DichVu)
            .Include(x => x.ThanhToans)
            .OrderByDescending(x => x.NgayMua)
            .ToListAsync();

    public async Task<IReadOnlyList<MuaDichVu>> LayGoiConHieuLucAsync(int idNguoiDung, DateTime now) =>
        await _dbSet
            .AsNoTracking()
            .Where(x => x.IdNguoiDung == idNguoiDung
                && x.TrangThai == TrangThaiThanhToan.ThanhCong
                && x.NgayHetHan > now)
            .Include(x => x.DichVu)
            .OrderBy(x => x.NgayHetHan)
            .ThenBy(x => x.Id)
            .ToListAsync();

    public Task<int> XoaLuotGoiHetHanAsync(int idNguoiDung, DateTime now) =>
        _dbSet
            .Where(x => x.IdNguoiDung == idNguoiDung
                && x.NgayHetHan <= now
                && (x.LuotDangConLai > 0 || x.LuotDayConLai > 0))
            .ExecuteUpdateAsync(updates => updates
                .SetProperty(x => x.LuotDangConLai, 0)
                .SetProperty(x => x.LuotDayConLai, 0));

    public async Task<bool> TryTruLuotDangAsync(int idMuaDichVu, DateTime now) =>
        await _dbSet
            .Where(x => x.Id == idMuaDichVu
                && x.TrangThai == TrangThaiThanhToan.ThanhCong
                && x.NgayHetHan > now
                && x.LuotDangConLai > 0)
            .ExecuteUpdateAsync(updates => updates
                .SetProperty(x => x.LuotDangConLai, x => x.LuotDangConLai - 1)) == 1;

    public async Task<bool> TryTruLuotDayAsync(int idMuaDichVu, DateTime now) =>
        await _dbSet
            .Where(x => x.Id == idMuaDichVu
                && x.TrangThai == TrangThaiThanhToan.ThanhCong
                && x.NgayHetHan > now
                && x.LuotDayConLai > 0)
            .ExecuteUpdateAsync(updates => updates
                .SetProperty(x => x.LuotDayConLai, x => x.LuotDayConLai - 1)) == 1;

    public Task<int> HoanLuotDangAsync(int idMuaDichVu, DateTime now) =>
        _dbSet
            .Where(x => x.Id == idMuaDichVu
                && x.TrangThai == TrangThaiThanhToan.ThanhCong
                && x.NgayHetHan > now
                && x.LuotDangConLai < x.LuotDang)
            .ExecuteUpdateAsync(updates => updates
                .SetProperty(x => x.LuotDangConLai, x => x.LuotDangConLai + 1));
}
