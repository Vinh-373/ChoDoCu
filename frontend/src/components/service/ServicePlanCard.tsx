import type { DichVu } from "../../types";
import { formatPrice } from "../../utils/format";

interface Props {
  service: DichVu;
  index: number;
  busy: boolean;
  onBuy: (id: number) => void;
  priceBadges: ("lowest" | "highest")[];
}

export default function ServicePlanCard({ service, index, busy, onBuy, priceBadges }: Props) {
  const featured = index === 1;
  const planType = service.thoiGianDichVu === 7
    ? { tone: "week", label: "Gói tuần" }
    : service.thoiGianDichVu === 30
      ? { tone: "month", label: "Gói tháng" }
      : service.thoiGianDichVu === 90
        ? { tone: "quarter", label: "Gói 90 ngày" }
        : { tone: "year", label: "Gói 1 năm" };
  const description = service.thoiGianDichVu === 7
    ? "Bắt đầu quảng bá tin đăng trong thời hạn ngắn."
    : service.thoiGianDichVu === 30
      ? "Duy trì hiển thị tin đăng trong một tháng."
      : service.thoiGianDichVu === 90
        ? "Tăng thời gian tiếp cận người mua tiềm năng."
        : "Duy trì quyền lợi dịch vụ trong trọn một năm.";

  return (
    <article className={`service-plan-card plan-${planType.tone}${featured ? " is-featured" : ""}`}>
      {priceBadges.length > 0 && (
        <div className="service-plan-ribbons" aria-label="Nhãn nổi bật của gói">
          {priceBadges.map((badge) => (
            <span key={badge} className={`service-plan-ribbon is-${badge}`}>
              {badge === "lowest" ? `Giá tốt cho ${planType.label.toLowerCase()}` : "Giá cao đi đôi chất lượng"}
            </span>
          ))}
        </div>
      )}
      <div className="service-plan-topline">
        <span className={`service-plan-label${featured ? " is-orange" : ""}`}>
          {planType.label}
        </span>
        <span className="service-plan-term">{service.thoiGianDichVu} ngày</span>
      </div>

      <div className="service-plan-copy">
        <h3>{service.tenDichVu}</h3>
        <p>{description}</p>
      </div>

      <div className="service-plan-price">
        <strong>{formatPrice(service.gia)}</strong>
        <span>cho gói {service.thoiGianDichVu} ngày</span>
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
        {busy ? "Đang tạo đơn…" : `Mua ${planType.label.toLowerCase()}`}
        {!busy && <span aria-hidden="true">→</span>}
      </button>
    </article>
  );
}
