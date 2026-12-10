import type { ThongTinLuot } from "../../types";
import { formatDate } from "../../utils/format";

function expiryLabel(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function expiresSoon(value: string | null): boolean {
  if (!value) return false;
  const expiry = new Date(value).getTime();
  const remaining = expiry - Date.now();
  return !Number.isNaN(expiry) && remaining >= 0 && remaining < 3 * 24 * 60 * 60 * 1000;
}

export default function QuotaDetail({ thongTinLuot }: { thongTinLuot?: ThongTinLuot }) {
  if (!thongTinLuot) return null;

  return (
    <div className="flex flex-col gap-space-2xs font-caption text-caption text-on-surface-variant">
      <p className="m-0">
        Miễn phí: {thongTinLuot.luotDangMienPhi} lượt đăng · {thongTinLuot.luotDayMienPhi} lượt đẩy · làm mới ngày {formatDate(thongTinLuot.ngayLamMoiMienPhi) || "—"}
      </p>
      {thongTinLuot.goi.map((goi) => (
        <p key={goi.idMuaDichVu} className="m-0">
          {goi.tenDichVu}: {goi.luotDangConLai} lượt đăng · {goi.luotDayConLai} lượt đẩy · hết hạn{" "}
          <span className={expiresSoon(goi.ngayHetHan) ? "text-error" : ""}>{expiryLabel(goi.ngayHetHan)}</span>
        </p>
      ))}
    </div>
  );
}
