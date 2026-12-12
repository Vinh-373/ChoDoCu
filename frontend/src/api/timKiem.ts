import client from "./client";
import type { LichSuTimKiem, TuKhoaPhoBien } from "../types";

export const timKiemApi = {
  /** Từ khoá đã tìm (không trùng), mới nhất trước. Cần đăng nhập. */
  lichSu: (soLuong = 8) =>
    client.get<LichSuTimKiem[]>("/tim-kiem/lich-su", { params: { soLuong } }).then((r) => r.data),
  /** Xoá một từ khoá, hoặc toàn bộ lịch sử nếu không truyền. */
  xoaLichSu: (tuKhoa?: string) =>
    client.delete("/tim-kiem/lich-su", { params: tuKhoa ? { tuKhoa } : undefined }).then(() => undefined),
  /** Từ khoá được tìm nhiều nhất 30 ngày qua (công khai). */
  phoBien: (soLuong = 8) =>
    client.get<TuKhoaPhoBien[]>("/tim-kiem/pho-bien", { params: { soLuong } }).then((r) => r.data),
};
