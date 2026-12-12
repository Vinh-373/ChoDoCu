using ChoDoCu.Application.Features.Dashboard.DTOs;
using ChoDoCu.Application.Features.Dashboard.Interfaces;
using ChoDoCu.Domain.Enums;
using ChoDoCu.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace ChoDoCu.Infrastructure.Services;

public sealed class AdminDashboardService(ApplicationDbContext context) : IAdminDashboardService
{
    public async Task<AdminDashboardKpisResponse> LayKpisAsync(string period, CancellationToken cancellationToken = default)
    {
        var (from, to) = GetPeriodRange(period, DateTime.Now);
        var posts = context.BaiDangs.Where(x => x.NgayDang >= from && x.NgayDang < to);
        var users = context.Users.Where(x => x.NgayTao >= from && x.NgayTao < to);
        var reports = context.BaoCaos.Where(x => x.NgayTao >= from && x.NgayTao < to);
        var payments = context.ThanhToans.Where(x => x.TrangThai == TrangThaiThanhToan.ThanhCong
            && x.NgayThanhToan != null && x.NgayThanhToan >= from && x.NgayThanhToan < to);

        var revenue = await payments.Select(x => (decimal?)x.TongTien).SumAsync(cancellationToken) ?? 0m;
        return new AdminDashboardKpisResponse(
            await posts.CountAsync(cancellationToken),
            await users.CountAsync(cancellationToken),
            await reports.CountAsync(cancellationToken),
            revenue);
    }

    public async Task<AdminDashboardOverviewResponse> LayTongQuanNamAsync(int year, CancellationToken cancellationToken = default)
    {
        if (year is < 2000 or > 2200) throw new ArgumentOutOfRangeException(nameof(year));
        var start = new DateTime(year, 1, 1);
        var end = start.AddYears(1);

        var userRows = await context.Users.Where(x => x.NgayTao >= start && x.NgayTao < end)
            .GroupBy(x => x.NgayTao.Month)
            .Select(group => new { Month = group.Key, Count = group.Count() })
            .ToListAsync(cancellationToken);
        var postRows = await context.BaiDangs.Where(x => x.NgayDang >= start && x.NgayDang < end)
            .GroupBy(x => x.NgayDang.Month)
            .Select(group => new { Month = group.Key, Count = group.Count() })
            .ToListAsync(cancellationToken);
        var revenueRows = await context.ThanhToans
            .Where(payment => payment.TrangThai == TrangThaiThanhToan.ThanhCong
                && payment.NgayThanhToan != null
                && payment.NgayThanhToan >= start
                && payment.NgayThanhToan < end)
            .GroupBy(payment => payment.NgayThanhToan!.Value.Month)
            .Select(group => new { Month = group.Key, Amount = group.Sum(payment => payment.TongTien) })
            .ToListAsync(cancellationToken);
        var monthlyUsers = userRows.ToDictionary(x => x.Month, x => x.Count);
        var monthlyPosts = postRows.ToDictionary(x => x.Month, x => x.Count);
        var monthlyRevenue = revenueRows.ToDictionary(x => x.Month, x => x.Amount);
        var monthly = Enumerable.Range(1, 12)
            .Select(month => new AdminDashboardMonthResponse(
                month,
                monthlyUsers.GetValueOrDefault(month),
                monthlyPosts.GetValueOrDefault(month),
                monthlyRevenue.GetValueOrDefault(month)))
            .ToList();

        var totalPosts = await context.BaiDangs.CountAsync(cancellationToken);
        var totalUsers = await context.Users.CountAsync(cancellationToken);
        var categoryRows = await context.DanhMucs
            .AsNoTracking()
            .Select(category => new { category.Id, category.IdDanhMucCha, category.TenDanhMuc })
            .ToListAsync(cancellationToken);
        var categoryById = categoryRows.ToDictionary(category => category.Id);
        var rootCounts = categoryRows
            .Where(category => category.IdDanhMucCha is null)
            .ToDictionary(category => category.Id, _ => 0);
        var directCategoryCounts = await context.BaiDangs
            .AsNoTracking()
            .GroupBy(post => post.IdDanhMuc)
            .Select(group => new { CategoryId = group.Key, Count = group.Count() })
            .ToListAsync(cancellationToken);

        foreach (var item in directCategoryCounts)
        {
            var currentId = item.CategoryId;
            var visited = new HashSet<int>();
            while (categoryById.TryGetValue(currentId, out var category)
                   && category.IdDanhMucCha is int parentId
                   && visited.Add(currentId))
            {
                currentId = parentId;
            }

            if (rootCounts.ContainsKey(currentId))
                rootCounts[currentId] += item.Count;
        }

        var categories = categoryRows
            .Where(category => category.IdDanhMucCha is null && rootCounts[category.Id] > 0)
            .Select(category => new
            {
                category.TenDanhMuc,
                Count = rootCounts[category.Id]
            })
            .OrderByDescending(category => category.Count)
            .Select(category => new AdminDashboardCategoryResponse(
                category.TenDanhMuc,
                category.Count,
                totalPosts == 0 ? 0 : Math.Round(category.Count * 100m / totalPosts, 1)))
            .ToList();

        return new AdminDashboardOverviewResponse(totalPosts, totalUsers, monthly, categories);
    }

    public async Task<IReadOnlyList<AdminDashboardTransactionResponse>> LayGiaoDichGanDayAsync(
        int take,
        CancellationToken cancellationToken = default)
    {
        take = Math.Clamp(take, 1, 20);
        return await context.ThanhToans
            .AsNoTracking()
            .OrderByDescending(x => x.NgayTao)
            .Take(take)
            .Select(x => new AdminDashboardTransactionResponse(
                x.Id,
                x.MaGiaoDichNgoai ?? $"GD-{x.Id}",
                x.MuaDichVu.NguoiDung.HoTen,
                x.MuaDichVu.DichVu.TenDichVu,
                x.TongTien,
                x.TrangThai.ToString(),
                x.NgayTao))
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<AdminDashboardActivityResponse>> LayHoatDongGanDayAsync(
        int take,
        CancellationToken cancellationToken = default)
    {
        take = Math.Clamp(take, 1, 20);
        return await context.BaoCaos
            .AsNoTracking()
            .OrderByDescending(x => x.NgayTao)
            .Take(take)
            .Select(x => new AdminDashboardActivityResponse(
                x.Id,
                x.BaiDang == null ? "Bài đăng đã bị gỡ" : x.BaiDang.TieuDe,
                x.NoiDung ?? string.Empty,
                x.TrangThai,
                x.NgayTao))
            .ToListAsync(cancellationToken);
    }

    private static (DateTime From, DateTime To) GetPeriodRange(string period, DateTime now)
    {
        var to = now.Date.AddDays(1);
        return period.Trim().ToLowerInvariant() switch
        {
            "week" or "tuan" => (now.Date.AddDays(-(((int)now.DayOfWeek + 6) % 7)), to),
            "month" or "thang" => (new DateTime(now.Year, now.Month, 1), to),
            "year" or "nam" => (new DateTime(now.Year, 1, 1), to),
            _ => throw new ArgumentException("Chu kỳ phải là week, month hoặc year.", nameof(period))
        };
    }
}
