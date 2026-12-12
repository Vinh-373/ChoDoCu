import client from "./client";

export interface VaiTro { id: number; tenVaiTro: string; soNguoiDung: number; }
export interface Quyen { id: number; maChucNang: string; tenChucNang: string; nhom?: string | null; }
export interface NguoiDungVaiTro { id: number; hoTen: string; email: string; trangThai: string; roles: string[]; }
export interface QuyenNhom { nhom: string; permissions: Quyen[]; }
export const phanQuyenApi = {
  vaiTro: () => client.get<VaiTro[]>("/admin/roles").then(r => r.data),
  quyen: () => client.get<QuyenNhom[]>("/admin/permissions/nhom").then(r => r.data),
  quyenCuaVaiTro: (id: number) => client.get<{ permissions: Quyen[] }>(`/admin/roles/${id}/permissions`).then(r => r.data),
  taoVaiTro: (tenVaiTro: string) => client.post<VaiTro>("/admin/roles", { tenVaiTro }).then(r => r.data),
  capNhatQuyen: (id: number, permissionCodes: string[]) => client.put(`/admin/roles/${id}/permissions`, { permissionCodes }),
  nguoiDung: (keyword = "") => client.get<NguoiDungVaiTro[]>("/admin/roles/users", { params: { keyword } }).then(r => r.data),
  taoNguoiDung: (payload: { hoTen: string; email: string; soDienThoai: string; password: string; role: string }) => client.post("/admin/roles/users", payload),
  ganVaiTro: (id: number, role: string) => client.put(`/admin/roles/users/${id}/role`, { role }),
};
