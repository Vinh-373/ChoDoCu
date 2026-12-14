using ChoDoCu.Domain.Common;

namespace ChoDoCu.Domain.Entities;

public class CauHinhHeThong : BaseEntity
{
    public string Khoa { get; set; } = string.Empty;
    public string GiaTri { get; set; } = string.Empty;
}
