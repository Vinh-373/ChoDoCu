import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { baoCaoApi, notifyAdminReportsUpdated } from "../../api/baoCao";
import { baiDangApi } from "../../api/baiDang";
import Icon from "../../components/common/Icon";
import Pagination from "../../components/common/Pagination";
import { Empty, ErrorBox } from "../../components/common/State";
import AdminSkeleton from "../../components/admin/AdminSkeleton";
import { useToast } from "../../contexts/ToastContext";
import { useAdminConfirm } from "../../contexts/AdminConfirmContext";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../utils/error";
import { formatDateTime, formatPrice } from "../../utils/format";
import { imgSrc, onImgError } from "../../utils/image";
import type { BaiDang, BaoCao } from "../../types";

const FILTERS = [
  { value: "", label: "Tất cả" },
  { value: "ChoXuLy", label: "Chờ xử lý" },
  { value: "DaXuLy", label: "Đã xử lý" },
];

export default function AdminReports() {
  useDocumentTitle("Báo cáo vi phạm");
  const toast = useToast();
  const confirm = useAdminConfirm();
  const [status, setStatus] = useState("");
  const [ticketSearch, setTicketSearch] = useState("");
  const [page, setPage] = useState(1);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [selectedReport, setSelectedReport] = useState<BaoCao | null>(null);
  const [selectedPost, setSelectedPost] = useState<BaiDang | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [refreshSkeleton, setRefreshSkeleton] = useState(false);
  const refreshStartedAt = useRef(0);
  const { data, loading, error, reload } = useFetch(() => baoCaoApi.danhSach(status || undefined, page, 12), [status, page]);
  const refreshReports = () => {
    refreshStartedAt.current = Date.now();
    setRefreshSkeleton(true);
    notifyAdminReportsUpdated();
    reload();
  };

  useEffect(() => {
    if (!refreshSkeleton || loading) return;
    const delay = Math.max(0, 500 - (Date.now() - refreshStartedAt.current));
    const timer = window.setTimeout(() => setRefreshSkeleton(false), delay);
    return () => window.clearTimeout(timer);
  }, [loading, refreshSkeleton]);

  const reportItems = data?.items ?? [];
  const filteredReports = reportItems.filter((report) =>
    (report.maTinBaiDang || `T${String(report.idBaiDang).padStart(5, "0")}`)
      .toLocaleLowerCase("vi-VN")
      .includes(ticketSearch.trim().toLocaleLowerCase("vi-VN")),
  );
  const pendingCount = reportItems.filter((report) => report.trangThai === "ChoXuLy").length;
  const resolvedCount = reportItems.filter((report) => report.trangThai === "DaXuLy").length;

  const openDetail = async (report: BaoCao) => {
    setSelectedReport(report);
    setSelectedPost(null);
    setDetailError("");
    setDetailLoading(true);
    try {
      setSelectedPost(await baiDangApi.chiTiet(report.idBaiDang));
    } catch (err) {
      setDetailError(getErrorMessage(err, "Không tải được nội dung bài đăng."));
    } finally {
      setDetailLoading(false);
    }
  };

  const confirmViolation = async (report: BaoCao) => {
    setBusyId(report.id);
    try {
      await baiDangApi.capNhatTrangThaiQuanTri(report.idBaiDang, "XoaBai");
      await baoCaoApi.xuLy(report.id, "DaXuLy");
      notifyAdminReportsUpdated();
      toast("Đã xác nhận vi phạm và xóa bài đăng.", "ok");
      setSelectedReport(null);
      reload();
    } catch (err) {
      toast(getErrorMessage(err), "error");
    } finally {
      setBusyId(null);
    }
  };

  const ignoreReport = async (report: BaoCao) => {
    setBusyId(report.id);
    try {
      await baoCaoApi.xuLy(report.id, "DaXuLy");
      notifyAdminReportsUpdated();
      toast("Đã bỏ qua và đánh dấu báo cáo đã xử lý.", "ok");
      setSelectedReport(null);
      reload();
    } catch (err) {
      toast(getErrorMessage(err), "error");
    } finally {
      setBusyId(null);
    }
  };

  if (loading || refreshSkeleton) {
    return <div className="admin-record-page"><AdminSkeleton variant="reports" label="Đang tải trang báo cáo vi phạm" /></div>;
  }

  return (
    <div className="admin-record-page">
      <header className="flex flex-wrap items-start justify-between gap-space-lg">
        <div>
          <span className="admin-record-kicker">TRUNG TÂM KIỂM DUYỆT</span>
          <h1 className="admin-page-title">Báo cáo vi phạm</h1>
          <p>Rà soát nội dung được báo cáo, kiểm tra bài đăng và xử lý vi phạm.</p>
        </div>
        <button type="button" className="btn btn-sm admin-refresh-button" onClick={refreshReports}>
          <span className={loading ? "admin-refresh-icon is-spinning" : "admin-refresh-icon"}><Icon name="refresh" size={15} /></span>
          {loading ? "Đang tải…" : "Làm mới dữ liệu"}
        </button>
      </header>

      {data && (
        <section className="admin-record-stat-grid admin-report-stat-grid" aria-label="Tổng quan báo cáo">
          <article className="admin-record-stat admin-post-stat admin-post-stat-0"><div><span>TỔNG BÁO CÁO</span><strong>{data.totalCount.toLocaleString("vi-VN")}</strong><small>Số báo cáo trong hệ thống</small></div><Icon name="flag" size={18}/></article>
          <article className="admin-record-stat admin-post-stat admin-post-stat-1"><div><span>CHỜ XỬ LÝ</span><strong>{pendingCount}</strong><small>Báo cáo chờ xử lý trên trang này</small></div><Icon name="clock" size={18}/></article>
          <article className="admin-record-stat admin-post-stat admin-post-stat-2"><div><span>ĐÃ XỬ LÝ</span><strong>{resolvedCount}</strong><small>Báo cáo đã xử lý trên trang này</small></div><Icon name="check" size={18}/></article>
        </section>
      )}

      <section className="admin-record-table-card" aria-label="Danh sách báo cáo">
        <div className="admin-report-table-header">
          <div>
            <strong>Danh sách báo cáo</strong>
            <span>{data ? `${data.totalCount.toLocaleString("vi-VN")} báo cáo trong hệ thống · tìm trên trang hiện tại` : "Đang tải dữ liệu"}</span>
          </div>
          <div className="admin-report-table-controls">
            <label className="admin-report-ticket-search">
              <Icon name="search" size={16} />
              <input type="search" aria-label="Tìm theo mã tin" placeholder="Tìm theo mã tin…" value={ticketSearch} onChange={(event) => setTicketSearch(event.target.value)} />
            </label>
            <label className="admin-report-table-filter">
              <span>Trạng thái</span>
              <select aria-label="Lọc theo trạng thái báo cáo" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}>
                {FILTERS.map((filter) => <option key={filter.value} value={filter.value}>{filter.value ? filter.label : "Mọi trạng thái"}</option>)}
              </select>
            </label>
          </div>
        </div>
        {loading ? (
          <AdminSkeleton variant="table" label="Đang tải danh sách báo cáo" />
        ) : error ? (
          <ErrorBox message={error} onRetry={reload} />
        ) : !data || data.items.length === 0 ? (
          <Empty title="Không có báo cáo nào" />
        ) : filteredReports.length === 0 ? (
          <Empty title="Không tìm thấy mã tin phù hợp" />
        ) : (
          <>
            <div className="table-wrap admin-record-table-wrap">
              <table className="admin-record-table admin-record-table-grid">
                <thead className="admin-post-table-head">
                  <tr><th>BÀI ĐĂNG</th><th>NGƯỜI BÁO CÁO</th><th>NỘI DUNG</th><th>NGÀY GỬI</th><th>TRẠNG THÁI</th><th>THAO TÁC</th></tr>
                </thead>
                <tbody>
                  {filteredReports.map((report) => {
                    const statusLabel = report.trangThai === "DaXuLy" ? "Đã xử lý" : "Chờ xử lý";
                    return (
                      <tr key={report.id}>
                        <td><Link className="admin-record-post-link" to={`/quan-tri/bai-dang/${report.idBaiDang}`}>{report.tieuDeBaiDang || `Bài đăng #${report.idBaiDang}`}<small>Mã tin: {report.maTinBaiDang || `T${String(report.idBaiDang).padStart(5, "0")}`}</small></Link></td>
                        <td className="admin-report-reporter-cell"><strong>{report.tenNguoiBaoCao}</strong><small>Mã báo cáo #{report.id}</small></td>
                        <td className="admin-record-report-content">{report.noiDung || "Không có nội dung mô tả"}</td>
                        <td>{formatDateTime(report.ngayTao)}</td>
                        <td><span className={`admin-record-status ${report.trangThai === "DaXuLy" ? "is-active" : "is-pending"}`}><i />{statusLabel}</span></td>
                        <td>
                          <div className="admin-record-actions">
                            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void openDetail(report)}><Icon name="eye" size={14}/> Xem bài</button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <footer className="admin-record-table-footer">
              <span>Hiển thị {filteredReports.length} / {data.items.length} báo cáo trên trang này</span>
              <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />
            </footer>
          </>
        )}
      </section>
      {selectedReport && createPortal(
        <div
          className="admin-report-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && busyId !== selectedReport.id) setSelectedReport(null);
          }}
        >
          <section className="admin-report-modal" role="dialog" aria-modal="true" aria-labelledby="report-detail-title">
            <header className="admin-report-modal-header">
              <div>
                <span>BÁO CÁO #{selectedReport.id} · TIN #{selectedReport.idBaiDang}</span>
                <h2 id="report-detail-title">Kiểm tra nội dung bị báo cáo</h2>
              </div>
              <button type="button" className="admin-report-modal-close" aria-label="Đóng" disabled={busyId === selectedReport.id} onClick={() => setSelectedReport(null)}><Icon name="x" size={20}/></button>
            </header>

            <div className="admin-report-modal-body">
              <section className="admin-report-reason">
                <span>LÝ DO BÁO CÁO</span>
                <p>{selectedReport.noiDung || "Không có nội dung mô tả"}</p>
                <div><small>Người gửi</small><strong>{selectedReport.tenNguoiBaoCao}</strong><time>{formatDateTime(selectedReport.ngayTao)}</time><b className={selectedReport.trangThai === "ChoXuLy" ? "pending" : "done"}>{selectedReport.trangThai === "DaXuLy" ? "Đã xử lý" : "Chờ xử lý"}</b></div>
              </section>

              {detailLoading ? (
                <AdminSkeleton variant="detail" label="Đang tải nội dung bài đăng" />
              ) : detailError ? (
                <ErrorBox message={detailError} />
              ) : selectedPost ? (
                <section className="admin-report-post-preview">
                  <div className="admin-report-post-image">
                    {selectedPost.danhSachMedia?.find((media) => !media.laVideo) ? (
                      <img
                        src={imgSrc(selectedPost.danhSachMedia.find((media) => !media.laVideo)?.duongDan)}
                        alt={selectedPost.tieuDe}
                        onError={onImgError}
                      />
                    ) : (
                      <img src={imgSrc(selectedPost.anhBia ?? selectedPost.anhs?.[0])} alt={selectedPost.tieuDe} onError={onImgError}/>
                    )}
                    <span>● {selectedPost.trangThai === "ChoDuyet" ? "Chờ duyệt" : selectedPost.trangThai === "DaAn" ? "Đã ẩn" : "Đang hiển thị"}</span>
                  </div>
                  <div className="admin-report-post-info">
                    <span>NỘI DUNG BÀI ĐĂNG · {selectedPost.maTin || `CD${selectedPost.id}`}</span>
                    <h3>{selectedPost.tieuDe}</h3>
                    <strong className="admin-report-post-price">{formatPrice(selectedPost.giaTien)}</strong>
                    {selectedPost.noiDung && <p>{selectedPost.noiDung}</p>}
                    <dl>
                      <div><dt>Người đăng</dt><dd>{selectedPost.tenNguoiDang || selectedPost.nguoiBan?.hoTen || "—"}</dd></div>
                      <div><dt>Danh mục</dt><dd>{selectedPost.tenDanhMuc || "—"}</dd></div>
                      <div><dt>Khu vực</dt><dd>{selectedPost.khuVuc || selectedPost.tenThanhPho || "—"}</dd></div>
                      <div><dt>Liên hệ</dt><dd>{selectedPost.soDienThoaiLienHe || "—"}</dd></div>
                      <div><dt>Ngày đăng</dt><dd>{formatDateTime(selectedPost.ngayDang)}</dd></div>
                    </dl>
                  </div>
                </section>
              ) : (
                <Empty title="Không có dữ liệu bài đăng" />
              )}
            </div>

            <footer className="admin-report-modal-footer">
              <button type="button" className="btn btn-ghost" disabled={busyId === selectedReport.id} onClick={() => setSelectedReport(null)}>Đóng</button>
              {selectedReport.trangThai === "ChoXuLy" && (
                <>
                  <button type="button" className="btn btn-ghost" disabled={busyId === selectedReport.id} onClick={() => void ignoreReport(selectedReport)}>
                    {busyId === selectedReport.id ? "Đang xử lý..." : "Bỏ qua · Đánh dấu đã xử lý"}
                  </button>
                  <button type="button" className="btn btn-danger" disabled={busyId === selectedReport.id} onClick={() => void confirmViolation(selectedReport)}>
                    {busyId === selectedReport.id ? "Đang xử lý..." : "Xác nhận vi phạm · Xóa bài đăng"}
                  </button>
                </>
              )}
            </footer>
          </section>
        </div>,
        document.body,
      )}
    </div>
  );
}
