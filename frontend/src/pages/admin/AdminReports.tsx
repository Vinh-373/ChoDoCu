import { useState } from "react";
import { Link } from "react-router-dom";
import { baoCaoApi } from "../../api/baoCao";
import Icon from "../../components/common/Icon";
import Pagination from "../../components/common/Pagination";
import { Empty, ErrorBox } from "../../components/common/State";
import AdminSkeleton from "../../components/admin/AdminSkeleton";
import { useToast } from "../../contexts/ToastContext";
import { useAdminConfirm } from "../../contexts/AdminConfirmContext";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../utils/error";
import { formatDateTime } from "../../utils/format";

const FILTERS = [
  { value: "", label: "Tất cả" },
  { value: "ChoXuLy", label: "Chờ xử lý" },
  { value: "DaXuLy", label: "Đã xử lý" },
  { value: "BoQua", label: "Bỏ qua" },
];

export default function AdminReports() {
  useDocumentTitle("Báo cáo vi phạm");
  const toast = useToast();
  const confirm = useAdminConfirm();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<number | null>(null);
  const { data, loading, error, reload } = useFetch(() => baoCaoApi.danhSach(status || undefined, page, 15), [status, page]);

  const handle = async (id: number, to: "DaXuLy" | "BoQua") => {
    if (!await confirm({ title: to === "DaXuLy" ? "Đánh dấu đã xử lý?" : "Bỏ qua báo cáo?", message: `Báo cáo #${id} sẽ được chuyển sang trạng thái “${to === "DaXuLy" ? "Đã xử lý" : "Bỏ qua"}”.`, confirmLabel: to === "DaXuLy" ? "Đã xử lý" : "Bỏ qua", tone: to === "BoQua" ? "danger" : "primary" })) return;
    setBusyId(id);
    try {
      await baoCaoApi.xuLy(id, to);
      toast("Đã cập nhật báo cáo.", "ok");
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
          <span className="admin-record-kicker">KIỂM DUYỆT · AN TOÀN CỘNG ĐỒNG</span>
          <h1 className="admin-page-title">Báo cáo vi phạm</h1>
          <p>Tiếp nhận và xử lý báo cáo về các bài đăng trên hệ thống.</p>
        </div>
        {data && <span className="admin-record-count">{data.totalCount.toLocaleString("vi-VN")} báo cáo</span>}
      </header>

      <div className="admin-record-toolbar admin-record-toolbar-end">
        <label className="admin-record-filter">
          <span className="sr-only">Lọc theo trạng thái báo cáo</span>
          <select aria-label="Lọc theo trạng thái báo cáo" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
            {FILTERS.map((filter) => <option key={filter.value} value={filter.value}>{filter.value ? filter.label : "Mọi trạng thái"}</option>)}
          </select>
        </label>
      </div>

      <section className="admin-record-table-card" aria-label="Danh sách báo cáo">
        {loading ? (
          <AdminSkeleton variant="table" label="Đang tải danh sách báo cáo" />
        ) : error ? (
          <ErrorBox message={error} onRetry={reload} />
        ) : !data || data.items.length === 0 ? (
          <Empty title="Không có báo cáo nào" />
        ) : (
          <>
            <div className="table-wrap admin-record-table-wrap">
              <table className="admin-record-table">
                <thead>
                  <tr><th>BÀI ĐĂNG</th><th>NGƯỜI BÁO CÁO</th><th>NỘI DUNG</th><th>NGÀY GỬI</th><th>TRẠNG THÁI</th><th>THAO TÁC</th></tr>
                </thead>
                <tbody>
                  {data.items.map((report) => {
                    const isPending = report.trangThai === "ChoXuLy";
                    const statusLabel = report.trangThai === "DaXuLy" ? "Đã xử lý" : report.trangThai === "BoQua" ? "Đã bỏ qua" : "Chờ xử lý";
                    return (
                      <tr key={report.id}>
                        <td><Link className="admin-record-post-link" to={`/quan-tri/bai-dang/${report.idBaiDang}`}>{report.tieuDeBaiDang || `Bài đăng #${report.idBaiDang}`}<small>Mã bài đăng #{report.idBaiDang}</small></Link></td>
                        <td><strong>{report.tenNguoiBaoCao}</strong><small>Mã báo cáo #{report.id}</small></td>
                        <td className="admin-record-report-content">{report.noiDung || "Không có nội dung mô tả"}</td>
                        <td>{formatDateTime(report.ngayTao)}</td>
                        <td><span className={`admin-record-status ${report.trangThai === "DaXuLy" ? "is-active" : report.trangThai === "BoQua" ? "is-ignored" : "is-pending"}`}><i />{statusLabel}</span></td>
                        <td>
                          {isPending ? (
                            <div className="admin-record-actions">
                              <button type="button" className="btn btn-ok btn-sm" disabled={busyId === report.id} onClick={() => void handle(report.id, "DaXuLy")}>
                                {busyId === report.id ? "Đang lưu..." : "Đã xử lý"}
                              </button>
                              <button type="button" className="btn btn-ghost btn-sm" disabled={busyId === report.id} onClick={() => void handle(report.id, "BoQua")}>Bỏ qua</button>
                            </div>
                          ) : <span className="admin-record-action-done">Đã cập nhật</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <footer className="admin-record-table-footer">
              <span>Hiển thị {data.items.length} / {data.totalCount.toLocaleString("vi-VN")} báo cáo</span>
              <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
            </footer>
          </>
        )}
      </section>
    </div>
  );
}
