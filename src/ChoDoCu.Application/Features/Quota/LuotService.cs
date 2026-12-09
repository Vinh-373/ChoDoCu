using ChoDoCu.Application.Features.Post;
using ChoDoCu.Application.Features.Quota.DTOs;
using ChoDoCu.Domain.Entities;
using ChoDoCu.Domain.Exceptions;
using ChoDoCu.Domain.Interfaces;
using Microsoft.Extensions.Options;

namespace ChoDoCu.Application.Features.Quota;

public class LuotService : ILuotService
{
    private const string HetLuotDang = "Bạn đã hết lượt đăng tin. Vui lòng mua gói dịch vụ.";
    private const string HetLuotDay = "Bạn đã hết lượt đẩy tin. Vui lòng mua gói dịch vụ.";

    private readonly IUnitOfWork _uow;
    private readonly BaiDangSettings _settings;

    public LuotService(IUnitOfWork uow, IOptions<BaiDangSettings> settings)
    {
        _uow = uow;
        _settings = settings.Value;
    }

    public async Task<ThongTinLuotResponse> LayThongTinAsync(int idNguoiDung)
    {
        var now = DateTime.Now;
        var free = await LamMoiLuotMienPhiAsync(idNguoiDung, now);
        await _uow.MuaDichVus.XoaLuotGoiHetHanAsync(idNguoiDung, now);
        var goi = await _uow.MuaDichVus.LayGoiConHieuLucAsync(idNguoiDung, now);

        return new ThongTinLuotResponse(
            free.LuotDang + goi.Sum(x => x.LuotDangConLai),
            free.LuotDay + goi.Sum(x => x.LuotDayConLai),
            free.LuotDang,
            free.LuotDay,
            free.NgayCap.AddDays(_settings.SoNgayChuKyMienPhi),
            goi.Select(x => new GoiLuotResponse(
                x.Id,
                x.DichVu.TenDichVu,
                x.LuotDangConLai,
                x.LuotDayConLai,
                x.NgayHetHan!.Value)).ToList());
    }

    public async Task<int?> TruLuotDangAsync(int idNguoiDung)
    {
        var now = DateTime.Now;
        await LamMoiLuotMienPhiAsync(idNguoiDung, now);
        await _uow.MuaDichVus.XoaLuotGoiHetHanAsync(idNguoiDung, now);

        var goi = await _uow.MuaDichVus.LayGoiConHieuLucAsync(idNguoiDung, now);
        foreach (var item in goi)
        {
            if (await _uow.MuaDichVus.TryTruLuotDangAsync(item.Id, now))
                return item.Id;
        }

        if (await _uow.NguoiDungs.TryTruLuotDangAsync(idNguoiDung))
            return null;

        throw new DomainException(HetLuotDang);
    }

    public async Task TruLuotDayAsync(int idNguoiDung)
    {
        var now = DateTime.Now;
        await LamMoiLuotMienPhiAsync(idNguoiDung, now);
        await _uow.MuaDichVus.XoaLuotGoiHetHanAsync(idNguoiDung, now);

        var goi = await _uow.MuaDichVus.LayGoiConHieuLucAsync(idNguoiDung, now);
        foreach (var item in goi)
        {
            if (await _uow.MuaDichVus.TryTruLuotDayAsync(item.Id, now))
                return;
        }

        if (await _uow.NguoiDungs.TryTruLuotDayAsync(idNguoiDung))
            return;

        throw new DomainException(HetLuotDay);
    }

    public async Task HoanLuotDangAsync(int idNguoiDung, int? idMuaDichVu)
    {
        var now = DateTime.Now;
        await LamMoiLuotMienPhiAsync(idNguoiDung, now);
        await _uow.MuaDichVus.XoaLuotGoiHetHanAsync(idNguoiDung, now);

        if (idMuaDichVu.HasValue)
        {
            await _uow.MuaDichVus.HoanLuotDangAsync(idMuaDichVu.Value, now);
            return;
        }

        await _uow.NguoiDungs.HoanLuotDangMienPhiAsync(
            idNguoiDung,
            _settings.LuotDangMienPhi);
    }

    private async Task<(int LuotDang, int LuotDay, DateTime NgayCap)> LamMoiLuotMienPhiAsync(
        int idNguoiDung,
        DateTime now)
    {
        var chuKy = TimeSpan.FromDays(_settings.SoNgayChuKyMienPhi);
        if (chuKy <= TimeSpan.Zero)
            throw new InvalidOperationException("SoNgayChuKyMienPhi phải lớn hơn 0.");

        var nguoiDung = await _uow.NguoiDungs.GetByIdAsync(idNguoiDung)
            ?? throw new NotFoundException(nameof(NguoiDung), idNguoiDung);

        if (nguoiDung.NgayCapLuotMienPhi is not { } ngayCap)
        {
            await _uow.NguoiDungs.DatLaiLuotMienPhiAsync(
                idNguoiDung,
                _settings.LuotDangMienPhi,
                _settings.LuotDayMienPhi,
                now);
            return (_settings.LuotDangMienPhi, _settings.LuotDayMienPhi, now);
        }

        if (now < ngayCap.Add(chuKy))
            return (nguoiDung.LuotDang, nguoiDung.LuotDay, ngayCap);

        var soChuKyDaTroiQua = (now - ngayCap).Ticks / chuKy.Ticks;
        var ngayCapMoi = ngayCap.AddTicks(soChuKyDaTroiQua * chuKy.Ticks);
        await _uow.NguoiDungs.DatLaiLuotMienPhiAsync(
            idNguoiDung,
            _settings.LuotDangMienPhi,
            _settings.LuotDayMienPhi,
            ngayCapMoi);

        return (_settings.LuotDangMienPhi, _settings.LuotDayMienPhi, ngayCapMoi);
    }
}
