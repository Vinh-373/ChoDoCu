using ChoDoCu.Domain.Entities;
using ChoDoCu.Domain.Interfaces;
using ChoDoCu.Infrastructure.Data;
using Microsoft.EntityFrameworkCore;

namespace ChoDoCu.Infrastructure.Repositories;

public class CauHinhHeThongRepository : ICauHinhHeThongRepository
{
    private readonly ApplicationDbContext _context;

    public CauHinhHeThongRepository(ApplicationDbContext context) => _context = context;

    public Task<CauHinhHeThong?> GetByKeyAsync(string key) =>
        _context.CauHinhHeThong.FirstOrDefaultAsync(x => x.Khoa == key);

    public Task AddAsync(CauHinhHeThong setting) => _context.CauHinhHeThong.AddAsync(setting).AsTask();
}
