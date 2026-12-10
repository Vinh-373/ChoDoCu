using ChoDoCu.Domain.Entities;

namespace ChoDoCu.Domain.Interfaces;

public interface IMuaDichVuRepository : IRepository<MuaDichVu>
{
    Task<MuaDichVu?> GetKemDichVuAsync(int id);
    Task<IReadOnlyList<MuaDichVu>> LichSuTheoNguoiDungAsync(int idNguoiDung);
    Task<IReadOnlyList<MuaDichVu>> LayGoiConHieuLucAsync(int idNguoiDung, DateTime now);
    Task<int> XoaLuotGoiHetHanAsync(int idNguoiDung, DateTime now);
    Task<bool> TryTruLuotDangAsync(int idMuaDichVu, DateTime now);
    Task<bool> TryTruLuotDayAsync(int idMuaDichVu, DateTime now);
    Task<int> HoanLuotDangAsync(int idMuaDichVu, DateTime now);
}
