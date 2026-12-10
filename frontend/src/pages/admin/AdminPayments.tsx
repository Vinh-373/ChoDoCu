import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { adminPaymentsApi, type AdminPayment } from "../../api/adminPayments";
import { dichVuApi } from "../../api/dichVu";
import Icon from "../../components/common/Icon";
import Pagination from "../../components/common/Pagination";
import { Empty, ErrorBox } from "../../components/common/State";
import AdminSkeleton from "../../components/admin/AdminSkeleton";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { useFetch } from "../../hooks/useFetch";
import { formatDateTime } from "../../utils/format";

const PAGE_SIZE = 12;
const money = (value: number) => `${new Intl.NumberFormat("vi-VN").format(value)} đ`;
const statusLabels: Record<string, string> = { ThanhCong: "Thành công", ChoXuLy: "Chờ xác nhận", ThatBai: "Thất bại" };
const paymentMethodHues: Record<string, number> = { vnpay: 215, momo: 300, chuyenkhoan: 155 };

function paymentMethodHue(name: string) {
  const key = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toLocaleLowerCase("en");
  if (paymentMethodHues[key] !== undefined) return paymentMethodHues[key];
  return [...key].reduce((hue, character) => (hue * 31 + character.charCodeAt(0)) % 360, 0);
}

function PaymentTableSkeleton() {
  return <div className="admin-payment-list-skeleton" role="status" aria-label="Đang lọc danh sách giao dịch">
    <div className="admin-payment-list-skeleton-head">{Array.from({ length: 8 }, (_, index) => <i key={index} />)}</div>
    {Array.from({ length: PAGE_SIZE }, (_, row) => <div className="admin-payment-list-skeleton-row" key={row}>
      {Array.from({ length: 8 }, (_, column) => <i key={column} />)}
    </div>)}
  </div>;
}

export default function AdminPayments() {
  useDocumentTitle("Quản lý giao dịch & thanh toán");
  const { data: paymentMethods, loading: methodsLoading, error: methodsError, reload: reloadMethods } = useFetch(() => dichVuApi.phuongThucThanhToan(), []);
  const [keyword, setKeyword] = useState("");
  const [methodFilter, setMethodFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [periodFilter, setPeriodFilter] = useState("7");
  const [page, setPage] = useState(1);
  const [refreshKey, setRefreshKey] = useState(0);
  const [showLayoutSkeleton, setShowLayoutSkeleton] = useState(true);
  const [filterPending, setFilterPending] = useState(false);
  const hasLoadedTable = useRef(false);
  const skeletonStartedAt = useRef(Date.now());
  const filterStartedAt = useRef(0);
  const { data: summary, loading: summaryLoading, reload: reloadSummary } = useFetch(() => adminPaymentsApi.summary(), [refreshKey]);
  const filters = useMemo(() => {
    const since = periodFilter === "all" ? undefined : new Date(Date.now() - Number(periodFilter) * 86_400_000).toISOString().slice(0, 10);
    const method = paymentMethods?.find((item) => item.tenPhuongThuc === methodFilter);
    return { tuKhoa: keyword.trim() || undefined, trangThai: statusFilter || undefined,
      idPhuongThucTT: method?.id, tuNgay: since, page, pageSize: PAGE_SIZE };
  }, [keyword, methodFilter, statusFilter, periodFilter, page, paymentMethods]);
  const { data, loading, error, reload } = useFetch(() => adminPaymentsApi.list(filters), [filters, refreshKey]);
  const isLayoutLoading = summaryLoading || methodsLoading || (loading && !hasLoadedTable.current);
  const isLoading = isLayoutLoading || loading;
  useEffect(() => {
    if (!loading && (data || error)) hasLoadedTable.current = true;
  }, [loading, data, error]);
  useEffect(() => {
    if (!filterPending || loading) return;
    const remaining = Math.max(0, 350 - (Date.now() - filterStartedAt.current));
    const timer = window.setTimeout(() => setFilterPending(false), remaining);
    return () => window.clearTimeout(timer);
  }, [filterPending, loading, data, error]);
  useEffect(() => {
    if (isLayoutLoading) {
      setShowLayoutSkeleton(true);
      skeletonStartedAt.current = Date.now();
      return;
    }
    const remaining = Math.max(0, 650 - (Date.now() - skeletonStartedAt.current));
    const timer = window.setTimeout(() => setShowLayoutSkeleton(false), remaining);
    return () => window.clearTimeout(timer);
  }, [isLayoutLoading, data, summary, paymentMethods]);
  const refreshData = () => {
    skeletonStartedAt.current = Date.now();
    setShowLayoutSkeleton(true);
    setRefreshKey((value) => value + 1);
    reload();
    reloadSummary();
    reloadMethods();
  };
  const beginFilterChange = () => {
    if (hasLoadedTable.current) {
      filterStartedAt.current = Date.now();
      setFilterPending(true);
    }
  };
  const exportCsv = async () => {
    const { page: _page, pageSize: _pageSize, ...exportFilters } = filters;
    const firstPage = await adminPaymentsApi.exportList(exportFilters, 1);
    const remainingPages = await Promise.all(Array.from({ length: Math.max(0, firstPage.totalPages - 1) }, (_, index) => adminPaymentsApi.exportList(exportFilters, index + 2)));
    const exportRows = [firstPage, ...remainingPages].flatMap((result) => result.items);
    const header = ["Mã giao dịch", "Mã giao dịch cổng", "Gói dịch vụ", "Khách hàng", "Số điện thoại", "Số tiền", "Phương thức", "Thời gian", "Trạng thái"];
    const lines = exportRows.map((row) => [row.maGiaoDich, row.maGiaoDichCongTT ?? "", row.tenDichVu, row.tenNguoiDung, row.soDienThoai, row.tongTien, row.tenPhuongThuc, row.ngayTao, statusLabels[row.trangThai] ?? row.trangThai]);
    const csv = [header, ...lines].map((line) => line.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = "giao-dich.csv"; anchor.click(); URL.revokeObjectURL(url);
  };
  const resetFilters = () => { setKeyword(""); setMethodFilter(""); setStatusFilter(""); setPeriodFilter("7"); setPage(1); refreshData(); };
  const pageData = data;
  return (
    <div className="admin-payments-page">
      <div className="admin-payments-breadcrumb"><span>TÀI CHÍNH & DOANH THU</span><b>·</b> Theo dõi giao dịch</div>
      <header className="admin-payments-heading">
        <div><h1 className="admin-page-title">Quản lý giao dịch &amp; thanh toán</h1><p>Theo dõi lịch sử thanh toán dịch vụ và mua gói dịch vụ trên hệ thống.</p></div>
        <div className="admin-payments-heading-actions"><button type="button" className="admin-payments-button is-light" onClick={exportCsv} disabled={!pageData?.items.length || isLoading}><Icon name="download" size={15} /> Xuất CSV</button><button type="button" className="btn btn-sm admin-refresh-button" onClick={refreshData} disabled={isLoading}><span className={isLoading ? "admin-refresh-icon is-spinning" : "admin-refresh-icon"}><Icon name="refresh" size={15} /></span>{isLoading ? "Đang tải…" : "Làm mới dữ liệu"}</button></div>
      </header>
      {showLayoutSkeleton ? <AdminSkeleton variant="posts" label="Đang tải trang quản lý giao dịch và thanh toán" /> : <>
      <section className="admin-payment-summary" aria-label="Tổng quan giao dịch">
        <article className="admin-payment-kpi tone-green"><div><span>Tổng thanh toán</span><i><Icon name="check" size={17} /></i></div><strong>{(summary?.tongThanhToan ?? 0).toLocaleString("vi-VN")} <small>đơn</small></strong><p className="admin-payment-kpi-revenue"><span>Doanh thu thành công</span><strong>{money(summary?.doanhThu ?? 0)}</strong></p></article>
        <article className="admin-payment-kpi tone-orange"><div><span>Chờ xác nhận</span><i><Icon name="clock" size={17} /></i></div><strong>{summary?.choXuLy ?? 0} <small>đơn</small></strong><p>Đang chờ phản hồi cổng</p></article>
        <article className="admin-payment-kpi tone-red"><div><span>Thất bại</span><i><Icon name="warning" size={17} /></i></div><strong>{summary?.thatBai ?? 0} <small>đơn</small></strong><p>Giao dịch không thành công</p></article>
        <article className="admin-payment-kpi tone-purple"><div><span>Thanh toán thành công</span><i><Icon name="payments" size={17} /></i></div><strong>{summary?.thanhCong ?? 0} <small>đơn</small></strong><p>Toàn bộ giao dịch</p></article>
      </section>
      <section className="admin-payment-table-card">
        <div className="admin-payment-filters">
          <label className="admin-payment-search"><Icon name="search" size={16} /><input value={keyword} onChange={(event) => { setKeyword(event.target.value); setPage(1); }} placeholder="Tìm mã GD, gói dịch vụ, khách hàng..." aria-label="Tìm giao dịch" /></label>
          <label><span className="sr-only">Phương thức thanh toán</span><select value={methodFilter} onChange={(event) => { beginFilterChange(); setMethodFilter(event.target.value); setPage(1); }}><option value="">Cổng: Tất cả</option>{(paymentMethods ?? []).map((method) => <option key={method.id} value={method.tenPhuongThuc}>{method.tenPhuongThuc}</option>)}</select></label>
          <label><span className="sr-only">Trạng thái</span><select value={statusFilter} onChange={(event) => { beginFilterChange(); setStatusFilter(event.target.value); setPage(1); }}><option value="">Trạng thái: Tất cả</option><option value="ThanhCong">Thành công</option><option value="ChoXuLy">Chờ xác nhận</option><option value="ThatBai">Thất bại</option></select></label>
          <label><span className="sr-only">Khoảng thời gian</span><select value={periodFilter} onChange={(event) => { beginFilterChange(); setPeriodFilter(event.target.value); setPage(1); }}><option value="7">7 ngày qua</option><option value="30">30 ngày qua</option><option value="all">Tất cả thời gian</option></select></label>
        </div>
        {loading || filterPending ? <PaymentTableSkeleton /> : error ? <ErrorBox message={error} onRetry={reload} /> : !pageData?.items.length ? <Empty title="Không tìm thấy giao dịch phù hợp" /> : (
          <div className="admin-payment-table-scroll"><table className="admin-payment-table"><thead><tr><th>Mã giao dịch</th><th>Gói dịch vụ</th><th>Khách hàng</th><th>Số tiền</th><th>Phương thức</th><th>Thời gian</th><th>Trạng thái</th><th>Hành động</th></tr></thead><tbody>
            {pageData.items.map((row: AdminPayment) => <tr key={row.idThanhToan}><td><b className="admin-payment-id">#{row.maGiaoDich}</b><small>Mã GD cổng: {row.maGiaoDichCongTT || "Chưa có"}</small></td><td><span className="admin-payment-plan-dot" /> <b>{row.tenDichVu}</b></td><td><div className="admin-payment-buyer"><span>{row.tenNguoiDung.slice(0, 1)}</span><div><b>{row.tenNguoiDung}</b><small>{row.soDienThoai}</small></div></div></td><td><b className={row.trangThai === "ThatBai" ? "is-struck" : "admin-payment-amount"}>{money(row.tongTien)}</b></td><td><span className="admin-payment-method" style={{ "--method-hue": paymentMethodHue(row.tenPhuongThuc) } as CSSProperties}>{row.tenPhuongThuc}</span></td><td><b>{formatDateTime(row.ngayTao)}</b></td><td><span className={`admin-payment-status status-${row.trangThai.toLowerCase()}`}><i />{statusLabels[row.trangThai] ?? row.trangThai}</span></td><td><Link className="admin-payment-detail-link" to={`/quan-tri/thanh-toan/${row.idThanhToan}`}><Icon name="search" size={13} /> Xem chi tiết</Link></td></tr>)}
          </tbody></table></div>
        )}
        <div className="admin-payment-pagination"><span>Hiển thị {pageData?.totalItems ? (page - 1) * PAGE_SIZE + 1 : 0}–{Math.min(page * PAGE_SIZE, pageData?.totalItems ?? 0)} / {pageData?.totalItems ?? 0} giao dịch</span><Pagination page={page} totalPages={Math.max(1, pageData?.totalPages ?? 1)} onChange={setPage} /></div>
      </section>
      </>}
      {methodsError && <ErrorBox message={`Không lấy được phương thức thanh toán: ${methodsError}`} onRetry={reloadMethods} />}
    </div>
  );
}
