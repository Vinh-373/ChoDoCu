using ChoDoCu.Application.Features.Authorization.DTOs;
using ChoDoCu.Application.Features.Authorization.Interfaces;
using ChoDoCu.Domain.Exceptions;
using Microsoft.AspNetCore.Identity;
using ChoDoCu.Domain.Entities;
using ChoDoCu.Domain.Constants;

namespace ChoDoCu.Application.Features.Authorization.Services;

public class RoleService : IRoleService
{
    private readonly RoleManager<IdentityRole<int>> _roleManager;
    private readonly UserManager<NguoiDung> _userManager;

    public RoleService(RoleManager<IdentityRole<int>> roleManager, UserManager<NguoiDung> userManager)
    {
        _roleManager = roleManager;
        _userManager = userManager;
    }

    public async Task<IReadOnlyList<RoleDto>> GetAllAsync()
    {
        var roles = _roleManager.Roles.OrderBy(r => r.Name).ToList();

        var countById = new Dictionary<int, int>();
        foreach (var user in _userManager.Users.ToList())
        {
            foreach (var name in await _userManager.GetRolesAsync(user))
            {
                var role = roles.FirstOrDefault(r => string.Equals(r.Name, name, StringComparison.OrdinalIgnoreCase));
                if (role is not null) countById[role.Id] = countById.GetValueOrDefault(role.Id) + 1;
            }
        }
        IReadOnlyList<RoleDto> result = roles
            .Select(r => new RoleDto(
                r.Id,
                r.Name ?? string.Empty,
                countById.GetValueOrDefault(r.Id)
            ))
            .ToList();

        return result;
    }

    public async Task<RoleDto?> GetByIdAsync(string id)
    {
        if (!int.TryParse(id, out var roleId))
            return null;

        var role = await _roleManager.FindByIdAsync(roleId.ToString());

        if (role == null)
            return null;

        return new RoleDto(
            role.Id,
            role.Name ?? string.Empty
        );
    }

    public async Task<RoleDto> CreateAsync(CreateRoleRequest request)
    {
        var tenVaiTro = request.TenVaiTro?.Trim();

        if (string.IsNullOrWhiteSpace(tenVaiTro))
            throw new DomainException("Tên vai trò không được để trống.");

        var existingRole = await _roleManager.FindByNameAsync(tenVaiTro);

        if (existingRole != null)
            throw new ConflictException("Vai trò đã tồn tại.");

        var role = new IdentityRole<int>
        {
            Name = tenVaiTro
        };

        var result = await _roleManager.CreateAsync(role);

        if (!result.Succeeded)
            ThrowRoleIdentityErrors(result);

        return new RoleDto(role.Id, role.Name ?? string.Empty, 0);
    }

    public async Task<bool> UpdateAsync(
        string id,
        UpdateRoleRequest request)
    {
        if (!int.TryParse(id, out var roleId))
            return false;

        var role = await _roleManager.FindByIdAsync(roleId.ToString());

        if (role == null)
            return false;

        var tenVaiTro = request.TenVaiTro?.Trim();

        if (string.IsNullOrWhiteSpace(tenVaiTro))
            throw new DomainException("Tên vai trò không được để trống.");

        var existingRole = await _roleManager.FindByNameAsync(tenVaiTro);

        if (existingRole != null && existingRole.Id != role.Id)
            throw new ConflictException("Tên vai trò đã được sử dụng.");

        role.Name = tenVaiTro;

        var result = await _roleManager.UpdateAsync(role);

        if (!result.Succeeded)
            ThrowRoleIdentityErrors(result);

        return true;
    }

    public async Task<bool> DeleteAsync(string id)
    {
        if (!int.TryParse(id, out var roleId))
            return false;

        var role = await _roleManager.FindByIdAsync(roleId.ToString());

        if (role == null)
            return false;

        var result = await _roleManager.DeleteAsync(role);

        if (!result.Succeeded)
            ThrowRoleIdentityErrors(result);

        return true;
    }

    public async Task<IReadOnlyList<ChoDoCu.Application.Features.Account.DTOs.NguoiDungListItem>> GetUsersAsync(string? keyword, string? role)
    {
        var query = _userManager.Users;
        if (!string.IsNullOrWhiteSpace(keyword))
        {
            var term = keyword.Trim();
            query = query.Where(u => u.HoTen.Contains(term) || (u.Email != null && u.Email.Contains(term)));
        }
        var users = query.OrderBy(u => u.HoTen).ToList();
        var items = new List<ChoDoCu.Application.Features.Account.DTOs.NguoiDungListItem>();
        foreach (var user in users)
        {
            var roles = await _userManager.GetRolesAsync(user);
            if (!string.IsNullOrWhiteSpace(role) && !roles.Contains(role, StringComparer.OrdinalIgnoreCase)) continue;
            items.Add(new(user.Id, user.HoTen, user.Email ?? string.Empty, user.SoDienThoai, user.GioiTinh, user.AnhNguoiDung,
                user.TrangThai.ToString(), user.NgayTao, user.LuotDang, user.LockoutEnd, roles.ToArray()));
        }
        return items;
    }

    public async Task<ChoDoCu.Application.Features.Account.DTOs.NguoiDungListItem> CreateUserAsync(ChoDoCu.Domain.Entities.NguoiDung user, string password, string role)
    {
        if (await _roleManager.FindByNameAsync(role) is null) throw new DomainException("Vai trò không tồn tại.");
        user.UserName = user.Email?.Trim().ToLowerInvariant();
        user.Email = user.Email?.Trim().ToLowerInvariant();
        user.SoDienThoai = user.SoDienThoai?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(user.SoDienThoai)) throw new DomainException("Vui lòng nhập số điện thoại.");
        if (_userManager.Users.ToList().Any(u => u.SoDienThoai == user.SoDienThoai)) throw new ChoDoCu.Domain.Exceptions.ConflictException("Số điện thoại đã được sử dụng.");
        if (!string.IsNullOrWhiteSpace(user.Email) && await _userManager.FindByEmailAsync(user.Email) is not null) throw new Domain.Exceptions.ConflictException("Email đã được sử dụng.");
        user.TrangThai = ChoDoCu.Domain.Enums.TrangThaiNguoiDung.HoatDong;
        user.NgayTao = DateTime.Now;
        user.GioiTinh = "Khác";
        var created = await _userManager.CreateAsync(user, password);
        if (!created.Succeeded) throw new DomainException(string.Join("; ", created.Errors.Select(e => e.Description)));
        var assigned = await _userManager.AddToRoleAsync(user, role);
        if (!assigned.Succeeded)
        {
            await _userManager.DeleteAsync(user);
            throw new DomainException(string.Join("; ", assigned.Errors.Select(e => e.Description)));
        }
        return new(user.Id, user.HoTen, user.Email ?? string.Empty, user.SoDienThoai, user.GioiTinh, user.AnhNguoiDung,
            user.TrangThai.ToString(), user.NgayTao, user.LuotDang, user.LockoutEnd, new[] { role });
    }

    public async Task<bool> AssignUserRoleAsync(int userId, string role)
    {
        var user = await _userManager.FindByIdAsync(userId.ToString());
        if (user is null) return false;
        if (await _roleManager.FindByNameAsync(role) is null) throw new DomainException("Vai trò không tồn tại.");
        var existing = await _userManager.GetRolesAsync(user);
        if (existing.Contains(AppRoles.Admin, StringComparer.OrdinalIgnoreCase) && !role.Equals(AppRoles.Admin, StringComparison.OrdinalIgnoreCase))
            throw new DomainException("Không thể thay đổi vai trò tài khoản Admin.");
        if (existing.Count > 0)
        {
            var removed = await _userManager.RemoveFromRolesAsync(user, existing);
            if (!removed.Succeeded) throw new DomainException(string.Join("; ", removed.Errors.Select(e => e.Description)));
        }
        var added = await _userManager.AddToRoleAsync(user, role);
        if (!added.Succeeded) throw new DomainException(string.Join("; ", added.Errors.Select(e => e.Description)));
        return true;
    }

    private static void ThrowRoleIdentityErrors(IdentityResult result)
    {
        var errors = string.Join("; ", result.Errors.Select(e => e.Description));

        if (result.Errors.Any(e => e.Code is "DuplicateRoleName" or "ConcurrencyFailure"))
            throw new ConflictException(errors);

        if (result.Errors.Any(e => e.Code == "InvalidRoleName"))
            throw new DomainException(errors);

        throw new InvalidOperationException(errors);
    }
}



