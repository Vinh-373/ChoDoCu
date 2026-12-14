using ChoDoCu.Domain.Constants;
using ChoDoCu.API.Authorization;
using ChoDoCu.Application.Features.Category.DTOs;
using ChoDoCu.Application.Features.Category.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ChoDoCu.API.Controllers;

[ApiController]
[Route("api/danh-muc")]
public class DanhMucController : ControllerBase
{
    private readonly IDanhMucService _service;
    public DanhMucController(IDanhMucService service) => _service = service;

    [HttpGet]
    public async Task<IActionResult> GetCay() => Ok(await _service.GetCayDanhMucAsync());

    [HttpGet("dang-hoat-dong")]
    public async Task<IActionResult> GetCayDangHoatDong()
        => Ok(await _service.GetCayDanhMucDangHoatDongAsync());

    [HasPermission(AppPermissions.DanhMucQuanLy)]
    [HttpGet("admin/danh-sach")]
    public async Task<IActionResult> GetDanhSachQuanTri() => Ok(await _service.GetCayDanhMucAsync());

    [HasPermission(AppPermissions.DanhMucQuanLy)]
    [HttpGet("admin/tong-so")]
    public async Task<IActionResult> GetTongSo() => Ok(await _service.GetTongSoAsync());

    [HasPermission(AppPermissions.DanhMucQuanLy)]
    [HttpGet("admin/dang-hoat-dong")]
    public async Task<IActionResult> GetSoDangHoatDong() => Ok(await _service.GetSoDangHoatDongAsync());

    [HasPermission(AppPermissions.DanhMucQuanLy)]
    [HttpGet("admin/ngung-hoat-dong")]
    public async Task<IActionResult> GetSoNgungHoatDong() => Ok(await _service.GetSoNgungHoatDongAsync());

    [HasPermission(AppPermissions.DanhMucQuanLy)]
    [HttpGet("admin/danh-muc-chinh")]
    public async Task<IActionResult> GetSoDanhMucChinh() => Ok(await _service.GetSoDanhMucChinhAsync());

    [HttpGet("{id:int}/thuoc-tinh")]
    public async Task<IActionResult> GetThuocTinh(int id, [FromQuery] int? idHang)
        => Ok(await _service.GetThuocTinhDanhMucAsync(id, idHang));

    [HasPermission(AppPermissions.DanhMucQuanLy)]
    [HttpGet("thuoc-tinh")]
    public async Task<IActionResult> GetAllThuocTinh()
        => Ok(await _service.GetAllThuocTinhAsync());

    [HasPermission(AppPermissions.DanhMucQuanLy)]
    [HttpPost("thuoc-tinh")]
    public async Task<IActionResult> TaoThuocTinh(TaoThuocTinhDanhMucRequest request)
        => StatusCode(StatusCodes.Status201Created, await _service.TaoThuocTinhAsync(request));

    [HasPermission(AppPermissions.DanhMucQuanLy)]
    [HttpPut("{id:int}/thuoc-tinh")]
    public async Task<IActionResult> GanThuocTinh(int id, GanThuocTinhDanhMucRequest request)
    {
        await _service.GanThuocTinhAsync(id, request.IdsThuocTinh);
        return Ok(await _service.GetThuocTinhDanhMucAsync(id, null));
    }

    [HasPermission(AppPermissions.DanhMucQuanLy)]
    [HttpPost]
    public async Task<IActionResult> Tao(TaoDanhMucRequest request)
        => StatusCode(StatusCodes.Status201Created, await _service.TaoAsync(request));

    [HasPermission(AppPermissions.DanhMucQuanLy)]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> CapNhat(int id, CapNhatDanhMucRequest request)
        => Ok(await _service.CapNhatAsync(id, request));

    [HasPermission(AppPermissions.DanhMucQuanLy)]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Xoa(int id)
    {
        await _service.XoaAsync(id);
        return NoContent();
    }
}
