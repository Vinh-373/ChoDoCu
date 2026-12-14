using ChoDoCu.Application.Common.Mappings;
using ChoDoCu.Application.Common.Models;
using ChoDoCu.Application.Features.Post.DTOs;
using ChoDoCu.Application.Features.Post.Interfaces;
using ChoDoCu.Application.Features.Quota;
using ChoDoCu.Domain.Entities;
using ChoDoCu.Domain.Enums;
using ChoDoCu.Domain.Exceptions;
using ChoDoCu.Domain.Interfaces;
using FluentValidation;
using FluentValidation.Results;
using ChoDoCu.Application.Common.Interfaces;
using ChoDoCu.Application.Features.Notification.DTOs;

namespace ChoDoCu.Application.Features.Post.Services;

public class BaiDangService : IBaiDangService
{
    private const int SoNgayHienThi = 30;

    private readonly IUnitOfWork _uow;
    private readonly IValidator<TaoBaiDangRequest> _validator;
    private readonly IValidator<TuChoiBaiDangRequest> _tuChoiValidator;
    private readonly IThongBaoNotifier _thongBaoNotifier;
    private readonly ILuotService _luotService;
 
    public BaiDangService(
        IUnitOfWork uow,
        IValidator<TaoBaiDangRequest> validator,
        IValidator<TuChoiBaiDangRequest> tuChoiValidator,
        IThongBaoNotifier thongBaoNotifier,
        ILuotService luotService)
    {
        _uow = uow;
        _validator = validator;
        _tuChoiValidator = tuChoiValidator;
        _thongBaoNotifier = thongBaoNotifier;
        _luotService = luotService;
    }

    public async Task<BaiDangResponse> TaoAsync(int idNguoiDung, TaoBaiDangRequest request)
    {
        var input = await ChuanBiDuLieuAsync(request);
        var nguoiDung = await _uow.NguoiDungs.GetByIdAsync(idNguoiDung)
            ?? throw new NotFoundException(nameof(NguoiDung), idNguoiDung);

        var sanPham = new SanPham
        {
            IdDanhMuc = request.IdDanhMuc,
            TenSanPham = input.TieuDe,
            GiaTien = request.Gia,
            MoTa = string.Empty,
            SanPhamThuocTinhs = input.GiaTriTheoThuocTinh
                .Where(x => !string.IsNullOrWhiteSpace(x.Value))
                .Select(x => new SanPhamThuocTinh
                {
                    IdThuocTinh = x.Key,
                    GiaTri = x.Value.Trim()
                })
                .ToList()
        };

        var baiDang = new BaiDang
        {
            IdNguoiDung = nguoiDung.Id,
            SanPham = sanPham,
            IdDanhMuc = request.IdDanhMuc,
            IdThanhPho = request.IdThanhPho,
            IdPhuongXa = request.IdPhuongXa,
            TieuDe = input.TieuDe,
            NoiDung = request.MoTa.Trim(),
            MoTa = string.Empty,
            Gia = request.Gia,
            CoThuongLuong = request.CoThuongLuong,
            GiaChotNhanh = request.GiaChotNhanh,
            QuanHuyen = input.PhuongXa?.TenPhuongXa ?? input.ThanhPho.TenThanhPho,
            DiaChi = string.Join(", ", new[]
                { input.DiaChiChiTiet, input.PhuongXa?.TenPhuongXa, input.ThanhPho.TenThanhPho }
                .Where(x => !string.IsNullOrWhiteSpace(x))),
            DiaChiChiTiet = input.DiaChiChiTiet,
            SoDienThoaiLienHe = string.IsNullOrWhiteSpace(request.SoDienThoaiLienHe)
                ? nguoiDung.SoDienThoai ?? string.Empty
                : request.SoDienThoaiLienHe.Trim(),
            ChoPhepChat = request.ChoPhepChat,
            NgayDang = DateTime.Now,
            TrangThai = TrangThaiBaiDang.ChoDuyet,
            HinhAnhBaiDangs = request.DanhSachHinhAnh.Select((hinhAnh, thuTu) => new HinhAnhBaiDang
            {
                DuongDan = hinhAnh.DuongDan,
                LaVideo = hinhAnh.LaVideo,
                LaAnhBia = hinhAnh.LaAnhBia,
                ThuTu = thuTu
            }).ToList()
        };

        await _uow.ExecuteInTransactionAsync(async () =>
        {
            baiDang.IdMuaDichVuLuotDang = await _luotService.TruLuotDangAsync(idNguoiDung);

            await _uow.BaiDangs.AddWithGeneratedMaTinAsync(baiDang);
            return true;
        });

        return await GetChiTietAsync(baiDang.Id, idNguoiDung);
    }

    public async Task<BaiDangResponse> CapNhatAsync(
        int id,
        int idNguoiDung,
        TaoBaiDangRequest request)
    {
        await _uow.ExecuteInTransactionAsync(async () =>
        {
            var baiDang = await GetBaiDangCuaNguoiDungAsync(id, idNguoiDung);
            if (baiDang.TrangThai is TrangThaiBaiDang.BiTuChoi or TrangThaiBaiDang.XoaBai)
                throw new DomainException("Không thể sửa hoặc gửi duyệt lại bài đã bị từ chối hoặc đã xóa.");
            if (baiDang.TrangThai == TrangThaiBaiDang.DaBan)
                throw new DomainException("Không thể sửa tin đã bán.");

            var input = await ChuanBiDuLieuAsync(request);
            var nguoiDung = await _uow.NguoiDungs.GetByIdAsync(idNguoiDung)
                ?? throw new NotFoundException(nameof(NguoiDung), idNguoiDung);
            var coThayDoiCanDuyetLai =
                !string.Equals(baiDang.TieuDe, input.TieuDe, StringComparison.Ordinal)
                || baiDang.Gia != request.Gia
                || baiDang.IdDanhMuc != request.IdDanhMuc
                || ThuocTinhsDaThayDoi(baiDang.SanPham, input.GiaTriTheoThuocTinh)
                || HinhAnhsDaThayDoi(baiDang, request.DanhSachHinhAnh);

            baiDang.TieuDe = input.TieuDe;
            baiDang.NoiDung = request.MoTa.Trim();
            baiDang.Gia = request.Gia;
            baiDang.CoThuongLuong = request.CoThuongLuong;
            baiDang.GiaChotNhanh = request.GiaChotNhanh;
            baiDang.IdDanhMuc = request.IdDanhMuc;
            baiDang.IdThanhPho = request.IdThanhPho;
            baiDang.IdPhuongXa = request.IdPhuongXa;
            baiDang.QuanHuyen = input.PhuongXa?.TenPhuongXa ?? input.ThanhPho.TenThanhPho;
            baiDang.DiaChiChiTiet = input.DiaChiChiTiet;
            baiDang.DiaChi = string.Join(", ", new[]
                { input.DiaChiChiTiet, input.PhuongXa?.TenPhuongXa, input.ThanhPho.TenThanhPho }
                .Where(x => !string.IsNullOrWhiteSpace(x)));
            baiDang.SoDienThoaiLienHe = string.IsNullOrWhiteSpace(request.SoDienThoaiLienHe)
                ? nguoiDung.SoDienThoai ?? string.Empty
                : request.SoDienThoaiLienHe.Trim();
            baiDang.ChoPhepChat = request.ChoPhepChat;
            baiDang.NgayCapNhat = DateTime.Now;

            baiDang.SanPham.IdDanhMuc = request.IdDanhMuc;
            baiDang.SanPham.TenSanPham = input.TieuDe;
            baiDang.SanPham.GiaTien = request.Gia;
            CapNhatThuocTinhs(baiDang.SanPham, input.GiaTriTheoThuocTinh);

            CapNhatHinhAnhs(baiDang, request.DanhSachHinhAnh);

            if (coThayDoiCanDuyetLai)
            {
                if (baiDang.TrangThai == TrangThaiBaiDang.BiTuChoi)
                    baiDang.IdMuaDichVuLuotDang = await _luotService.TruLuotDangAsync(idNguoiDung);

                baiDang.TrangThai = TrangThaiBaiDang.ChoDuyet;
                baiDang.LyDoTuChoi = null;
            }

            await _uow.SaveChangesAsync();
            return true;
        });

        return await GetChiTietAsync(id, idNguoiDung);
    }

    public Task AnAsync(int id, int idNguoiDung) =>
        CapNhatTrangThaiAsync(
            id,
            idNguoiDung,
            baiDang => baiDang.TrangThai == TrangThaiBaiDang.DaDuyet,
            TrangThaiBaiDang.DaAn,
            "Chỉ ẩn được tin đang hiển thị.");

    public Task HienAsync(int id, int idNguoiDung) =>
        CapNhatTrangThaiAsync(
            id,
            idNguoiDung,
            baiDang => baiDang.TrangThai == TrangThaiBaiDang.DaAn,
            TrangThaiBaiDang.DaDuyet,
            "Chỉ hiện được tin đang ẩn.");

    public Task DaBanAsync(int id, int idNguoiDung) =>
        CapNhatTrangThaiAsync(
            id,
            idNguoiDung,
            baiDang => baiDang.TrangThai is TrangThaiBaiDang.DaDuyet or TrangThaiBaiDang.DaAn,
            TrangThaiBaiDang.DaBan,
            "Chỉ đánh dấu đã bán được tin đang hiển thị hoặc đang ẩn.");

    public Task HuyDangAsync(int id, int idNguoiDung) =>
        XoaCuaNguoiDungAsync(id, idNguoiDung, chiChoHuyTinChoDuyet: true);

    public async Task XoaAsync(int id, int idNguoiDung)
    {
        await _uow.ExecuteInTransactionAsync(async () =>
        {
            var baiDang = await GetBaiDangCuaNguoiDungAsync(id, idNguoiDung);
            baiDang.TrangThai = TrangThaiBaiDang.XoaBai;
            baiDang.NgayCapNhat = DateTime.Now;
            await _uow.SaveChangesAsync();
            return true;
        });
    }

    private async Task<BaiDangInput> ChuanBiDuLieuAsync(TaoBaiDangRequest request)
    {
        await _validator.ValidateAndThrowAsync(request);

        var danhMuc = await _uow.DanhMucs.GetByIdAsync(request.IdDanhMuc)
            ?? throw new NotFoundException(nameof(DanhMuc), request.IdDanhMuc);
        if (danhMuc.TrangThai != "HoatDong"
            || await _uow.DanhMucs.CoDanhMucChaNgungHoatDongAsync(danhMuc.IdDanhMucCha))
            throw new DomainException("Danh mục đã chọn hiện không hoạt động. Vui lòng chọn danh mục đang hoạt động.");
        var thanhPho = await _uow.ThanhPhos.GetByIdAsync(request.IdThanhPho)
            ?? throw new NotFoundException(nameof(ThanhPho), request.IdThanhPho);

        var thuocTinhsDanhMuc = await _uow.DanhMucs.GetThuocTinhDanhMucAsync(request.IdDanhMuc);
        var thuocTinhTheoId = thuocTinhsDanhMuc.ToDictionary(x => x.Id);
        var giaTriTheoThuocTinh = request.ThuocTinhs.ToDictionary(
            x => x.IdThuocTinh,
            x => x.GiaTri.Trim());

        if (giaTriTheoThuocTinh.Keys.Any(id => !thuocTinhTheoId.ContainsKey(id)))
            throw new DomainException("Thuộc tính gửi lên không thuộc danh mục đã chọn.");

        if (thuocTinhsDanhMuc.Any(x => x.BatBuoc
                && (!giaTriTheoThuocTinh.TryGetValue(x.Id, out var value) || string.IsNullOrWhiteSpace(value))))
        {
            throw new DomainException("Vui lòng nhập đầy đủ các thuộc tính bắt buộc của danh mục.");
        }

        foreach (var (idThuocTinh, giaTri) in giaTriTheoThuocTinh)
        {
            var thuocTinh = thuocTinhTheoId[idThuocTinh];
            if (thuocTinh.DanhSachGiaTriLuaChon.Count > 0
                && !thuocTinh.DanhSachGiaTriLuaChon.Contains(giaTri, StringComparer.OrdinalIgnoreCase))
            {
                throw new DomainException($"Giá trị của thuộc tính \"{thuocTinh.TenThuocTinh}\" không nằm trong danh sách lựa chọn.");
            }
        }

        var tieuDe = request.TieuDe?.Trim();
        if (string.IsNullOrWhiteSpace(tieuDe))
        {
            throw new ValidationException(new[]
            {
                new ValidationFailure(nameof(TaoBaiDangRequest.TieuDe), "Vui lòng nhập tiêu đề tin đăng.")
            });
        }

        PhuongXa? phuongXa = null;
        if (request.IdPhuongXa is int idPx)
        {
            phuongXa = await _uow.PhuongXas.GetByIdAsync(idPx)
                ?? throw new NotFoundException(nameof(PhuongXa), idPx);
            if (phuongXa.IdThanhPho != request.IdThanhPho)
                throw new DomainException("Phường/xã không thuộc thành phố đã chọn.");
        }

        return new BaiDangInput(
            thanhPho,
            phuongXa,
            tieuDe,
            request.DiaChiChiTiet?.Trim() ?? string.Empty,
            giaTriTheoThuocTinh);
    }

    private async Task<BaiDang> GetBaiDangCuaNguoiDungAsync(int id, int idNguoiDung)
    {
        var baiDang = await _uow.BaiDangs.GetChiTietAsync(id)
            ?? throw new NotFoundException(nameof(BaiDang), id);
        if (baiDang.IdNguoiDung != idNguoiDung)
            throw new ForbiddenException("Bạn không có quyền thao tác với tin đăng này.");
        return baiDang;
    }

    private async Task CapNhatTrangThaiAsync(
        int id,
        int idNguoiDung,
        Func<BaiDang, bool> dieuKien,
        TrangThaiBaiDang trangThaiMoi,
        string thongBaoLoi)
    {
        await _uow.ExecuteInTransactionAsync(async () =>
        {
            var baiDang = await GetBaiDangCuaNguoiDungAsync(id, idNguoiDung);
            if (!dieuKien(baiDang))
                throw new DomainException(thongBaoLoi);

            baiDang.TrangThai = trangThaiMoi;
            baiDang.NgayCapNhat = DateTime.Now;
            await _uow.SaveChangesAsync();
            return true;
        });
    }

    private async Task XoaCuaNguoiDungAsync(
        int id,
        int idNguoiDung,
        bool chiChoHuyTinChoDuyet)
    {
        await _uow.ExecuteInTransactionAsync(async () =>
        {
            var baiDang = await GetBaiDangCuaNguoiDungAsync(id, idNguoiDung);
            if (chiChoHuyTinChoDuyet && baiDang.TrangThai != TrangThaiBaiDang.ChoDuyet)
                throw new DomainException("Chỉ hủy đăng được tin đang chờ duyệt.");

            if (chiChoHuyTinChoDuyet)
                await _luotService.HoanLuotDangAsync(idNguoiDung, baiDang.IdMuaDichVuLuotDang);

            baiDang.DaXoa = true;
            baiDang.NgayXoa = DateTime.Now;
            await _uow.SaveChangesAsync();
            return true;
        });
    }

    private static bool HinhAnhsDaThayDoi(
        BaiDang baiDang,
        IReadOnlyList<TaoBaiDangHinhAnhRequest> hinhAnhsMoi)
    {
        var hinhAnhsCu = baiDang.HinhAnhBaiDangs.OrderBy(x => x.ThuTu).ToList();
        return baiDang.AnhSanPhams.Count > 0
            || hinhAnhsCu.Count != hinhAnhsMoi.Count
            || hinhAnhsCu.Where((old, index) =>
                !string.Equals(old.DuongDan, hinhAnhsMoi[index].DuongDan, StringComparison.Ordinal)
                || old.LaVideo != hinhAnhsMoi[index].LaVideo
                || old.LaAnhBia != hinhAnhsMoi[index].LaAnhBia).Any();
    }

    private static void CapNhatHinhAnhs(
        BaiDang baiDang,
        IReadOnlyList<TaoBaiDangHinhAnhRequest> hinhAnhsMoi)
    {
        foreach (var anhSanPham in baiDang.AnhSanPhams.ToList())
            baiDang.AnhSanPhams.Remove(anhSanPham);

        var hinhAnhsCu = baiDang.HinhAnhBaiDangs.OrderBy(x => x.ThuTu).ToList();
        for (var index = 0; index < Math.Min(hinhAnhsCu.Count, hinhAnhsMoi.Count); index++)
        {
            hinhAnhsCu[index].DuongDan = hinhAnhsMoi[index].DuongDan;
            hinhAnhsCu[index].LaVideo = hinhAnhsMoi[index].LaVideo;
            hinhAnhsCu[index].LaAnhBia = hinhAnhsMoi[index].LaAnhBia;
            hinhAnhsCu[index].ThuTu = index;
        }

        foreach (var hinhAnhCu in hinhAnhsCu.Skip(hinhAnhsMoi.Count))
            baiDang.HinhAnhBaiDangs.Remove(hinhAnhCu);

        for (var index = hinhAnhsCu.Count; index < hinhAnhsMoi.Count; index++)
        {
            baiDang.HinhAnhBaiDangs.Add(new HinhAnhBaiDang
            {
                IdBaiDang = baiDang.Id,
                DuongDan = hinhAnhsMoi[index].DuongDan,
                LaVideo = hinhAnhsMoi[index].LaVideo,
                LaAnhBia = hinhAnhsMoi[index].LaAnhBia,
                ThuTu = index
            });
        }
    }

    private static bool ThuocTinhsDaThayDoi(
        SanPham sanPham,
        IReadOnlyDictionary<int, string> moi)
    {
        var thuocTinhsMoi = moi
            .Where(x => !string.IsNullOrWhiteSpace(x.Value))
            .ToDictionary(x => x.Key, x => x.Value.Trim());
        var thuocTinhsCu = sanPham.SanPhamThuocTinhs
            .ToDictionary(x => x.IdThuocTinh, x => x.GiaTri);

        return thuocTinhsCu.Count != thuocTinhsMoi.Count
            || thuocTinhsMoi.Any(x => !thuocTinhsCu.TryGetValue(x.Key, out var giaTriCu)
                || !string.Equals(giaTriCu, x.Value, StringComparison.Ordinal));
    }

    private static void CapNhatThuocTinhs(
        SanPham sanPham,
        IReadOnlyDictionary<int, string> moi)
    {
        var thuocTinhsMoi = moi
            .Where(x => !string.IsNullOrWhiteSpace(x.Value))
            .ToDictionary(x => x.Key, x => x.Value.Trim());

        foreach (var thuocTinhCu in sanPham.SanPhamThuocTinhs
            .Where(x => !thuocTinhsMoi.ContainsKey(x.IdThuocTinh))
            .ToList())
        {
            sanPham.SanPhamThuocTinhs.Remove(thuocTinhCu);
        }

        var thuocTinhsHienTai = sanPham.SanPhamThuocTinhs
            .ToDictionary(x => x.IdThuocTinh);
        foreach (var (idThuocTinh, giaTri) in thuocTinhsMoi)
        {
            if (thuocTinhsHienTai.TryGetValue(idThuocTinh, out var thuocTinh))
            {
                if (!string.Equals(thuocTinh.GiaTri, giaTri, StringComparison.Ordinal))
                    thuocTinh.GiaTri = giaTri;
            }
            else
            {
                sanPham.SanPhamThuocTinhs.Add(new SanPhamThuocTinh
                {
                    IdThuocTinh = idThuocTinh,
                    GiaTri = giaTri
                });
            }
        }
    }

    private sealed record BaiDangInput(
        ThanhPho ThanhPho,
        PhuongXa? PhuongXa,
        string TieuDe,
        string DiaChiChiTiet,
        IReadOnlyDictionary<int, string> GiaTriTheoThuocTinh);

    public async Task<BaiDangResponse> GetChiTietAsync(int id, int? idNguoiXem = null, bool laAdmin = false)
    {
        var baiDang = await _uow.BaiDangs.GetChiTietProjectionAsync(id, b => new BaiDangChiTietProjection(
            b.Id,
            b.MaTin,
            b.TieuDe,
            b.NoiDung,
            b.SanPham.TenSanPham,
            b.SanPham.GiaTien,
            b.DiaChi,
            b.DiaChiChiTiet,
            b.NgayDang,
            b.TrangThai.ToString(),
            b.IdNguoiDung,
            b.NguoiDung.HoTen,
            b.NguoiDung.AnhNguoiDung,
            b.DanhMuc.TenDanhMuc,
            b.ThanhPho.TenThanhPho,
            b.DanhMuc.DanhMucCha == null
                ? b.DanhMuc.TenDanhMuc
                : b.DanhMuc.DanhMucCha.TenDanhMuc + " > " + b.DanhMuc.TenDanhMuc,
            b.PhuongXa == null
                ? b.ThanhPho.TenThanhPho
                : b.PhuongXa.TenPhuongXa + ", " + b.ThanhPho.TenThanhPho,
            b.SoDienThoaiLienHe,
            b.CoThuongLuong,
            b.GiaChotNhanh,
            b.ChoPhepChat,
            b.LyDoTuChoi,
            b.LuotXem,
            b.YeuThichs.Count,
            b.NgayHetHan,
            b.NgayHetHan.HasValue && b.NgayHetHan.Value <= DateTime.Now,
            b.IdDanhMuc,
            b.IdThanhPho,
            b.IdPhuongXa,
            b.NgayDayTin,
            b.NguoiDung.MuaDichVus.Any(m =>
                m.TrangThai == TrangThaiThanhToan.ThanhCong
                && m.NgayHetHan > DateTime.Now)), laAdmin)
            ?? throw new NotFoundException(nameof(BaiDang), id);

        // Bài chưa duyệt / bị từ chối chỉ chủ bài hoặc Admin được xem
        if (baiDang.TrangThai != TrangThaiBaiDang.DaDuyet.ToString()
            && !laAdmin && baiDang.IdNguoiDung != idNguoiXem)
            throw new NotFoundException(nameof(BaiDang), id);

        var hinhAnhs = await _uow.BaiDangs.GetHinhAnhChiTietAsync(id);
        var anhSanPhams = await _uow.BaiDangs.GetAnhSanPhamChiTietAsync(id);
        var anhs = hinhAnhs.Select(h => h.DuongDan)
            .Concat(anhSanPhams.Select(a => a.Url))
            .ToList();
        var anhBia = hinhAnhs.FirstOrDefault(h => h.LaAnhBia)?.DuongDan
            ?? hinhAnhs.FirstOrDefault()?.DuongDan
            ?? anhSanPhams.FirstOrDefault()?.Url;
        var thuocTinhs = await _uow.BaiDangs.GetThuocTinhSanPhamAsync(id);
        if (idNguoiXem != baiDang.IdNguoiDung)
            await _uow.BaiDangs.TangLuotXemAsync(id);

        return new BaiDangResponse(
            baiDang.Id,
            baiDang.MaTin,
            baiDang.TieuDe,
            baiDang.NoiDung,
            baiDang.TenSanPham,
            baiDang.GiaTien,
            baiDang.DiaChi,
            baiDang.DiaChiChiTiet,
            baiDang.NgayDang,
            baiDang.TrangThai,
            baiDang.IdNguoiDung,
            baiDang.TenNguoiDang,
            baiDang.TenDanhMuc,
            baiDang.TenThanhPho,
            anhs,
            anhBia,
            baiDang.TenDanhMucDayDu,
            baiDang.KhuVuc,
            baiDang.SoDienThoaiLienHe,
            baiDang.CoThuongLuong,
            baiDang.GiaChotNhanh,
            baiDang.ChoPhepChat,
            baiDang.LyDoTuChoi,
            baiDang.LuotXem + (idNguoiXem == baiDang.IdNguoiDung ? 0 : 1),
            baiDang.LuotLuu,
            0,
            new NguoiBanResponse(baiDang.IdNguoiDung, baiDang.TenNguoiDang, baiDang.AnhNguoiDang),
            hinhAnhs.Select(h => new BaiDangMediaResponse(h.DuongDan, h.LaVideo))
                .Concat(anhSanPhams.Select(a => new BaiDangMediaResponse(a.Url, false)))
                .ToList(),
            baiDang.NgayHetHan,
            baiDang.DaHetHan,
            baiDang.IdDanhMuc,
            baiDang.IdThanhPho,
            baiDang.IdPhuongXa,
            baiDang.NgayDayTin,
            baiDang.LaTinUuTien,
            ThuocTinhs: thuocTinhs.Select(x => new BaiDangThuocTinhResponse(
                x.IdThuocTinh,
                x.ThuocTinh.TenThuocTinh,
                x.GiaTri)).ToList());
    }

    public async Task<PagedResult<BaiDangResponse>> TimKiemAsync(
        int? idDanhMuc,
        int? idThanhPho,
        int? idPhuongXa,
        string? keyword,
        decimal? giaTu,
        decimal? giaDen,
        string sapXep,
        int page,
        int pageSize)
    {
        if (giaTu < 0 || giaDen < 0)
            throw new DomainException("Giá không được là số âm.");
        if (giaTu.HasValue && giaDen.HasValue && giaTu.Value > giaDen.Value)
            throw new DomainException("Giá từ không được lớn hơn giá đến.");

        var sapXepHopLe = sapXep switch
        {
            "uuTien" or "moiNhat" or "giaTang" or "giaGiam" or "xemNhieu" => sapXep,
            _ => throw new DomainException("Kiểu sắp xếp không hợp lệ.")
        };
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 50);

        var (items, total) = await _uow.BaiDangs.TimKiemAsync(
            idDanhMuc,
            idThanhPho,
            idPhuongXa,
            keyword,
            giaTu,
            giaDen,
            sapXepHopLe,
            page,
            pageSize);
        return new PagedResult<BaiDangResponse>(
            items.Select(x => x.BaiDang.ToResponse(x.LaTinUuTien)).ToList(),
            total,
            page,
            pageSize);
    }

    public async Task<PagedResult<BaiDangCuaToiResponse>> DanhSachCuaToiAsync(
        int idNguoiDung,
        TrangThaiBaiDang? trangThai,
        string? keyword,
        int? idDanhMuc,
        string sapXep,
        int page,
        int pageSize)
    {
        var sapXepHopLe = sapXep switch
        {
            "moiNhat" or "cuNhat" or "giaTang" or "giaGiam" or "xemNhieu" => sapXep,
            _ => throw new DomainException("Kiểu sắp xếp không hợp lệ.")
        };
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 50);
        var now = DateTime.Now;

        var (items, total) = await _uow.BaiDangs.DanhSachCuaToiAsync(
            idNguoiDung,
            trangThai,
            keyword,
            idDanhMuc,
            sapXepHopLe,
            page,
            pageSize,
            b => new BaiDangCuaToiResponse(
                b.Id,
                b.HinhAnhBaiDangs.Where(h => h.LaAnhBia).OrderBy(h => h.ThuTu)
                    .Select(h => h.DuongDan).FirstOrDefault()
                    ?? b.HinhAnhBaiDangs.OrderBy(h => h.ThuTu).Select(h => h.DuongDan).FirstOrDefault()
                    ?? b.AnhSanPhams.Select(a => a.Url).FirstOrDefault(),
                b.TieuDe,
                b.Gia,
                b.DanhMuc.DanhMucCha == null
                    ? b.DanhMuc.TenDanhMuc
                    : b.DanhMuc.DanhMucCha.TenDanhMuc + " > " + b.DanhMuc.TenDanhMuc,
                b.MaTin,
                b.NgayDang,
                b.PhuongXa == null
                    ? b.ThanhPho.TenThanhPho
                    : b.PhuongXa.TenPhuongXa + ", " + b.ThanhPho.TenThanhPho,
                b.LuotXem,
                b.YeuThichs.Count,
                b.TrangThai.ToString(),
                b.LyDoTuChoi,
                b.NgayHetHan,
                b.NgayHetHan.HasValue && b.NgayHetHan.Value <= now));

        return new PagedResult<BaiDangCuaToiResponse>(items, total, page, pageSize);
    }

    public async Task<PagedResult<BaiDangChoDuyetResponse>> DanhSachChoDuyetAsync(
        string? keyword,
        int? idDanhMuc,
        int page,
        int pageSize)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 50);

        var (items, total) = await _uow.BaiDangs.DanhSachChoDuyetAsync(
            keyword,
            idDanhMuc,
            page,
            pageSize,
            b => new BaiDangChoDuyetResponse(
                b.Id,
                b.MaTin,
                b.TieuDe,
                b.Gia,
                b.HinhAnhBaiDangs.Where(h => h.LaAnhBia).OrderBy(h => h.ThuTu)
                    .Select(h => h.DuongDan).FirstOrDefault()
                    ?? b.HinhAnhBaiDangs.OrderBy(h => h.ThuTu).Select(h => h.DuongDan).FirstOrDefault()
                    ?? b.AnhSanPhams.Select(a => a.Url).FirstOrDefault(),
                b.DanhMuc.DanhMucCha == null
                    ? b.DanhMuc.TenDanhMuc
                    : b.DanhMuc.DanhMucCha.TenDanhMuc + " > " + b.DanhMuc.TenDanhMuc,
                new NguoiDangChoDuyetResponse(b.IdNguoiDung, b.NguoiDung.HoTen),
                b.NgayDang,
                b.PhuongXa == null
                    ? b.ThanhPho.TenThanhPho
                    : b.PhuongXa.TenPhuongXa + ", " + b.ThanhPho.TenThanhPho));

        return new PagedResult<BaiDangChoDuyetResponse>(items, total, page, pageSize);
    }

    public async Task<PagedResult<BaiDangQuanTriResponse>> DanhSachQuanTriAsync(
        TrangThaiBaiDang? trangThai,
        string? keyword,
        int? idDanhMuc,
        int page,
        int pageSize)
    {
        page = Math.Max(page, 1);
        pageSize = Math.Clamp(pageSize, 1, 50);

        var (items, total) = await _uow.BaiDangs.DanhSachQuanTriAsync(
            trangThai,
            keyword,
            idDanhMuc,
            page,
            pageSize,
            b => new BaiDangQuanTriResponse(
                b.Id,
                b.MaTin,
                b.TieuDe,
                b.Gia,
                b.CoThuongLuong,
                b.HinhAnhBaiDangs.Where(h => h.LaAnhBia).OrderBy(h => h.ThuTu)
                    .Select(h => h.DuongDan).FirstOrDefault()
                    ?? b.HinhAnhBaiDangs.OrderBy(h => h.ThuTu).Select(h => h.DuongDan).FirstOrDefault()
                    ?? b.AnhSanPhams.Select(a => a.Url).FirstOrDefault(),
                b.DanhMuc.DanhMucCha == null
                    ? b.DanhMuc.TenDanhMuc
                    : b.DanhMuc.DanhMucCha.TenDanhMuc + " > " + b.DanhMuc.TenDanhMuc,
                new NguoiDangQuanTriResponse(b.IdNguoiDung, b.NguoiDung.HoTen, b.NguoiDung.SoDienThoai),
                b.NgayDang,
                b.PhuongXa == null
                    ? b.ThanhPho.TenThanhPho
                    : b.PhuongXa.TenPhuongXa + ", " + b.ThanhPho.TenThanhPho,
                b.TrangThai.ToString(),
                b.LyDoTuChoi));

        return new PagedResult<BaiDangQuanTriResponse>(items, total, page, pageSize);
    }

    public async Task<ThongKeBaiDangQuanTriResponse> ThongKeQuanTriAsync()
    {
        var (byStatus, todayCount) = await _uow.BaiDangs.ThongKeQuanTriAsync(DateTime.Today);

        return new ThongKeBaiDangQuanTriResponse(
            byStatus.Values.Sum(),
            byStatus.GetValueOrDefault(TrangThaiBaiDang.ChoDuyet),
            byStatus.GetValueOrDefault(TrangThaiBaiDang.DaDuyet),
            byStatus.GetValueOrDefault(TrangThaiBaiDang.BiTuChoi),
            byStatus.GetValueOrDefault(TrangThaiBaiDang.DaAn),
            byStatus.GetValueOrDefault(TrangThaiBaiDang.DaBan),
            todayCount);
    }

    public async Task<ThongKeBaiDangResponse> ThongKeCuaToiAsync(int idNguoiDung)
    {
        var counts = await _uow.BaiDangs.ThongKeCuaToiAsync(idNguoiDung);
        var byStatus = Enum.GetValues<TrangThaiBaiDang>()
            .Distinct()
            .Select(status => new ThongKeTrangThaiBaiDang(
                status.ToString(),
                counts.GetValueOrDefault(status)))
            .ToList();

        return new ThongKeBaiDangResponse(byStatus, byStatus.Sum(x => x.SoLuong));
    }

    public async Task DayTinAsync(int id, int idNguoiDung)
    {
        await _uow.ExecuteInTransactionAsync(async () =>
        {
            var baiDang = await GetBaiDangCuaNguoiDungAsync(id, idNguoiDung);
            var now = DateTime.Now;
            if (baiDang.TrangThai != TrangThaiBaiDang.DaDuyet
                || baiDang.NgayHetHan.HasValue && baiDang.NgayHetHan.Value <= now)
            {
                throw new DomainException("Chỉ đẩy tin đã duyệt và chưa hết hạn.");
            }

            await _luotService.TruLuotDayAsync(idNguoiDung);

            if (!await _uow.BaiDangs.TryDayTinAsync(id, idNguoiDung, now))
                throw new DomainException("Chỉ đẩy tin đã duyệt và chưa hết hạn.");

            return true;
        });
    }

    public async Task GiaHanAsync(int id, int idNguoiDung)
    {
        await _uow.ExecuteInTransactionAsync(async () =>
        {
            var baiDang = await GetBaiDangCuaNguoiDungAsync(id, idNguoiDung);
            if (baiDang.TrangThai is not (TrangThaiBaiDang.DaDuyet or TrangThaiBaiDang.DaAn))
                throw new DomainException("Chỉ gia hạn được tin đã duyệt hoặc đang ẩn.");

            var now = DateTime.Now;
            await _luotService.TruLuotDangAsync(idNguoiDung);

            if (!await _uow.BaiDangs.GiaHanAsync(id, idNguoiDung, now, SoNgayHienThi))
                throw new DomainException("Chỉ gia hạn được tin đã duyệt hoặc đang ẩn.");

            return true;
        });
    }

public async Task DuyetAsync(int id)
{
    var baiDang = await _uow.BaiDangs.GetByIdAsync(id)
        ?? throw new NotFoundException(nameof(BaiDang), id);

    baiDang.Duyet();
    baiDang.NgayHetHan ??= DateTime.Now.AddDays(SoNgayHienThi);

    var thongBao = new ThongBao
    {
        IdNguoiDung = baiDang.IdNguoiDung,
        TieuDe = "Bài đăng đã được duyệt",
        NoiDung = baiDang.TieuDe
    };

    await _uow.ThongBaos.AddAsync(thongBao);

    // Lưu trạng thái bài đăng và thông báo vào database
    await _uow.SaveChangesAsync();

    // Gửi thông báo realtime cho chủ bài đăng
    var response = new ThongBaoResponse(
        thongBao.Id,
        thongBao.TieuDe,
        thongBao.NoiDung,
        thongBao.NgayTao,
        thongBao.TrangThai
    );

    await _thongBaoNotifier.GuiThongBaoMoiAsync(
        baiDang.IdNguoiDung,
        response
    );
}

public async Task TuChoiAsync(int id, string? lyDo)
{
    await _tuChoiValidator.ValidateAndThrowAsync(new TuChoiBaiDangRequest(lyDo));

    var (idNguoiDung, response) = await _uow.ExecuteInTransactionAsync(async () =>
    {
        var baiDang = await _uow.BaiDangs.GetByIdAsync(id)
            ?? throw new NotFoundException(nameof(BaiDang), id);

        baiDang.TuChoi(lyDo!.Trim());

        await _luotService.HoanLuotDangAsync(
            baiDang.IdNguoiDung,
            baiDang.IdMuaDichVuLuotDang);

        var thongBao = new ThongBao
        {
            IdNguoiDung = baiDang.IdNguoiDung,
            TieuDe = "Bài đăng bị từ chối",
            NoiDung = baiDang.TieuDe
        };

        await _uow.ThongBaos.AddAsync(thongBao);
        await _uow.SaveChangesAsync();

        return (baiDang.IdNguoiDung, new ThongBaoResponse(
            thongBao.Id,
            thongBao.TieuDe,
            thongBao.NoiDung,
            thongBao.NgayTao,
            thongBao.TrangThai));
    });

    await _thongBaoNotifier.GuiThongBaoMoiAsync(idNguoiDung, response);
}

public async Task CapNhatTrangThaiQuanTriAsync(int id, TrangThaiBaiDang trangThai, string? lyDo)
{
    if (!Enum.IsDefined(trangThai))
        throw new DomainException("Trạng thái bài đăng không hợp lệ.");

    var baiDang = await _uow.BaiDangs.GetByIdAsync(id)
        ?? throw new NotFoundException(nameof(BaiDang), id);
    if (baiDang.TrangThai == trangThai) return;

    if (baiDang.TrangThai == TrangThaiBaiDang.BiTuChoi)
        throw new DomainException("Bài đăng đã bị từ chối nên không thể thay đổi trạng thái.");

    if (baiDang.TrangThai == TrangThaiBaiDang.DaDuyet && trangThai == TrangThaiBaiDang.BiTuChoi)
        throw new DomainException("Bài đăng đã được duyệt nên không thể chuyển sang trạng thái bị từ chối.");

    if (trangThai == TrangThaiBaiDang.DaDuyet && baiDang.TrangThai == TrangThaiBaiDang.ChoDuyet)
    {
        await DuyetAsync(id);
        return;
    }
    if (trangThai == TrangThaiBaiDang.BiTuChoi && baiDang.TrangThai == TrangThaiBaiDang.ChoDuyet)
    {
        await TuChoiAsync(id, lyDo);
        return;
    }
    if (trangThai == TrangThaiBaiDang.BiTuChoi)
        await _tuChoiValidator.ValidateAndThrowAsync(new TuChoiBaiDangRequest(lyDo));
    if (trangThai == TrangThaiBaiDang.DaBan
        && baiDang.TrangThai is not (TrangThaiBaiDang.DaDuyet or TrangThaiBaiDang.DaAn))
        throw new DomainException("Chỉ bài đã duyệt hoặc đang ẩn mới có thể chuyển sang đã bán.");

    if (trangThai == TrangThaiBaiDang.XoaBai)
    {
        if (baiDang.TrangThai is not (TrangThaiBaiDang.DaDuyet or TrangThaiBaiDang.DaAn))
            throw new DomainException("Chỉ bài đang hiển thị hoặc đang ẩn mới có thể xóa.");

        baiDang.TrangThai = TrangThaiBaiDang.XoaBai;
        baiDang.NgayCapNhat = DateTime.Now;
        await _uow.SaveChangesAsync();
        return;
    }

    baiDang.TrangThai = trangThai;
    baiDang.LyDoTuChoi = trangThai == TrangThaiBaiDang.BiTuChoi ? lyDo!.Trim() : null;
    if (trangThai == TrangThaiBaiDang.DaDuyet)
        baiDang.NgayHetHan ??= DateTime.Now.AddDays(SoNgayHienThi);
    await _uow.SaveChangesAsync();
}

}
