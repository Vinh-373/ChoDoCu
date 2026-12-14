using ChoDoCu.Domain.Entities;

namespace ChoDoCu.Domain.Interfaces;

public interface ICauHinhHeThongRepository
{
    Task<CauHinhHeThong?> GetByKeyAsync(string key);
    Task AddAsync(CauHinhHeThong setting);
}
