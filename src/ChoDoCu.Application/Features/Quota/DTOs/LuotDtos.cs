namespace ChoDoCu.Application.Features.Quota.DTOs;

public record ThongTinLuotResponse(
    int TongLuotDang,
    int TongLuotDay,
    int LuotDangMienPhi,
    int LuotDayMienPhi,
    DateTime NgayLamMoiMienPhi,
    List<GoiLuotResponse> Goi);

public record GoiLuotResponse(
    int IdMuaDichVu,
    string TenDichVu,
    int LuotDangConLai,
    int LuotDayConLai,
    DateTime NgayHetHan);
