import type { DichVu } from "../../types";
import { formatPrice } from "../../utils/format";

interface Props {
  service: DichVu;
  index: number;
  busy: boolean;
  onBuy: (id: number) => void;
}

export default function ServicePlanCard({ service, index, busy, onBuy }: Props) {
  const featured = index === 1;
  const planType = service.thoiGianDichVu === 7
    ? { tone: "week", label: "Gói tuần" }
    : service.thoiGianDichVu === 30
      ? { tone: "month", label: "Gói tháng" }
      : service.thoiGianDichVu === 90
        ? { tone: "quarter", label: "Gói 90 ngày" }
        : { tone: "year", label: "Gói 1 năm" };

  return (
    <article className={`service-plan-card plan-${planType.tone}${featured ? " is-featured" : ""}`}>
      {featured && <span className="service-plan-ribbon">ĐƯỢC NGƯỜI BÁN QUAN TÂM</span>}
      <div className="service-plan-topline">
        <span className={`service-plan-label${featured ? " is-orange" : ""}`}>
          {planType.label}
        </span>
        <span className="service-plan-icon" aria-hidden="true">✦</span>
      </div>

      <div className="service-plan-copy">
        <h3>{service.tenDichVu}</h3>
      </div>

      <div className="service-plan-price">
        <strong>{formatPrice(service.gia)}</strong>
        <span>/ {service.thoiGianDichVu} ngày</span>
      </div>

      <ul className="service-plan-benefits">
        {service.luotDang > 0 && <li className="service-plan-quota"><span aria-hidden="true">✓</span> +{service.luotDang} lượt đăng tin</li>}
        {service.luotDay > 0 && <li className="service-plan-quota"><span aria-hidden="true">✓</span> +{service.luotDay} lượt đẩy tin</li>}
        <li><span aria-hidden="true">✓</span> Ưu tiên hiển thị tin đăng trong {service.thoiGianDichVu} ngày</li>
      </ul>

      <button
        type="button"
        className={`service-plan-button${featured ? " is-primary" : ""}`}
        disabled={busy}
        onClick={() => onBuy(service.id)}
      >
        {busy ? "Đang tạo đơn…" : "Chọn gói dịch vụ"}
        {!busy && <span aria-hidden="true">→</span>}
      </button>
    </article>
  );
}
