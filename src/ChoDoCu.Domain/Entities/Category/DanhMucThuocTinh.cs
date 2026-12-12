namespace ChoDoCu.Domain.Entities;

/// <summary>Bảng nối nhiều-nhiều giữa danh mục và thuộc tính.</summary>
public class DanhMucThuocTinh
{
    public int IdDanhMuc { get; set; }
    public int IdThuocTinh { get; set; }

    public DanhMuc DanhMuc { get; set; } = null!;
    public ThuocTinh ThuocTinh { get; set; } = null!;
}
