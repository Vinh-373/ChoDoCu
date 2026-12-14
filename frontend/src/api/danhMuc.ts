import client from "./client";
import type { DanhMuc, DanhMucThuocTinh } from "../types";

export const danhMucApi = {
  layCay: () => client.get<DanhMuc[]>("/danh-muc").then((r) => r.data),
  layCayDangHoatDong: () => client.get<DanhMuc[]>("/danh-muc/dang-hoat-dong").then((r) => r.data),
  danhSachQuanTri: () => client.get<DanhMuc[]>("/danh-muc/admin/danh-sach").then((r) => r.data),
  tongSo: () => client.get<number>("/danh-muc/admin/tong-so").then((r) => r.data),
  soDangHoatDong: () => client.get<number>("/danh-muc/admin/dang-hoat-dong").then((r) => r.data),
  soNgungHoatDong: () => client.get<number>("/danh-muc/admin/ngung-hoat-dong").then((r) => r.data),
  soDanhMucChinh: () => client.get<number>("/danh-muc/admin/danh-muc-chinh").then((r) => r.data),
  layThuocTinh: (id: number) =>
    client.get<DanhMucThuocTinh[]>(`/danh-muc/${id}/thuoc-tinh`).then((r) => r.data),
  layTatCaThuocTinh: () => client.get<DanhMucThuocTinh[]>("/danh-muc/thuoc-tinh").then((r) => r.data),
  taoThuocTinh: (data: { tenThuocTinh: string; kieuDuLieu: "Text" | "So" | "LuaChon"; batBuoc: boolean; danhSachLuaChon?: string[] }) =>
    client.post<DanhMucThuocTinh>("/danh-muc/thuoc-tinh", data).then((r) => r.data),
  taiAnh: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return client.post<{ imageUrl: string }>("/upload/image?type=categories", formData).then((r) => r.data.imageUrl);
  },
  ganThuocTinh: (id: number, idsThuocTinh: number[]) =>
    client.put<DanhMucThuocTinh[]>(`/danh-muc/${id}/thuoc-tinh`, { idsThuocTinh }).then((r) => r.data),
  cay: () => client.get<DanhMuc[]>("/danh-muc").then((r) => r.data),
  tao: (data: { idDanhMucCha: number | null; tenDanhMuc: string; anhDanhMuc?: string | null; idsThuocTinh?: number[] }) =>
    client.post<DanhMuc>("/danh-muc", data).then((r) => r.data),
  capNhat: (id: number, data: { tenDanhMuc: string; anhDanhMuc?: string | null; trangThai: string; idDanhMucCha: number | null; idsThuocTinh?: number[] }) =>
    client.put<DanhMuc>(`/danh-muc/${id}`, data).then((r) => r.data),
  xoa: (id: number) => client.delete(`/danh-muc/${id}`).then(() => undefined),
};
