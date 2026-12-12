using ChoDoCu.Application.Features.Search.DTOs;
using ChoDoCu.Application.Features.Search.Interfaces;
using ChoDoCu.Domain.Entities;
using ChoDoCu.Domain.Interfaces;

namespace ChoDoCu.Application.Features.Search.Services;

public class TimKiemService : ITimKiemService
{
    private readonly IUnitOfWork _uow;
    public TimKiemService(IUnitOfWork uow) => _uow = uow;

    public async Task GhiLaiAsync(int idNguoiDung, string tuKhoa)
    {
        if (string.IsNullOrWhiteSpace(tuKhoa)) return;   // không lưu tìm kiếm rỗng

        await _uow.LichSuTimKiems.AddAsync(new LichSuTimKiem { IdNguoiDung = idNguoiDung, TuKhoa = tuKhoa.Trim() });
        await _uow.SaveChangesAsync();
    }

    public async Task<List<LichSuTimKiemResponse>> LichSuGanNhatAsync(int idNguoiDung, int soLuong = 10)
    {
        var list = await _uow.LichSuTimKiems.LichSuGanNhatAsync(idNguoiDung, Math.Clamp(soLuong, 1, 50));
        return list.Select(x => new LichSuTimKiemResponse(x.TuKhoa, x.NgayTao)).ToList();
    }

    public Task XoaLichSuAsync(int idNguoiDung, string? tuKhoa) => _uow.LichSuTimKiems.XoaAsync(idNguoiDung, tuKhoa);

    public async Task<List<TuKhoaPhoBienResponse>> PhoBienAsync(int soLuong = 8)
    {
        var list = await _uow.LichSuTimKiems.PhoBienAsync(DateTime.Now.AddDays(-30), Math.Clamp(soLuong, 1, 30));
        return list.Select(x => new TuKhoaPhoBienResponse(x.TuKhoa, x.SoLan)).ToList();
    }

    public async Task<List<string>> GoiYAsync(string? q, int soLuong = 8)
    {
        if (string.IsNullOrWhiteSpace(q) || q.Trim().Length < 2) return [];
        var list = await _uow.BaiDangs.GoiYTieuDeAsync(q.Trim(), Math.Clamp(soLuong, 1, 20));
        return list.ToList();
    }
}
