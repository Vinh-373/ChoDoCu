using ChoDoCu.Application.Features.Quota.DTOs;

namespace ChoDoCu.Application.Features.Quota;

public interface ILuotService
{
    Task<ThongTinLuotResponse> LayThongTinAsync(int idNguoiDung);
    Task<int?> TruLuotDangAsync(int idNguoiDung);
    Task TruLuotDayAsync(int idNguoiDung);
    Task HoanLuotDangAsync(int idNguoiDung, int? idMuaDichVu);
}
