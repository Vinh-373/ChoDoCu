import { Link, useParams } from "react-router-dom";
import { adminPaymentsApi } from "../../api/adminPayments";
import Icon from "../../components/common/Icon";
import { Empty, ErrorBox } from "../../components/common/State";
import AdminSkeleton from "../../components/admin/AdminSkeleton";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { useFetch } from "../../hooks/useFetch";
import { formatDateTime } from "../../utils/format";

const money = (value: number) => `${new Intl.NumberFormat("vi-VN").format(value)} đ`;
const statusLabels: Record<string, string> = { ThanhCong: "Thành công", ChoXuLy: "Chờ xác nhận", ThatBai: "Thất bại" };

export default function AdminPaymentDetail() {
  const { id = "" } = useParams();
  const paymentId = Number(id);
  useDocumentTitle(`Chi tiết giao dịch ${id}`);
  const { data: payment, loading, error, reload } = useFetch(() => adminPaymentsApi.detail(paymentId), [paymentId]);
  if (!Number.isInteger(paymentId) || paymentId <= 0) return <div className="admin-payment-detail-state"><Empty title="Mã giao dịch không hợp lệ"><Link to="/quan-tri/thanh-toan">Quay lại danh sách giao dịch</Link></Empty></div>;
  if (loading) return <div className="admin-payment-detail-state"><AdminSkeleton variant="detail" label="Đang tải chi tiết giao dịch" /></div>;
  if (error) return <div className="admin-payment-detail-state"><ErrorBox message={error} onRetry={reload} /></div>;
  if (!payment) return <div className="admin-payment-detail-state"><Empty title="Không tìm thấy giao dịch"><Link to="/quan-tri/thanh-toan">Quay lại danh sách giao dịch</Link></Empty></div>;
  const statusLabel = statusLabels[payment.trangThai] ?? payment.trangThai;
  const success = payment.trangThai === "ThanhCong";
  const timeline = [
    { title: "Tạo giao dịch", detail: `${payment.maGiaoDich} · ${payment.tenDichVu}`, time: payment.ngayTao, icon: "check", tone: "success" },
    { title: payment.maGiaoDichCongTT ? "Mã giao dịch cổng" : "Phương thức thanh toán", detail: payment.maGiaoDichCongTT ?? payment.tenPhuongThuc, time: payment.ngayTao, icon: "send", tone: "success" },
    ...(payment.ngayThanhToan ? [{ title: "Thời điểm xử lý thanh toán", detail: `${statusLabel}${payment.maPhanHoiCongTT ? ` · Mã phản hồi: ${payment.maPhanHoiCongTT}` : ""}`, time: payment.ngayThanhToan, icon: success ? "check" : "warning", tone: success ? "success" : "pending" }] : []),
  ];
  return (
    <div className="admin-payment-detail-page">
      <div className="admin-payment-detail-breadcrumb"><Link to="/quan-tri">Quản trị</Link><span>/</span><Link to="/quan-tri/thanh-toan">Giao dịch &amp; thanh toán</Link><span>/</span><b>Chi tiết #{payment.idThanhToan}</b></div>
      <header className="admin-payment-detail-heading"><div><p>TÀI CHÍNH &amp; DOANH THU</p><h1 className="admin-page-title">Chi tiết giao dịch #{payment.idThanhToan}</h1><span className={`admin-payment-status status-${payment.trangThai.toLowerCase()}`}><i />{statusLabel}</span></div><Link className="admin-payment-detail-back" to="/quan-tri/thanh-toan"><Icon name="left" size={15} /> Quay lại</Link></header>
      <div className="admin-payment-detail-grid">
        <div className="admin-payment-detail-left">
          <section className="admin-payment-detail-card admin-payment-overview"><div className="admin-payment-detail-card-title"><span className="admin-payment-detail-icon is-green"><Icon name="check" size={18} /></span><div><h2>Thông tin giao dịch</h2><p>Trạng thái và thông tin đối soát lưu trong hệ thống</p></div><span className={`admin-payment-status status-${payment.trangThai.toLowerCase()}`}><i />{statusLabel}</span></div>
            <div className="admin-payment-overview-grid"><div><small>Mã đơn hàng</small><b>#{payment.maGiaoDich}</b></div><div><small>Mã giao dịch cổng</small><b>{payment.maGiaoDichCongTT ?? "Chưa có"}</b></div><div><small>Thời gian tạo</small><b>{formatDateTime(payment.ngayTao)}</b></div><div><small>Phương thức thanh toán</small><b>{payment.tenPhuongThuc}</b></div><div><small>Trạng thái hiện tại</small><b>{statusLabel}</b></div><div><small>Thời gian thanh toán</small><b>{payment.ngayThanhToan ? formatDateTime(payment.ngayThanhToan) : "Chưa thanh toán"}</b></div></div>
            <div className="admin-payment-total"><span>Tổng thanh toán</span><strong>{money(payment.tongTien)}</strong></div>
          </section>
          <section className="admin-payment-detail-card"><div className="admin-payment-detail-card-title"><span className="admin-payment-detail-icon is-orange"><Icon name="tag" size={18} /></span><div><h2>Thông tin gói dịch vụ</h2><p>Chi tiết cấu hình dịch vụ tại thời điểm xem</p></div></div>
            <div className="admin-payment-package"><span className="admin-payment-package-mark">✦</span><div><b>{payment.tenDichVu}</b><small>Thời hạn: {payment.thoiGianDichVu} ngày</small><ul><li><Icon name="check" size={13} />{payment.luotDang} lượt đăng tin</li><li><Icon name="check" size={13} />{payment.luotDay} lượt đẩy tin</li></ul></div><span className="admin-payment-package-price">{money(payment.giaDichVu)}</span></div>
            <div className="admin-payment-price-lines"><div><span>Giá dịch vụ</span><b>{money(payment.giaDichVu)}</b></div><div><span>Tổng thanh toán</span><b>{money(payment.tongTien)}</b></div><div><span>Ngày mua</span><b>{formatDateTime(payment.ngayMua)}</b></div><div><span>Ngày hết hạn</span><b>{payment.ngayHetHan ? formatDateTime(payment.ngayHetHan) : "Chưa kích hoạt"}</b></div></div>
          </section>
        </div>
        <div className="admin-payment-detail-right">
          <section className="admin-payment-detail-card"><div className="admin-payment-detail-card-title"><span className="admin-payment-detail-icon is-gray"><Icon name="user" size={17} /></span><div><h2>Khách hàng thanh toán</h2><p>Thông tin tài khoản liên kết với giao dịch</p></div></div>
            <div className="admin-payment-customer"><span className="admin-payment-customer-avatar">{payment.tenNguoiDung.slice(0, 1)}</span><div><b>{payment.tenNguoiDung}</b><small>Mã người dùng: {payment.idThanhToan ? "Đã liên kết" : "—"}</small></div></div>
            <dl className="admin-payment-customer-fields"><div><dt>Điện thoại</dt><dd>{payment.soDienThoai || "Chưa cập nhật"}</dd></div><div><dt>Email</dt><dd>{payment.email || "Chưa cập nhật"}</dd></div></dl>
          </section>
          <section className="admin-payment-detail-card admin-payment-operations"><div className="admin-payment-detail-card-title"><span className="admin-payment-detail-icon is-orange"><Icon name="grid" size={17} /></span><div><h2>Thao tác giao dịch</h2><p>Trạng thái được cập nhật từ callback cổng thanh toán</p></div></div><p><b>Mã phản hồi cổng</b><span>{payment.maPhanHoiCongTT ?? "Chưa có phản hồi"}</span></p><blockquote>Giao dịch được cập nhật tự động sau khi backend xác thực phản hồi từ cổng thanh toán.</blockquote></section>
        </div>
        <section className="admin-payment-detail-card admin-payment-timeline"><div className="admin-payment-detail-card-title"><span className="admin-payment-detail-icon is-gray"><Icon name="clock" size={17} /></span><div><h2>Mốc trạng thái khả dụng</h2><p>Các thời điểm có lưu trong giao dịch</p></div></div><ol>{timeline.map((item, index) => <li key={`${item.title}-${index}`}><span className={`admin-payment-timeline-dot ${item.tone}`}><Icon name={item.icon as "check" | "send" | "warning" | "clock"} size={13} /></span><div><b>{item.title}</b><small>{item.detail}</small></div><time>{formatDateTime(item.time)}</time></li>)}</ol></section>
      </div>
    </div>
  );
}
