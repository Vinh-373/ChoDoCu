namespace ChoDoCu.Domain.Entities;

public class SanPhamThuocTinh
{
    public int IdSanPham { get; set; }
    public int IdThuocTinh { get; set; }
    public string GiaTri { get; set; } = string.Empty;

    public SanPham SanPham { get; set; } = null!;
    public ThuocTinh ThuocTinh { get; set; } = null!;
}
