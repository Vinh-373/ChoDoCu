import { NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useEffect } from "react";
import Icon, { type IconName } from "../common/Icon";
import { ADMIN_POST_STATS_UPDATED_EVENT, baiDangApi } from "../../api/baiDang";
import { useFetch } from "../../hooks/useFetch";
import { AdminConfirmProvider } from "../../contexts/AdminConfirmContext";
import { ADMIN_REPORTS_UPDATED_EVENT, baoCaoApi } from "../../api/baoCao";

export default function AdminLayout() {
  const { user } = useAuth();
  const isAdmin = user?.role === "Admin";
  const allowed = new Set(user?.permissions ?? []);
  const items = [
    { to: "/quan-tri", label: "Dashboard", icon: "grid" as IconName, end: true, permission: "Dashboard.Xem" },
    { to: "/quan-tri/nguoi-dung", label: "Người dùng", icon: "user" as IconName, permission: "NguoiDung.Xem" },
    { to: "/quan-tri/danh-muc", label: "Danh mục", icon: "tag" as IconName, permission: "DanhMuc.QuanLy" },
    { to: "/quan-tri/duyet-bai", label: "Bài đăng", icon: "image" as IconName, permission: "BaiDang.Duyet" },
    { to: "/quan-tri/dich-vu", label: "Gói dịch vụ", icon: "shield" as IconName, permission: "DichVu.Xem" },
    { to: "/quan-tri/thanh-toan", label: "Giao dịch & Thanh toán", icon: "payments" as IconName, permission: "ThanhToan.Xem" },
    { to: "/quan-tri/bao-cao", label: "Báo cáo", icon: "flag" as IconName, permission: "BaoCao.XuLy" },
    { to: "/quan-tri/banner", label: "Banner", icon: "image" as IconName, permission: "Banner.QuanLy" },
    { to: "/quan-tri/phan-quyen", label: "Phân quyền", icon: "shield" as IconName, permission: "PhanQuyen.QuanLy" },
  ];
  const location = useLocation();
  const postStats = useFetch(() => baiDangApi.thongKeQuanTri(), []);
  const reportCount = useFetch(() => baoCaoApi.danhSach("ChoXuLy", 1, 1), []);
  useEffect(() => {
    const refreshPostStats = () => postStats.reload();
    window.addEventListener(ADMIN_POST_STATS_UPDATED_EVENT, refreshPostStats);
    return () => window.removeEventListener(ADMIN_POST_STATS_UPDATED_EVENT, refreshPostStats);
  }, [postStats.reload]);
  useEffect(() => {
    const refreshReportCount = () => reportCount.reload();
    window.addEventListener(ADMIN_REPORTS_UPDATED_EVENT, refreshReportCount);
    return () => window.removeEventListener(ADMIN_REPORTS_UPDATED_EVENT, refreshReportCount);
  }, [reportCount.reload]);
  return (
    // Khung quản trị full-width riêng: sidebar điều hướng và vùng nội dung theo route hiện tại.
    <div className="admin-shell">
      <aside className="admin-sidebar" aria-label="Điều hướng quản trị">
        <div className="admin-sidebar-group">
          {/* Danh sách chung, không chia nhóm; các mục Admin-only vẫn tuân theo phân quyền. */}
          {items.filter((item) => isAdmin || allowed.has(item.permission)).map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} onClick={() => { if (item.to === "/quan-tri/duyet-bai") postStats.reload(); if (item.to === "/quan-tri/bao-cao") reportCount.reload(); }} className={({ isActive }) => isActive ? "is-active" : ""}>
              <Icon name={item.icon} size={17} /><span>{item.label}</span>{item.to === "/quan-tri/duyet-bai" && <small aria-label={`${postStats.data?.choDuyet ?? 0} bài chờ duyệt`}>{(postStats.data?.choDuyet ?? 0).toLocaleString("vi-VN")}</small>}{item.to === "/quan-tri/bao-cao" && <small className="admin-sidebar-report-count" aria-label={`${reportCount.data?.totalCount ?? 0} báo cáo chờ xử lý`}>{(reportCount.data?.totalCount ?? 0).toLocaleString("vi-VN")}</small>}
            </NavLink>
          ))}
        </div>
        <div className="admin-sidebar-tip"><Icon name="shield" size={18} /><span><b>Hệ thống quản trị Chợ Đồ Cũ</b><small>Không gian vận hành tập trung, phân quyền rõ ràng theo từng nhiệm vụ để quản lý an toàn và hiệu quả.</small></span></div>
      </aside>
      <section className="admin-main"><AdminConfirmProvider><div className="admin-route-content" key={location.pathname}><Outlet /></div></AdminConfirmProvider></section>
    </div>
  );
}
