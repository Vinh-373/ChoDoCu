using ChoDoCu.Application.Common.Interfaces;
using ChoDoCu.Application.Common.Validation;
using ChoDoCu.Application.Features.Auth.DTOs;
using ChoDoCu.Application.Features.Auth.Services;
using ChoDoCu.Application.Features.Auth.Validators;
using ChoDoCu.Application.Features.Post;
using ChoDoCu.Application.Features.Post.DTOs;
using ChoDoCu.Application.Features.Post.Validators;
using ChoDoCu.Application.Features.Quota;
using ChoDoCu.Domain.Entities;
using ChoDoCu.Domain.Interfaces;
using FluentValidation;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Moq;

namespace ChoDoCu.UnitTests;

internal static class TestSupport
{
    public static Mock<UserManager<NguoiDung>> CreateUserManager()
    {
        var store = new Mock<IUserStore<NguoiDung>>();
        return new Mock<UserManager<NguoiDung>>(
            store.Object,
            Options.Create(new IdentityOptions()),
            new PasswordHasher<NguoiDung>(),
            Array.Empty<IUserValidator<NguoiDung>>(),
            Array.Empty<IPasswordValidator<NguoiDung>>(),
            new UpperInvariantLookupNormalizer(),
            new IdentityErrorDescriber(),
            Mock.Of<IServiceProvider>(),
            Mock.Of<ILogger<UserManager<NguoiDung>>>());
    }

    public static Mock<RoleManager<IdentityRole<int>>> CreateRoleManager()
    {
        var store = new Mock<IRoleStore<IdentityRole<int>>>();
        return new Mock<RoleManager<IdentityRole<int>>>(
            store.Object,
            Array.Empty<IRoleValidator<IdentityRole<int>>>(),
            new UpperInvariantLookupNormalizer(),
            new IdentityErrorDescriber(),
            Mock.Of<ILogger<RoleManager<IdentityRole<int>>>>());
    }

    public static AuthService CreateAuthService(
        Mock<IUnitOfWork> uow,
        Mock<UserManager<NguoiDung>> userManager,
        Mock<RoleManager<IdentityRole<int>>> roleManager,
        Mock<IJwtService>? jwt = null,
        Mock<IEmailService>? email = null)
    {
        jwt ??= new Mock<IJwtService>();
        email ??= new Mock<IEmailService>();
        var google = new Mock<IGoogleTokenVerifier>();
        jwt.Setup(x => x.TaoToken(
                It.IsAny<NguoiDung>(),
                It.IsAny<IEnumerable<string>>(),
                It.IsAny<IEnumerable<string>>()))
            .Returns(new JwtToken("unit-test-token", DateTime.UtcNow.AddHours(1)));
        userManager.Setup(x => x.GetRolesAsync(It.IsAny<NguoiDung>()))
            .ReturnsAsync(new List<string> { "User" });
        userManager.Setup(x => x.GetClaimsAsync(It.IsAny<NguoiDung>()))
            .ReturnsAsync(new List<System.Security.Claims.Claim>());
        roleManager.Setup(x => x.FindByNameAsync(It.IsAny<string>()))
            .ReturnsAsync((IdentityRole<int>?)null);
        return new AuthService(
            uow.Object,
            userManager.Object,
            roleManager.Object,
            jwt.Object,
            new DangKyRequestValidator(),
            new DangNhapRequestValidator(),
            new DoiMatKhauRequestValidator(),
            new QuenMatKhauRequestValidator(),
            new DatLaiMatKhauRequestValidator(),
            email.Object,
            google.Object,
            Mock.Of<ILogger<AuthService>>(),
            Options.Create(new BaiDangSettings()));
    }

    public static void SetupExecuteTransaction(Mock<IUnitOfWork> uow)
    {
        uow.Setup(x => x.ExecuteInTransactionAsync(It.IsAny<Func<Task<bool>>>()))
            .Returns<Func<Task<bool>>>(operation => operation());
    }

    public static IValidator<TaoBaiDangRequest> PostValidator() =>
        new TaoBaiDangRequestValidator();
}
