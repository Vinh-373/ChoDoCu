import client from "./client";

export interface AdminDashboardKpis {
  baiDangMoi: number;
  nguoiDungMoi: number;
  baoCaoMoi: number;
  doanhThu: number;
}

export interface AdminDashboardMonth {
  thang: number;
  nguoiDung: number;
  baiDang: number;
  doanhThu: number;
}

export interface AdminDashboardCategory {
  tenDanhMuc: string;
  soBaiDang: number;
  tyLe: number;
}

export interface AdminDashboardOverview {
  tongBaiDangHeThong: number;
  tongNguoiDungHeThong: number;
  theoThang: AdminDashboardMonth[];
  theoDanhMuc: AdminDashboardCategory[];
}

export interface AdminDashboardTransaction {
  id: number;
  maGiaoDich: string;
  tenNguoiDung: string;
  tenDichVu: string;
  soTien: number;
  trangThai: string;
  ngayTao: string;
}

export interface AdminDashboardActivity {
  id: number;
  tieuDe: string;
  noiDung: string;
  trangThai: string;
  ngayTao: string;
}

export const adminDashboardApi = {
  kpis: (period: "week" | "month" | "year") =>
    client.get<AdminDashboardKpis>("/admin/dashboard/kpis", { params: { period } }).then((r) => r.data),
  annual: (year = new Date().getFullYear()) =>
    client.get<AdminDashboardOverview>("/admin/dashboard/annual", { params: { year } }).then((r) => r.data),
  transactions: (take = 4) =>
    client.get<AdminDashboardTransaction[]>("/admin/dashboard/transactions", { params: { take } }).then((r) => r.data),
  activity: (take = 4) =>
    client.get<AdminDashboardActivity[]>("/admin/dashboard/activity", { params: { take } }).then((r) => r.data),
};
