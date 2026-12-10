import client from "./client";
import type { Banner } from "../types";

export const bannerApi = {
  danhSach: (viTri?: string) => client.get<Banner[]>("/banner", { params: { viTri } }).then((r) => r.data),
  taiAnh: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return client.post<{ imageUrl: string }>("/upload/image?type=banners", formData).then((r) => r.data.imageUrl);
  },
  tao: (data: { hinhAnh: string; viTri?: string | null }) => client.post<Banner>("/banner", data).then((r) => r.data),
  xoa: (id: number) => client.delete(`/banner/${id}`).then(() => undefined),
};
