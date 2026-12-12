using System.Security.Claims;
using ChoDoCu.Application.Features.Search.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace ChoDoCu.API.Controllers;

[ApiController]
[Route("api/tim-kiem")]
[Authorize]
public class TimKiemController : ControllerBase
{
    private readonly ITimKiemService _service;
    public TimKiemController(ITimKiemService service) => _service = service;

    [HttpGet("lich-su")]
    public async Task<IActionResult> LichSu([FromQuery] int soLuong = 10)
        => Ok(await _service.LichSuGanNhatAsync(GetUserId(), soLuong));

    /// <summary>Xóa một từ khóa trong lịch sử, hoặc toàn bộ nếu không truyền tuKhoa.</summary>
    [HttpDelete("lich-su")]
    public async Task<IActionResult> XoaLichSu([FromQuery] string? tuKhoa)
    {
        await _service.XoaLichSuAsync(GetUserId(), tuKhoa);
        return NoContent();
    }

    /// <summary>Từ khóa được tìm nhiều nhất 30 ngày qua (công khai).</summary>
    [AllowAnonymous]
    [HttpGet("pho-bien")]
    public async Task<IActionResult> PhoBien([FromQuery] int soLuong = 8) => Ok(await _service.PhoBienAsync(soLuong));

    private int GetUserId() => int.Parse(User.FindFirstValue(ClaimTypes.NameIdentifier)!);
}
