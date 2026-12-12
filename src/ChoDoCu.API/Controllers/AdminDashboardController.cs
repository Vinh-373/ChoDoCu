using ChoDoCu.API.Authorization;
using ChoDoCu.Application.Features.Dashboard.Interfaces;
using ChoDoCu.Domain.Constants;
using Microsoft.AspNetCore.Mvc;

namespace ChoDoCu.API.Controllers;

[ApiController]
[Route("api/admin/dashboard")]
[HasPermission(AppPermissions.DashboardXem)]
public sealed class AdminDashboardController(IAdminDashboardService dashboard) : ControllerBase
{
    [HttpGet("kpis")]
    public async Task<IActionResult> Kpis([FromQuery] string period = "week", CancellationToken cancellationToken = default)
    {
        if (period is not ("week" or "month" or "year" or "tuan" or "thang" or "nam"))
            return BadRequest(new { message = "Chu kỳ phải là week, month hoặc year." });
        return Ok(await dashboard.LayKpisAsync(period, cancellationToken));
    }

    [HttpGet("annual")]
    public async Task<IActionResult> Annual([FromQuery] int? year, CancellationToken cancellationToken = default)
    {
        var selectedYear = year ?? DateTime.Now.Year;
        if (selectedYear is < 2000 or > 2200)
            return BadRequest(new { message = "Năm phải nằm trong khoảng 2000–2200." });
        return Ok(await dashboard.LayTongQuanNamAsync(selectedYear, cancellationToken));
    }

    [HttpGet("transactions")]
    public async Task<IActionResult> Transactions([FromQuery] int take = 4, CancellationToken cancellationToken = default)
        => Ok(await dashboard.LayGiaoDichGanDayAsync(take, cancellationToken));

    [HttpGet("activity")]
    public async Task<IActionResult> Activity([FromQuery] int take = 4, CancellationToken cancellationToken = default)
        => Ok(await dashboard.LayHoatDongGanDayAsync(take, cancellationToken));
}
