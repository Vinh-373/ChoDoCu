namespace ChoDoCu.Application.Features.Category.DTOs;

public record TaoDanhMucRequest(int? IdDanhMucCha, string TenDanhMuc, string? AnhDanhMuc, List<int>? IdsThuocTinh = null);
public record CapNhatDanhMucRequest(string TenDanhMuc, string? AnhDanhMuc, string TrangThai, int? IdDanhMucCha = null, List<int>? IdsThuocTinh = null);

public record DanhMucResponse(
    int Id, int? IdDanhMucCha, string TenDanhMuc, string? AnhDanhMuc, string TrangThai,
    List<DanhMucResponse> DanhMucCons);

public record ThuocTinhDanhMucResponse(
    int Id,
    string TenThuocTinh,
    string KieuDuLieu,
    bool BatBuoc,
    IReadOnlyList<ThuocTinhLuaChonResponse> DanhSachLuaChon,
    int ThuTu,
    int? IdThuocTinhCha);

public record ThuocTinhLuaChonResponse(string GiaTri, string Ten, string? IdGiaTriCha = null);
public record GanThuocTinhDanhMucRequest(List<int> IdsThuocTinh);
public record TaoThuocTinhDanhMucRequest(string TenThuocTinh, string KieuDuLieu, bool BatBuoc, List<string>? DanhSachLuaChon = null);
