using ChoDoCu.Application.Features.Category.DTOs;
using ChoDoCu.Application.Features.Category.Interfaces;
using ChoDoCu.Domain.Entities;
using ChoDoCu.Domain.Exceptions;
using ChoDoCu.Domain.Enums;
using ChoDoCu.Domain.Interfaces;
using FluentValidation;

namespace ChoDoCu.Application.Features.Category.Services;

public class DanhMucService : IDanhMucService
{
    private readonly IUnitOfWork _uow;
    private readonly IValidator<TaoDanhMucRequest> _taoValidator;
    private readonly IValidator<CapNhatDanhMucRequest> _capNhatValidator;

    public DanhMucService(
        IUnitOfWork uow,
        IValidator<TaoDanhMucRequest> taoValidator,
        IValidator<CapNhatDanhMucRequest> capNhatValidator)
    {
        _uow = uow;
        _taoValidator = taoValidator;
        _capNhatValidator = capNhatValidator;
    }

    public async Task<List<DanhMucResponse>> GetCayDanhMucAsync()
    {
        var goc = await _uow.DanhMucs.GetCayDanhMucAsync();
        return goc.Select(ToResponse).ToList();
    }

    public async Task<List<DanhMucResponse>> GetCayDanhMucDangHoatDongAsync()
    {
        var goc = await _uow.DanhMucs.GetCayDanhMucAsync();
        return goc
            .Where(category => category.TrangThai == "HoatDong")
            .Select(ToResponseDangHoatDong)
            .ToList();
    }

    public Task<int> GetTongSoAsync() => _uow.DanhMucs.CountAsync();
    public Task<int> GetSoDangHoatDongAsync() => _uow.DanhMucs.CountAsync("HoatDong");
    public Task<int> GetSoNgungHoatDongAsync() => _uow.DanhMucs.CountAsync("NgungHoatDong");
    public Task<int> GetSoDanhMucChinhAsync() => _uow.DanhMucs.CountAsync(chiDanhMucChinh: true);

    public async Task<List<ThuocTinhDanhMucResponse>> GetThuocTinhDanhMucAsync(int idDanhMuc, int? idHang)
    {
        _ = await _uow.DanhMucs.GetByIdAsync(idDanhMuc)
            ?? throw new NotFoundException(nameof(Domain.Entities.DanhMuc), idDanhMuc);

        var thuocTinhs = await _uow.DanhMucs.GetThuocTinhDanhMucAsync(idDanhMuc);
        return thuocTinhs.Select(thuocTinh =>
        {
            IReadOnlyList<ThuocTinhLuaChonResponse> luaChons = thuocTinh.DanhSachGiaTriLuaChon
                .Select(x => new ThuocTinhLuaChonResponse(x, x)).ToList();

            return new ThuocTinhDanhMucResponse(
                thuocTinh.Id,
                thuocTinh.TenThuocTinh,
                thuocTinh.KieuDuLieu.ToString(),
                thuocTinh.BatBuoc,
                luaChons,
                thuocTinh.ThuTu,
                thuocTinh.IdThuocTinhCha);
        }).ToList();
    }

    public async Task<List<ThuocTinhDanhMucResponse>> GetAllThuocTinhAsync()
    {
        var attributes = await _uow.DanhMucs.GetThuocTinhAsync();
        return attributes.Select(ToAttributeResponse).ToList();
    }

    public async Task<ThuocTinhDanhMucResponse> TaoThuocTinhAsync(TaoThuocTinhDanhMucRequest request)
    {
        var ten = request.TenThuocTinh.Trim();
        if (string.IsNullOrWhiteSpace(ten) || ten.Length > 255)
            throw new DomainException("Tên thuộc tính phải có từ 1 đến 255 ký tự.");
        if (!Enum.GetNames<KieuDuLieuThuocTinh>().Contains(request.KieuDuLieu, StringComparer.OrdinalIgnoreCase)
            || !Enum.TryParse<KieuDuLieuThuocTinh>(request.KieuDuLieu, true, out var kieuDuLieu)
            || !Enum.IsDefined(kieuDuLieu))
            throw new DomainException("Kiểu dữ liệu thuộc tính không hợp lệ.");

        var options = (request.DanhSachLuaChon ?? [])
            .Where(option => !string.IsNullOrWhiteSpace(option))
            .Select(option => option.Trim())
            .Distinct(StringComparer.OrdinalIgnoreCase)
            .ToList();
        if (kieuDuLieu == KieuDuLieuThuocTinh.LuaChon && options.Count == 0)
            throw new DomainException("Thuộc tính dạng lựa chọn cần ít nhất một giá trị.");
        if (kieuDuLieu != KieuDuLieuThuocTinh.LuaChon) options.Clear();

        var thuocTinh = new Domain.Entities.ThuocTinh
        {
            TenThuocTinh = ten,
            KieuDuLieu = kieuDuLieu,
            BatBuoc = request.BatBuoc,
            DanhSachGiaTriLuaChon = options,
            ThuTu = (await _uow.DanhMucs.GetThuocTinhAsync()).Count + 1,
            TrangThai = "HoatDong"
        };
        await _uow.DanhMucs.AddThuocTinhAsync(thuocTinh);
        await _uow.SaveChangesAsync();
        return ToAttributeResponse(thuocTinh);
    }

    public async Task GanThuocTinhAsync(int idDanhMuc, IReadOnlyCollection<int> idsThuocTinh)
    {
        _ = await _uow.DanhMucs.GetByIdAsync(idDanhMuc)
            ?? throw new NotFoundException(nameof(Domain.Entities.DanhMuc), idDanhMuc);
        var validIds = (await _uow.DanhMucs.GetThuocTinhAsync()).Select(x => x.Id).ToHashSet();
        if (idsThuocTinh.Any(x => x <= 0 || !validIds.Contains(x)))
            throw new DomainException("Danh sách thuộc tính không hợp lệ.");
        await _uow.DanhMucs.GanThuocTinhAsync(idDanhMuc, idsThuocTinh);
        await _uow.SaveChangesAsync();
    }

    private static ThuocTinhDanhMucResponse ToAttributeResponse(Domain.Entities.ThuocTinh attribute)
    {
        IReadOnlyList<ThuocTinhLuaChonResponse> options = attribute.DanhSachGiaTriLuaChon
            .Select(x => new ThuocTinhLuaChonResponse(x, x)).ToList();
        return new ThuocTinhDanhMucResponse(attribute.Id, attribute.TenThuocTinh,
            attribute.KieuDuLieu.ToString(), attribute.BatBuoc, options,
            attribute.ThuTu, attribute.IdThuocTinhCha);
    }

    public async Task<DanhMucResponse> TaoAsync(TaoDanhMucRequest request)
    {
        await _taoValidator.ValidateAndThrowAsync(request);
        if (!request.IdDanhMucCha.HasValue && request.IdsThuocTinh is { Count: > 0 })
            throw new DomainException("Danh mục chính không được gán thuộc tính.");
        if (request.IdsThuocTinh is not null) await ValidateAttributeIdsAsync(request.IdsThuocTinh);

        var trangThai = "HoatDong";
        if (request.IdDanhMucCha.HasValue)
        {
            var parent = await _uow.DanhMucs.GetByIdAsync(request.IdDanhMucCha.Value)
                ?? throw new NotFoundException(nameof(Domain.Entities.DanhMuc), request.IdDanhMucCha.Value);
            if (parent.IdDanhMucCha.HasValue)
                throw new DomainException("Chỉ có thể chọn danh mục chính làm danh mục cha.");
            trangThai = parent.TrangThai;
        }

        var danhMuc = new Domain.Entities.DanhMuc
        {
            IdDanhMucCha = request.IdDanhMucCha,
            TenDanhMuc = request.TenDanhMuc.Trim(),
            AnhDanhMuc = request.AnhDanhMuc,
            TrangThai = trangThai
        };

        return await _uow.ExecuteInTransactionAsync(async () =>
        {
            await _uow.DanhMucs.AddAsync(danhMuc);
            await _uow.SaveChangesAsync();
            if (request.IdsThuocTinh is { Count: > 0 })
            {
                await _uow.DanhMucs.GanThuocTinhAsync(danhMuc.Id, request.IdsThuocTinh);
                await _uow.SaveChangesAsync();
            }
            return ToResponse(danhMuc);
        });
    }

    public async Task<DanhMucResponse> CapNhatAsync(int id, CapNhatDanhMucRequest request)
    {
        await _capNhatValidator.ValidateAndThrowAsync(request);
        if (request.TrangThai is not ("HoatDong" or "NgungHoatDong"))
            throw new DomainException("Trạng thái danh mục không hợp lệ.");

        var danhMuc = await _uow.DanhMucs.GetByIdAsync(id)
            ?? throw new NotFoundException(nameof(Domain.Entities.DanhMuc), id);

        if (danhMuc.IdDanhMucCha is null && request.IdDanhMucCha.HasValue)
            throw new DomainException("Danh mục chính không thể chuyển thành danh mục con.");

        if (!request.IdDanhMucCha.HasValue && request.IdsThuocTinh is { Count: > 0 })
            throw new DomainException("Danh mục chính không được gán thuộc tính.");

        if (request.IdDanhMucCha == id)
            throw new DomainException("Danh mục không thể là danh mục cha của chính nó.");
        if (request.IdDanhMucCha.HasValue)
        {
            var parent = await _uow.DanhMucs.GetByIdAsync(request.IdDanhMucCha.Value)
                ?? throw new NotFoundException(nameof(Domain.Entities.DanhMuc), request.IdDanhMucCha.Value);
            if (parent.IdDanhMucCha.HasValue)
                throw new DomainException("Chỉ có thể chọn danh mục chính làm danh mục cha.");
        }

        if (request.TrangThai == "HoatDong" && await _uow.DanhMucs.CoDanhMucChaNgungHoatDongAsync(request.IdDanhMucCha))
            throw new DomainException("Không thể hiện danh mục khi danh mục cha đang bị ẩn. Hãy hiện danh mục cha trước.");

        if (danhMuc.TrangThai != request.TrangThai)
            await _uow.DanhMucs.CapNhatTrangThaiCayAsync(id, request.TrangThai);

        danhMuc.TenDanhMuc = request.TenDanhMuc.Trim();
        danhMuc.AnhDanhMuc = request.AnhDanhMuc;
        danhMuc.TrangThai = request.TrangThai;
        danhMuc.IdDanhMucCha = request.IdDanhMucCha;

        if (request.IdsThuocTinh is not null)
        {
            await ValidateAttributeIdsAsync(request.IdsThuocTinh);
            await _uow.DanhMucs.GanThuocTinhAsync(id, request.IdsThuocTinh);
        }

        await _uow.SaveChangesAsync();
        return ToResponse(danhMuc);
    }

    private async Task ValidateAttributeIdsAsync(IReadOnlyCollection<int> ids)
    {
        var validIds = (await _uow.DanhMucs.GetThuocTinhAsync()).Select(x => x.Id).ToHashSet();
        if (ids.Any(x => x <= 0 || !validIds.Contains(x)) || ids.Count != ids.Distinct().Count())
            throw new DomainException("Danh sách thuộc tính không hợp lệ.");
    }

    public async Task XoaAsync(int id)
    {
        var danhMuc = await _uow.DanhMucs.GetByIdAsync(id)
            ?? throw new NotFoundException(nameof(Domain.Entities.DanhMuc), id);

        if (await _uow.DanhMucs.CoDanhMucConAsync(id))
            throw new DomainException("Không thể xóa danh mục đang có danh mục con.");

        _uow.DanhMucs.Remove(danhMuc);
        await _uow.SaveChangesAsync();
    }

    private static DanhMucResponse ToResponse(Domain.Entities.DanhMuc d) => new(
        d.Id, d.IdDanhMucCha, d.TenDanhMuc, d.AnhDanhMuc, d.TrangThai,
        d.DanhMucCons.Select(ToResponse).ToList());

    private static DanhMucResponse ToResponseDangHoatDong(Domain.Entities.DanhMuc d) => new(
        d.Id, d.IdDanhMucCha, d.TenDanhMuc, d.AnhDanhMuc, d.TrangThai,
        d.DanhMucCons
            .Where(child => child.TrangThai == "HoatDong")
            .Select(ToResponseDangHoatDong)
            .ToList());
}
