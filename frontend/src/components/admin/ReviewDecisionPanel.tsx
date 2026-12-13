import type { FormEvent } from "react";
import type { TrangThaiBaiDang } from "../../types";
import { TRANG_THAI_BAI_DANG } from "../../utils/format";

interface Props {
  status: TrangThaiBaiDang;
  reason?: string | null;
  selectedStatus: TrangThaiBaiDang;
  rejectReason: string;
  busy: boolean;
  onStatusChange: (status: TrangThaiBaiDang) => void;
  onReasonChange: (reason: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

const VISIBILITY_STATUSES: { value: "DaDuyet" | "DaAn" | "XoaBai"; label: string }[] = [
  { value: "DaDuyet", label: "Hiển thị" },
  { value: "DaAn", label: "Ẩn bài" },
  { value: "XoaBai", label: "Xóa bài" },
];

export default function ReviewDecisionPanel({
  status, reason, selectedStatus, rejectReason, busy, onStatusChange, onReasonChange, onSubmit,
}: Props) {
  const canSubmit = !busy && selectedStatus !== status &&
    (status !== "ChoDuyet" || selectedStatus !== "BiTuChoi" || Boolean(rejectReason.trim()));

  return (
    <section className="rounded-xl bg-surface-container-lowest p-space-lg shadow-[0_2px_12px_rgba(0,0,0,0.05)]">
      <h2 className="mb-space-md mt-0 font-headline-3 text-headline-3 text-on-surface">Cập nhật trạng thái bài đăng</h2>
      <p className="mb-space-md mt-0 text-caption text-on-surface-variant">Trạng thái hiện tại: <b>{TRANG_THAI_BAI_DANG[status] ?? status}</b></p>
      {status === "BiTuChoi" || status === "XoaBai" ? (
        <div>
          <p className="mb-0 text-body-2 text-on-surface-variant">{status === "BiTuChoi" ? "Bài đăng đã bị từ chối và không thể thay đổi trạng thái." : "Bài đăng đã bị xóa và không thể khôi phục hoặc hiển thị lại."}</p>
          {reason && <p className="mb-0 mt-space-sm whitespace-pre-line text-caption text-error">Lý do từ chối: {reason}</p>}
        </div>
      ) : (
      <form className="space-y-space-md" onSubmit={onSubmit}>
        <label htmlFor="admin-post-new-status" className="block space-y-space-xs font-caption-bold text-caption-bold text-on-surface-variant">
          Trạng thái mới
          <select id="admin-post-new-status" value={selectedStatus} onChange={(event) => onStatusChange(event.target.value as TrangThaiBaiDang)} className="block w-full rounded-lg border border-outline-variant bg-surface px-space-md py-space-sm font-body-2 text-body-2 text-on-surface outline-none focus:border-primary">
            {status === "ChoDuyet"
              ? (["DaDuyet", "BiTuChoi"] as TrangThaiBaiDang[]).map((value) => <option key={value} value={value}>{TRANG_THAI_BAI_DANG[value]}</option>)
              : (status === "DaDuyet" || status === "DaAn"
                ? VISIBILITY_STATUSES
                : VISIBILITY_STATUSES.filter(({ value }) => value !== "XoaBai")).map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        {status === "ChoDuyet" && selectedStatus === "BiTuChoi" && (
          <label htmlFor="review-reason" className="block space-y-space-xs font-caption-bold text-caption-bold text-on-surface-variant">
            Lý do từ chối <span className="text-error">*</span>
            <textarea id="review-reason" value={rejectReason} maxLength={1000} required onChange={(event) => onReasonChange(event.target.value)} rows={4} className="block w-full resize-y rounded-lg border border-outline-variant bg-surface px-space-md py-space-sm font-body-2 text-body-2 text-on-surface outline-none focus:border-primary" />
            <span className="block text-right font-caption text-caption">{rejectReason.length}/1000</span>
          </label>
        )}
        <button type="submit" disabled={!canSubmit} className="w-full rounded-lg bg-primary px-space-md py-space-sm font-button-text text-button-text text-on-primary hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50">
          {busy ? "Đang cập nhật…" : "Cập nhật trạng thái"}
        </button>
      </form>
      )}
    </section>
  );
}
