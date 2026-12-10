
using ChoDoCu.Application.Features.Authorization.DTOs;

namespace ChoDoCu.Application.Features.Authorization.Interfaces;

public interface IRoleService
{
    Task<IReadOnlyList<RoleDto>> GetAllAsync();

    Task<RoleDto?> GetByIdAsync(string id);

    Task<RoleDto> CreateAsync(CreateRoleRequest request);

    Task<bool> UpdateAsync(string id, UpdateRoleRequest request);

    Task<bool> DeleteAsync(string id);

    Task<System.Collections.Generic.IReadOnlyList<ChoDoCu.Application.Features.Account.DTOs.NguoiDungListItem>> GetUsersAsync(string? keyword, string? role);
    Task<ChoDoCu.Application.Features.Account.DTOs.NguoiDungListItem> CreateUserAsync(ChoDoCu.Domain.Entities.NguoiDung user, string password, string role);
    Task<bool> AssignUserRoleAsync(int userId, string role);
}


