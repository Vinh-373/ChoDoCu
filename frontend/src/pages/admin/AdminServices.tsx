import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { dichVuApi } from "../../api/dichVu";
import Icon from "../../components/common/Icon";
import { Empty, ErrorBox } from "../../components/common/State";
import AdminSkeleton from "../../components/admin/AdminSkeleton";
import Pagination from "../../components/common/Pagination";
import { useToast } from "../../contexts/ToastContext";
import { useAdminConfirm } from "../../contexts/AdminConfirmContext";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { useFetch } from "../../hooks/useFetch";
import { formatPrice } from "../../utils/format";
import { getErrorMessage } from "../../utils/error";
import type { DichVuQuanTri, DichVuQuanTriRequest } from "../../types";

const PAGE_SIZE = 8;
const EMPTY_FORM: DichVuQuanTriRequest = { tenDichVu: "", gia: 0, thoiGianDichVu: 30, luotDay: 0, luotDang: 0 };

const formatNumber = (value: number) => new Intl.NumberFormat("vi-VN").format(value);
const formatRevenue = (value: number) => `${new Intl.NumberFormat("vi-VN").format(value)} đ`;

function AnimatedServiceMetric({ value, format = formatNumber, animationKey }: { value: number | null; format?: (value: number) => string; animationKey: string }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (value === null) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) { setCount(value); return; }
    let frame = 0;
    let startTime = 0;
    setCount(0);
    const tick = (time: number) => {
      if (!startTime) startTime = time;
      const progress = Math.min((time - startTime) / 900, 1);
      setCount(Math.round(value * (1 - Math.pow(1 - progress, 3))));
      if (progress < 1) frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [value, animationKey]);
  return <>{value === null ? "—" : format(count)}</>;
}

export default function AdminServices() {
  useDocumentTitle("Quản lý gói dịch vụ");
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useAdminConfirm();
  // Endpoint admin trả về cả gói đang hoạt động lẫn đã ngừng bán, khác API public chỉ trả gói hoạt động.
  const { data, loading, error, reload } = useFetch(() => dichVuApi.danhSachQuanTri(), []);
  const { data: purchaseCount, loading: purchaseCountLoading, error: purchaseCountError, reload: reloadPurchaseCount } = useFetch(() => dichVuApi.demLuotMuaThanhCong(), []);
  const { data: popularPurchase, loading: popularPurchaseLoading, error: popularPurchaseError, reload: reloadPopularPurchase } = useFetch(() => dichVuApi.goiDuocMuaNhieuNhat(), []);
  const currentYear = new Date().getFullYear();
  const [selectedRevenueYear, setSelectedRevenueYear] = useState(currentYear);
  const { data: annualRevenue, loading: annualRevenueLoading, error: annualRevenueError, reload: reloadAnnualRevenue } = useFetch(() => dichVuApi.doanhThuNam(selectedRevenueYear), [selectedRevenueYear]);
  const [keyword, setKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DichVuQuanTri | null>(null);
  const [form, setForm] = useState<DichVuQuanTriRequest>(EMPTY_FORM);
  const [priceInput, setPriceInput] = useState("");
  const [postingQuotaInput, setPostingQuotaInput] = useState("");
  const [bumpQuotaInput, setBumpQuotaInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [statusBusyId, setStatusBusyId] = useState<number | null>(null);
  const [statusOverrides, setStatusOverrides] = useState<Record<number, string>>({});
  const [metricAnimationKey, setMetricAnimationKey] = useState(0);
  const [showSkeleton, setShowSkeleton] = useState(true);
  const [showLayoutSkeleton, setShowLayoutSkeleton] = useState(true);
  const skeletonStartedAt = useRef(Date.now());
  const [filterSkeleton, setFilterSkeleton] = useState(false);
  const filterTimer = useRef<number | null>(null);
  const [showRevenueSkeleton, setShowRevenueSkeleton] = useState(true);
  const revenueSkeletonStartedAt = useRef(Date.now());
  const isLoading = loading || purchaseCountLoading || popularPurchaseLoading;
  const serviceItems = (data ?? []).map((item) => statusOverrides[item.id] ? { ...item, trangThai: statusOverrides[item.id] } : item);

  // Tìm kiếm/lọc trên danh sách thật đã tải từ GET /api/dich-vu/quan-tri.
  const filtered = useMemo(() => {
    const q = keyword.trim().toLocaleLowerCase("vi");
    return serviceItems.filter((item) => {
      const matchesKeyword = !q || item.tenDichVu.toLocaleLowerCase("vi").includes(q) || String(item.id).includes(q);
      const matchesStatus = statusFilter === "all" || item.trangThai === statusFilter;
      return matchesKeyword && matchesStatus;
    });
  }, [data, keyword, statusFilter, statusOverrides]);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visibleItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

// Tổng gói và trạng thái lấy từ danh sách dịch vụ; lượt mua lấy từ các bản ghi thanh toán thành công.
  const activeCount = serviceItems.filter((item) => item.trangThai === "HoatDong").length;
  const inactiveCount = serviceItems.length - activeCount;
  const totalPostingQuota = serviceItems.reduce((sum, item) => sum + item.luotDang, 0);
  const popularPlanName = popularPurchase?.tenDichVu?.trim() || null;
  const isRevenueLoading = annualRevenueLoading || (!annualRevenueError && annualRevenue?.nam !== selectedRevenueYear);
  const refreshRevenue = () => { revenueSkeletonStartedAt.current = Date.now(); setShowRevenueSkeleton(true); reloadAnnualRevenue(); };
  const liveValue = (value: number) => isLoading ? "…" : error ? "—" : formatNumber(value);
  const refreshServices = () => { skeletonStartedAt.current = Date.now(); setShowLayoutSkeleton(true); setMetricAnimationKey((key) => key + 1); reload(); reloadPurchaseCount(); reloadPopularPurchase(); };

  const changeStatusFilter = (value: string) => {
    setStatusFilter(value);
    setPage(1);
    setFilterSkeleton(true);
    if (filterTimer.current !== null) window.clearTimeout(filterTimer.current);
    filterTimer.current = window.setTimeout(() => { setFilterSkeleton(false); filterTimer.current = null; }, 420);
  };

  useEffect(() => () => { if (filterTimer.current !== null) window.clearTimeout(filterTimer.current); }, []);

  useEffect(() => {
    if (isRevenueLoading) {
      setShowRevenueSkeleton(true);
      if (annualRevenueLoading) revenueSkeletonStartedAt.current = Date.now();
      return;
    }
    const remaining = Math.max(0, 500 - (Date.now() - revenueSkeletonStartedAt.current));
    const timer = window.setTimeout(() => setShowRevenueSkeleton(false), remaining);
    return () => window.clearTimeout(timer);
  }, [isRevenueLoading, annualRevenueLoading, annualRevenueError, annualRevenue, selectedRevenueYear]);

  useEffect(() => {
    if (isLoading) {
      setShowSkeleton(true);
      setShowLayoutSkeleton(true);
      skeletonStartedAt.current = Date.now();
      return;
    }
    const remaining = Math.max(0, 700 - (Date.now() - skeletonStartedAt.current));
    const timer = window.setTimeout(() => { setShowSkeleton(false); setShowLayoutSkeleton(false); }, remaining);
    return () => window.clearTimeout(timer);
  }, [isLoading, data, purchaseCount, popularPurchase]);

  const openCreate = () => navigate("/quan-tri/dich-vu/them");
  const openEdit = (item: DichVuQuanTri) => {
    setEditing(item);
    setForm({ tenDichVu: item.tenDichVu, gia: item.gia, thoiGianDichVu: item.thoiGianDichVu, luotDay: item.luotDay, luotDang: item.luotDang });
    setPriceInput(String(item.gia));
    setPostingQuotaInput(String(item.luotDang));
    setBumpQuotaInput(String(item.luotDay));
    setModalOpen(true);
  };

  // Hộp thoại này chỉ chỉnh sửa gói; tạo gói có màn hình riêng theo thiết kế mới.
  const submitForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editing) return;
    const gia = Number(priceInput);
    const luotDang = Number(postingQuotaInput);
    const luotDay = Number(bumpQuotaInput);
    if (!priceInput.trim() || !Number.isFinite(gia) || gia < 0) {
      toast("Vui lòng nhập giá gói dịch vụ hợp lệ.", "error");
      return;
    }
    if (!postingQuotaInput.trim() || !Number.isInteger(luotDang) || luotDang < 0
      || !bumpQuotaInput.trim() || !Number.isInteger(luotDay) || luotDay < 0) {
      toast("Lượt đăng và lượt đẩy phải là số nguyên không âm.", "error");
      return;
    }
    if (!await confirm({ title: "Cập nhật gói dịch vụ?", message: `Thông tin gói “${form.tenDichVu.trim()}” sẽ được cập nhật.`, confirmLabel: "Lưu thay đổi" })) return;
    setSaving(true);
    try {
      await dichVuApi.capNhatQuanTri(editing.id, { ...form, gia, luotDang, luotDay });
      toast("Đã cập nhật gói dịch vụ.", "ok");
      setEditing(null);
      setModalOpen(false);
      reload();
    } catch (err) {
      toast(getErrorMessage(err), "error");
    } finally {
      setSaving(false);
    }
  };

  // DELETE hiện được backend dùng để chuyển trạng thái sang NgungHoatDong (không xóa vật lý).
  // Endpoint PUT /{id}/kich-hoat được bổ sung để có thể khôi phục gói đã ngừng bán.
  const toggleStatus = async (item: DichVuQuanTri) => {
    const isActive = item.trangThai === "HoatDong";
    const action = isActive ? "ngừng bán" : "kích hoạt lại";
    if (!await confirm({ title: isActive ? "Ngừng bán gói dịch vụ?" : "Kích hoạt gói dịch vụ?", message: `Bạn muốn ${action} gói “${item.tenDichVu}”?`, confirmLabel: isActive ? "Ngừng bán" : "Kích hoạt", tone: isActive ? "danger" : "primary" })) return;
    setBusyId(item.id);
    setStatusBusyId(item.id);
    try {
      if (isActive) await dichVuApi.ngungBan(item.id);
      else await dichVuApi.kichHoat(item.id);
      toast(isActive ? "Đã ngừng bán gói dịch vụ." : "Đã kích hoạt gói dịch vụ.", "ok");
      setStatusOverrides((current) => ({ ...current, [item.id]: isActive ? "NgungHoatDong" : "HoatDong" }));
      setStatusBusyId(null);
      setBusyId(null);
    } catch (err) {
      toast(getErrorMessage(err), "error");
    } finally {
      setBusyId(null);
      setStatusBusyId(null);
    }
  };

  return (
    <div className="admin-service-page">
      <header className={`admin-service-heading${showSkeleton ? " is-loading" : ""}`}>
        <div>
          {showSkeleton ? <><div className="admin-service-breadcrumb"><i /><b>·</b><i /></div><h1 className="admin-page-title"><i /></h1><p className="admin-service-heading-copy"><i /></p></> : <><div className="admin-service-breadcrumb"><span>QUẢN LÝ KINH DOANH DỊCH VỤ</span><b>·</b> Doanh thu &amp; gói dịch vụ</div><h1 className="admin-page-title">Quản lý gói dịch vụ</h1><p>Quản lý danh sách gói, giá bán, lượt sử dụng và theo dõi doanh thu dịch vụ trên hệ thống.</p></>}
        </div>
        <div className={`admin-service-heading-actions${showSkeleton ? " is-loading" : ""}`}>
          {showSkeleton ? <><i /><i /><i /></> : <><button type="button" className="btn btn-sm admin-refresh-button" onClick={() => { const rows = serviceItems.map((item) => [item.id, item.tenDichVu, item.gia, item.thoiGianDichVu, item.luotDang, item.luotDay, item.trangThai].join(",")); const csv = ["Ma goi,Ten goi,Gia,Thoi han,Luot dang,Luot day,Trang thai", ...rows].join("\n"); const link = document.createElement("a"); link.href = URL.createObjectURL(new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" })); link.download = "goi-dich-vu.csv"; link.click(); URL.revokeObjectURL(link.href); }}><Icon name="download" size={16} /> Xuất báo cáo</button><button type="button" className="btn" onClick={openCreate}><Icon name="plus" size={17} /> Tạo gói dịch vụ</button><button type="button" className="btn btn-sm admin-refresh-button" onClick={refreshServices} disabled={isLoading}><span className={isLoading ? "admin-refresh-icon is-spinning" : "admin-refresh-icon"}><Icon name="refresh" size={15} /></span>{isLoading ? "Đang tải…" : "Làm mới dữ liệu"}</button></>}
        </div>
      </header>

      {showLayoutSkeleton && statusBusyId === null && <AdminSkeleton variant="posts" label="Đang tải trang quản lý gói dịch vụ" />}
      {!showLayoutSkeleton && <>
      {showSkeleton ? <div className="admin-service-loading" role="status" aria-label="Đang tải dữ liệu gói dịch vụ">
        <section className="admin-service-overview admin-service-skeleton-overview">
          <div className="admin-service-overview-heading"><span>01</span><div><h2><i /></h2><p><i /></p></div></div>
          <div className="admin-service-skeleton-kpis">{Array.from({ length: 4 }, (_, index) => <article className={`admin-service-kpi ${["orange", "green", "blue", "purple"][index]}`} key={index}><i /><span /><strong /><small /></article>)}</div>
          <div className="admin-service-kpi-note">&nbsp;</div>
        </section>
        <section className="admin-service-overview admin-service-skeleton-overview">
          <section className="admin-service-panel">
            <div className="admin-service-toolbar"><div className="admin-service-search"><i /><span /></div><i className="admin-service-skeleton-filter" /><span className="admin-service-count"><i /></span></div>
            <div className="admin-service-table-wrap"><table className="admin-service-table admin-service-skeleton-table"><thead><tr>{["TÊN GÓI DỊCH VỤ", "QUYỀN LỢI", "CHU KỲ", "GIÁ BÁN", "TRẠNG THÁI", "THAO TÁC"].map((_, heading) => <th key={heading}><i /></th>)}</tr></thead><tbody>{Array.from({ length: 5 }, (_, index) => <tr key={index}>{Array.from({ length: 6 }, (_, cell) => <td key={cell}><i className={cell === 0 ? "is-name" : cell === 3 ? "is-price" : ""} /></td>)}</tr>)}</tbody></table></div>
          </section>
        </section>
      </div> : <section className="admin-service-overview">
        <div className="admin-service-overview-heading"><span>01</span><div><h2>Quản lý gói dịch vụ</h2><p>Tổng quan danh mục và tình trạng các gói hiện hành</p></div></div>
      <section className="admin-service-kpis" aria-label="Tổng quan gói dịch vụ">
        <article className="admin-service-kpi orange"><span>TỔNG SỐ GÓI DỊCH VỤ</span><strong><AnimatedServiceMetric value={error ? null : data?.length ?? 0} animationKey={`total-${metricAnimationKey}`} /></strong><small><b>↗ Danh mục dịch vụ</b> &nbsp;Tất cả gói hiện có</small><i><Icon name="grid" size={17} /></i></article>
        <article className="admin-service-kpi green"><span>GÓI ĐANG HOẠT ĐỘNG</span><strong><AnimatedServiceMetric value={error ? null : activeCount} animationKey={`active-${metricAnimationKey}`} /></strong><small><b>● Đang hiển thị</b> &nbsp;cho khách hàng</small><i><Icon name="check" size={17} /></i></article>
        <article className="admin-service-kpi blue"><span>LƯỢT MUA GÓI</span><strong className="admin-service-stat-value"><AnimatedServiceMetric value={purchaseCountError ? null : purchaseCount} animationKey={`purchases-${metricAnimationKey}`} /></strong><small><b>{purchaseCountError ? "Không tải được thống kê" : "Thanh toán thành công"}</b> &nbsp;tổng lượt mua</small><i>♧</i></article>
        <article className="admin-service-kpi purple"><span>GÓI ĐƯỢC ƯA CHUỘNG</span><strong className="admin-service-popular-value">{popularPurchaseError ? "Lỗi tải dữ liệu" : popularPlanName ?? "—"}</strong><small><b>{popularPurchaseError ? "Không tải được thống kê" : popularPurchase && popularPurchase.soLuotMua > 0 ? <><AnimatedServiceMetric value={popularPurchase.soLuotMua} animationKey={`popular-${metricAnimationKey}`} /> lượt mua</> : "Chưa có thanh toán thành công"}</b>{!popularPurchaseError && popularPurchase?.soLuotMua ? " · phổ biến nhất" : ""}</small><i>♛</i></article>
      </section>
      <p className="admin-service-kpi-note">Chỉ tính các giao dịch có trạng thái thanh toán thành công.</p>
      </section>}

      {!showSkeleton && <section className="admin-service-overview"><section className="admin-service-panel">
        <div className="admin-service-toolbar">
          <label className="admin-service-search"><Icon name="search" size={17} /><input aria-label="Tìm gói dịch vụ" placeholder="Tìm tên gói hoặc mã gói..." value={keyword} onChange={(e) => { setKeyword(e.target.value); setPage(1); }} /></label>
          <label className="admin-service-filter"><span className="sr-only">Lọc trạng thái</span><select value={statusFilter} onChange={(e) => changeStatusFilter(e.target.value)}><option value="all">Mọi trạng thái</option><option value="HoatDong">Đang hoạt động</option><option value="NgungHoatDong">Ngừng hoạt động</option></select></label>
          <span className="admin-service-count">{filtered.length} gói dịch vụ</span>
        </div>

        {filterSkeleton ? <AdminSkeleton variant="table" label="Đang lọc danh sách gói dịch vụ" /> : error ? <ErrorBox message={error} onRetry={reload} /> : !data || data.length === 0 ? (
          <Empty title="Chưa có gói dịch vụ" ><button type="button" className="btn btn-sm" onClick={openCreate}>Tạo gói đầu tiên</button></Empty>
        ) : filtered.length === 0 ? <Empty title="Không tìm thấy gói phù hợp" /> : (
          <>
            <div className="admin-service-table-wrap">
              <table className="admin-service-table">
                <thead><tr><th>TÊN GÓI DỊCH VỤ</th><th>QUYỀN LỢI</th><th>CHU KỲ</th><th>GIÁ BÁN</th><th>TRẠNG THÁI</th><th>THAO TÁC</th></tr></thead>
                <tbody>{visibleItems.map((item) => {
                  const isActive = item.trangThai === "HoatDong";
                  if (statusBusyId === item.id) return <tr key={item.id} className="admin-service-busy-row" aria-label={`Đang cập nhật ${item.tenDichVu}`}><td colSpan={6}><div className="admin-service-row-skeleton" role="status" aria-label={`Đang cập nhật trạng thái gói ${item.tenDichVu}`}>{Array.from({ length: 6 }, (_, cell) => <i key={cell} className={cell === 0 ? "is-name" : cell === 3 ? "is-price" : ""} />)}</div></td></tr>;
                  return <tr key={item.id}>
                    <td><div className="admin-service-name"><span className={`admin-service-plan-icon plan-${item.id % 4}`}><Icon name="tag" size={15} /></span><span><strong>{item.tenDichVu}</strong><small>Mã gói #{item.id}</small></span></div></td>
                    <td><span className="admin-service-benefit">+ {formatNumber(item.luotDay)} lượt đẩy tin</span><small className="admin-service-subcell">{formatNumber(item.luotDang)} lượt đăng</small></td>
                    <td><strong>{item.thoiGianDichVu} ngày</strong><small className="admin-service-subcell">mỗi chu kỳ</small></td>
                    <td><strong className="admin-service-price">{formatPrice(item.gia)}</strong><small className="admin-service-subcell">đã gồm thuế</small></td>
                    <td><span className={`admin-service-status ${isActive ? "is-active" : "is-inactive"}`}><i />{isActive ? "Đang bán" : "Ngừng bán"}</span></td>
                    <td><div className="admin-service-row-actions">
                      <button type="button" className="admin-service-edit-button" onClick={() => openEdit(item)}><Icon name="edit" size={15} /> Chỉnh sửa</button>
                      <button type="button" role="switch" aria-checked={isActive} aria-label={`${isActive ? "Ngừng bán" : "Kích hoạt"} ${item.tenDichVu}`} title={isActive ? "Ngừng bán" : "Kích hoạt lại"} className={`admin-service-toggle-button ${isActive ? "is-on" : ""}`} disabled={busyId === item.id} onClick={() => void toggleStatus(item)}>{isActive ? "Tạm ẩn" : "Kích hoạt"}</button>
                    </div></td>
                  </tr>;
                })}</tbody>
              </table>
            </div>
            <div className="admin-service-table-footer"><span>Hiển thị {visibleItems.length} / {filtered.length} gói · {inactiveCount} gói đang ngừng bán · Tổng hạn mức đăng: {formatNumber(totalPostingQuota)}</span><Pagination page={page} totalPages={pageCount} onChange={setPage} /></div>
          </>
        )}
      </section></section>}

      {!showSkeleton && <section className="admin-service-overview"><div className="admin-service-overview-heading"><span>02</span><div><h2>Doanh thu &amp; lượt mua tháng</h2><p>Thống kê hoạt động kinh doanh dịch vụ theo năm</p></div></div><section className="admin-service-panel admin-service-revenue">
        <div className="admin-service-section-heading"><div><span className="admin-service-kicker">THỐNG KÊ GÓI DỊCH VỤ</span><h2>Doanh thu theo tháng năm {selectedRevenueYear}</h2><p>Chỉ tính các giao dịch có trạng thái thanh toán thành công.</p></div><div className="admin-service-revenue-tools"><label><span className="sr-only">Chọn năm thống kê</span><select value={selectedRevenueYear} onChange={(event) => { revenueSkeletonStartedAt.current = Date.now(); setShowRevenueSkeleton(true); setSelectedRevenueYear(Number(event.target.value)); }}>{Array.from({ length: 11 }, (_, index) => currentYear - index).map((year) => <option value={year} key={year}>{year}</option>)}</select></label><button type="button" className="btn btn-sm admin-refresh-button" onClick={refreshRevenue} disabled={isRevenueLoading}><span className={isRevenueLoading ? "admin-refresh-icon is-spinning" : "admin-refresh-icon"}><Icon name="refresh" size={15} /></span>{isRevenueLoading ? "Đang tải…" : "Làm mới dữ liệu"}</button></div></div>
        {showRevenueSkeleton ? <div className="admin-service-revenue-skeleton" role="status" aria-label={`Đang tải thống kê doanh thu năm ${selectedRevenueYear}`}>
          <div className="admin-service-revenue-summary">{Array.from({ length: 3 }, (_, index) => <div className={`admin-service-revenue-card revenue-tone-${index}`} key={index}><i /><b /><i /></div>)}</div>
          <div className="admin-service-month-list"><div className="admin-service-month-head"><i /><i /><i /><i /></div>{Array.from({ length: 12 }, (_, index) => <div className="admin-service-month-skeleton" key={index}><i /><i /><i /><i /></div>)}</div>
        </div> : annualRevenueError ? <ErrorBox message={annualRevenueError} onRetry={refreshRevenue} /> : annualRevenue ? <>
          <div className="admin-service-revenue-summary">
            <div className="admin-service-revenue-card revenue-tone-0"><small>Tổng doanh thu năm</small><strong><AnimatedServiceMetric value={annualRevenue.tongDoanhThu} format={formatRevenue} animationKey={`revenue-${selectedRevenueYear}-${metricAnimationKey}`} /></strong><em>Năm {annualRevenue.nam} · thanh toán thành công</em></div>
            <div className="admin-service-revenue-card revenue-tone-1"><small>Lượt mua trong năm</small><strong><AnimatedServiceMetric value={annualRevenue.tongLuotMua} animationKey={`year-purchases-${selectedRevenueYear}-${metricAnimationKey}`} /></strong><em>Năm {annualRevenue.nam} · thanh toán thành công</em></div>
            <div className="admin-service-revenue-card revenue-tone-2"><small>Số gói đang hoạt động</small><strong>{liveValue(activeCount)}</strong><em>Dữ liệu từ danh sách gói dịch vụ</em></div>
          </div>
          <div className="admin-service-month-list">
            <div className="admin-service-month-head"><span>THÁNG</span><span>DOANH THU</span><span>LƯỢT MUA</span><span>TỶ TRỌNG</span></div>
            {annualRevenue.doanhThuTheoThang.map((month) => <div className="admin-service-month" key={month.thang}><span>Tháng {String(month.thang).padStart(2, "0")}</span><strong>{formatRevenue(month.doanhThu)}</strong><span>{formatNumber(month.luotMua)} lượt mua</span><i><b style={{ width: `${annualRevenue.tongDoanhThu ? Math.max(1, Math.round(month.doanhThu / annualRevenue.tongDoanhThu * 100)) : 0}%` }} /></i></div>)}
          </div>
        </> : null}
      </section></section>}

      <section className="admin-service-plan-section">
        <div className="admin-service-section-heading"><div><span className="admin-service-kicker">DANH MỤC SẢN PHẨM</span><h2>Các gói dịch vụ hiện có</h2><p>Thông tin dưới đây lấy từ API quản trị, không dùng dữ liệu giả.</p></div></div>
        {data && data.length > 0 && <div className="admin-service-plan-grid">{data.slice(0, 3).map((item) => <article className="admin-service-plan-card" key={item.id}><div className="admin-service-plan-card-top"><span className={`admin-service-status ${item.trangThai === "HoatDong" ? "is-active" : "is-inactive"}`}><i />{item.trangThai === "HoatDong" ? "Đang bán" : "Ngừng bán"}</span><span>#{item.id}</span></div><h3>{item.tenDichVu}</h3><strong>{formatPrice(item.gia)}<small> / {item.thoiGianDichVu} ngày</small></strong><p>{formatNumber(item.luotDang)} lượt đăng · {formatNumber(item.luotDay)} lượt đẩy</p><button type="button" className="btn btn-ghost btn-sm" onClick={() => openEdit(item)}>Chỉnh sửa gói</button></article>)}</div>}
      </section>

      {/* Modal sửa dùng DTO thật; biểu mẫu tạo mới đã chuyển sang route riêng. */}
      {modalOpen && createPortal(<div className="admin-service-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setModalOpen(false); }}>
        <section className="admin-service-modal" role="dialog" aria-modal="true" aria-labelledby="admin-service-modal-title">
          <div className="admin-service-modal-heading"><div><span className="admin-service-kicker">THÔNG TIN SẢN PHẨM</span><h2 id="admin-service-modal-title">Cập nhật gói dịch vụ</h2></div><button type="button" className="admin-service-icon-button" aria-label="Đóng" onClick={() => setModalOpen(false)} disabled={saving}><Icon name="x" size={18} /></button></div>
          <form onSubmit={(event) => void submitForm(event)} className="admin-service-form">
            <label className="field admin-service-form-wide"><span>Tên gói dịch vụ</span><input required maxLength={255} value={form.tenDichVu} onChange={(e) => setForm({ ...form, tenDichVu: e.target.value })} placeholder="Ví dụ: Gói Siêu Nổi Bật" /></label>
            <label className="field"><span>Giá (VNĐ)</span><input type="number" min="0" step="1000" required value={priceInput} onChange={(e) => setPriceInput(e.target.value)} /></label>
            <label className="field"><span>Thời hạn</span><select required value={form.thoiGianDichVu} onChange={(e) => setForm({ ...form, thoiGianDichVu: Number(e.target.value) })}><option value={7}>7 ngày</option><option value={30}>30 ngày</option><option value={90}>90 ngày</option><option value={365}>1 năm (365 ngày)</option></select></label>
            <label className="field"><span>Lượt đăng</span><input type="number" min="0" step="1" required value={postingQuotaInput} onChange={(e) => setPostingQuotaInput(e.target.value)} /></label>
            <label className="field"><span>Lượt đẩy</span><input type="number" min="0" step="1" required value={bumpQuotaInput} onChange={(e) => setBumpQuotaInput(e.target.value)} /></label>
            <div className="admin-service-form-actions"><button type="button" className="btn btn-ghost" onClick={() => setModalOpen(false)} disabled={saving}>Hủy</button><button type="submit" className="btn" disabled={saving}>Lưu thay đổi</button></div>
          </form>
        </section>
      </div>, document.body)}
      </>}
    </div>
  );
}
