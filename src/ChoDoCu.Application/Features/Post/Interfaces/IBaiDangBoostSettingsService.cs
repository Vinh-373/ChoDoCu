namespace ChoDoCu.Application.Features.Post.Interfaces;

public interface IBaiDangBoostSettingsService
{
    Task<int> GetThoiGianDayGioAsync();
    Task<int> CapNhatThoiGianDayGioAsync(int gio);
}
