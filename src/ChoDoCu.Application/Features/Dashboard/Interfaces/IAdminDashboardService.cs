using ChoDoCu.Application.Features.Dashboard.DTOs;

namespace ChoDoCu.Application.Features.Dashboard.Interfaces;

public interface IAdminDashboardService
{
    Task<AdminDashboardKpisResponse> LayKpisAsync(string period, CancellationToken cancellationToken = default);
    Task<AdminDashboardOverviewResponse> LayTongQuanNamAsync(int year, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<AdminDashboardTransactionResponse>> LayGiaoDichGanDayAsync(int take, CancellationToken cancellationToken = default);
    Task<IReadOnlyList<AdminDashboardActivityResponse>> LayHoatDongGanDayAsync(int take, CancellationToken cancellationToken = default);
}
