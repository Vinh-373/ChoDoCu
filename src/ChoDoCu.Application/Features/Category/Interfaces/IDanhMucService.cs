using ChoDoCu.Application.Features.Category.DTOs;

namespace ChoDoCu.Application.Features.Category.Interfaces;

public interface IDanhMucService
{
    Task<List<DanhMucResponse>> GetCayDanhMucAsync();
    Task<List<DanhMucResponse>> GetCayDanhMucDangHoatDongAsync();
    Task<int> GetTongSoAsync();
    Task<int> GetSoDangHoatDongAsync();
    Task<int> GetSoNgungHoatDongAsync();
    Task<int> GetSoDanhMucChinhAsync();
    Task<List<ThuocTinhDanhMucResponse>> GetThuocTinhDanhMucAsync(int idDanhMuc, int? idHang);
    Task<List<ThuocTinhDanhMucResponse>> GetAllThuocTinhAsync();
    Task<ThuocTinhDanhMucResponse> TaoThuocTinhAsync(TaoThuocTinhDanhMucRequest request);
    Task GanThuocTinhAsync(int idDanhMuc, IReadOnlyCollection<int> idsThuocTinh);
    Task<DanhMucResponse> TaoAsync(TaoDanhMucRequest request);
    Task<DanhMucResponse> CapNhatAsync(int id, CapNhatDanhMucRequest request);
    Task XoaAsync(int id);
}
