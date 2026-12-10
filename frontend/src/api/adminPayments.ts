import client from "./client";

export interface AdminPayment {
  idThanhToan: number;
  maGiaoDich: string;
  maGiaoDichCongTT: string | null;
  tenDichVu: string;
  tenNguoiDung: string;
  soDienThoai: string;
  tongTien: number;
  tenPhuongThuc: string;
  trangThai: "ChoXuLy" | "ThanhCong" | "ThatBai";
  ngayTao: string;
  ngayThanhToan: string | null;
}

export interface AdminPaymentPage {
  items: AdminPayment[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  tongThanhToan: number;
  choXuLy: number;
  thanhCong: number;
  thatBai: number;
  doanhThu: number;
}

export interface AdminPaymentDetail extends AdminPayment {
  maPhanHoiCongTT: string | null;
  giaDichVu: number;
  thoiGianDichVu: number;
  luotDang: number;
  luotDay: number;
  email: string;
  ngayMua: string;
  ngayHetHan: string | null;
}

export interface AdminPaymentFilters {
  tuKhoa?: string;
  trangThai?: string;
  idPhuongThucTT?: number;
  tuNgay?: string;
  denNgay?: string;
  page: number;
  pageSize: number;
}

export interface AdminPaymentSummary {
  tongThanhToan: number;
  choXuLy: number;
  thanhCong: number;
  thatBai: number;
  doanhThu: number;
}

export const adminPaymentsApi = {
  summary: () => client.get<AdminPaymentSummary>("/thanh-toan/quan-tri/tong-quan").then((r) => r.data),
  list: (filters: AdminPaymentFilters) =>
    client.get<AdminPaymentPage>("/thanh-toan/quan-tri", { params: filters }).then((r) => r.data),
  exportList: (filters: Omit<AdminPaymentFilters, "page" | "pageSize">, page: number) =>
    client.get<AdminPaymentPage>("/thanh-toan/quan-tri", { params: { ...filters, page, pageSize: 100 } }).then((r) => r.data),
  detail: (id: number) =>
    client.get<AdminPaymentDetail>(`/thanh-toan/quan-tri/${id}`).then((r) => r.data),
};
