import { useState, type FormEvent } from "react";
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

const PAGE_SIZE = 20;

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

  const search = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(1);
    setQuery(keyword.trim());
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

  return (

    <div className="admin-record-page">
      <header className="admin-record-heading">
        <div>
        <span className="admin-record-kicker">QUẢN TRỊ HỆ THỐNG · TÀI KHOẢN</span>
        <h1 className="admin-page-title">Quản lý người dùng</h1>
        <p>Tìm kiếm tài khoản, theo dõi trạng thái và quản lý quyền truy cập.</p>
        </div>
        {data && <span className="admin-record-count">{data.totalCount.toLocaleString("vi-VN")} người dùng</span>}
      </header>

      <form className="admin-record-toolbar" onSubmit={search}>
        <label className="admin-record-search">
        <Icon name="search" size={17} />
        <span className="sr-only">Tìm theo tên, email hoặc số điện thoại</span>
        <input
          aria-label="Tìm theo tên, email hoặc số điện thoại"
          placeholder="Tìm tên, email hoặc số điện thoại..."
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
        />
        </label>
        <label className="admin-record-filter">
        <span className="sr-only">Lọc theo trạng thái</span>
        <select aria-label="Lọc theo trạng thái" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
          <option value="">Mọi trạng thái</option>
          <option value="HoatDong">Hoạt động</option>
          <option value="Khoa">Đã khóa</option>
        </select>
        </label>
        <label className="admin-record-filter">
        <span className="sr-only">Lọc theo vai trò</span>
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
        {loading ? (
        <AdminSkeleton variant="table" label="Đang tải danh sách người dùng" />
        ) : error ? (
        <ErrorBox message={error} onRetry={reload} />
        ) : !data || data.items.length === 0 ? (
        <Empty title="Không tìm thấy người dùng" />
        ) : (
        <>
          <div className="table-wrap admin-record-table-wrap">
            <table className="admin-record-table">
              <thead>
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
