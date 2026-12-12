import { useEffect, useState } from "react";
import MaterialIcon from "../common/MaterialIcon";
import type { ThongKeQuanTriResponse } from "../../types";

interface Props {
  stats: ThongKeQuanTriResponse | null;
  loading: boolean;
}

export default function AdminPostStats({ stats, loading }: Props) {
  const [displayValues, setDisplayValues] = useState<number[]>([0, 0, 0, 0]);
  const cards = [
    { label: "Tổng bài đăng", value: stats?.tongSo, note: stats ? `+${stats.moiHomNay} tin mới hôm nay` : "", icon: "inventory_2", accent: "text-primary" },
    { label: "Chờ kiểm duyệt", value: stats?.choDuyet, note: "Cần được xử lý", icon: "pending_actions", accent: "text-tertiary" },
    { label: "Đã duyệt", value: stats?.daDuyet, note: "Tin đang hiển thị", icon: "check_circle", accent: "text-secondary" },
    { label: "Bị từ chối", value: stats?.biTuChoi, note: "Tin không được duyệt", icon: "cancel", accent: "text-error" },
  ];

  useEffect(() => {
    const targets = cards.map((card) => card.value ?? 0);
    if (loading) return;
    const start = performance.now();
    const duration = 850;
    let frame = 0;
    const animate = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - progress) ** 3;
      setDisplayValues(targets.map((target) => Math.round(target * eased)));
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  // Re-run whenever refreshed statistics change.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stats, loading]);

  return (
    <section className="grid grid-cols-1 gap-space-lg sm:grid-cols-2 xl:grid-cols-4" aria-label="Thống kê tin đăng">
      {cards.map((card, index) => (
        <article
          key={card.label}
          className={`admin-post-stat admin-post-stat-${index} rounded-xl border p-space-lg`}
        >
          <div className="flex items-start justify-between gap-space-sm">
            <div>
              <p className="admin-post-stat-label m-0">{card.label}</p>
              <p className="mb-0 mt-space-xs font-headline-1 text-headline-1 text-on-surface" aria-live="polite">
                {loading && card.value === undefined
                  ? <span className="admin-stat-skeleton" aria-label="Đang tải" />
                  : displayValues[index].toLocaleString("vi-VN")}
              </p>
            </div>
            <span className={`rounded-lg bg-surface-container-low p-space-sm ${card.accent}`}>
              <MaterialIcon name={card.icon} size={22} />
            </span>
          </div>
          <p className="mb-0 mt-space-sm text-caption text-on-surface-variant">
            {card.note || (loading ? "Đang tải thống kê…" : "Chưa có dữ liệu")}
          </p>
        </article>
      ))}
    </section>
  );
}
