using ChoDoCu.Application.Features.Post.Interfaces;
using ChoDoCu.Domain.Entities;
using ChoDoCu.Domain.Exceptions;
using ChoDoCu.Domain.Interfaces;

namespace ChoDoCu.Application.Features.Post.Services;

public class BaiDangBoostSettingsService : IBaiDangBoostSettingsService
{
    private const string KhoaThoiGianDayGio = "ThoiGianDayTinGio";
    private const int MacDinhGio = 72;
    private readonly IUnitOfWork _uow;

    public BaiDangBoostSettingsService(IUnitOfWork uow) => _uow = uow;

    public async Task<int> GetThoiGianDayGioAsync()
    {
        var setting = await _uow.CauHinhHeThong.GetByKeyAsync(KhoaThoiGianDayGio);
        if (setting is not null && int.TryParse(setting.GiaTri, out var gio)) return gio;

        if (setting is null)
            await _uow.CauHinhHeThong.AddAsync(new CauHinhHeThong { Khoa = KhoaThoiGianDayGio, GiaTri = MacDinhGio.ToString() });
        else
            setting.GiaTri = MacDinhGio.ToString();

        await _uow.SaveChangesAsync();
        return MacDinhGio;
    }

    public async Task<int> CapNhatThoiGianDayGioAsync(int gio)
    {
        if (gio is < 1 or > 720)
            throw new DomainException("Thời gian đẩy bài phải từ 1 đến 720 giờ.");

        var setting = await _uow.CauHinhHeThong.GetByKeyAsync(KhoaThoiGianDayGio);
        if (setting is null)
            await _uow.CauHinhHeThong.AddAsync(new CauHinhHeThong { Khoa = KhoaThoiGianDayGio, GiaTri = gio.ToString() });
        else
            setting.GiaTri = gio.ToString();

        await _uow.SaveChangesAsync();
        return gio;
    }
}
