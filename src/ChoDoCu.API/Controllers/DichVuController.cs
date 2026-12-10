using ChoDoCu.Application.Features.Service.DTOs;
using ChoDoCu.Application.Features.Service.Interfaces;
using Microsoft.AspNetCore.Mvc;
using ChoDoCu.API.Authorization;
using ChoDoCu.Domain.Constants;
using System.ComponentModel.DataAnnotations;
namespace ChoDoCu.API.Controllers;

[ApiController]
[Route("api/dich-vu")]
public class DichVuController : ControllerBase
{
    private readonly IDichVuService _service;
    public DichVuController(IDichVuService service) => _service = service;

    // Lấy danh sách các gói dịch vụ đang hoạt động
    [HttpGet]
    public async Task<IActionResult> DanhSach() => Ok(await _service.DanhSachAsync());

    // Lấy danh sách các gói dịch vụ cho quản trị viên (Admin)
    [HasPermission(AppPermissions.DichVuXem)]
    [HttpGet("quan-tri")]
    public async Task<IActionResult> DanhSachQuanTri()
        => Ok(await _service.DanhSachQuanTriAsync());

    // Tổng số bản ghi thanh toán thành công cho giao dịch mua gói dịch vụ.
    [HasPermission(AppPermissions.DichVuXem)]
    [HttpGet("quan-tri/thong-ke/luot-mua-thanh-cong")]
    public async Task<IActionResult> DemLuotMuaThanhCong()
        => Ok(await _service.DemLuotMuaThanhCongAsync());

    // Gói được mua nhiều nhất, xếp hạng theo số bản ghi thanh toán thành công.
    [HasPermission(AppPermissions.DichVuXem)]
    [HttpGet("quan-tri/thong-ke/goi-duoc-mua-nhieu-nhat")]
    public async Task<IActionResult> LayGoiDuocMuaNhieuNhat()
        => Ok(await _service.LayGoiDuocMuaNhieuNhatAsync());

    [HasPermission(AppPermissions.DichVuXem)]
    [HttpGet("quan-tri/thong-ke/doanh-thu-nam")]
    public async Task<IActionResult> LayDoanhThuNam([FromQuery, Range(1, 9998)] int nam)
        => Ok(await _service.LayDoanhThuNamAsync(nam));

    // Tạo mới một gói dịch vụ
    [HasPermission(AppPermissions.DichVuThem)]
    [HttpPost ]
    public async Task<IActionResult> Tao(TaoDichVuRequest request)
        => StatusCode(StatusCodes.Status201Created, await _service.TaoAsync(request));

    // Cập nhật thông tin gói dịch vụ
    [HasPermission(AppPermissions.DichVuSua)]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> CapNhat(int id, CapNhatDichVuRequest request)
        => Ok(await _service.CapNhatAsync(id, request));

    // Ngừng bán một gói dịch vụ (thay đổi trạng thái thành "NgungHoatDong")
    [HasPermission(AppPermissions.DichVuXoa)]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> NgungBan(int id)
    {
        await _service.XoaAsync(id);
        return NoContent();
    }

    // Kích hoạt lại gói đã ngừng bán; dùng cùng quyền sửa gói dịch vụ.
    [HasPermission(AppPermissions.DichVuSua)]
    [HttpPut("{id:int}/kich-hoat")]
    public async Task<IActionResult> KichHoat(int id)
    {
        await _service.KichHoatAsync(id);
        return NoContent();
    }
}
