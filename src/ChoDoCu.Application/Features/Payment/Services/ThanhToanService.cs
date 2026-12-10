
using ChoDoCu.Application.Features.Payment.DTOs;
using ChoDoCu.Application.Features.Payment.Interfaces;
using ChoDoCu.Application.Features.Notification.Interfaces;
using ChoDoCu.Domain.Entities;
using ChoDoCu.Domain.Enums;
using ChoDoCu.Domain.Exceptions;
using ChoDoCu.Domain.Interfaces;
using FluentValidation;

namespace ChoDoCu.Application.Features.Payment.Services;

public class ThanhToanService : IThanhToanService
{
    private readonly IUnitOfWork _uow;
    private readonly IValidator<MuaDichVuRequest> _validator;
    private readonly IReadOnlyList<IPaymentGateway> _gateways;
    private readonly IThongBaoService _thongBaoService;

    public ThanhToanService(
        IUnitOfWork uow,
        IValidator<MuaDichVuRequest> validator,
        IEnumerable<IPaymentGateway> gateways,
        IThongBaoService thongBaoService)
    {
        _uow = uow;
        _validator = validator;
        _gateways = gateways.ToList();
        _thongBaoService = thongBaoService;
    }

    public async Task<List<PhuongThucThanhToanResponse>>
        LayPhuongThucThanhToanAsync()
    {
        var danhSach =
            await _uow.PhuongThucThanhToans.LayDanhSachHoatDongAsync();

        return danhSach
            .Select(x => new PhuongThucThanhToanResponse(
                x.Id,
                x.TenPhuongThuc,
                x.MoTa))
            .ToList();
    }

    public async Task<MuaDichVuResponse> MuaDichVuAsync(
        int idNguoiDung,
        MuaDichVuRequest request,
        string ipAddress)
    {
        await _validator.ValidateAndThrowAsync(request);

        var dichVu = await _uow.DichVus.GetByIdAsync(request.IdDichVu)
            ?? throw new NotFoundException(
                nameof(DichVu), request.IdDichVu);

        if (dichVu.TrangThai != "HoatDong")
            throw new DomainException("Dịch vụ hiện không khả dụng.");

        if (dichVu.Gia <= 0 ||
            decimal.Truncate(dichVu.Gia) != dichVu.Gia)
        {
            throw new DomainException(
                "Giá dịch vụ phải là số nguyên dương theo đơn vị VND.");
        }

        var phuongThuc =
            await _uow.PhuongThucThanhToans.GetByIdAsync(
                request.IdPhuongThucTT)
            ?? throw new NotFoundException(
                nameof(PhuongThucThanhToan),
                request.IdPhuongThucTT);

        if (phuongThuc.TrangThai != "HoatDong")
            throw new DomainException(
                "Phương thức thanh toán hiện không khả dụng.");

        var gateway = _gateways.FirstOrDefault(x =>
            string.Equals(
                x.TenPhuongThuc,
                phuongThuc.TenPhuongThuc,
                StringComparison.OrdinalIgnoreCase))
            ?? throw new DomainException(
                "Phương thức thanh toán này chưa được tích hợp.");

        var thanhToan = new ThanhToan
        {
            MuaDichVu = new MuaDichVu
            {
                IdDichVu = dichVu.Id,
                IdNguoiDung = idNguoiDung,
                DichVu = dichVu
            },
            IdPhuongThucTT = phuongThuc.Id,
            MaGiaoDichNgoai = $"CDC-{Guid.NewGuid():N}",
            TongTien = dichVu.Gia,
            TrangThai = TrangThaiThanhToan.ChoXuLy
        };

        // Lưu giao dịch trước khi yêu cầu gateway tạo URL thanh toán.
        await _uow.ThanhToans.AddAsync(thanhToan);
        await _uow.SaveChangesAsync();

        var urlThanhToan = await gateway.TaoUrlThanhToanAsync(
            new TaoLienKetThanhToanRequest(
                thanhToan.Id,
                thanhToan.MaGiaoDichNgoai!,
                thanhToan.TongTien,
                $"Thanh toan goi dich vu {dichVu.TenDichVu}",
                ipAddress));

        return new MuaDichVuResponse(
            thanhToan.IdMuaDichVu,
            thanhToan.Id,
            thanhToan.MaGiaoDichNgoai!,
            dichVu.TenDichVu,
            thanhToan.TongTien,
            thanhToan.TrangThai.ToString(),
            urlThanhToan,
            thanhToan.NgayTao);
    }

    public async Task<List<LichSuMuaDichVuResponse>>
        LichSuMuaDichVuAsync(int idNguoiDung)
    {
        var purchases =
            await _uow.MuaDichVus.LichSuTheoNguoiDungAsync(idNguoiDung);

        return purchases
            .Select(x =>
            {
                var now = DateTime.Now;
                var daHetHan = x.NgayHetHan.HasValue && x.NgayHetHan.Value <= now;
                var giaThanhToan = x.ThanhToans
                    .Where(t => t.TrangThai == TrangThaiThanhToan.ThanhCong)
                    .OrderByDescending(t => t.NgayThanhToan ?? t.NgayTao)
                    .Select(t => (decimal?)t.TongTien)
                    .FirstOrDefault();

                return new LichSuMuaDichVuResponse(
                    x.Id,
                    x.IdDichVu,
                    x.DichVu.TenDichVu,
                    giaThanhToan ?? x.DichVu.Gia,
                    x.DichVu.ThoiGianDichVu,
                    x.NgayMua,
                    x.NgayHetHan,
                    x.TrangThai.ToString(),
                    x.ThanhToans
                        .OrderByDescending(t => t.NgayTao)
                        .Select(t => new ThanhToanLichSuResponse(
                            t.Id,
                            t.TongTien,
                            t.TrangThai.ToString(),
                            t.MaGiaoDichCongTT,
                            t.NgayTao,
                            t.NgayThanhToan))
                        .ToList(),
                    x.LuotDang,
                    x.LuotDay,
                    daHetHan ? 0 : x.LuotDangConLai,
                    daHetHan ? 0 : x.LuotDayConLai);
            })
            .ToList();
    }

    public async Task<ThanhToanTrangThaiResponse> TrangThaiAsync(
        int idNguoiDung,
        int idThanhToan)
    {
        var thanhToan =
            await _uow.ThanhToans.GetCuaNguoiDungAsync(
                idThanhToan, idNguoiDung)
            ?? throw new NotFoundException(
                nameof(ThanhToan), idThanhToan);

        return new ThanhToanTrangThaiResponse(
            thanhToan.Id,
            thanhToan.TrangThai.ToString(),
            thanhToan.TongTien,
            thanhToan.NgayTao,
            thanhToan.NgayThanhToan);
    }

    public async Task<AdminThanhToanPageResponse> DanhSachQuanTriAsync(
        string? tuKhoa, string? trangThai, int? idPhuongThucTT,
        DateTime? tuNgay, DateTime? denNgay, int page, int pageSize,
        CancellationToken cancellationToken = default)
    {
        page = Math.Max(1, page);
        pageSize = Math.Clamp(pageSize, 1, 100);
        var result = await _uow.ThanhToans.DanhSachQuanTriAsync(tuKhoa, trangThai, idPhuongThucTT,
            tuNgay, denNgay, page, pageSize, cancellationToken);
        return new AdminThanhToanPageResponse(
            result.Items.Select(x => new AdminThanhToanItemResponse(x.Id, x.MaGiaoDich,
                x.MaGiaoDichCongTT, x.TenDichVu, x.TenNguoiDung, x.SoDienThoai,
                x.TongTien, x.TenPhuongThuc, x.TrangThai.ToString(), x.NgayTao, x.NgayThanhToan)).ToList(),
            page, pageSize, result.TotalItems, (int)Math.Ceiling(result.TotalItems / (double)pageSize),
            result.TotalItems, result.ChoXuLy, result.ThanhCong, result.ThatBai, result.DoanhThu);
    }

    public async Task<AdminThanhToanDetailResponse> ChiTietQuanTriAsync(
        int idThanhToan, CancellationToken cancellationToken = default)
    {
        var detail = await _uow.ThanhToans.ChiTietQuanTriAsync(idThanhToan, cancellationToken)
            ?? throw new NotFoundException(nameof(ThanhToan), idThanhToan);
        return new AdminThanhToanDetailResponse(detail.Id, detail.MaGiaoDich, detail.MaGiaoDichCongTT,
            detail.MaPhanHoiCongTT, detail.TenDichVu, detail.GiaDichVu, detail.ThoiGianDichVu,
            detail.LuotDang, detail.LuotDay, detail.TenNguoiDung, detail.Email, detail.SoDienThoai,
            detail.TenPhuongThuc, detail.TongTien, detail.TrangThai.ToString(), detail.NgayTao,
            detail.NgayThanhToan, detail.NgayMua, detail.NgayHetHan);
    }

    public async Task<AdminThanhToanPageResponse> TongQuanQuanTriAsync(CancellationToken cancellationToken = default)
    {
        var summary = await _uow.ThanhToans.TongQuanQuanTriAsync(cancellationToken);
        return new AdminThanhToanPageResponse(Array.Empty<AdminThanhToanItemResponse>(), 1, 0, 0, 0,
            summary.TongThanhToan, summary.ChoXuLy, summary.ThanhCong, summary.ThatBai, summary.DoanhThu);
    }

    public async Task XuLyCallbackAsync(
        string tenNhaCungCap,
        IReadOnlyDictionary<string, string> thamSo)
    {
        var gateway = _gateways.FirstOrDefault(x =>
            string.Equals(
                x.TenPhuongThuc,
                tenNhaCungCap,
                StringComparison.OrdinalIgnoreCase))
            ?? throw new DomainException(
                "Cổng thanh toán không được hỗ trợ.");

        // Xác thực callback trước khi cập nhật trạng thái giao dịch.
        var ketQua = gateway.XacThucCallback(thamSo);

        var thanhToan =
            await _uow.ThanhToans.GetKemMuaDichVuTheoMaNgoaiAsync(
                ketQua.MaGiaoDich)
            ?? throw new NotFoundException(
                nameof(ThanhToan), ketQua.MaGiaoDich);

        if (!string.Equals(
                thanhToan.PhuongThucTT.TenPhuongThuc,
                gateway.TenPhuongThuc,
                StringComparison.OrdinalIgnoreCase))
        {
            throw new DomainException(
                "Phương thức thanh toán không khớp giao dịch.");
        }

        if (thanhToan.TongTien != ketQua.SoTien)
            throw new DomainException(
                "Số tiền thanh toán không khớp.");

        // Bỏ qua callback lặp cho giao dịch đã được xử lý.
        if (thanhToan.TrangThai != TrangThaiThanhToan.ChoXuLy)
            return;

        if (!ketQua.ThanhCong)
        {
            thanhToan.MaGiaoDichCongTT = ketQua.MaGiaoDichCongTT;
            thanhToan.MaPhanHoiCongTT = ketQua.MaPhanHoiCongTT;
            thanhToan.TrangThai = TrangThaiThanhToan.ThatBai;
            thanhToan.MuaDichVu.TrangThai =
                TrangThaiThanhToan.ThatBai;

            await _uow.SaveChangesAsync();
            return;
        }

        var luotDang = thanhToan.MuaDichVu.DichVu.LuotDang;
        var luotDay = thanhToan.MuaDichVu.DichVu.LuotDay;

        await _uow.ExecuteInTransactionAsync(async () =>
        {
            thanhToan.MaGiaoDichCongTT = ketQua.MaGiaoDichCongTT;
            thanhToan.MaPhanHoiCongTT = ketQua.MaPhanHoiCongTT;
            thanhToan.TrangThai = TrangThaiThanhToan.ThanhCong;
            thanhToan.NgayThanhToan = ketQua.NgayThanhToan ?? DateTime.Now;
            thanhToan.MuaDichVu.KichHoat(thanhToan.NgayThanhToan!.Value);

            await _uow.SaveChangesAsync();
            return true;
        });

        await _thongBaoService.TaoAsync(
            thanhToan.MuaDichVu.IdNguoiDung,
            "Thanh toán thành công",
            $"Bạn đã thanh toán thành công gói {thanhToan.MuaDichVu.DichVu.TenDichVu} " +
            $"({thanhToan.TongTien:N0} VNĐ). Tài khoản được cộng {luotDang} lượt đăng và " +
            $"{luotDay} lượt đẩy, hạn dùng đến {thanhToan.MuaDichVu.NgayHetHan:dd/MM/yyyy HH:mm}. " +
            "Lượt chưa dùng sẽ hết hạn sau thời điểm này.");
    }
}
