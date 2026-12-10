import type { AuthResponse } from "../types";

const destinations: Array<[string, string]> = [
  ["Dashboard.Xem", "/quan-tri"],
  ["BaiDang.Duyet", "/quan-tri/duyet-bai"],
  ["DanhMuc.QuanLy", "/quan-tri/danh-muc"],
  ["DichVu.Xem", "/quan-tri/dich-vu"],
  ["ThanhToan.Xem", "/quan-tri/thanh-toan"],
  ["NguoiDung.Xem", "/quan-tri/nguoi-dung"],
  ["BaoCao.XuLy", "/quan-tri/bao-cao"],
  ["Banner.QuanLy", "/quan-tri/banner"],
  ["PhanQuyen.QuanLy", "/quan-tri/phan-quyen"],
];

export function getAdminDestination(user: AuthResponse): string {
  if (user.role === "Admin") return "/quan-tri";
  return destinations.find(([permission]) => user.permissions?.includes(permission))?.[1]
    ?? "/quan-tri/khong-co-quyen";
}
