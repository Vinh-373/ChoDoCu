import { useState, type FormEvent } from "react";
import { nguoiDungApi } from "../../api/nguoiDung";
import Pagination from "../../components/common/Pagination";
import { Empty, ErrorBox } from "../../components/common/State";
import AdminSkeleton from "../../components/admin/AdminSkeleton";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { useFetch } from "../../hooks/useFetch";
import { formatDateTime } from "../../utils/format";
import { getErrorMessage } from "../../utils/error";

const PAGE_SIZE = 20;

export default function AdminUsers() {
  useDocumentTitle("Quản lý người dùng");
  const { user } = useAuth();
  const toast = useToast();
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
    if (!isLocked && !window.confirm(`Khóa tài khoản "${name}"?`)) return;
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
    <div className="stack">
      <div>
        <h1 className="admin-page-title">Quản lý người dùng</h1>
        <p className="muted">Tìm kiếm tài khoản, theo dõi trạng thái và khóa hoặc mở khóa khi cần.</p>
      </div>

      <form className="panel row" onSubmit={search}>
        <div className="field" style={{ flex: "1 1 260px" }}>
          <label htmlFor="admin-user-keyword">Tìm theo tên, email hoặc số điện thoại</label>
          <input id="admin-user-keyword" value={keyword} onChange={(event) => setKeyword(event.target.value)} />
        </div>
        <div className="field">
          <label htmlFor="admin-user-status">Trạng thái</label>
          <select id="admin-user-status" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            <option value="">Tất cả</option>
            <option value="HoatDong">Hoạt động</option>
            <option value="Khoa">Đã khóa</option>
          </select>
        </div>
        <div className="field">
          <label htmlFor="admin-user-role">Vai trò</label>
          <select id="admin-user-role" value={role} onChange={(event) => { setRole(event.target.value); setPage(1); }}>
            <option value="">Tất cả</option>
            <option value="User">Người dùng</option>
            <option value="Moderator">Kiểm duyệt viên</option>
            <option value="Admin">Quản trị viên</option>
          </select>
        </div>
        <button className="btn" type="submit">Tìm kiếm</button>
      </form>

      {loading ? (
        <AdminSkeleton variant="table" label="Đang tải danh sách người dùng" />
      ) : error ? (
        <ErrorBox message={error} onRetry={reload} />
      ) : !data || data.items.length === 0 ? (
        <Empty title="Không tìm thấy người dùng" />
      ) : (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Người dùng</th><th>Email</th><th>Số điện thoại</th><th>Vai trò</th><th>Ngày tham gia</th><th>Trạng thái</th><th /></tr>
              </thead>
              <tbody>
                {data.items.map((item) => {
                  const isLocked = item.trangThai === "Khoa";
                  const isAdmin = item.roles.includes("Admin");
                  const isSelf = item.id === user?.idNguoiDung;
                  return (
                    <tr key={item.id}>
                      <td><strong>{item.hoTen}</strong><div className="muted">ID: {item.id}</div></td>
                      <td>{item.email || "—"}</td>
                      <td>{item.soDienThoai || "—"}</td>
                      <td>{item.roles.length ? item.roles.join(", ") : "User"}</td>
                      <td>{formatDateTime(item.ngayTao)}</td>
                      <td><span className={`badge ${isLocked ? "badge-bad" : "badge-ok"}`}>{isLocked ? "Đã khóa" : "Hoạt động"}</span></td>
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
          <div className="row" style={{ justifyContent: "space-between" }}>
            <span className="muted">Tổng {data.totalCount.toLocaleString("vi-VN")} người dùng</span>
            <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
          </div>
        </>
      )}
    </div>
  );
}
