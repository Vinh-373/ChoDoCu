using ChoDoCu.Domain.Constants;
using ChoDoCu.Domain.Entities;
using ChoDoCu.Domain.Enums;
using System.Security.Claims;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace ChoDoCu.Infrastructure.Data.Seed;

public static class DbSeeder
{
    public static async Task SeedAsync(IServiceProvider serviceProvider)
    {
        using var scope = serviceProvider.CreateScope();
        var context = scope.ServiceProvider.GetRequiredService<ApplicationDbContext>();
        var userManager = scope.ServiceProvider.GetRequiredService<UserManager<NguoiDung>>();
        var roleManager = scope.ServiceProvider.GetRequiredService<RoleManager<IdentityRole<int>>>();
        var configuration = scope.ServiceProvider.GetRequiredService<IConfiguration>();

        await context.Database.MigrateAsync();

        // ===== 1. Seed Role + quyền (lưu thành claim trong AspNetRoleClaims) =====
        await SeedPhanQuyenAsync(roleManager);

        // ===== 2. Seed dữ liệu địa lý, danh mục, dịch vụ... =====
        var hcm = await GetOrCreateThanhPhoAsync(context, "Hồ Chí Minh");
        var hn = await GetOrCreateThanhPhoAsync(context, "Hà Nội");
        await GetOrCreatePhuongXaAsync(context, hcm.Id, "Phường Bến Nghé");
        await GetOrCreatePhuongXaAsync(context, hcm.Id, "Phường Thảo Điền");
        await GetOrCreatePhuongXaAsync(context, hn.Id, "Phường Hoàn Kiếm");

        // 2. Seed cây danh mục và thuộc tính gắn với từng danh mục con.
        await SeedDanhMucVaThuocTinhAsync(context);

        // 3. Seed hãng
        foreach (var brandName in new[] { "Apple", "Samsung", "Dell", "Honda", "Toyota", "Yamaha", "Canon", "LG" })
        {
            if (!await context.Hangs.AnyAsync(x => x.TenHang == brandName))
                context.Hangs.Add(new Hang { TenHang = brandName });
        }
        await context.SaveChangesAsync();

        // 6. Seed dịch vụ
        var dichVuSeeds = new[]
        {
            new DichVu
            {
                TenDichVu = "Đẩy tin 1 lần",
                Gia = 10000,
                ThoiGianDichVu = 1,
                LuotDang = 0,
                LuotDay = 1,
                TrangThai = "HoatDong"
            },
            new DichVu
            {
                TenDichVu = "Gói đẩy tin 7 ngày",
                Gia = 50000,
                ThoiGianDichVu = 7,
                LuotDang = 5,
                LuotDay = 7,
                TrangThai = "HoatDong"
            },
            new DichVu
            {
                TenDichVu = "Gói tin VIP 30 ngày",
                Gia = 200000,
                ThoiGianDichVu = 30,
                LuotDang = 30,
                LuotDay = 30,
                TrangThai = "HoatDong"
            }
        };

        foreach (var seed in dichVuSeeds)
        {
            var package = await context.DichVus.FirstOrDefaultAsync(x => x.TenDichVu == seed.TenDichVu);
            if (package is null)
            {
                context.DichVus.Add(seed);
                continue;
            }

            if (package.LuotDang == 0 && package.LuotDay == 0)
            {
                package.LuotDang = seed.LuotDang;
                package.LuotDay = seed.LuotDay;
            }
        }

        // 7. Seed phương thức thanh toán
        foreach (var methodName in new[] { "VNPay", "Momo", "Chuyển khoản" })
        {
            if (!await context.PhuongThucThanhToans.AnyAsync(x => x.TenPhuongThuc == methodName))
                context.PhuongThucThanhToans.Add(new PhuongThucThanhToan { TenPhuongThuc = methodName });
        }

        // Banner dùng ảnh mẫu để có dữ liệu hiển thị sẵn ở trang quản trị.
        foreach (var banner in new[]
        {
            new Banner { HinhAnh = "/uploads/banners/banner-trang-chu-1.jpg", ViTri = "TrangChu", TrangThai = "HoatDong" },
            new Banner { HinhAnh = "/uploads/banners/banner-trang-chu-2.jpg", ViTri = "TrangChu", TrangThai = "HoatDong" },
            new Banner { HinhAnh = "/uploads/banners/banner-sidebar.jpg", ViTri = "Sidebar", TrangThai = "HoatDong" }
        })
        {
            if (!await context.Set<Banner>().AnyAsync(x => x.HinhAnh == banner.HinhAnh))
                context.Set<Banner>().Add(banner);
        }

        await context.SaveChangesAsync();

        // ===== 3. Seed Admin =====
        // Nên đặt Seed:AdminEmail / Seed:AdminPassword trong user-secrets hoặc biến môi trường.
        // Giá trị mặc định dưới đây chỉ dành cho môi trường phát triển.
        var adminEmail = (configuration["Seed:AdminEmail"] ?? "admin@chodocu.local").Trim().ToLowerInvariant();
        var adminPassword = configuration["Seed:AdminPassword"] ?? "Admin@123";

        var adminUser = await userManager.FindByEmailAsync(adminEmail);

        if (adminUser == null)
        {
            adminUser = new NguoiDung
            {
                UserName = adminEmail,
                Email = adminEmail,
                EmailConfirmed = true,
                HoTen = "Quản trị viên",
                SoDienThoai = "0900000000",
                PhoneNumber = "0900000000",
                GioiTinh = "Khác",
                NgaySinh = new DateTime(1990, 1, 1),
                TrangThai = TrangThaiNguoiDung.HoatDong,
                LuotDang = 20,
                LuotDay = 5,
                NgayTao = DateTime.Now
            };

            var result = await userManager.CreateAsync(adminUser, adminPassword);
            if (!result.Succeeded)
                throw new InvalidOperationException(
                    "Không tạo được tài khoản Admin: " + string.Join("; ", result.Errors.Select(e => e.Description)));
        }

        if (!await userManager.IsInRoleAsync(adminUser, AppRoles.Admin))
            await userManager.AddToRoleAsync(adminUser, AppRoles.Admin);

        // ===== 4. Seed dữ liệu demo: sản phẩm, bài đăng, yêu thích, chat, thông báo =====
        // Tắt bằng cách đặt Seed:DemoData = false (nên tắt ở môi trường Production).
        if (!string.Equals(configuration["Seed:DemoData"], "false", StringComparison.OrdinalIgnoreCase))
        {
            await SeedDemoAsync(context, userManager, configuration);
            await SeedExtendedSampleDataAsync(context, userManager, configuration);
        }
    }

    // =====================================================================
    //  DỮ LIỆU DEMO
    // =====================================================================
    private static async Task SeedDemoAsync(
        ApplicationDbContext context,
        UserManager<NguoiDung> userManager,
        IConfiguration configuration)
    {
        // Đã có bài đăng thì coi như đã seed demo, không làm lại.
        if (await context.Set<BaiDang>().AnyAsync()) return;

        var now = DateTime.Now;
        var demoPassword = configuration["Seed:DemoPassword"] ?? "User@123";

        // ----- Dữ liệu tham chiếu đã seed ở bước 2 -----
        var hcm = await context.ThanhPhos.FirstAsync(x => x.TenThanhPho == "Hồ Chí Minh");
        var hn = await context.ThanhPhos.FirstAsync(x => x.TenThanhPho == "Hà Nội");
        var benNghe = await context.PhuongXas.FirstAsync(x => x.TenPhuongXa == "Phường Bến Nghé");
        var thaoDien = await context.PhuongXas.FirstAsync(x => x.TenPhuongXa == "Phường Thảo Điền");
        var hoanKiem = await context.PhuongXas.FirstAsync(x => x.TenPhuongXa == "Phường Hoàn Kiếm");

        var dmDienThoai = await context.DanhMucs.FirstAsync(x => x.TenDanhMuc == "Điện thoại");
        var dmLaptop = await context.DanhMucs.FirstAsync(x => x.TenDanhMuc == "Laptop");
        var dmXeMay = await context.DanhMucs.FirstAsync(x => x.TenDanhMuc == "Xe máy");

        var dvVip = await context.DichVus.FirstAsync(x => x.TenDichVu == "Gói tin VIP 30 ngày");

        // ----- 4.1 Người dùng demo (role User) -----
        var nguoiBan1 = await TaoNguoiDungAsync(userManager, "nguoiban1@chodocu.local", "Nguyễn Văn An",
            "0911111111", "Nam", new DateTime(1995, 5, 12), hcm.Id, thaoDien.Id, demoPassword);
        var nguoiBan2 = await TaoNguoiDungAsync(userManager, "nguoiban2@chodocu.local", "Trần Thị Bình",
            "0922222222", "Nữ", new DateTime(1993, 9, 20), hn.Id, hoanKiem.Id, demoPassword);
        var nguoiBan3 = await TaoNguoiDungAsync(userManager, "nguoiban3@chodocu.local", "Lê Hoàng Cường",
            "0933333333", "Nam", new DateTime(1990, 3, 8), hcm.Id, benNghe.Id, demoPassword);
        var nguoiMua = await TaoNguoiDungAsync(userManager, "nguoimua@chodocu.local", "Phạm Minh Dũng",
            "0944444444", "Nam", new DateTime(1998, 12, 1), hcm.Id, thaoDien.Id, demoPassword);

        // ----- 4.2 Sản phẩm + Bài đăng + Ảnh -----
        // ChoDoCu: mỗi bài đăng gắn đúng 1 sản phẩm (quan hệ 1-1).
        var apple = await context.Hangs.FirstAsync(x => x.TenHang == "Apple");
        var samsung = await context.Hangs.FirstAsync(x => x.TenHang == "Samsung");
        var dell = await context.Hangs.FirstAsync(x => x.TenHang == "Dell");
        var honda = await context.Hangs.FirstAsync(x => x.TenHang == "Honda");
        var baiDangs = new List<BaiDang>
        {
            TaoBaiDang(nguoiBan1.Id, dmDienThoai.Id, apple.Id,
                tenSp: "iPhone 13 128GB", gia: 11_500_000m,
                moTa: "Máy zin, pin 89%, không trầy xước, đầy đủ hộp và cáp sạc.",
                tieuDe: "Bán iPhone 13 128GB màu xanh, pin 89%",
                noiDung: "Mình đổi máy nên cần bán iPhone 13 128GB. Máy dùng kỹ, face ID/touch hoạt động tốt, bảo hành còn 3 tháng. Có giao lưu nhẹ cho người thiện chí.",
                thanhPho: hcm.Id, phuongXa: thaoDien.Id,
                diaChi: "Phường Thảo Điền, TP. Hồ Chí Minh", diaChiChiTiet: "12 Xuân Thủy",
                ngayDang: now.AddDays(-5), trangThai: TrangThaiBaiDang.DaDuyet,
                anh: new[] { "/uploads/seed/iphone13-1.jpg", "/uploads/seed/iphone13-2.jpg" }),

            TaoBaiDang(nguoiBan1.Id, dmDienThoai.Id, samsung.Id,
                tenSp: "Samsung Galaxy S22 Ultra 256GB", gia: 13_900_000m,
                moTa: "Bản 256GB, kèm bút S-Pen, màn hình không ám, còn bảo hành chính hãng.",
                tieuDe: "Galaxy S22 Ultra 256GB còn bảo hành",
                noiDung: "Máy ít dùng, luôn có ốp và dán cường lực. Camera zoom cực tốt, pin ổn. Bán kèm sạc nhanh 45W.",
                thanhPho: hcm.Id, phuongXa: thaoDien.Id,
                diaChi: "Phường Thảo Điền, TP. Hồ Chí Minh", diaChiChiTiet: "12 Xuân Thủy",
                ngayDang: now.AddDays(-3), trangThai: TrangThaiBaiDang.DaDuyet,
                anh: new[] { "/uploads/seed/s22ultra-1.jpg", "/uploads/seed/s22ultra-2.jpg" }),

            // Bài VIP: có dịch vụ + ưu tiên
            TaoBaiDang(nguoiBan2.Id, dmLaptop.Id, dell.Id,
                tenSp: "Dell XPS 13 9310 i7 16GB 512GB", gia: 16_500_000m,
                moTa: "Core i7-1185G7, RAM 16GB, SSD 512GB, màn 13.4 inch FHD+, pin tốt.",
                tieuDe: "Dell XPS 13 9310 i7/16GB/512GB mỏng nhẹ",
                noiDung: "Laptop văn phòng cao cấp, vỏ nhôm nguyên khối, bàn phím êm. Máy đẹp 98%, tặng kèm túi chống sốc.",
                thanhPho: hn.Id, phuongXa: hoanKiem.Id,
                diaChi: "Phường Hoàn Kiếm, Hà Nội", diaChiChiTiet: "45 Hàng Bài",
                ngayDang: now.AddDays(-2), trangThai: TrangThaiBaiDang.DaDuyet,
                idDichVu: dvVip.Id, uuTien: now,
                anh: new[] { "/uploads/seed/xps13-1.jpg", "/uploads/seed/xps13-2.jpg", "/uploads/seed/xps13-3.jpg" }),

            TaoBaiDang(nguoiBan2.Id, dmDienThoai.Id, apple.Id,
                tenSp: "iPhone 14 Pro 256GB", gia: 20_900_000m,
                moTa: "Màu tím Deep Purple, 256GB, pin 92%, máy lock/quốc tế đã kiểm tra.",
                tieuDe: "iPhone 14 Pro 256GB tím, pin 92%",
                noiDung: "Máy đẹp như mới, chưa sửa chữa. Đổi trả trong 3 ngày nếu lỗi phần cứng.",
                thanhPho: hn.Id, phuongXa: hoanKiem.Id,
                diaChi: "Phường Hoàn Kiếm, Hà Nội", diaChiChiTiet: "45 Hàng Bài",
                ngayDang: now.AddDays(-1), trangThai: TrangThaiBaiDang.DaDuyet,
                anh: new[] { "/uploads/seed/iphone14pro-1.jpg", "/uploads/seed/iphone14pro-2.jpg" }),

            TaoBaiDang(nguoiBan3.Id, dmXeMay.Id, honda.Id,
                tenSp: "Honda Vision 2023", gia: 28_000_000m,
                moTa: "Xe chạy 6.000km, chính chủ, biển số TP.HCM, giấy tờ đầy đủ.",
                tieuDe: "Honda Vision 2023 chính chủ, đi 6.000km",
                noiDung: "Xe đi ít, bảo dưỡng định kỳ tại hãng. Cho xem xe và thử máy tại nhà.",
                thanhPho: hcm.Id, phuongXa: benNghe.Id,
                diaChi: "Phường Bến Nghé, TP. Hồ Chí Minh", diaChiChiTiet: "88 Lê Lợi",
                ngayDang: now.AddDays(-4), trangThai: TrangThaiBaiDang.DaDuyet,
                anh: new[] { "/uploads/seed/vision-1.jpg", "/uploads/seed/vision-2.jpg" }),

            // Bài đang chờ duyệt — để test chức năng duyệt/từ chối của Admin
            TaoBaiDang(nguoiBan3.Id, dmXeMay.Id, honda.Id,
                tenSp: "Honda Wave Alpha 110", gia: 9_500_000m,
                moTa: "Xe số bền bỉ, tiết kiệm xăng, máy êm, giấy tờ hợp lệ.",
                tieuDe: "Honda Wave Alpha 110 giá rẻ",
                noiDung: "Phù hợp sinh viên đi học, đi làm. Xe đã thay nhớt, lốp mới.",
                thanhPho: hcm.Id, phuongXa: benNghe.Id,
                diaChi: "Phường Bến Nghé, TP. Hồ Chí Minh", diaChiChiTiet: "88 Lê Lợi",
                ngayDang: now.AddHours(-3), trangThai: TrangThaiBaiDang.ChoDuyet,
                anh: new[] { "/uploads/seed/wave-1.jpg" }),
        };

        context.Set<BaiDang>().AddRange(baiDangs);

        await context.SaveChangesAsync();   // có Id cho từng bài đăng

        var bdIphone13 = baiDangs[0];
        var bdS22 = baiDangs[1];
        var bdXps = baiDangs[2];
        var bdIphone14 = baiDangs[3];
        var bdVision = baiDangs[4];

        // ----- 4.4 Yêu thích -----
        context.Set<YeuThich>().AddRange(
            new YeuThich { IdNguoiDung = nguoiMua.Id, IdBaiDang = bdIphone13.Id, NgayTao = now.AddDays(-4) },
            new YeuThich { IdNguoiDung = nguoiMua.Id, IdBaiDang = bdXps.Id, NgayTao = now.AddDays(-1) },
            new YeuThich { IdNguoiDung = nguoiMua.Id, IdBaiDang = bdVision.Id, NgayTao = now.AddHours(-10) },
            new YeuThich { IdNguoiDung = nguoiBan3.Id, IdBaiDang = bdIphone13.Id, NgayTao = now.AddDays(-2) },
            new YeuThich { IdNguoiDung = nguoiBan1.Id, IdBaiDang = bdIphone14.Id, NgayTao = now.AddHours(-20) });

        // ----- 4.5 Chat: Hội thoại + Tin nhắn -----
        // Quy ước: IdNguoiDung1 < IdNguoiDung2 (dùng HoiThoai.SapXep).
        var (a1, a2) = HoiThoai.SapXep(nguoiMua.Id, nguoiBan1.Id);
        var chat1 = new HoiThoai { IdNguoiDung1 = a1, IdNguoiDung2 = a2, NgayTao = now.AddDays(-4) };
        chat1.TinNhans = new List<TinNhan>
        {
            new() { IdNguoiGui = nguoiMua.Id,  NoiDung = "Chào bạn, iPhone 13 còn không ạ?", DaXem = true, NgayTao = now.AddDays(-4).AddMinutes(0) },
            new() { IdNguoiGui = nguoiBan1.Id, NoiDung = "Chào bạn, máy còn nhé.",              DaXem = true, NgayTao = now.AddDays(-4).AddMinutes(5) },
            new() { IdNguoiGui = nguoiMua.Id,  NoiDung = "Pin còn bao nhiêu % vậy bạn? Có bớt chút nào không?", DaXem = true, NgayTao = now.AddDays(-4).AddMinutes(8) },
            new() { IdNguoiGui = nguoiBan1.Id, NoiDung = "Pin 89%, mình bớt được 300k nếu bạn lấy trong tuần này.", DaXem = true, NgayTao = now.AddDays(-4).AddMinutes(12) },
            new() { IdNguoiGui = nguoiMua.Id,  NoiDung = "Ok, mai mình qua xem máy nhé.",        DaXem = false, NgayTao = now.AddDays(-3) },
        };
        chat1.TinNhanCuoi = chat1.TinNhans.Max(t => t.NgayTao);

        var (b1, b2) = HoiThoai.SapXep(nguoiMua.Id, nguoiBan2.Id);
        var chat2 = new HoiThoai { IdNguoiDung1 = b1, IdNguoiDung2 = b2, NgayTao = now.AddDays(-1) };
        chat2.TinNhans = new List<TinNhan>
        {
            new() { IdNguoiGui = nguoiMua.Id,  NoiDung = "Laptop XPS còn bảo hành không bạn?", DaXem = true,  NgayTao = now.AddDays(-1) },
            new() { IdNguoiGui = nguoiBan2.Id, NoiDung = "Còn bảo hành đến tháng 3 năm sau bạn nhé.", DaXem = false, NgayTao = now.AddDays(-1).AddMinutes(20) },
        };
        chat2.TinNhanCuoi = chat2.TinNhans.Max(t => t.NgayTao);

        context.Set<HoiThoai>().AddRange(chat1, chat2);

        // ----- 4.6 Thông báo -----
        context.Set<ThongBao>().AddRange(
            new ThongBao
            {
                IdNguoiDung = nguoiBan1.Id,
                TieuDe = "Bài đăng đã được duyệt",
                NoiDung = "Bài đăng \"Bán iPhone 13 128GB màu xanh, pin 89%\" đã được duyệt và hiển thị trên trang chủ.",
                NgayTao = now.AddDays(-5), TrangThai = "DaDoc"
            },
            new ThongBao
            {
                IdNguoiDung = nguoiBan1.Id,
                TieuDe = "Tin nhắn mới",
                NoiDung = "Phạm Minh Dũng vừa nhắn tin cho bạn về iPhone 13.",
                NgayTao = now.AddDays(-4), TrangThai = "DaDoc"
            },
            new ThongBao
            {
                IdNguoiDung = nguoiBan1.Id,
                TieuDe = "Có người yêu thích bài đăng",
                NoiDung = "Có người vừa thêm bài đăng \"iPhone 13 128GB\" của bạn vào danh sách yêu thích.",
                NgayTao = now.AddDays(-2), TrangThai = "ChuaDoc"
            },
            new ThongBao
            {
                IdNguoiDung = nguoiBan2.Id,
                TieuDe = "Kích hoạt Gói tin VIP thành công",
                NoiDung = "Bài đăng \"Dell XPS 13 9310\" đã được ưu tiên hiển thị trong 30 ngày.",
                NgayTao = now.AddDays(-2), TrangThai = "DaDoc"
            },
            new ThongBao
            {
                IdNguoiDung = nguoiBan2.Id,
                TieuDe = "Tin nhắn mới",
                NoiDung = "Phạm Minh Dũng vừa hỏi bạn về laptop Dell XPS 13.",
                NgayTao = now.AddDays(-1), TrangThai = "ChuaDoc"
            },
            new ThongBao
            {
                IdNguoiDung = nguoiBan3.Id,
                TieuDe = "Bài đăng đang chờ duyệt",
                NoiDung = "Bài đăng \"Honda Wave Alpha 110 giá rẻ\" đang chờ quản trị viên xét duyệt.",
                NgayTao = now.AddHours(-3), TrangThai = "ChuaDoc"
            },
            new ThongBao
            {
                IdNguoiDung = nguoiMua.Id,
                TieuDe = "Chào mừng đến với ChoDoCu",
                NoiDung = "Tài khoản của bạn đã sẵn sàng. Hãy khám phá hàng nghìn món đồ cũ chất lượng!",
                NgayTao = now.AddDays(-6), TrangThai = "DaDoc"
            },
            new ThongBao
            {
                IdNguoiDung = nguoiMua.Id,
                TieuDe = "Phản hồi từ người bán",
                NoiDung = "Trần Thị Bình đã trả lời tin nhắn của bạn.",
                NgayTao = now.AddDays(-1).AddMinutes(20), TrangThai = "ChuaDoc"
            });

        await context.SaveChangesAsync();
    }

    private static async Task SeedExtendedSampleDataAsync(
        ApplicationDbContext context,
        UserManager<NguoiDung> userManager,
        IConfiguration configuration)
    {
        var hcm = await context.ThanhPhos.FirstAsync(x => x.TenThanhPho == "Hồ Chí Minh");
        var hn = await context.ThanhPhos.FirstAsync(x => x.TenThanhPho == "Hà Nội");
        var benNghe = await context.PhuongXas.FirstAsync(x => x.TenPhuongXa == "Phường Bến Nghé");
        var thaoDien = await context.PhuongXas.FirstAsync(x => x.TenPhuongXa == "Phường Thảo Điền");
        var hoanKiem = await context.PhuongXas.FirstAsync(x => x.TenPhuongXa == "Phường Hoàn Kiếm");
        var password = configuration["Seed:DemoPassword"] ?? "User@123";

        // Bảo đảm người dùng demo tồn tại ngay cả khi database đã có bài đăng trước đó.
        var buyers = new[]
        {
            await TaoNguoiDungAsync(userManager, "nguoiban1@chodocu.local", "Nguyễn Văn An", "0911111111", "Nam", new DateTime(1995, 5, 12), hcm.Id, thaoDien.Id, password),
            await TaoNguoiDungAsync(userManager, "nguoiban2@chodocu.local", "Trần Thị Bình", "0922222222", "Nữ", new DateTime(1993, 9, 20), hn.Id, hoanKiem.Id, password),
            await TaoNguoiDungAsync(userManager, "nguoiban3@chodocu.local", "Lê Hoàng Cường", "0933333333", "Nam", new DateTime(1990, 3, 8), hcm.Id, benNghe.Id, password),
            await TaoNguoiDungAsync(userManager, "nguoimua@chodocu.local", "Phạm Minh Dũng", "0944444444", "Nam", new DateTime(1998, 12, 1), hcm.Id, thaoDien.Id, password)
        };

        var year = DateTime.Today.Year;
        var annualUsers = new List<NguoiDung>();
        for (var month = 1; month <= 12; month++)
        {
            var city = month % 2 == 0 ? hn : hcm;
            var locality = month % 2 == 0 ? hoanKiem : benNghe;
            annualUsers.Add(await TaoNguoiDungAsync(
                userManager,
                $"seed.thanhvien.{year}.{month:D2}@chodocu.local",
                $"Thành viên mẫu {month:D2}/{year}",
                $"098{year % 100:D2}{month:D2}0000",
                month % 2 == 0 ? "Nữ" : "Nam",
                new DateTime(1990 + month % 15, month, 1),
                city.Id,
                locality.Id,
                password,
                new DateTime(year, month, 1)));
        }

        var categories = new[]
        {
            await context.DanhMucs.FirstAsync(x => x.TenDanhMuc == "Điện thoại"),
            await context.DanhMucs.FirstAsync(x => x.TenDanhMuc == "Laptop"),
            await context.DanhMucs.FirstAsync(x => x.TenDanhMuc == "Xe máy"),
            await context.DanhMucs.FirstAsync(x => x.TenDanhMuc == "Ô tô")
        };
        var brands = await context.Hangs.OrderBy(x => x.Id).ToListAsync();
        var services = await context.DichVus.OrderBy(x => x.Id).ToListAsync();
        var paymentMethods = await context.PhuongThucThanhToans.OrderBy(x => x.Id).ToListAsync();
        if (brands.Count == 0 || services.Count == 0 || paymentMethods.Count == 0)
            throw new InvalidOperationException("Không đủ dữ liệu tham chiếu để tạo dữ liệu mẫu theo tháng.");

        var monthlyPosts = new List<BaiDang>();
        for (var month = 1; month <= 12; month++)
        {
            var marker = $"[SEED-ANNUAL-{year}-{month:D2}]";
            var post = await context.BaiDangs.FirstOrDefaultAsync(x => x.TieuDe == marker);
            if (post is null)
            {
                var date = new DateTime(year, month, 1, 12, 0, 0);
                var category = categories[(month - 1) % categories.Length];
                var owner = annualUsers[month - 1];
                var city = month % 2 == 0 ? hn : hcm;
                var locality = month % 2 == 0 ? hoanKiem : benNghe;
                var brand = brands[(month - 1) % brands.Count];
                var isPending = month == DateTime.Today.Month;
                var status = isPending ? TrangThaiBaiDang.ChoDuyet : TrangThaiBaiDang.DaDuyet;
                post = TaoBaiDang(
                    owner.Id,
                    category.Id,
                    brand.Id,
                    tenSp: $"Sản phẩm mẫu tháng {month:D2}/{year}",
                    gia: 2_500_000m + month * 475_000m,
                    moTa: $"Mô tả dữ liệu mẫu cho tháng {month:D2}/{year}.",
                    tieuDe: marker,
                    noiDung: $"Bài đăng dữ liệu mẫu theo tháng {month:D2}/{year}, dùng để kiểm tra thống kê quản trị.",
                    thanhPho: city.Id,
                    phuongXa: locality.Id,
                    diaChi: $"{locality.TenPhuongXa}, {city.TenThanhPho}",
                    diaChiChiTiet: $"Số {month} Đường Mẫu",
                    ngayDang: date,
                    trangThai: status,
                    anh: [$"/uploads/seed/annual-{year}-{month:D2}.jpg"]);
                post.HinhAnhBaiDangs.Add(new HinhAnhBaiDang
                {
                    DuongDan = $"/uploads/seed/annual-{year}-{month:D2}.jpg",
                    LaAnhBia = true,
                    ThuTu = 0
                });
                context.BaiDangs.Add(post);
                await context.SaveChangesAsync();
            }

            monthlyPosts.Add(post);
            var reportMarker = $"{marker} Báo cáo mẫu";
            if (!await context.BaoCaos.AnyAsync(x => x.NoiDung == reportMarker))
            {
                context.BaoCaos.Add(new BaoCao
                {
                    IdNguoiDung = buyers[3].Id,
                    IdBaiDang = post.Id,
                    NoiDung = reportMarker,
                    NgayTao = new DateTime(year, month, 2, 10, 0, 0),
                    TrangThai = month % 3 == 0 ? "DaXuLy" : "ChoXuLy"
                });
            }

            var paymentMarker = $"SEED-{year}{month:D2}-PAYMENT";
            if (!await context.ThanhToans.AnyAsync(x => x.MaGiaoDichNgoai == paymentMarker))
            {
                var service = services[(month - 1) % services.Count];
                var state = (month % 3) switch
                {
                    0 => TrangThaiThanhToan.ThatBai,
                    1 => TrangThaiThanhToan.ThanhCong,
                    _ => TrangThaiThanhToan.ChoXuLy
                };
                var transactionDate = new DateTime(year, month, 3, 14, 30, 0);
                var purchase = new MuaDichVu
                {
                    IdDichVu = service.Id,
                    IdNguoiDung = annualUsers[(month + 3) % annualUsers.Count].Id,
                    NgayMua = transactionDate,
                    NgayHetHan = state == TrangThaiThanhToan.ThanhCong ? transactionDate.AddDays(service.ThoiGianDichVu) : null,
                    TrangThai = state
                };
                purchase.ThanhToans.Add(new ThanhToan
                {
                    IdPhuongThucTT = paymentMethods[(month - 1) % paymentMethods.Count].Id,
                    MaGiaoDichNgoai = paymentMarker,
                    MaGiaoDichCongTT = $"GATEWAY-{year}{month:D2}",
                    MaPhanHoiCongTT = state.ToString(),
                    TongTien = service.Gia,
                    TrangThai = state,
                    NgayTao = transactionDate,
                    NgayThanhToan = state == TrangThaiThanhToan.ThanhCong ? transactionDate.AddMinutes(1) : null
                });
                context.MuaDichVus.Add(purchase);
            }
        }

        if (!await context.LichSuTimKiems.AnyAsync())
        {
            context.LichSuTimKiems.AddRange(annualUsers.Take(6).Select((user, index) => new LichSuTimKiem
            {
                IdNguoiDung = user.Id,
                TuKhoa = new[] { "điện thoại", "laptop", "xe máy", "máy ảnh", "tivi", "ô tô" }[index],
                NgayTao = new DateTime(year, index + 1, 4, 9, 0, 0)
            }));
        }

        if (!await context.YeuThichs.AnyAsync())
        {
            context.YeuThichs.AddRange(monthlyPosts.Take(6).Select((post, index) => new YeuThich
            {
                IdNguoiDung = buyers[(index + 1) % buyers.Length].Id,
                IdBaiDang = post.Id,
                NgayTao = new DateTime(year, index + 1, 5, 11, 0, 0)
            }));
        }

        if (!await context.HoiThois.AnyAsync())
        {
            var (userA, userB) = HoiThoai.SapXep(buyers[0].Id, buyers[3].Id);
            var created = new DateTime(year, 1, 6, 10, 0, 0);
            var conversation = new HoiThoai { IdNguoiDung1 = userA, IdNguoiDung2 = userB, NgayTao = created };
            conversation.TinNhans.Add(new TinNhan { IdNguoiGui = buyers[3].Id, NoiDung = "Sản phẩm mẫu này còn không ạ?", DaXem = true, NgayTao = created });
            conversation.TinNhans.Add(new TinNhan { IdNguoiGui = buyers[0].Id, NoiDung = "Dạ vẫn còn, bạn có thể xem hàng hôm nay.", DaXem = false, NgayTao = created.AddMinutes(8) });
            conversation.TinNhanCuoi = created.AddMinutes(8);
            context.HoiThois.Add(conversation);
        }

        if (!await context.ThongBaos.AnyAsync())
        {
            context.ThongBaos.AddRange(buyers.Select((user, index) => new ThongBao
            {
                IdNguoiDung = user.Id,
                TieuDe = "Chào mừng đến với Chợ Đồ Cũ",
                NoiDung = "Tài khoản demo đã sẵn sàng sử dụng.",
                TrangThai = index % 2 == 0 ? "DaDoc" : "ChuaDoc",
                NgayTao = new DateTime(year, index + 1, 7, 8, 30, 0)
            }));
        }

        await context.SaveChangesAsync();
    }

    private static BaiDang TaoBaiDang(
        int idNguoiDung, int idDanhMuc, int idHang,
        string tenSp, decimal gia, string moTa,
        string tieuDe, string noiDung,
        int thanhPho, int? phuongXa, string diaChi, string diaChiChiTiet,
        DateTime ngayDang, TrangThaiBaiDang trangThai,
        string[] anh,
        int? idDichVu = null, DateTime? uuTien = null)
    {
        var baiDang = new BaiDang
        {
            IdNguoiDung = idNguoiDung,
            IdDanhMuc = idDanhMuc,
            IdThanhPho = thanhPho,
            IdPhuongXa = phuongXa,
            IdDichVu = idDichVu,
            TieuDe = tieuDe,
            NoiDung = noiDung.Trim(),
            MoTa = string.Empty,
            Gia = gia,
            DiaChi = diaChi,
            DiaChiChiTiet = diaChiChiTiet,
            NgayDang = ngayDang,
            NgayHetHan = trangThai == TrangThaiBaiDang.DaDuyet ? ngayDang.AddDays(30) : null,
            TrangThai = trangThai,
            UuTien = uuTien,
            // Gán qua navigation để EF tự điền IdSanPham khi lưu
            SanPham = new SanPham
            {
                IdDanhMuc = idDanhMuc,
                IdHang = idHang,
                TenSanPham = tenSp,
                GiaTien = gia,
                MoTa = moTa
            }
        };

        foreach (var url in anh)
            baiDang.AnhSanPhams.Add(new AnhSanPham { Url = url });

        return baiDang;
    }

    private static async Task<NguoiDung> TaoNguoiDungAsync(
        UserManager<NguoiDung> userManager,
        string email, string hoTen, string soDienThoai, string gioiTinh, DateTime ngaySinh,
        int idThanhPho, int idPhuongXa, string password, DateTime? ngayTao = null)
    {
        email = email.Trim().ToLowerInvariant();
        var user = await userManager.FindByEmailAsync(email);

        if (user == null)
        {
            user = new NguoiDung
            {
                UserName = email,
                Email = email,
                EmailConfirmed = true,
                HoTen = hoTen,
                SoDienThoai = soDienThoai,
                PhoneNumber = soDienThoai,
                GioiTinh = gioiTinh,
                NgaySinh = ngaySinh,
                IdThanhPho = idThanhPho,
                IdPhuongXa = idPhuongXa,
                TrangThai = TrangThaiNguoiDung.HoatDong,
                LuotDang = 20,
                LuotDay = 5,
                NgayTao = ngayTao ?? DateTime.Now
            };

            var result = await userManager.CreateAsync(user, password);
            if (!result.Succeeded)
                throw new InvalidOperationException(
                    $"Không tạo được tài khoản demo {email}: " + string.Join("; ", result.Errors.Select(e => e.Description)));
        }

        if (!await userManager.IsInRoleAsync(user, AppRoles.User))
            await userManager.AddToRoleAsync(user, AppRoles.User);

        return user;
    }

    private static async Task SeedPhanQuyenAsync(RoleManager<IdentityRole<int>> roleManager)
    {
        // Role
        var newlyCreated = new HashSet<string>();
        foreach (var roleName in AppRoles.All)
        {
            if (await roleManager.RoleExistsAsync(roleName)) continue;

            var created = await roleManager.CreateAsync(new IdentityRole<int>(roleName));
            if (!created.Succeeded)
                throw new InvalidOperationException(
                    $"Không tạo được Role {roleName}: " + string.Join("; ", created.Errors.Select(e => e.Description)));
            newlyCreated.Add(roleName);
        }

        // Quyền -> claim của Role.
        //  - Admin: luôn đồng bộ đủ mọi quyền (kể cả quyền mới thêm sau này).
        //  - Role khác: chỉ gán mặc định lần đầu tạo, để không ghi đè phân quyền đã chỉnh trong DB.
        foreach (var (roleName, maQuyen) in AppPermissions.DefaultByRole)
        {
            if (roleName != AppRoles.Admin && !newlyCreated.Contains(roleName)) continue;

            var role = await roleManager.FindByNameAsync(roleName);
            if (role is null) continue;

            var daCo = (await roleManager.GetClaimsAsync(role))
                .Where(c => c.Type == AppPermissions.ClaimType)
                .Select(c => c.Value)
                .ToHashSet();

            foreach (var ma in maQuyen.Where(m => !daCo.Contains(m)))
                await roleManager.AddClaimAsync(role, new Claim(AppPermissions.ClaimType, ma));
        }
    }

    private static async Task<ThanhPho> GetOrCreateThanhPhoAsync(ApplicationDbContext context, string ten)
    {
        var city = await context.ThanhPhos.FirstOrDefaultAsync(x => x.TenThanhPho == ten);
        if (city is not null) return city;

        city = new ThanhPho { TenThanhPho = ten };
        context.ThanhPhos.Add(city);
        await context.SaveChangesAsync();
        return city;
    }

    private static async Task<PhuongXa> GetOrCreatePhuongXaAsync(ApplicationDbContext context, int idThanhPho, string ten)
    {
        var ward = await context.PhuongXas.FirstOrDefaultAsync(x => x.IdThanhPho == idThanhPho && x.TenPhuongXa == ten);
        if (ward is not null) return ward;

        ward = new PhuongXa { IdThanhPho = idThanhPho, TenPhuongXa = ten };
        context.PhuongXas.Add(ward);
        await context.SaveChangesAsync();
        return ward;
    }

    private static async Task SeedDanhMucVaThuocTinhAsync(ApplicationDbContext context)
    {
        var cayDanhMuc = new Dictionary<string, string[]>(StringComparer.Ordinal)
        {
            ["Đồ điện tử"] = ["Điện thoại", "Laptop", "Máy tính bảng", "Máy ảnh", "Tivi"],
            ["Xe cộ"] = ["Xe máy", "Ô tô", "Xe đạp", "Xe tải", "Thuyền"]
        };

        foreach (var (tenDanhMucCha, danhMucCons) in cayDanhMuc)
        {
            var danhMucCha = await context.DanhMucs
                .FirstOrDefaultAsync(x => x.IdDanhMucCha == null && x.TenDanhMuc == tenDanhMucCha);
            if (danhMucCha is null)
            {
                danhMucCha = new DanhMuc { TenDanhMuc = tenDanhMucCha };
                context.DanhMucs.Add(danhMucCha);
                await context.SaveChangesAsync();
            }

            foreach (var tenDanhMucCon in danhMucCons)
            {
                var danhMucCon = await context.DanhMucs.FirstOrDefaultAsync(x =>
                    x.IdDanhMucCha == danhMucCha.Id && x.TenDanhMuc == tenDanhMucCon);
                if (danhMucCon is null)
                {
                    danhMucCon = new DanhMuc
                    {
                        IdDanhMucCha = danhMucCha.Id,
                        TenDanhMuc = tenDanhMucCon
                    };
                    context.DanhMucs.Add(danhMucCon);
                    await context.SaveChangesAsync();
                }

                foreach (var thuocTinhSeed in LayThuocTinhSeed(tenDanhMucCon))
                {
                    var thuocTinhCungTen = await context.ThuocTinhs.Where(x =>
                        x.TenThuocTinh == thuocTinhSeed.Ten
                        && x.KieuDuLieu == thuocTinhSeed.KieuDuLieu).ToListAsync();
                    var thuocTinh = thuocTinhCungTen.FirstOrDefault(x =>
                        x.DanhSachGiaTriLuaChon.SequenceEqual(thuocTinhSeed.GiaTriLuaChon));
                    if (thuocTinh is null)
                    {
                        thuocTinh = new ThuocTinh
                        {
                            TenThuocTinh = thuocTinhSeed.Ten,
                            KieuDuLieu = thuocTinhSeed.KieuDuLieu,
                            DanhSachGiaTriLuaChon = thuocTinhSeed.GiaTriLuaChon,
                            BatBuoc = thuocTinhSeed.BatBuoc,
                            ThuTu = thuocTinhSeed.ThuTu
                        };
                        context.ThuocTinhs.Add(thuocTinh);
                        await context.SaveChangesAsync();
                    }

                    var daGanDanhMuc = await context.DanhMucThuocTinhs.AnyAsync(x =>
                        x.IdDanhMuc == danhMucCon.Id && x.IdThuocTinh == thuocTinh.Id);
                    if (!daGanDanhMuc)
                    {
                        context.DanhMucThuocTinhs.Add(new DanhMucThuocTinh
                        {
                            IdDanhMuc = danhMucCon.Id,
                            IdThuocTinh = thuocTinh.Id
                        });
                    }
                }
            }
        }

        await context.SaveChangesAsync();
    }

    private static (string Ten, KieuDuLieuThuocTinh KieuDuLieu, bool BatBuoc, int ThuTu, List<string> GiaTriLuaChon)[]
        LayThuocTinhSeed(string tenDanhMuc) => tenDanhMuc switch
        {
            "Điện thoại" =>
            [
                ("Hãng", KieuDuLieuThuocTinh.LuaChon, true, 1, ["Apple", "Samsung", "Xiaomi", "Khác"]),
                ("Dung lượng", KieuDuLieuThuocTinh.LuaChon, true, 2, ["64GB", "128GB", "256GB", "512GB"]),
                ("Màu sắc", KieuDuLieuThuocTinh.LuaChon, false, 3, ["Đen", "Trắng", "Xanh", "Khác"])
            ],
            "Laptop" =>
            [
                ("Hãng", KieuDuLieuThuocTinh.LuaChon, true, 1, ["Dell", "HP", "Lenovo", "Apple", "Khác"]),
                ("RAM", KieuDuLieuThuocTinh.LuaChon, true, 2, ["8GB", "16GB", "32GB"]),
                ("Ổ cứng", KieuDuLieuThuocTinh.LuaChon, false, 3, ["256GB", "512GB", "1TB"])
            ],
            "Máy tính bảng" =>
            [
                ("Hãng", KieuDuLieuThuocTinh.LuaChon, true, 1, ["Apple", "Samsung", "Lenovo", "Khác"]),
                ("Kích thước màn hình", KieuDuLieuThuocTinh.Text, false, 2, []),
                ("Dung lượng", KieuDuLieuThuocTinh.LuaChon, true, 3, ["64GB", "128GB", "256GB"])
            ],
            "Máy ảnh" =>
            [
                ("Hãng", KieuDuLieuThuocTinh.LuaChon, true, 1, ["Canon", "Nikon", "Sony", "Khác"]),
                ("Độ phân giải", KieuDuLieuThuocTinh.Text, false, 2, []),
                ("Loại máy ảnh", KieuDuLieuThuocTinh.LuaChon, true, 3, ["DSLR", "Mirrorless", "Compact"])
            ],
            "Tivi" =>
            [
                ("Hãng", KieuDuLieuThuocTinh.LuaChon, true, 1, ["Samsung", "LG", "Sony", "Khác"]),
                ("Kích thước", KieuDuLieuThuocTinh.LuaChon, true, 2, ["32 inch", "43 inch", "55 inch", "65 inch"]),
                ("Độ phân giải", KieuDuLieuThuocTinh.LuaChon, false, 3, ["Full HD", "4K", "8K"])
            ],
            "Xe máy" =>
            [
                ("Hãng xe", KieuDuLieuThuocTinh.LuaChon, true, 1, ["Honda", "Yamaha", "Suzuki", "Khác"]),
                ("Dung tích xi-lanh", KieuDuLieuThuocTinh.Text, false, 2, []),
                ("Năm sản xuất", KieuDuLieuThuocTinh.So, true, 3, [])
            ],
            "Ô tô" =>
            [
                ("Hãng xe", KieuDuLieuThuocTinh.LuaChon, true, 1, ["Toyota", "Honda", "Hyundai", "Khác"]),
                ("Số chỗ ngồi", KieuDuLieuThuocTinh.LuaChon, true, 2, ["4", "5", "7", "16"]),
                ("Năm sản xuất", KieuDuLieuThuocTinh.So, true, 3, [])
            ],
            "Xe đạp" =>
            [
                ("Loại xe", KieuDuLieuThuocTinh.LuaChon, true, 1, ["Xe đạp thường", "Xe đạp điện", "Xe đạp thể thao"]),
                ("Kích thước bánh", KieuDuLieuThuocTinh.Text, false, 2, []),
                ("Tình trạng", KieuDuLieuThuocTinh.LuaChon, true, 3, ["Đã sử dụng", "Mới"])
            ],
            "Xe tải" =>
            [
                ("Tải trọng", KieuDuLieuThuocTinh.Text, true, 1, []),
                ("Hãng xe", KieuDuLieuThuocTinh.LuaChon, true, 2, ["Isuzu", "Hino", "Thaco", "Khác"]),
                ("Năm sản xuất", KieuDuLieuThuocTinh.So, false, 3, [])
            ],
            "Thuyền" =>
            [
                ("Loại phương tiện", KieuDuLieuThuocTinh.LuaChon, true, 1, ["Thuyền", "Ca nô", "Xuồng"]),
                ("Chất liệu", KieuDuLieuThuocTinh.Text, false, 2, []),
                ("Chiều dài", KieuDuLieuThuocTinh.Text, false, 3, [])
            ],
            _ => []
        };
}
