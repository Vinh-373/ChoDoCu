import client from "./client";
import type { Banner } from "../types";

export const bannerApi = {
  /** Banner công khai: backend chỉ trả về banner đang kích hoạt. */
  danhSach: (viTri?: string) => client.get<Banner[]>("/banner", { params: { viTri } }).then((r) => r.data),
  /** Quản trị: toàn bộ banner kể cả đã tắt. */
  danhSachQuanTri: (viTri?: string) => client.get<Banner[]>("/banner/admin", { params: { viTri } }).then((r) => r.data),
  capNhatTrangThai: (id: number, trangThai: "HoatDong" | "NgungHoatDong") =>
    client.patch<Banner>(`/banner/${id}/trang-thai`, { trangThai }).then((r) => r.data),
  taiAnh: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return client.post<{ imageUrl: string }>("/upload/image?type=banners", formData).then((r) => r.data.imageUrl);
  },
  tao: (data: { hinhAnh: string; viTri?: string | null }) => client.post<Banner>("/banner", data).then((r) => r.data),
  xoa: (id: number) => client.delete(`/banner/${id}`).then(() => undefined),
};
