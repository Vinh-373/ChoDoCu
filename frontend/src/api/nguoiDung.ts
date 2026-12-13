import client from "./client";
import type { CapNhatHoSoRequest, HoSoNguoiDung, NguoiDungQuanTri, PagedResult } from "../types";

export const nguoiDungApi = {
  layHoSo: () => client.get<HoSoNguoiDung>("/nguoi-dung/me").then((r) => r.data),
  capNhatHoSo: (data: CapNhatHoSoRequest) => client.put<HoSoNguoiDung>("/nguoi-dung/me", data).then((r) => r.data),
  /** Tải ảnh lên kho ảnh, trả về URL; phải gọi capNhatHoSo để gắn vào tài khoản. */
  taiAnhDaiDien: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return client.post<{ imageUrl: string }>("/upload/image?type=avatars", formData).then((r) => r.data.imageUrl);
  },
  danhSachQuanTri: (params: { keyword?: string; trangThai?: string; role?: string; page?: number; pageSize?: number }) =>
    client.get<PagedResult<NguoiDungQuanTri>>("/nguoi-dung", { params }).then((r) => r.data),
  khoa: (id: number) => client.put(`/nguoi-dung/${id}/khoa`).then(() => undefined),
  moKhoa: (id: number) => client.put(`/nguoi-dung/${id}/mo-khoa`).then(() => undefined),
  /** Bước 1 đổi số điện thoại: BE gửi mã 6 chữ số tới email tài khoản. */
  yeuCauDoiSoDienThoai: (soDienThoaiMoi: string) =>
    client.post<{ message: string }>("/nguoi-dung/me/doi-so-dien-thoai/yeu-cau", { soDienThoaiMoi }).then((r) => r.data),
  /** Bước 2: nhập mã nhận qua email; trả về hồ sơ đã cập nhật. */
  xacNhanDoiSoDienThoai: (soDienThoaiMoi: string, maXacNhan: string) =>
    client.post<HoSoNguoiDung>("/nguoi-dung/me/doi-so-dien-thoai/xac-nhan", { soDienThoaiMoi, maXacNhan }).then((r) => r.data),
};
