using ChoDoCu.Domain.Common;
using ChoDoCu.Domain.Enums;

namespace ChoDoCu.Domain.Entities;

/// <summary>Định nghĩa thuộc tính có thể được gắn với nhiều danh mục.</summary>
public class ThuocTinh : BaseEntity
{
    public int? IdThuocTinhCha { get; set; }
    public string TenThuocTinh { get; set; } = string.Empty;
    public KieuDuLieuThuocTinh KieuDuLieu { get; set; }
    public List<string> DanhSachGiaTriLuaChon { get; set; } = new();
    public bool BatBuoc { get; set; }
    public int ThuTu { get; set; }
    public string TrangThai { get; set; } = "HoatDong";
    public DateTime NgayTao { get; set; } = DateTime.Now;

    public ThuocTinh? ThuocTinhCha { get; set; }
    public ICollection<ThuocTinh> ThuocTinhCons { get; set; } = new List<ThuocTinh>();
    public ICollection<DanhMucThuocTinh> DanhMucThuocTinhs { get; set; } = new List<DanhMucThuocTinh>();
    public ICollection<SanPhamThuocTinh> SanPhamThuocTinhs { get; set; } = new List<SanPhamThuocTinh>();
}
