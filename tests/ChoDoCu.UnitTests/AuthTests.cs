using ChoDoCu.Application.Common.Interfaces;
using ChoDoCu.Application.Features.Auth.DTOs;
using ChoDoCu.Application.Features.Auth.Validators;
using ChoDoCu.Application.Features.Account.Services;
using ChoDoCu.Application.Features.Quota;
using ChoDoCu.Domain.Constants;
using ChoDoCu.Domain.Entities;
using ChoDoCu.Domain.Enums;
using ChoDoCu.Domain.Exceptions;
using ChoDoCu.Domain.Interfaces;
using FluentAssertions;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Logging;
using Moq;

namespace ChoDoCu.UnitTests;

public class AuthTests
{
    private static DangKyRequest ValidRegistration(string email = "test01@example.com") =>
        new("Người thử", email, "0912345678", "Test@123", DateTime.Today.AddYears(-20), "Nam");

    [Fact(DisplayName = "TC01 - Đăng ký hợp lệ tạo tài khoản User với lượt miễn phí")]
    public async Task TC01_DangKyHopLe_TaoTaiKhoanUserVaLuotMienPhi()
    {
        var uow = new Mock<IUnitOfWork>();
        var users = TestSupport.CreateUserManager();
        var roles = TestSupport.CreateRoleManager();
        NguoiDung? createdUser = null;
        uow.Setup(x => x.NguoiDungs.SoDienThoaiDaTonTaiAsync("0912345678")).ReturnsAsync(false);
        users.Setup(x => x.FindByEmailAsync("test01@example.com")).ReturnsAsync((NguoiDung?)null);
        users.Setup(x => x.CreateAsync(It.IsAny<NguoiDung>(), "Test@123"))
            .Callback<NguoiDung, string>((user, _) => createdUser = user)
            .ReturnsAsync(IdentityResult.Success);
        users.Setup(x => x.AddToRoleAsync(It.IsAny<NguoiDung>(), AppRoles.User))
            .ReturnsAsync(IdentityResult.Success);

        var result = await TestSupport.CreateAuthService(uow, users, roles).DangKyAsync(ValidRegistration());

        result.IsSuccess.Should().BeTrue();
        result.Data!.Roles.Should().Contain(AppRoles.User);
        createdUser.Should().NotBeNull();
        createdUser!.LuotDang.Should().Be(3);
        createdUser.LuotDay.Should().Be(3);
    }

    [Fact(DisplayName = "TC02 - Đăng ký email đã có trả lỗi và không tạo tài khoản")]
    public async Task TC02_DangKyEmailTrung_TraVeLoi()
    {
        var uow = new Mock<IUnitOfWork>();
        var users = TestSupport.CreateUserManager();
        var roles = TestSupport.CreateRoleManager();
        users.Setup(x => x.FindByEmailAsync("test01@example.com"))
            .ReturnsAsync(new NguoiDung { Email = "test01@example.com" });

        var result = await TestSupport.CreateAuthService(uow, users, roles).DangKyAsync(ValidRegistration());

        result.IsSuccess.Should().BeFalse();
        result.Error.Should().Be("Email đã được sử dụng.");
        users.Verify(x => x.CreateAsync(It.IsAny<NguoiDung>(), It.IsAny<string>()), Times.Never);
    }

    [Fact(DisplayName = "TC03 - Mật khẩu yếu không hợp lệ")]
    public void TC03_DangKyMatKhauYeu_BiValidatorTuChoi()
    {
        var request = ValidRegistration() with { MatKhau = "abc123" };

        var result = new DangKyRequestValidator().Validate(request);

        result.IsValid.Should().BeFalse();
        result.Errors.Should().Contain(x => x.PropertyName == nameof(DangKyRequest.MatKhau));
    }

    [Fact(DisplayName = "TC04 - Đăng nhập đúng thông tin trả JWT")]
    public async Task TC04_DangNhapDungThongTin_TraJwt()
    {
        var uow = new Mock<IUnitOfWork>();
        var users = TestSupport.CreateUserManager();
        var roles = TestSupport.CreateRoleManager();
        var user = new NguoiDung { Id = 17, Email = "buyer@example.com", HoTen = "Người mua" };
        users.Setup(x => x.FindByEmailAsync(user.Email)).ReturnsAsync(user);
        users.Setup(x => x.IsLockedOutAsync(user)).ReturnsAsync(false);
        users.Setup(x => x.CheckPasswordAsync(user, "User@123")).ReturnsAsync(true);
        users.Setup(x => x.ResetAccessFailedCountAsync(user)).ReturnsAsync(IdentityResult.Success);

        var result = await TestSupport.CreateAuthService(uow, users, roles)
            .DangNhapAsync(new DangNhapRequest(user.Email!, "User@123"));

        result.IsSuccess.Should().BeTrue();
        result.Data!.Token.Should().Be("unit-test-token");
    }

    [Fact(DisplayName = "TC05 - Đăng nhập sai mật khẩu báo thông tin không đúng")]
    public async Task TC05_DangNhapSaiMatKhau_TraLoiChung()
    {
        var uow = new Mock<IUnitOfWork>();
        var users = TestSupport.CreateUserManager();
        var user = new NguoiDung { Email = "buyer@example.com" };
        users.Setup(x => x.FindByEmailAsync(user.Email)).ReturnsAsync(user);
        users.Setup(x => x.IsLockedOutAsync(user)).ReturnsAsync(false);
        users.Setup(x => x.CheckPasswordAsync(user, "Sai@123")).ReturnsAsync(false);
        users.Setup(x => x.AccessFailedAsync(user)).ReturnsAsync(IdentityResult.Success);
        users.Setup(x => x.IsLockedOutAsync(user)).ReturnsAsync(false);

        var result = await TestSupport.CreateAuthService(uow, users, TestSupport.CreateRoleManager())
            .DangNhapAsync(new DangNhapRequest(user.Email!, "Sai@123"));

        result.IsSuccess.Should().BeFalse();
        result.Error.Should().Be("Email hoặc mật khẩu không đúng.");
    }

    [Fact(DisplayName = "TC06 - Sai mật khẩu năm lần sẽ khóa tạm")]
    public async Task TC06_DangNhapSaiNamLan_KhoaTamTaiKhoan()
    {
        var uow = new Mock<IUnitOfWork>();
        var users = TestSupport.CreateUserManager();
        var user = new NguoiDung { Email = "lockout@example.com" };
        var failedAttempts = 0;
        users.Setup(x => x.FindByEmailAsync(user.Email)).ReturnsAsync(user);
        users.Setup(x => x.IsLockedOutAsync(user)).ReturnsAsync(() => failedAttempts >= 5);
        users.Setup(x => x.CheckPasswordAsync(user, It.IsAny<string>())).ReturnsAsync(false);
        users.Setup(x => x.AccessFailedAsync(user)).Returns(() =>
        {
            failedAttempts++;
            if (failedAttempts >= 5) user.LockoutEnd = DateTimeOffset.UtcNow.AddMinutes(5);
            return Task.FromResult(IdentityResult.Success);
        });

        var service = TestSupport.CreateAuthService(uow, users, TestSupport.CreateRoleManager());
        var results = new List<string?>();
        for (var i = 0; i < 5; i++)
        {
            var result = await service.DangNhapAsync(new DangNhapRequest(user.Email!, "Sai@123"));
            results.Add(result.Error);
        }

        results[^1].Should().StartWith("Đăng nhập sai quá nhiều lần. Tài khoản tạm khóa");
        failedAttempts.Should().Be(5);
    }

    [Fact(DisplayName = "TC07 - OTP hợp lệ đặt lại mật khẩu thành công")]
    public async Task TC07_OTPHopLe_DatLaiMatKhau()
    {
        var uow = new Mock<IUnitOfWork>();
        var users = TestSupport.CreateUserManager();
        var user = new NguoiDung { Id = 8, Email = "reset07@example.com", HoTen = "Người dùng" };
        users.Setup(x => x.FindByEmailAsync(user.Email)).ReturnsAsync(user);
        users.Setup(x => x.VerifyUserTokenAsync(user, TokenOptions.DefaultEmailProvider, "DatLaiMatKhau", "123456"))
            .ReturnsAsync(true);
        users.Setup(x => x.GeneratePasswordResetTokenAsync(user)).ReturnsAsync("internal-token");
        users.Setup(x => x.ResetPasswordAsync(user, "internal-token", "NewPass1"))
            .ReturnsAsync(IdentityResult.Success);
        users.Setup(x => x.SetLockoutEndDateAsync(user, null)).ReturnsAsync(IdentityResult.Success);
        users.Setup(x => x.ResetAccessFailedCountAsync(user)).ReturnsAsync(IdentityResult.Success);

        var result = await TestSupport.CreateAuthService(uow, users, TestSupport.CreateRoleManager())
            .DatLaiMatKhauAsync(new DatLaiMatKhauRequest(user.Email!, "123456", "NewPass1"));

        result.IsSuccess.Should().BeTrue();
        users.Verify(x => x.ResetPasswordAsync(user, "internal-token", "NewPass1"), Times.Once);
    }

    [Fact(DisplayName = "TC08 - Nhập sai OTP lần thứ năm bị chặn")]
    public async Task TC08_NhapSaiOtpNamLan_BiKhoaNhapMa()
    {
        var uow = new Mock<IUnitOfWork>();
        var users = TestSupport.CreateUserManager();
        var user = new NguoiDung { Email = "otp08-unique@example.com" };
        users.Setup(x => x.FindByEmailAsync(user.Email)).ReturnsAsync(user);
        users.Setup(x => x.VerifyUserTokenAsync(user, TokenOptions.DefaultEmailProvider, "DatLaiMatKhau", "000000"))
            .ReturnsAsync(false);
        var service = TestSupport.CreateAuthService(uow, users, TestSupport.CreateRoleManager());

        var responses = new List<string?>();
        for (var i = 0; i < 5; i++)
        {
            var result = await service.XacNhanMaDatLaiAsync(
                new XacNhanMaDatLaiRequest(user.Email!, "000000"));
            responses.Add(result.Error);
        }

        responses[^1].Should().Be(
            "Bạn đã nhập sai mã quá nhiều lần. Vui lòng thử lại sau 15 phút hoặc yêu cầu mã mới.");
    }

    [Fact(DisplayName = "TC09 - Sai mật khẩu hiện tại bị từ chối khi đổi mật khẩu")]
    public async Task TC09_DoiMatKhauSaiMatKhauCu_TraLoiLoi()
    {
        var uow = new Mock<IUnitOfWork>();
        var users = TestSupport.CreateUserManager();
        var user = new NguoiDung { Id = 9 };
        users.Setup(x => x.FindByIdAsync("9")).ReturnsAsync(user);
        users.Setup(x => x.ChangePasswordAsync(user, "Sai@123", "NewPass1"))
            .ReturnsAsync(IdentityResult.Failed(new IdentityError { Code = nameof(IdentityErrorDescriber.PasswordMismatch) }));

        var result = await TestSupport.CreateAuthService(uow, users, TestSupport.CreateRoleManager())
            .DoiMatKhauAsync(9, new DoiMatKhauRequest("Sai@123", "NewPass1"));

        result.IsSuccess.Should().BeFalse();
        result.Error.Should().Be("Mật khẩu hiện tại không đúng.");
    }

    [Fact(DisplayName = "TC30 - Không thể khóa Admin và tài khoản bị khóa không đăng nhập được")]
    public async Task TC30_KhoaNguoiDungKhongKhoaAdminVaChanDangNhap()
    {
        var adminUsers = TestSupport.CreateUserManager();
        var admin = new NguoiDung { Id = 30, Email = "admin@example.com" };
        adminUsers.Setup(x => x.FindByIdAsync("30")).ReturnsAsync(admin);
        adminUsers.Setup(x => x.IsInRoleAsync(admin, AppRoles.Admin)).ReturnsAsync(true);
        var uow = new Mock<IUnitOfWork>();
        var accountService = new NguoiDungService(
            uow.Object,
            adminUsers.Object,
            new ChoDoCu.Application.Features.Account.Validators.CapNhatHoSoRequestValidator(),
            Mock.Of<IEmailService>(),
            Mock.Of<ILogger<NguoiDungService>>(),
            Mock.Of<ILuotService>());

        var act = () => accountService.KhoaAsync(99, admin.Id);

        await act.Should().ThrowAsync<DomainException>().WithMessage("Không thể khóa tài khoản Admin.");
        adminUsers.Verify(x => x.UpdateAsync(admin), Times.Never);

        var blockedUsers = TestSupport.CreateUserManager();
        var blocked = new NguoiDung { Email = "blocked@example.com", TrangThai = TrangThaiNguoiDung.Khoa };
        blockedUsers.Setup(x => x.FindByEmailAsync(blocked.Email)).ReturnsAsync(blocked);
        blockedUsers.Setup(x => x.IsLockedOutAsync(blocked)).ReturnsAsync(false);
        blockedUsers.Setup(x => x.CheckPasswordAsync(blocked, "Right@123")).ReturnsAsync(true);
        var login = await TestSupport.CreateAuthService(
                new Mock<IUnitOfWork>(), blockedUsers, TestSupport.CreateRoleManager())
            .DangNhapAsync(new DangNhapRequest(blocked.Email!, "Right@123"));
        login.Error.Should().Be("Tài khoản đã bị khóa.");
    }
}
