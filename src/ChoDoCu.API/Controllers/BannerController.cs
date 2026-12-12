using ChoDoCu.Domain.Constants;
using ChoDoCu.API.Authorization;
using ChoDoCu.Application.Features.Banner.DTOs;
using ChoDoCu.Application.Features.Banner.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ChoDoCu.API.Controllers;

[ApiController]
[Route("api/banner")]
public class BannerController : ControllerBase
{
    private readonly IBannerService _service;
    public BannerController(IBannerService service) => _service = service;

    [HttpGet]
    /// <summary>Banner công khai: chỉ trả về banner đang kích hoạt.</summary>
    public async Task<IActionResult> DanhSach([FromQuery] string? viTri) => Ok(await _service.DanhSachAsync(viTri));

    /// <summary>Quản trị: lấy toàn bộ banner kể cả đã tắt.</summary>
    [HasPermission(AppPermissions.BannerQuanLy)]
    [HttpGet("admin")]
    public async Task<IActionResult> DanhSachQuanTri([FromQuery] string? viTri)
        => Ok(await _service.DanhSachAsync(viTri, chiHoatDong: false));

    [HasPermission(AppPermissions.BannerQuanLy)]
    [HttpPatch("{id:int}/trang-thai")]
    public async Task<IActionResult> CapNhatTrangThai(int id, CapNhatTrangThaiBannerRequest request)
        => Ok(await _service.CapNhatTrangThaiAsync(id, request.TrangThai));

    [HasPermission(AppPermissions.BannerQuanLy)]
    [HttpPost]
    public async Task<IActionResult> Tao(TaoBannerRequest request)
        => StatusCode(StatusCodes.Status201Created, await _service.TaoAsync(request));

    [HasPermission(AppPermissions.BannerQuanLy)]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Xoa(int id)
    {
        await _service.XoaAsync(id);
        return NoContent();
    }
}
