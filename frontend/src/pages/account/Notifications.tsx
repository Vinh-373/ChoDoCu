import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { thongBaoApi } from "../../api/thongBao";
import MaterialIcon from "../../components/common/MaterialIcon";
import Pagination from "../../components/common/Pagination";
import { ErrorBox, Spinner } from "../../components/common/State";
import { useNotifications } from "../../contexts/NotificationContext";
import { useToast } from "../../contexts/ToastContext";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { useFetch } from "../../hooks/useFetch";
import type { ThongBao } from "../../types";
import { getErrorMessage } from "../../utils/error";
import { dayKey, formatDateTime, formatDayLabel, timeAgo } from "../../utils/format";

const PAGE_SIZE = 15;
type Filter = "all" | "unread";

function kindOf(n: ThongBao): { icon: string; tone: string; to?: string } {
  const t = n.tieuDe.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (t.includes("tin nhan")) return { icon: "chat", tone: "noti-tone-blue", to: "/tin-nhan" };
  if (t.includes("tu choi") || t.includes("vi pham") || t.includes("bao cao"))
    return { icon: "report", tone: "noti-tone-red", to: "/tai-khoan/quan-ly-tin" };
  if (t.includes("duyet")) return { icon: "check_circle", tone: "noti-tone-green", to: "/tai-khoan/quan-ly-tin" };
  if (t.includes("yeu thich")) return { icon: "favorite", tone: "noti-tone-pink", to: "/tai-khoan/quan-ly-tin" };
  if (t.includes("goi") || t.includes("dich vu") || t.includes("thanh toan") || t.includes("het han"))
    return { icon: "workspace_premium", tone: "noti-tone-orange", to: "/dich-vu" };
  return { icon: "notifications", tone: "noti-tone-gray" };
}

export default function Notifications() {
  useDocumentTitle("Thông báo");
  const toast = useToast();
  const navigate = useNavigate();
  const { unread, refresh } = useNotifications();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<Filter>("all");
  const [busyAll, setBusyAll] = useState(false);
  const { data, loading, error, reload } = useFetch(() => thongBaoApi.danhSach(page, PAGE_SIZE), [page]);
  const [readIds, setReadIds] = useState<Set<number>>(new Set());
  const lastUnread = useRef(unread);

  useEffect(() => {
    if (unread > lastUnread.current) reload();
    lastUnread.current = unread;
  }, [unread, reload]);

  useEffect(() => setReadIds(new Set()), [data]);

  const items = useMemo(
    () => (data?.items ?? []).map((n) => ({ ...n, unread: n.trangThai === "ChuaDoc" && !readIds.has(n.id) })),
    [data, readIds],
  );
  const shown = filter === "unread" ? items.filter((n) => n.unread) : items;
  const unreadOnPage = items.filter((n) => n.unread).length;

  const markRead = async (id: number) => {
    setReadIds((cur) => new Set(cur).add(id));
    try {
      await thongBaoApi.daDoc(id);
      void refresh();
    } catch (e) {
      setReadIds((cur) => {
        const next = new Set(cur);
        next.delete(id);
        return next;
      });
      toast(getErrorMessage(e), "error");
    }
  };

  const markAll = async () => {
    setBusyAll(true);
    setReadIds(new Set(items.map((n) => n.id)));
    try {
      await thongBaoApi.daDocTatCa();
      await refresh();
      toast("Đã đánh dấu tất cả thông báo là đã đọc.", "ok");
      reload();
    } catch (e) {
      setReadIds(new Set());
      toast(getErrorMessage(e), "error");
    } finally {
      setBusyAll(false);
    }
  };

  const open = (n: (typeof items)[number]) => {
    if (n.unread) void markRead(n.id);
    const to = kindOf(n).to;
    if (to) navigate(to);
  };

  return (
    <div className="noti-page">
      <div className="noti-head">
        <div>
          <h1>Thông báo</h1>
          <p>{unread > 0 ? <>Bạn có <strong>{unread}</strong> thông báo chưa đọc</> : "Bạn đã xem hết thông báo"}</p>
        </div>
        <button type="button" className="noti-mark-all" disabled={busyAll || (unread === 0 && unreadOnPage === 0)} onClick={() => void markAll()}>
          <MaterialIcon name="done_all" size={18} />
          {busyAll ? "Đang xử lý…" : "Đánh dấu đã đọc tất cả"}
        </button>
      </div>

      <div className="noti-tabs" role="tablist" aria-label="Lọc thông báo">
        {([["all", "Tất cả"], ["unread", "Chưa đọc"]] as [Filter, string][]).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={filter === key}
            className={filter === key ? "is-active" : ""}
            onClick={() => setFilter(key)}
          >
            {label}
            {key === "unread" && unread > 0 && <span className="noti-tab-badge">{unread > 99 ? "99+" : unread}</span>}
          </button>
        ))}
      </div>

      <div className="noti-panel">
        {loading && !data ? (
          <Spinner />
        ) : error ? (
          <ErrorBox message={error} onRetry={reload} />
        ) : shown.length === 0 ? (
          <div className="noti-empty">
            <span><MaterialIcon name={filter === "unread" ? "mark_email_read" : "notifications_off"} size={34} /></span>
            <strong>{filter === "unread" ? "Không còn thông báo chưa đọc" : "Chưa có thông báo nào"}</strong>
            <p>{filter === "unread"
              ? "Bạn đã xem hết thông báo trên trang này."
              : "Khi tin của bạn được duyệt hoặc có người nhắn, thông báo sẽ hiện ở đây."}</p>
          </div>
        ) : (
          <ul className="noti-list">
            {shown.map((n, i) => {
              const k = kindOf(n);
              const newDay = i === 0 || dayKey(shown[i - 1].ngayTao) !== dayKey(n.ngayTao);
              return (
                <li key={n.id}>
                  {newDay && <div className="noti-day">{formatDayLabel(n.ngayTao)}</div>}
                  <div
                    role="button"
                    tabIndex={0}
                    className={`noti-item ${n.unread ? "is-unread" : ""}`}
                    onClick={() => open(n)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        open(n);
                      }
                    }}
                  >
                    <span className={`noti-icon ${k.tone}`}><MaterialIcon name={k.icon} size={20} filled /></span>
                    <div className="noti-main">
                      <div className="noti-title">
                        <strong>{n.tieuDe}</strong>
                        <time dateTime={n.ngayTao} title={formatDateTime(n.ngayTao)}>{timeAgo(n.ngayTao)}</time>
                      </div>
                      {n.noiDung && <p>{n.noiDung}</p>}
                    </div>
                    {n.unread && (
                      <button
                        type="button"
                        className="noti-read-btn"
                        title="Đánh dấu đã đọc"
                        aria-label="Đánh dấu đã đọc"
                        onClick={(e) => {
                          e.stopPropagation();
                          void markRead(n.id);
                        }}
                      >
                        <span className="noti-dot" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {data && data.totalPages > 1 && <Pagination page={data.page} totalPages={data.totalPages} onChange={setPage} />}
    </div>
  );
}
