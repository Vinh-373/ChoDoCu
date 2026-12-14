using System.Security.Claims;
using System.Text;
using ChoDoCu.Application.Common.Interfaces;
using ChoDoCu.Application.Features.Category.DTOs;
using ChoDoCu.Application.Features.Category.Services;
using ChoDoCu.Application.Features.Category.Validators;
using ChoDoCu.Application.Features.Chat.DTOs;
using ChoDoCu.Application.Features.Chat.Services;
using ChoDoCu.Application.Features.Chat.Validators;
using ChoDoCu.Application.Features.Favorite.Services;
using ChoDoCu.Application.Features.Notification.Interfaces;
using ChoDoCu.Application.Features.Payment.DTOs;
using ChoDoCu.Application.Features.Payment.Interfaces;
using ChoDoCu.Application.Features.Payment.Services;
using ChoDoCu.Application.Features.Payment.Validators;
using ChoDoCu.Application.Features.Post;
using ChoDoCu.Application.Features.Post.DTOs;
using ChoDoCu.Application.Features.Post.Services;
using ChoDoCu.Application.Features.Post.Validators;
using ChoDoCu.Application.Features.Quota;
using ChoDoCu.Domain.Entities;
using ChoDoCu.Domain.Enums;
using ChoDoCu.Domain.Exceptions;
using ChoDoCu.Domain.Interfaces;
using ChoDoCu.Infrastructure.Services.Payments;
using FluentAssertions;
using Microsoft.Extensions.Options;
using Moq;

namespace ChoDoCu.UnitTests;

public class WorkflowTests
{
    [Fact(DisplayName = "TC18 - Duyệt tin đặt hạn hiển thị và gửi thông báo")]
    public async Task TC18_DuyetTin_CapNhatTrangThaiHanVaThongBao()
    {
        var uow = new Mock<IUnitOfWork>();
        var post = new BaiDang { Id = 81, IdNguoiDung = 20, TieuDe = "Tin cần duyệt", TrangThai = TrangThaiBaiDang.ChoDuyet };
        var notifications = new Mock<IThongBaoNotifier>();
        uow.Setup(x => x.BaiDangs.GetByIdAsync(81)).ReturnsAsync(post);
        uow.Setup(x => x.ThongBaos.AddAsync(It.IsAny<ThongBao>())).Returns(Task.CompletedTask);
        uow.Setup(x => x.SaveChangesAsync()).ReturnsAsync(1);
        var service = new BaiDangService(
            uow.Object, TestSupport.PostValidator(), new TuChoiBaiDangRequestValidator(),
            notifications.Object, Mock.Of<ILuotService>());
        var before = DateTime.Now;

        await service.DuyetAsync(81);

        post.TrangThai.Should().Be(TrangThaiBaiDang.DaDuyet);
        post.NgayHetHan.Should().BeAfter(before.AddDays(29));
        uow.Verify(x => x.ThongBaos.AddAsync(It.Is<ThongBao>(n =>
            n.IdNguoiDung == 20 && n.TieuDe == "Bài đăng đã được duyệt")), Times.Once);
        notifications.Verify(x => x.GuiThongBaoMoiAsync(20, It.IsAny<ChoDoCu.Application.Features.Notification.DTOs.ThongBaoResponse>()), Times.Once);
    }

    [Fact(DisplayName = "TC19 - Từ chối tin hoàn lượt và lưu lý do")]
    public async Task TC19_TuChoiTin_HoanLuotVaLuuLyDo()
    {
        var uow = new Mock<IUnitOfWork>();
        TestSupport.SetupExecuteTransaction(uow);
        var post = new BaiDang { Id = 82, IdNguoiDung = 21, TieuDe = "Tin bị từ chối", TrangThai = TrangThaiBaiDang.ChoDuyet };
        uow.Setup(x => x.BaiDangs.GetByIdAsync(82)).ReturnsAsync(post);
        uow.Setup(x => x.ThongBaos.AddAsync(It.IsAny<ThongBao>())).Returns(Task.CompletedTask);
        uow.Setup(x => x.SaveChangesAsync()).ReturnsAsync(1);
        var userRepository = new Mock<INguoiDungRepository>();
        userRepository.Setup(x => x.GetByIdAsync(21)).ReturnsAsync(new NguoiDung
        {
            Id = 21,
            LuotDang = 3,
            NgayCapLuotMienPhi = DateTime.Now
        });
        userRepository.Setup(x => x.HoanLuotDangMienPhiAsync(21, 3)).ReturnsAsync(1);
        uow.Setup(x => x.NguoiDungs).Returns(userRepository.Object);
        var purchases = new Mock<IMuaDichVuRepository>();
        purchases.Setup(x => x.XoaLuotGoiHetHanAsync(21, It.IsAny<DateTime>())).ReturnsAsync(0);
        uow.Setup(x => x.MuaDichVus).Returns(purchases.Object);
        var quota = new LuotService(uow.Object, Options.Create(new BaiDangSettings()));
        uow.Setup(x => x.ExecuteInTransactionAsync(
                It.IsAny<Func<Task<(int IdNguoiDung, ChoDoCu.Application.Features.Notification.DTOs.ThongBaoResponse Response)>>>()))
            .Returns<Func<Task<(int IdNguoiDung, ChoDoCu.Application.Features.Notification.DTOs.ThongBaoResponse Response)>>>(
                operation => operation());
        var service = new BaiDangService(
            uow.Object, TestSupport.PostValidator(), new TuChoiBaiDangRequestValidator(),
            Mock.Of<IThongBaoNotifier>(), quota);

        await service.TuChoiAsync(82, "  Ảnh không rõ  ");

        post.TrangThai.Should().Be(TrangThaiBaiDang.BiTuChoi);
        post.LyDoTuChoi.Should().Be("Ảnh không rõ");
        userRepository.Verify(x => x.HoanLuotDangMienPhiAsync(21, 3), Times.Once);
    }

    [Fact(DisplayName = "TC20 - Chủ tin có thể ẩn, hiện lại và đánh dấu đã bán")]
    public async Task TC20_QuanLyTinCuaToi_ChuyenTrangThaiTheoThuTu()
    {
        var uow = new Mock<IUnitOfWork>();
        TestSupport.SetupExecuteTransaction(uow);
        var post = new BaiDang { Id = 83, IdNguoiDung = 22, TrangThai = TrangThaiBaiDang.DaDuyet };
        uow.Setup(x => x.BaiDangs.GetChiTietAsync(83)).ReturnsAsync(post);
        uow.Setup(x => x.SaveChangesAsync()).ReturnsAsync(1);
        var service = new BaiDangService(
            uow.Object, TestSupport.PostValidator(), new TuChoiBaiDangRequestValidator(),
            Mock.Of<IThongBaoNotifier>(), Mock.Of<ILuotService>());

        await service.AnAsync(83, 22);
        post.TrangThai.Should().Be(TrangThaiBaiDang.DaAn);
        await service.HienAsync(83, 22);
        post.TrangThai.Should().Be(TrangThaiBaiDang.DaDuyet);
        await service.DaBanAsync(83, 22);
        post.TrangThai.Should().Be(TrangThaiBaiDang.DaBan);
    }

    [Fact(DisplayName = "TC21 - Người mua không thể sửa tin của người bán khác")]
    public async Task TC21_SuaTinCuaNguoiKhac_TraForbidden()
    {
        var uow = new Mock<IUnitOfWork>();
        TestSupport.SetupExecuteTransaction(uow);
        uow.Setup(x => x.BaiDangs.GetChiTietAsync(84))
            .ReturnsAsync(new BaiDang { Id = 84, IdNguoiDung = 30 });
        var service = new BaiDangService(
            uow.Object, TestSupport.PostValidator(), new TuChoiBaiDangRequestValidator(),
            Mock.Of<IThongBaoNotifier>(), Mock.Of<ILuotService>());

        var act = () => service.CapNhatAsync(84, 31, new TaoBaiDangRequest(
            1, "Mô tả", 1, false, false, 1, null, null, null, true, "Sửa tin",
            new(), new() { new("/x.jpg", false, true) }));

        await act.Should().ThrowAsync<ForbiddenException>();
    }

    [Fact(DisplayName = "TC24 - Hết lượt đẩy không làm giảm lượt dưới không")]
    public async Task TC24_HetLuotDay_TraLoiVaGiuSoDuKhong()
    {
        var uow = new Mock<IUnitOfWork>();
        var users = new Mock<INguoiDungRepository>();
        var user = new NguoiDung { Id = 40, LuotDang = 3, LuotDay = 0, NgayCapLuotMienPhi = DateTime.Now };
        users.Setup(x => x.GetByIdAsync(40)).ReturnsAsync(user);
        users.Setup(x => x.TryTruLuotDayAsync(40)).ReturnsAsync(false);
        uow.Setup(x => x.NguoiDungs).Returns(users.Object);
        var packages = new Mock<IMuaDichVuRepository>();
        packages.Setup(x => x.XoaLuotGoiHetHanAsync(40, It.IsAny<DateTime>())).ReturnsAsync(0);
        packages.Setup(x => x.LayGoiConHieuLucAsync(40, It.IsAny<DateTime>()))
            .ReturnsAsync((IReadOnlyList<MuaDichVu>)Array.Empty<MuaDichVu>());
        uow.Setup(x => x.MuaDichVus).Returns(packages.Object);
        var service = new LuotService(uow.Object, Options.Create(new BaiDangSettings()));

        var act = () => service.TruLuotDayAsync(40);

        await act.Should().ThrowAsync<DomainException>()
            .WithMessage("Bạn đã hết lượt đẩy tin. Vui lòng mua gói dịch vụ.");
        user.LuotDay.Should().Be(0);
    }

    [Fact(DisplayName = "TC25 - Callback thanh toán thành công kích hoạt gói và cộng lượt")]
    public async Task TC25_ThanhToanThanhCong_KichHoatGoiVaThongBao()
    {
        var uow = new Mock<IUnitOfWork>();
        uow.Setup(x => x.ExecuteInTransactionAsync(It.IsAny<Func<Task<bool>>>()))
            .Returns<Func<Task<bool>>>(operation => operation());
        var package = new DichVu
        {
            Id = 47,
            TenDichVu = "Gói đẩy tin 7 ngày",
            Gia = 25_000,
            ThoiGianDichVu = 7,
            LuotDang = 5,
            LuotDay = 7,
            TrangThai = "HoatDong"
        };
        var method = new PhuongThucThanhToan { Id = 2, TenPhuongThuc = "VNPay" };
        uow.Setup(x => x.DichVus.GetByIdAsync(47)).ReturnsAsync(package);
        uow.Setup(x => x.PhuongThucThanhToans.GetByIdAsync(2)).ReturnsAsync(method);
        MuaDichVu? purchase = null;
        ThanhToan? payment = null;
        var payments = new Mock<IThanhToanRepository>();
        payments.Setup(x => x.AddAsync(It.IsAny<ThanhToan>()))
            .Callback<ThanhToan>(created =>
            {
                created.Id = 48;
                created.MuaDichVu.Id = 45;
                created.MuaDichVu.IdNguoiDung = 46;
                created.MuaDichVu.DichVu = package;
                created.PhuongThucTT = method;
                payment = created;
                purchase = created.MuaDichVu;
            })
            .Returns(Task.CompletedTask);
        payments.Setup(x => x.GetKemMuaDichVuTheoMaNgoaiAsync(It.IsAny<string>()))
            .ReturnsAsync(() => payment);
        uow.Setup(x => x.ThanhToans).Returns(payments.Object);
        uow.Setup(x => x.SaveChangesAsync()).ReturnsAsync(1);
        var gateway = new Mock<IPaymentGateway>();
        gateway.SetupGet(x => x.TenPhuongThuc).Returns("VNPay");
        gateway.Setup(x => x.TaoUrlThanhToanAsync(It.IsAny<TaoLienKetThanhToanRequest>(), It.IsAny<CancellationToken>()))
            .ReturnsAsync("https://sandbox.example.test/pay");
        gateway.Setup(x => x.XacThucCallback(It.IsAny<IReadOnlyDictionary<string, string>>()))
            .Returns(new KetQuaCallbackCongThanhToan(
                "unused", 25_000, true, "VN-123", "00:00", DateTime.Now));
        var notifications = new Mock<IThongBaoService>();
        var service = new ThanhToanService(
            uow.Object, new MuaDichVuRequestValidator(), new[] { gateway.Object }, notifications.Object);

        var createdPayment = await service.MuaDichVuAsync(46, new MuaDichVuRequest(47, 2), "127.0.0.1");
        createdPayment.TrangThai.Should().Be("ChoXuLy");
        gateway.Verify(x => x.TaoUrlThanhToanAsync(It.IsAny<TaoLienKetThanhToanRequest>(), It.IsAny<CancellationToken>()), Times.Once);
        gateway.Setup(x => x.XacThucCallback(It.IsAny<IReadOnlyDictionary<string, string>>()))
            .Returns(new KetQuaCallbackCongThanhToan(
                payment!.MaGiaoDichNgoai!, 25_000, true, "VN-123", "00:00", DateTime.Now));

        await service.XuLyCallbackAsync("VNPay", new Dictionary<string, string>());

        payment!.TrangThai.Should().Be(TrangThaiThanhToan.ThanhCong);
        purchase!.LuotDangConLai.Should().Be(5);
        purchase.LuotDayConLai.Should().Be(7);
        notifications.Verify(x => x.TaoAsync(46, "Thanh toán thành công", It.IsAny<string>()), Times.Once);
    }

    [Fact(DisplayName = "TC26 - Chữ ký IPN VNPay sai bị từ chối")]
    public void TC26_CallbackVnPaySaiChuKy_BiTuChoi()
    {
        var gateway = new VnPayGateway(Options.Create(new VnPaySettings
        {
            TmnCode = "TEST",
            HashSecret = "unit-test-secret",
            ReturnUrl = "https://example.test/return",
            ClientReturnUrl = "https://example.test/result",
            IpnUrl = "https://example.test/ipn"
        }));
        var callback = new Dictionary<string, string>
        {
            ["vnp_TmnCode"] = "TEST",
            ["vnp_TxnRef"] = "CDC-1",
            ["vnp_Amount"] = "2500000",
            ["vnp_ResponseCode"] = "00",
            ["vnp_TransactionStatus"] = "00",
            ["vnp_TransactionNo"] = "123",
            ["vnp_SecureHash"] = "invalid"
        };

        var act = () => gateway.XacThucCallback(callback);

        act.Should().Throw<DomainException>().WithMessage("Checksum callback VNPay không hợp lệ.");
    }

    [Fact(DisplayName = "TC27 - Yêu thích có thể bật rồi tắt")]
    public async Task TC27_YeuThich_BatTatTheoLanBam()
    {
        var uow = new Mock<IUnitOfWork>();
        var post = new BaiDang { Id = 50, IdNguoiDung = 5, TieuDe = "Điện thoại" };
        uow.Setup(x => x.BaiDangs.GetByIdAsync(50)).ReturnsAsync(post);
        var favorites = new Mock<IYeuThichRepository>();
        YeuThich? favorite = null;
        favorites.Setup(x => x.TimAsync(6, 50)).ReturnsAsync(() => favorite);
        favorites.Setup(x => x.AddAsync(It.IsAny<YeuThich>()))
            .Callback<YeuThich>(item =>
            {
                item.Id = 51;
                favorite = item;
            })
            .Returns(Task.CompletedTask);
        favorites.Setup(x => x.Remove(It.IsAny<YeuThich>())).Callback<YeuThich>(_ => favorite = null);
        uow.Setup(x => x.YeuThichs).Returns(favorites.Object);
        uow.Setup(x => x.SaveChangesAsync()).ReturnsAsync(1);
        var service = new YeuThichService(uow.Object, Mock.Of<IThongBaoService>());

        (await service.ToggleAsync(6, 50)).Should().BeTrue();
        (await service.ToggleAsync(6, 50)).Should().BeFalse();
        favorite.Should().BeNull();
    }

    [Fact(DisplayName = "TC28 - Gửi tin nhắn tạo hội thoại, thông báo và sự kiện realtime")]
    public async Task TC28_GuiTinNhan_TaoHoiThoaiVaThongBaoNguoiBan()
    {
        var uow = new Mock<IUnitOfWork>();
        var users = new Mock<INguoiDungRepository>();
        users.Setup(x => x.GetByIdAsync(2)).ReturnsAsync(new NguoiDung { Id = 2, HoTen = "Người bán" });
        uow.Setup(x => x.NguoiDungs).Returns(users.Object);
        var conversations = new Mock<IHoiThoaiRepository>();
        HoiThoai? conversation = null;
        conversations.Setup(x => x.TimTheoCapNguoiDungAsync(1, 2)).ReturnsAsync(() => conversation);
        conversations.Setup(x => x.AddAsync(It.IsAny<HoiThoai>()))
            .Callback<HoiThoai>(item =>
            {
                item.Id = 60;
                conversation = item;
            })
            .Returns(Task.CompletedTask);
        uow.Setup(x => x.HoiThois).Returns(conversations.Object);
        var messages = new Mock<ITinNhanRepository>();
        messages.Setup(x => x.AddAsync(It.IsAny<TinNhan>()))
            .Callback<TinNhan>(item => item.Id = 61)
            .Returns(Task.CompletedTask);
        uow.Setup(x => x.TinNhans).Returns(messages.Object);
        uow.Setup(x => x.SaveChangesAsync()).ReturnsAsync(1);
        var alerts = new Mock<IThongBaoService>();
        var realtime = new Mock<IChatNotifier>();
        var service = new TinNhanService(
            uow.Object, new GuiTinNhanRequestValidator(), realtime.Object, alerts.Object);

        var response = await service.GuiAsync(1, new GuiTinNhanRequest(2, " Còn hàng không bạn? "));

        response.NoiDung.Should().Be("Còn hàng không bạn?");
        alerts.Verify(x => x.TaoAsync(2, "Bạn có tin nhắn mới", "Còn hàng không bạn?"), Times.Once);
        realtime.Verify(x => x.GuiTinNhanMoiAsync(60, 2, response), Times.Once);
    }

    [Fact(DisplayName = "TC29 - Tạo danh mục con và gán thuộc tính")]
    public async Task TC29_TaoDanhMucCon_GanThuocTinh()
    {
        var uow = new Mock<IUnitOfWork>();
        var parent = new DanhMuc { Id = 10, TenDanhMuc = "Đồ điện tử" };
        var attribute = new ThuocTinh { Id = 11, TenThuocTinh = "Hãng" };
        var categories = new Mock<IDanhMucRepository>();
        categories.Setup(x => x.GetByIdAsync(10)).ReturnsAsync(parent);
        categories.Setup(x => x.GetThuocTinhAsync()).ReturnsAsync((IReadOnlyList<ThuocTinh>)new[] { attribute });
        categories.Setup(x => x.AddAsync(It.IsAny<DanhMuc>()))
            .Callback<DanhMuc>(category => category.Id = 12)
            .Returns(Task.CompletedTask);
        categories.Setup(x => x.GanThuocTinhAsync(12, It.Is<IReadOnlyCollection<int>>(ids => ids.SequenceEqual(new[] { 11 }))))
            .Returns(Task.CompletedTask);
        uow.Setup(x => x.DanhMucs).Returns(categories.Object);
        uow.Setup(x => x.ExecuteInTransactionAsync(It.IsAny<Func<Task<DanhMucResponse>>>()))
            .Returns<Func<Task<DanhMucResponse>>>(operation => operation());
        uow.Setup(x => x.SaveChangesAsync()).ReturnsAsync(1);
        var service = new DanhMucService(
            uow.Object, new TaoDanhMucRequestValidator(), new CapNhatDanhMucRequestValidator());

        var result = await service.TaoAsync(new TaoDanhMucRequest(10, "Máy ảnh", null, new List<int> { 11 }));

        result.TenDanhMuc.Should().Be("Máy ảnh");
        result.IdDanhMucCha.Should().Be(10);
        categories.Verify(x => x.GanThuocTinhAsync(12, It.IsAny<IReadOnlyCollection<int>>()), Times.Once);
    }
}
