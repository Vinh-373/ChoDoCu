using ChoDoCu.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ChoDoCu.Infrastructure.Data.Configurations;

public class SanPhamThuocTinhConfiguration : IEntityTypeConfiguration<SanPhamThuocTinh>
{
    public void Configure(EntityTypeBuilder<SanPhamThuocTinh> builder)
    {
        builder.ToTable("sanPhamThuocTinh");
        builder.HasKey(x => new { x.IdSanPham, x.IdThuocTinh });

        builder.Property(x => x.GiaTri).HasMaxLength(500).IsRequired();

        builder.HasOne(x => x.SanPham).WithMany(x => x.SanPhamThuocTinhs)
            .HasForeignKey(x => x.IdSanPham).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne(x => x.ThuocTinh).WithMany(x => x.SanPhamThuocTinhs)
            .HasForeignKey(x => x.IdThuocTinh).OnDelete(DeleteBehavior.Restrict);
    }
}
