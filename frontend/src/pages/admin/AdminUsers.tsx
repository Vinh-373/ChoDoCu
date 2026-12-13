import { useEffect, useRef, useState, type FormEvent } from "react";
import { nguoiDungApi } from "../../api/nguoiDung";
import Icon from "../../components/common/Icon";
import Pagination from "../../components/common/Pagination";
import { Empty, ErrorBox } from "../../components/common/State";
import AdminSkeleton from "../../components/admin/AdminSkeleton";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { useAdminConfirm } from "../../contexts/AdminConfirmContext";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { useFetch } from "../../hooks/useFetch";

import { formatDateTime } from "../../utils/format";
import { getErrorMessage } from "../../utils/error";

const PAGE_SIZE = 12;

export default function AdminUsers() {
  useDocumentTitle("Quản lý người dùng");
  const { user } = useAuth();
  const toast = useToast();
  const confirm = useAdminConfirm();
  const [keyword, setKeyword] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [role, setRole] = useState("");
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [refreshSkeleton, setRefreshSkeleton] = useState(false);
  const refreshStartedAt = useRef(0);
  const { data, loading, error, reload } = useFetch(
    () => nguoiDungApi.danhSachQuanTri({
      keyword: query || undefined,
      trangThai: status || undefined,
      role: role || undefined,
      page,
      pageSize: PAGE_SIZE,
    }),
    [query, status, role, page],
  );
  const refreshUsers = () => {
    refreshStartedAt.current = Date.now();
    setRefreshSkeleton(true);
    reload();
  };

  useEffect(() => {
    if (!refreshSkeleton || loading) return;
    const delay = Math.max(0, 500 - (Date.now() - refreshStartedAt.current));
    const timer = window.setTimeout(() => setRefreshSkeleton(false), delay);
    return () => window.clearTimeout(timer);
  }, [loading, refreshSkeleton]);

  const pageItems = data?.items ?? [];
  const activeCount = pageItems.filter((item) => item.trangThai === "HoatDong").length;
  const lockedCount = pageItems.filter((item) => item.trangThai === "Khoa").length;
  const recentCount = pageItems.filter((item) => {
    const created = new Date(item.ngayTao);
    if (Number.isNaN(created.getTime())) return false;
    const age = Date.now() - created.getTime();
    return age >= 0 && age <= 30 * 24 * 60 * 60 * 1000;
  }).length;

  const search = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setQuery(keyword.trim());
  };

  const exportExcel = () => {
    if (!data) return;
    const rows = [
      ["Mã người dùng", "Tên người dùng", "Email", "Số điện thoại", "Vai trò", "Ngày tham gia", "Trạng thái"],
      ...data.items.map((item) => [
        `#${item.id}`,
        item.hoTen,
        item.email,
        item.soDienThoai,
        item.roles.join(", ") || "User",
        formatDateTime(item.ngayTao),
        item.trangThai === "Khoa" ? "Đã khóa" : "Hoạt động",
      ]),
    ];
    const csv = "\ufeff" + rows.map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "danh-sach-nguoi-dung.csv";
    link.click();
    URL.revokeObjectURL(url);
  };

  const toggleLock = async (id: number, isLocked: boolean, name: string) => {
    if (!await confirm({ title: isLocked ? "Mở khóa tài khoản?" : "Khóa tài khoản?", message: `Bạn muốn ${isLocked ? "mở khóa" : "khóa"} tài khoản “${name}”?`, confirmLabel: isLocked ? "Mở khóa" : "Khóa tài khoản", tone: isLocked ? "primary" : "danger" })) return;
    setBusyId(id);
    try {
      if (isLocked) {
        await nguoiDungApi.moKhoa(id);
        toast("Đã mở khóa tài khoản.", "ok");
      } else {
        await nguoiDungApi.khoa(id);
        toast("Đã khóa tài khoản.", "ok");
      }
      reload();
    } catch (err) {
      toast(getErrorMessage(err), "error");

    } finally {
      setBusyId(null);
    }
  };

  if (loading || refreshSkeleton) {
    return <div className="admin-record-page"><AdminSkeleton variant="users" label="Đang tải trang quản lý người dùng" /></div>;
  }

  return (

    <div className="admin-record-page">
      <header className="flex flex-wrap items-start justify-between gap-space-lg">
        <div>
          <span className="admin-record-kicker">QUẢN TRỊ HỆ THỐNG</span>
          <h1 className="admin-page-title">Quản lý người dùng hệ thống</h1>
          <p>Quản lý hồ sơ thành viên, trạng thái tài khoản và xử lý vi phạm của người dùng.</p>
        </div>
        <div className="admin-record-heading-actions">
          <button type="button" className="btn btn-sm admin-refresh-button" onClick={exportExcel} disabled={!data || data.items.length === 0}>
            <Icon name="download" size={15} /> Xuất Excel
          </button>
          <button type="button" className="btn btn-sm admin-refresh-button" onClick={refreshUsers}>
            <span className={loading ? "admin-refresh-icon is-spinning" : "admin-refresh-icon"}><Icon name="refresh" size={15} /></span>
            {loading ? "Đang tải…" : "Làm mới dữ liệu"}
          </button>
        </div>
      </header>

      {data && (
        <section className="admin-record-stat-grid" aria-label="Tổng quan người dùng">
          <article className="admin-record-stat admin-post-stat admin-post-stat-0"><div><span>TỔNG NGƯỜI DÙNG</span><strong>{data.totalCount.toLocaleString("vi-VN")}</strong><small>Toàn bộ tài khoản trong hệ thống</small></div><Icon name="user" size={18}/></article>
          <article className="admin-record-stat admin-post-stat admin-post-stat-1"><div><span>ĐANG HOẠT ĐỘNG</span><strong>{activeCount}</strong><small>Tài khoản hoạt động trên trang này</small></div><Icon name="check" size={18}/></article>
          <article className="admin-record-stat admin-post-stat admin-post-stat-2"><div><span>TẠM KHÓA / VI PHẠM</span><strong>{lockedCount}</strong><small>Tài khoản bị khóa trên trang này</small></div><Icon name="x" size={18}/></article>
          <article className="admin-record-stat admin-post-stat admin-post-stat-3"><div><span>MỚI TRONG 30 NGÀY</span><strong>{recentCount}</strong><small>Tài khoản mới trên trang này</small></div><Icon name="user" size={18}/></article>
        </section>
      )}

      <form className="admin-post-filters admin-record-toolbar" onSubmit={search}>
        <label className="admin-record-search" htmlFor="admin-user-search">
        <span className="admin-post-filter-label">Tìm người dùng</span>
        <span className="admin-record-search-control"><Icon name="search" size={17} />
        <span className="sr-only">Tìm theo tên, email hoặc số điện thoại</span>
        <input
          id="admin-user-search"
          aria-label="Tìm theo tên, email hoặc số điện thoại"
          placeholder="Tìm tên, email hoặc số điện thoại..."
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
        />
        </span>
        </label>
        <label className="admin-record-filter text-caption-bold text-on-surface-variant">
        <span className="admin-post-filter-label">Trạng thái</span>
        <select aria-label="Lọc theo trạng thái" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
          <option value="">Mọi trạng thái</option>
          <option value="HoatDong">Hoạt động</option>
          <option value="Khoa">Đã khóa</option>
        </select>
        </label>
        <label className="admin-record-filter text-caption-bold text-on-surface-variant">
        <span className="admin-post-filter-label">Vai trò</span>
        <select aria-label="Lọc theo vai trò" value={role} onChange={(event) => { setRole(event.target.value); setPage(1); }}>
          <option value="">Mọi vai trò</option>
          <option value="User">Người dùng</option>
          <option value="Moderator">Kiểm duyệt viên</option>
          <option value="Admin">Quản trị viên</option>
        </select>
        </label>
        <button className="btn admin-record-search-button" type="submit"><Icon name="search" size={16} /> Tìm kiếm</button>
      </form>

      <section className="admin-record-table-card" aria-label="Danh sách người dùng">
        {error ? (
        <ErrorBox message={error} onRetry={reload} />
        ) : !data || data.items.length === 0 ? (
        <Empty title="Không tìm thấy người dùng" />
        ) : (
        <>
          <div className="table-wrap admin-record-table-wrap">
            <table className="admin-record-table admin-record-table-grid">
              <thead className="admin-post-table-head">
                <tr><th>NGƯỜI DÙNG</th><th>EMAIL</th><th>SỐ ĐIỆN THOẠI</th><th>VAI TRÒ</th><th>NGÀY THAM GIA</th><th>TRẠNG THÁI</th><th>THAO TÁC</th></tr>
              </thead>
              <tbody>
                {data.items.map((item) => {
                  const isLocked = item.trangThai === "Khoa";
                  const isAdmin = item.roles.includes("Admin");
                  const isSelf = item.id === user?.idNguoiDung;
                  return (
                    <tr key={item.id}>
                      <td><div className="admin-record-primary-cell"><span className="admin-record-avatar">{item.hoTen.trim().charAt(0).toUpperCase() || "?"}</span><span><strong>{item.hoTen}</strong><small>Mã người dùng #{item.id}</small></span></div></td>
                      <td>{item.email || "—"}</td>
                      <td>{item.soDienThoai || "—"}</td>
                      <td>{item.roles.length ? item.roles.join(", ") : "User"}</td>
                      <td>{formatDateTime(item.ngayTao)}</td>
                      <td><span className={`admin-record-status ${isLocked ? "is-locked" : "is-active"}`}><i />{isLocked ? "Đã khóa" : "Hoạt động"}</span></td>
                      <td>
                        <button
                          type="button"
                          className={`btn btn-sm ${isLocked ? "btn-ok" : "btn-ghost"}`}
                          disabled={busyId === item.id || (!isLocked && (isAdmin || isSelf))}
                          title={!isLocked && isSelf ? "Bạn không thể tự khóa tài khoản của mình" : !isLocked && isAdmin ? "Không thể khóa tài khoản quản trị viên" : undefined}
                          onClick={() => void toggleLock(item.id, isLocked, item.hoTen)}
                        >
                          {busyId === item.id ? "Đang cập nhật..." : isLocked ? "Mở khóa" : "Khóa"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <footer className="admin-record-table-footer">
            <span>Hiển thị {data.items.length} / {data.totalCount.toLocaleString("vi-VN")} người dùng</span>
            <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
          </footer>
        </>
        )}
      </section>
    </div>
  );
}
