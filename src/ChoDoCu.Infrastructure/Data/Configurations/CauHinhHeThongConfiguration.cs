using ChoDoCu.Domain.Entities;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace ChoDoCu.Infrastructure.Data.Configurations;

public class CauHinhHeThongConfiguration : IEntityTypeConfiguration<CauHinhHeThong>
{
    public void Configure(EntityTypeBuilder<CauHinhHeThong> builder)
    {
        builder.ToTable("cauHinhHeThong");
        builder.HasKey(x => x.Id);
        builder.Property(x => x.Id).HasColumnName("idCauHinh");
        builder.Property(x => x.Khoa).HasMaxLength(100).IsRequired();
        builder.Property(x => x.GiaTri).HasMaxLength(500).IsRequired();
        builder.HasIndex(x => x.Khoa).IsUnique();
    }
}
