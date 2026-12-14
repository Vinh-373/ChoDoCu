using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using ChoDoCu.Application.Common.Models;
using ChoDoCu.Application.Features.Post.DTOs;
using ChoDoCu.Application.Features.Post.Interfaces;
using ChoDoCu.Application.Features.Payment.Interfaces;
using ChoDoCu.Domain.Constants;
using ChoDoCu.Domain.Entities;
using ChoDoCu.Domain.Exceptions;
using ChoDoCu.Infrastructure.Data;
using FluentAssertions;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.IdentityModel.Tokens;
using Moq;

namespace ChoDoCu.IntegrationTests;

public class ApiIntegrationTests
{
    [Fact(DisplayName = "TC21 - Thao tác lên tin người khác trả 403")]
    public async Task TC21_ThaoTacTinCuaNguoiKhac_Tra403()
    {
        using var factory = new TestApiFactory();
        factory.BaiDang.Setup(x => x.AnAsync(84, 31))
            .ThrowsAsync(new ForbiddenException("Bạn không có quyền thao tác với tin đăng này."));
        using var client = factory.CreateClient();
        await factory.SeedUserAsync(31);
        client.DefaultRequestHeaders.Authorization = Bearer(factory, 31);

        var response = await client.PutAsync("/api/bai-dang/84/an", null);

        response.StatusCode.Should().Be(System.Net.HttpStatusCode.Forbidden);
        factory.BaiDang.Verify(x => x.AnAsync(84, 31), Times.Once);
    }

    [Fact(DisplayName = "TC22 - Không đăng nhập không thể xem tin của tôi")]
    public async Task TC22_TinCuaToiKhongToken_Tra401()
    {
        using var factory = new TestApiFactory();
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/bai-dang/cua-toi");

        response.StatusCode.Should().Be(System.Net.HttpStatusCode.Unauthorized);
    }

    [Fact(DisplayName = "TC12 - API tìm kiếm báo lỗi với khoảng giá không hợp lệ")]
    public async Task TC12_KhoangGiaSai_Tra400()
    {
        using var factory = new TestApiFactory();
        factory.BaiDang.Setup(x => x.TimKiemAsync(
                null, null, null, null, 20_000_000, 1_000_000, "uuTien", 1, 20))
            .ThrowsAsync(new DomainException("Giá từ không được lớn hơn giá đến."));
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/bai-dang?giaTu=20000000&giaDen=1000000");

        response.StatusCode.Should().Be(System.Net.HttpStatusCode.BadRequest);
    }

    [Fact(DisplayName = "TC23 - API quản trị từ chối user và cho phép admin có quyền")]
    public async Task TC23_QuanTriTin_PhanQuyenTheoClaim()
    {
        using var factory = new TestApiFactory();
        factory.BaiDang.Setup(x => x.DanhSachQuanTriAsync(
                null, null, null, 1, 20))
            .ReturnsAsync(new PagedResult<BaiDangQuanTriResponse>(
                Array.Empty<BaiDangQuanTriResponse>(), 0, 1, 20));
        using var client = factory.CreateClient();
        await factory.SeedUserAsync(31);
        await factory.SeedUserAsync(32);

        client.DefaultRequestHeaders.Authorization = Bearer(factory, 31);
        var forbidden = await client.GetAsync("/api/bai-dang/quan-tri");
        client.DefaultRequestHeaders.Authorization = Bearer(factory, 32, AppPermissions.BaiDangDuyet);
        var allowed = await client.GetAsync("/api/bai-dang/quan-tri");

        forbidden.StatusCode.Should().Be(System.Net.HttpStatusCode.Forbidden);
        allowed.StatusCode.Should().Be(System.Net.HttpStatusCode.OK);
    }

    [Fact(DisplayName = "TC26 - API callback VNPay từ chối chữ ký sai theo giao thức")]
    public async Task TC26_CallbackVnPaySaiChuKy_TraMa97()
    {
        using var factory = new TestApiFactory();
        factory.ThanhToan
            .Setup(x => x.XuLyCallbackAsync("VNPay", It.IsAny<IReadOnlyDictionary<string, string>>()))
            .ThrowsAsync(new DomainException("Checksum callback VNPay không hợp lệ."));
        using var client = factory.CreateClient();

        var response = await client.GetAsync("/api/thanh-toan/callback/vnpay-ipn?vnp_SecureHash=invalid");

        response.StatusCode.Should().Be(System.Net.HttpStatusCode.OK);
        (await response.Content.ReadAsStringAsync()).Should().Contain("\"RspCode\":\"97\"");
    }

    [Fact(DisplayName = "TC31 - Bỏ quyền duyệt tin làm Moderator bị 403")]
    public async Task TC31_ModeratorMatQuyenDuyetTin_BiTuChoi()
    {
        using var factory = new TestApiFactory();
        factory.BaiDang.Setup(x => x.DanhSachQuanTriAsync(
                null, null, null, 1, 20))
            .ReturnsAsync(new PagedResult<BaiDangQuanTriResponse>(
                Array.Empty<BaiDangQuanTriResponse>(), 0, 1, 20));
        factory.BaiDang.Setup(x => x.DuyetAsync(75)).Returns(Task.CompletedTask);
        using var client = factory.CreateClient();
        await factory.SeedUserAsync(33);
        await factory.SeedUserAsync(34);

        client.DefaultRequestHeaders.Authorization = Bearer(factory, 33);
        var moderator = await client.GetAsync("/api/bai-dang/quan-tri");
        client.DefaultRequestHeaders.Authorization = Bearer(factory, 34, AppPermissions.BaiDangDuyet);
        var admin = await client.GetAsync("/api/bai-dang/quan-tri");
        var approve = await client.PutAsync("/api/bai-dang/75/duyet", null);

        moderator.StatusCode.Should().Be(System.Net.HttpStatusCode.Forbidden);
        admin.StatusCode.Should().Be(System.Net.HttpStatusCode.OK);
        approve.StatusCode.Should().Be(System.Net.HttpStatusCode.NoContent);
    }

    private static System.Net.Http.Headers.AuthenticationHeaderValue Bearer(
        TestApiFactory factory, int userId, params string[] permissions) =>
        new("Bearer", CreateToken(factory, userId, permissions));

    private static string CreateToken(TestApiFactory factory, int userId, IReadOnlyCollection<string> permissions)
    {
        var options = factory.Services
            .GetRequiredService<Microsoft.Extensions.Options.IOptionsMonitor<JwtBearerOptions>>()
            .Get(JwtBearerDefaults.AuthenticationScheme);
        var validation = options.TokenValidationParameters;
        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, userId.ToString()),
            new(ClaimTypes.Name, $"test-user-{userId}")
        };
        claims.AddRange(permissions.Select(permission => new Claim(AppPermissions.ClaimType, permission)));
        var token = new JwtSecurityToken(
            validation.ValidIssuer,
            validation.ValidAudience,
            claims,
            expires: DateTime.UtcNow.AddMinutes(10),
            signingCredentials: new SigningCredentials(
                (SecurityKey)validation.IssuerSigningKey!,
                SecurityAlgorithms.HmacSha256));
        return new JwtSecurityTokenHandler().WriteToken(token);
    }

    private sealed class TestApiFactory : WebApplicationFactory<Program>
    {
        public const string JwtKey = "unit-integration-test-key-must-have-32-bytes-minimum";
        public const string JwtIssuer = "ChoDoCu.IntegrationTests";
        public const string JwtAudience = "ChoDoCu.IntegrationTests.Client";

        public Mock<IBaiDangService> BaiDang { get; } = new();
        public Mock<IThanhToanService> ThanhToan { get; } = new();

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            builder.ConfigureAppConfiguration((_, configuration) =>
                configuration.AddInMemoryCollection(new Dictionary<string, string?>
                {
                    ["Jwt:Key"] = JwtKey,
                    ["Jwt:Issuer"] = JwtIssuer,
                    ["Jwt:Audience"] = JwtAudience,
                    ["Jwt:ExpireMinutes"] = "10"
                }));

            builder.ConfigureServices(services =>
            {
                services.RemoveAll<DbContextOptions<ApplicationDbContext>>();
                services.RemoveAll<IDbContextOptionsConfiguration<ApplicationDbContext>>();
                services.AddDbContext<ApplicationDbContext>(options =>
                    options.UseInMemoryDatabase($"integration-{Guid.NewGuid():N}"));

                services.RemoveAll<IBaiDangService>();
                services.AddSingleton(BaiDang.Object);
                services.RemoveAll<IThanhToanService>();
                services.AddSingleton(ThanhToan.Object);
            });
        }

        public async Task SeedUserAsync(int id)
        {
            using var scope = Services.CreateScope();
            var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
            await context.Database.EnsureCreatedAsync();
            if (!await context.Users.AnyAsync(user => user.Id == id))
            {
                context.Users.Add(new NguoiDung
                {
                    Id = id,
                    UserName = $"integration-{id}",
                    Email = $"integration-{id}@example.test",
                    HoTen = $"Test user {id}"
                });
                await context.SaveChangesAsync();
            }
        }
    }
}
