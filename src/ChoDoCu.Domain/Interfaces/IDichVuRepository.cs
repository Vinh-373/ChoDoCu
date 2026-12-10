using ChoDoCu.Domain.Entities;
using ChoDoCu.Domain.Models;

namespace ChoDoCu.Domain.Interfaces;

public interface IDichVuRepository : IRepository<DichVu>
{
    Task<IReadOnlyList<DichVu>> DanhSachDangHoatDongAsync();// Danh sách 
    Task<IReadOnlyList<DichVu>> DanhSachQuanTriAsync();
    Task<int> DemLuotMuaThanhCongAsync();
    Task<DichVuMuaThongKe> LayGoiDuocMuaNhieuNhatAsync();
    Task<IReadOnlyList<ChoDoCu.Domain.Models.DichVuDoanhThuThangThongKe>> LayDoanhThuTheoThangAsync(DateTime tuNgay, DateTime denNgay);
}
