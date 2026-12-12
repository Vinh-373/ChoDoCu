using ChoDoCu.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ChoDoCu.Infrastructure.Data.Configurations;

public class DanhMucThuocTinhConfiguration : IEntityTypeConfiguration<DanhMucThuocTinh>
{
    public void Configure(EntityTypeBuilder<DanhMucThuocTinh> builder)
    {
        builder.ToTable("danhMucThuocTinh");
        builder.HasKey(x => new { x.IdDanhMuc, x.IdThuocTinh });

        builder.HasOne(x => x.DanhMuc).WithMany(x => x.ThuocTinhsDanhMuc)
            .HasForeignKey(x => x.IdDanhMuc).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne(x => x.ThuocTinh).WithMany(x => x.DanhMucThuocTinhs)
            .HasForeignKey(x => x.IdThuocTinh).OnDelete(DeleteBehavior.Restrict);
    }
}
