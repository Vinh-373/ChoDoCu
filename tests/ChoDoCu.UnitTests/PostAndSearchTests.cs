using System.Linq.Expressions;
using ChoDoCu.Application.Common.Interfaces;
using ChoDoCu.Application.Features.Post;
using ChoDoCu.Application.Features.Post.DTOs;
using ChoDoCu.Application.Features.Post.Services;
using ChoDoCu.Application.Features.Post.Validators;
using ChoDoCu.Application.Features.Quota;
using ChoDoCu.Domain.Entities;
using ChoDoCu.Domain.Enums;
using ChoDoCu.Domain.Exceptions;
using ChoDoCu.Domain.Interfaces;
using ChoDoCu.Infrastructure.Data;
using ChoDoCu.Infrastructure.Repositories;
using FluentAssertions;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using Moq;

namespace ChoDoCu.UnitTests;

public class PostAndSearchTests
{
    private static BaiDangService CreatePostService(Mock<IUnitOfWork> uow, Mock<ILuotService>? quota = null) =>
        new(
            uow.Object,
            new TaoBaiDangRequestValidator(),
            new TuChoiBaiDangRequestValidator(),
            Mock.Of<IThongBaoNotifier>(),
            (quota ?? new Mock<ILuotService>()).Object);

    private static TaoBaiDangRequest ValidPost(string? title = "Máy ảnh cũ") =>
        new(2, "Máy còn tốt", 8_500_000, false, false, 1, null, "Quận 1", null, true, title,
            new List<TaoBaiDangThuocTinhRequest>(),
            new List<TaoBaiDangHinhAnhRequest>
            {
                new("/anh/1.jpg", false, true),
                new("/anh/2.jpg", false, false),
                new("/anh/3.jpg", false, false)
            });

    [Fact(DisplayName = "TC12 - Giá từ lớn hơn giá đến phát sinh lỗi khoảng giá")]
    public async Task TC12_KhoangGiaKhongHopLe_TraLoi()
    {
        var service = CreatePostService(new Mock<IUnitOfWork>());

        var act = () => service.TimKiemAsync(null, null, null, null, 20_000_000, 1_000_000, "uuTien", 1, 20);

        await act.Should().ThrowAsync<DomainException>().WithMessage("Giá từ không được lớn hơn giá đến.");
    }

    [Fact(DisplayName = "TC14 - Đăng tin hợp lệ tạo bài Chờ duyệt, mã CD và trừ lượt")]
    public async Task TC14_DangTinHopLe_TaoTinVaTruLuot()
    {
        var uow = new Mock<IUnitOfWork>();
        TestSupport.SetupExecuteTransaction(uow);
        var user = new NguoiDung { Id = 9, HoTen = "Người bán", SoDienThoai = "0912345678" };
        var post = new BaiDang();
        uow.Setup(x => x.DanhMucs.GetByIdAsync(2)).ReturnsAsync(new DanhMuc { Id = 2, TenDanhMuc = "Máy ảnh" });
        uow.Setup(x => x.DanhMucs.GetThuocTinhDanhMucAsync(2))
            .ReturnsAsync((IReadOnlyList<ThuocTinh>)Array.Empty<ThuocTinh>());
        uow.Setup(x => x.ThanhPhos.GetByIdAsync(1)).ReturnsAsync(new ThanhPho { Id = 1, TenThanhPho = "TP HCM" });
        uow.Setup(x => x.NguoiDungs.GetByIdAsync(9)).ReturnsAsync(user);
        uow.Setup(x => x.BaiDangs.AddWithGeneratedMaTinAsync(It.IsAny<BaiDang>()))
            .Callback<BaiDang>(created =>
            {
                post = created;
                created.Id = 42;
                created.MaTin = "CD00042";
            })
            .Returns(Task.CompletedTask);
        uow.Setup(x => x.BaiDangs.GetChiTietProjectionAsync(
                42,
                It.IsAny<Expression<Func<BaiDang, BaiDangChiTietProjection>>>(),
                false))
            .ReturnsAsync(new BaiDangChiTietProjection(
                42, "CD00042", "Máy ảnh cũ", "Máy còn tốt", "Máy ảnh cũ", 8_500_000,
                "Quận 1, TP HCM", "Quận 1", DateTime.Now, "ChoDuyet", 9, "Người bán", null,
                "Máy ảnh", "TP HCM", "Máy ảnh", "TP HCM", "0912345678", false, false, true,
                null, 0, 0, null, false, 2, 1, null, null, false));
        uow.Setup(x => x.BaiDangs.GetHinhAnhChiTietAsync(42))
            .ReturnsAsync(new List<HinhAnhBaiDang>
            {
                new() { DuongDan = "/anh/1.jpg", LaAnhBia = true },
                new() { DuongDan = "/anh/2.jpg" },
                new() { DuongDan = "/anh/3.jpg" }
            });
        uow.Setup(x => x.BaiDangs.GetAnhSanPhamChiTietAsync(42))
            .ReturnsAsync((IReadOnlyList<AnhSanPham>)Array.Empty<AnhSanPham>());
        uow.Setup(x => x.BaiDangs.GetThuocTinhSanPhamAsync(42))
            .ReturnsAsync((IReadOnlyList<SanPhamThuocTinh>)Array.Empty<SanPhamThuocTinh>());
        var quota = new Mock<ILuotService>();
        quota.Setup(x => x.TruLuotDangAsync(9)).ReturnsAsync((int?)null);

        var response = await CreatePostService(uow, quota).TaoAsync(9, ValidPost());

        response.MaTin.Should().Be("CD00042");
        response.TrangThai.Should().Be("ChoDuyet");
        post.HinhAnhBaiDangs.Should().HaveCount(3);
        quota.Verify(x => x.TruLuotDangAsync(9), Times.Once);
    }

    [Fact(DisplayName = "TC15 - Hết lượt miễn phí không trừ âm số lượt")]
    public async Task TC15_HetLuotDang_KhongTruThem()
    {
        var uow = new Mock<IUnitOfWork>();
        var user = new NguoiDung { Id = 5, LuotDang = 0, LuotDay = 3, NgayCapLuotMienPhi = DateTime.Now };
        var users = new Mock<INguoiDungRepository>();
        users.Setup(x => x.GetByIdAsync(5)).ReturnsAsync(user);
        users.Setup(x => x.TryTruLuotDangAsync(5)).ReturnsAsync(false);
        uow.Setup(x => x.NguoiDungs).Returns(users.Object);
        var packages = new Mock<IMuaDichVuRepository>();
        packages.Setup(x => x.XoaLuotGoiHetHanAsync(5, It.IsAny<DateTime>())).ReturnsAsync(0);
        packages.Setup(x => x.LayGoiConHieuLucAsync(5, It.IsAny<DateTime>()))
            .ReturnsAsync((IReadOnlyList<MuaDichVu>)Array.Empty<MuaDichVu>());
        uow.Setup(x => x.MuaDichVus).Returns(packages.Object);
        var service = new LuotService(uow.Object, Options.Create(new BaiDangSettings()));

        var act = () => service.TruLuotDangAsync(5);

        await act.Should().ThrowAsync<DomainException>()
            .WithMessage("Bạn đã hết lượt đăng tin. Vui lòng mua gói dịch vụ.");
        user.LuotDang.Should().Be(0);
    }

    [Fact(DisplayName = "TC16 - Bỏ trống tiêu đề bị từ chối")]
    public async Task TC16_BaiDangThieuTieuDe_BiTuChoiTrongService()
    {
        var uow = new Mock<IUnitOfWork>();
        uow.Setup(x => x.DanhMucs.GetByIdAsync(2)).ReturnsAsync(new DanhMuc { Id = 2 });
        uow.Setup(x => x.DanhMucs.GetThuocTinhDanhMucAsync(2))
            .ReturnsAsync((IReadOnlyList<ThuocTinh>)Array.Empty<ThuocTinh>());
        uow.Setup(x => x.ThanhPhos.GetByIdAsync(1)).ReturnsAsync(new ThanhPho { Id = 1, TenThanhPho = "TP HCM" });
        var service = CreatePostService(uow);

        var act = () => service.TaoAsync(9, ValidPost(""));

        await act.Should().ThrowAsync<FluentValidation.ValidationException>()
            .WithMessage("*Vui lòng nhập tiêu đề tin đăng.*");
    }

    [Fact(DisplayName = "TC17 - Tin Chờ duyệt không xuất hiện trong tìm kiếm công khai")]
    public async Task TC17_TinChoDuyet_KhongXuatHienTrongKetQua()
    {
        await using var context = await CreateSearchContextAsync();
        var repository = new BaiDangRepository(context);

        var (items, _) = await repository.TimKiemAsync(null, null, null, null, null, null, "uuTien", 1, 20);

        items.Select(x => x.BaiDang.Id).Should().NotContain(2);
    }

    [Fact(DisplayName = "TC10 - Tìm kiếm chỉ trả tin đã duyệt có từ khóa")]
    public async Task TC10_TimKiemTuKhoa_ChiTraTinDaDuyetPhuHop()
    {
        await using var context = await CreateSearchContextAsync();
        var repository = new BaiDangRepository(context);

        var (items, _) = await repository.TimKiemAsync(null, null, null, "Honda", null, null, "uuTien", 1, 20);

        items.Select(x => x.BaiDang.NoiDung).Should().Contain("Honda");
    }

    [Fact(DisplayName = "TC11 - Lọc giá trả các tin trong khoảng đã chọn")]
    public async Task TC11_LocGia_ChiTraTinTrongKhoang()
    {
        await using var context = await CreateSearchContextAsync();
        var repository = new BaiDangRepository(context);

        var (items, _) = await repository.TimKiemAsync(null, null, null, null, 5_000_000, 15_000_000, "uuTien", 1, 20);

        items.Should().NotBeEmpty();
        items.Select(x => x.BaiDang.Gia).Should().OnlyContain(x => x >= 5_000_000 && x <= 15_000_000);
    }

    [Fact(DisplayName = "TC13 - Lọc danh mục cha bao gồm tin ở danh mục con")]
    public async Task TC13_LocDanhMucCha_BaoGomDanhMucCon()
    {
        await using var context = await CreateSearchContextAsync();
        var repository = new BaiDangRepository(context);

        var (items, _) = await repository.TimKiemAsync(10, null, null, null, null, null, "uuTien", 1, 20);

        items.Select(x => x.BaiDang.Id).Should().Contain(1);
    }

    [Fact(DisplayName = "TC20 - Tin ẩn hoặc đã bán không xuất hiện trong tìm kiếm")]
    public async Task TC20_TinAnVaDaBan_KhongHienTrongTimKiem()
    {
        await using var context = await CreateSearchContextAsync();
        var repository = new BaiDangRepository(context);

        var (items, _) = await repository.TimKiemAsync(null, null, null, null, null, null, "uuTien", 1, 20);

        items.Select(x => x.BaiDang.Id).Should().Contain(1);
        items.Select(x => x.BaiDang.Id).Should().NotContain(new[] { 3, 4 });
    }

    private static async Task<ApplicationDbContext> CreateSearchContextAsync()
    {
        var options = new DbContextOptionsBuilder<ApplicationDbContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString())
            .Options;
        var context = new ApplicationDbContext(options);
        var parent = new DanhMuc { Id = 10, TenDanhMuc = "Đồ điện tử" };
        var child = new DanhMuc { Id = 11, IdDanhMucCha = 10, TenDanhMuc = "Điện thoại", DanhMucCha = parent };
        var city = new ThanhPho { Id = 1, TenThanhPho = "TP HCM" };
        context.DanhMucs.AddRange(parent, child);
        context.ThanhPhos.Add(city);
        var source = new[]
        {
            (Id: 1, Title: "Xe sedan", Content: "Honda", Price: 10_000_000m, Status: TrangThaiBaiDang.DaDuyet),
            (Id: 2, Title: "Honda chờ duyệt", Content: "Chờ duyệt", Price: 9_000_000m, Status: TrangThaiBaiDang.ChoDuyet),
            (Id: 3, Title: "Honda ẩn", Content: "Ẩn", Price: 9_000_000m, Status: TrangThaiBaiDang.DaAn),
            (Id: 4, Title: "Honda đã bán", Content: "Đã bán", Price: 9_000_000m, Status: TrangThaiBaiDang.DaBan),
            (Id: 5, Title: "Laptop", Content: "Máy tính", Price: 20_000_000m, Status: TrangThaiBaiDang.DaDuyet)
        };
        var posts = source.Select(x =>
        {
            var user = new NguoiDung
            {
                Id = x.Id, UserName = $"seller-{x.Id}", Email = $"seller-{x.Id}@example.test",
                HoTen = $"Seller {x.Id}", SoDienThoai = "", GioiTinh = "Nam"
            };
            var product = new SanPham
            {
                Id = 100 + x.Id, IdDanhMuc = 11, TenSanPham = x.Title,
                GiaTien = x.Price, MoTa = "", DanhMuc = child
            };
            var post = new BaiDang
            {
                Id = x.Id, MaTin = $"CD{x.Id:D5}", IdSanPham = product.Id, IdNguoiDung = user.Id,
                IdDanhMuc = 11, IdThanhPho = city.Id, TieuDe = x.Title, NoiDung = x.Content,
                MoTa = "", Gia = x.Price, QuanHuyen = "TP HCM", DiaChi = "TP HCM",
                DiaChiChiTiet = "", SoDienThoaiLienHe = "", TrangThai = x.Status,
                NguoiDung = user, SanPham = product, DanhMuc = child, ThanhPho = city
            };
            product.BaiDang = post;
            return (User: user, Product: product, Post: post);
        }).ToList();
        context.Users.AddRange(posts.Select(x => x.User));
        context.SanPhams.AddRange(posts.Select(x => x.Product));
        context.BaiDangs.AddRange(posts.Select(x => x.Post));
        await context.SaveChangesAsync();
        return context;
    }
}
