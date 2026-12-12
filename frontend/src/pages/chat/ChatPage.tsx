import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link, useParams } from "react-router-dom";
import { tinNhanApi } from "../../api/tinNhan";
import Icon from "../../components/common/Icon";
import { Empty, ErrorBox, Spinner } from "../../components/common/State";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { useFetch } from "../../hooks/useFetch";
import type { TinNhan } from "../../types";
import { getErrorMessage } from "../../utils/error";
import { dayKey, formatChatTime, formatDateTime, formatDayLabel, formatTime } from "../../utils/format";

const PAGE_SIZE = 30;
const POLL_MS = 5000;
const GROUP_GAP_MS = 5 * 60_000;
const AVATAR_COLORS = ["#ff7a00", "#2f80ed", "#27ae60", "#9b51e0", "#eb5757", "#f2994a", "#219653", "#56ccf2"];

function Avatar({ name, src, size = 44 }: { name: string; src?: string | null; size?: number }) {
  const [broken, setBroken] = useState(false);
  const words = name.trim().split(/\s+/).filter(Boolean);
  const initial = (words[words.length - 1]?.[0] ?? "?").toUpperCase();
  const color = AVATAR_COLORS[[...name].reduce((h, c) => h + c.charCodeAt(0), 0) % AVATAR_COLORS.length];

  return (
    <span className="chat-avatar" style={{ width: size, height: size, background: src && !broken ? undefined : color, fontSize: size * 0.42 }} aria-hidden="true">
      {src && !broken ? <img src={src} alt="" loading="lazy" onError={() => setBroken(true)} /> : initial}
    </span>
  );
}

function Thread({
  idHoiThoai,
  idNguoiKia,
  tenNguoiKia,
  anhNguoiKia,
  onActivity,
}: {
  idHoiThoai: number;
  idNguoiKia: number;
  tenNguoiKia: string;
  anhNguoiKia: string | null;
  onActivity: () => void;
}) {
  const { user } = useAuth();
  const toast = useToast();
  const [latest, setLatest] = useState<TinNhan[]>([]);
  const [older, setOlder] = useState<TinNhan[]>([]);
  const [nextPage, setNextPage] = useState(2);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [outbox, setOutbox] = useState<{ key: number; noiDung: string; failed: boolean }[]>([]);
  const outboxKey = useRef(0);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const lastIdRef = useRef(0);
  const onActivityRef = useRef(onActivity);
  onActivityRef.current = onActivity;

  const loadLatest = useCallback(async () => {
    try {
      const res = await tinNhanApi.tinNhan(idHoiThoai, 1, PAGE_SIZE);
      setLatest(res.items);
      setTotalPages(res.totalPages);
      setError(null);
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setLoading(false);
    }
  }, [idHoiThoai]);

  useEffect(() => {
    setLatest([]);
    setOlder([]);
    setNextPage(2);
    setLoading(true);
    lastIdRef.current = 0;
    void loadLatest().then(() => onActivityRef.current());
    inputRef.current?.focus();
  }, [idHoiThoai, loadLatest]);

  useEffect(() => {
    const timer = window.setInterval(() => void loadLatest(), POLL_MS);
    return () => window.clearInterval(timer);
  }, [loadLatest]);

  useEffect(() => {
    const last = Math.max(0, ...latest.map((m) => m.id));
    if (last !== lastIdRef.current) {
      lastIdRef.current = last;
      bottomRef.current?.scrollIntoView({ block: "end" });
    }
  }, [latest]);

  useEffect(() => {
    if (outbox.length) bottomRef.current?.scrollIntoView({ block: "end" });
  }, [outbox.length]);

  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
    el.style.overflowY = el.scrollHeight > 128 ? "auto" : "hidden";
  }, [text]);

  const loadOlder = async () => {
    setLoadingOlder(true);
    try {
      const res = await tinNhanApi.tinNhan(idHoiThoai, nextPage, PAGE_SIZE);
      setOlder((cur) => [...res.items, ...cur]);
      setNextPage((p) => p + 1);
      setTotalPages(res.totalPages);
    } catch (e) {
      toast(getErrorMessage(e), "error");
    } finally {
      setLoadingOlder(false);
    }
  };

  const upsert = useCallback((message: TinNhan) => {
    setLatest((cur) => cur.some((x) => x.id === message.id)
      ? cur.map((x) => (x.id === message.id ? message : x))
      : [...cur, message]);
  }, []);

  const deliver = async (key: number, content: string) => {
    try {
      const saved = await tinNhanApi.gui(idNguoiKia, content);
      upsert(saved);
      setOutbox((cur) => cur.filter((x) => x.key !== key));
      onActivityRef.current();
    } catch (e) {
      setOutbox((cur) => cur.map((x) => (x.key === key ? { ...x, failed: true } : x)));
      toast(getErrorMessage(e, "Chưa gửi được tin nhắn."), "error");
    }
  };

  const send = (e?: FormEvent) => {
    e?.preventDefault();
    const content = text.trim();
    if (!content) return;
    const key = ++outboxKey.current;
    setOutbox((cur) => [...cur, { key, noiDung: content, failed: false }]);
    setText("");
    inputRef.current?.focus();
    void deliver(key, content);
  };

  const retry = (key: number) => {
    const item = outbox.find((x) => x.key === key);
    if (!item) return;
    setOutbox((cur) => cur.map((x) => (x.key === key ? { ...x, failed: false } : x)));
    void deliver(key, item.noiDung);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  };

  const merged = useMemo(
    () => Array.from(new Map([...older, ...latest].map((m) => [m.id, m])).values()).sort((a, b) => a.id - b.id),
    [older, latest],
  );
  const myId = user?.idNguoiDung;
  const lastMine = [...merged].reverse().find((m) => m.idNguoiGui === myId);

  return (
    <section className="chat-thread" aria-label={`Trò chuyện với ${tenNguoiKia}`}>
      <header className="chat-head">
        <Link to="/tin-nhan" className="icon-btn chat-back" aria-label="Quay lại danh sách">
          <Icon name="left" size={18} />
        </Link>
        <Avatar name={tenNguoiKia} src={anhNguoiKia} size={40} />
        <div className="chat-head-text">
          <strong>{tenNguoiKia}</strong>
          <span>Trò chuyện trên Chợ Đồ Cũ</span>
        </div>
      </header>
      <div className="chat-body" role="log" aria-live="polite">
        {loading ? (
          <Spinner />
        ) : error && merged.length === 0 ? (
          <ErrorBox message={error} onRetry={() => void loadLatest()} />
        ) : merged.length === 0 && outbox.length === 0 ? (
          <div className="chat-thread-empty">
            <Avatar name={tenNguoiKia} src={anhNguoiKia} size={64} />
            <strong>{tenNguoiKia}</strong>
            <p>Hãy gửi lời chào để bắt đầu cuộc trò chuyện.</p>
          </div>
        ) : (
          <>
            {nextPage <= totalPages && (
              <button type="button" className="btn btn-ghost btn-sm chat-older" onClick={() => void loadOlder()} disabled={loadingOlder}>
                {loadingOlder ? "Đang tải…" : "Xem tin cũ hơn"}
              </button>
            )}
            {merged.map((m, i) => {
              const prev = merged[i - 1];
              const next = merged[i + 1];
              const mine = m.idNguoiGui === myId;
              const newDay = !prev || dayKey(prev.ngayTao) !== dayKey(m.ngayTao);
              const time = new Date(m.ngayTao).getTime();
              const joinPrev = !newDay && prev?.idNguoiGui === m.idNguoiGui && time - new Date(prev.ngayTao).getTime() < GROUP_GAP_MS;
              const joinNext = next !== undefined && next.idNguoiGui === m.idNguoiGui
                && dayKey(next.ngayTao) === dayKey(m.ngayTao)
                && new Date(next.ngayTao).getTime() - time < GROUP_GAP_MS;
              return (
                <div key={m.id} className="chat-row-wrap">
                  {newDay && <div className="chat-day" role="separator"><span>{formatDayLabel(m.ngayTao)}</span></div>}
                  <div className={`chat-row ${mine ? "mine" : ""} ${joinPrev ? "is-joined" : ""}`}>
                    {!mine && (joinNext
                      ? <span className="chat-avatar-spacer" />
                      : <Avatar name={tenNguoiKia} src={anhNguoiKia} size={28} />)}
                    <div className={`bubble ${mine ? "mine" : ""}`}>
                      <p>{m.noiDung}</p>
                      {!joinNext && <time dateTime={m.ngayTao} title={formatDateTime(m.ngayTao)}>{formatTime(m.ngayTao)}</time>}
                    </div>
                  </div>
                  {lastMine?.id === m.id && outbox.length === 0 && (
                    <div className="chat-status">{m.daXem ? "Đã xem" : "Đã gửi"}</div>
                  )}
                </div>
              );
            })}
            {outbox.map((o, i) => (
              <div key={`out-${o.key}`} className="chat-row-wrap">
                <div className={`chat-row mine ${i > 0 || lastMine?.id === merged[merged.length - 1]?.id ? "is-joined" : ""}`}>
                  <div className={`bubble mine ${o.failed ? "is-failed" : "is-pending"}`}><p>{o.noiDung}</p></div>
                </div>
                {o.failed ? (
                  <div className="chat-status">Gửi thất bại · <button type="button" className="chat-retry" onClick={() => retry(o.key)}>Thử lại</button></div>
                ) : i === outbox.length - 1 && <div className="chat-status">Đang gửi…</div>}
              </div>
            ))}
            <div ref={bottomRef} />
          </>
        )}
      </div>
      <form className="chat-form" onSubmit={send}>
        <textarea
          ref={inputRef}
          rows={1}
          value={text}
          maxLength={2000}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder={`Nhắn tin cho ${tenNguoiKia}…`}
          aria-label={`Tin nhắn gửi ${tenNguoiKia}`}
        />
        <button className="btn" disabled={!text.trim()} aria-label="Gửi tin nhắn">
          <Icon name="send" size={16} />
          <span className="hide-sm">Gửi</span>
        </button>
      </form>
    </section>
  );
}

export default function ChatPage() {
  const { idHoiThoai } = useParams();
  const activeId = idHoiThoai ? Number(idHoiThoai) : undefined;
  const { data, loading, error, reload } = useFetch(() => tinNhanApi.hoiThoai(), [activeId]);
  const [query, setQuery] = useState("");
  const list = data ?? [];
  const active = list.find((h) => h.id === activeId);
  const activeName = active?.tenNguoiDungKia;

  useDocumentTitle(activeName ? `Tin nhắn với ${activeName}` : "Tin nhắn");

  useEffect(() => {
    const timer = window.setInterval(reload, 15000);
    return () => window.clearInterval(timer);
  }, [reload]);

  const q = query.trim().toLocaleLowerCase("vi");
  const shown = q ? list.filter((h) => h.tenNguoiDungKia.toLocaleLowerCase("vi").includes(q)) : list;

  return (
    <>
      <div className="page-head"><h1>Tin nhắn</h1></div>
      <div className={`chat ${activeId ? "has-thread" : ""}`}>
        <nav className="chat-list" aria-label="Danh sách cuộc trò chuyện">
          {list.length > 0 && (
            <div className="chat-search">
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Tìm theo tên…" aria-label="Tìm cuộc trò chuyện theo tên" />
            </div>
          )}
          {loading && !data ? (
            <Spinner />
          ) : error && !data ? (
            <ErrorBox message={error} onRetry={reload} />
          ) : list.length === 0 ? (
            <Empty title="Chưa có cuộc trò chuyện">Mở một tin đăng và bấm “Nhắn cho người bán” để bắt đầu.</Empty>
          ) : shown.length === 0 ? (
            <p className="chat-list-empty">Không có ai tên “{query.trim()}”.</p>
          ) : shown.map((h) => (
            <Link
              key={h.id}
              to={`/tin-nhan/${h.id}`}
              className={`chat-item ${h.id === activeId ? "is-active" : ""}`}
              aria-current={h.id === activeId ? "page" : undefined}
            >
              <Avatar name={h.tenNguoiDungKia} src={h.anhNguoiDungKia} />
              <div className="chat-item-main">
                <div className="chat-item-top">
                  <strong>{h.tenNguoiDungKia}</strong>
                  {h.tinNhanCuoi && <time dateTime={h.tinNhanCuoi} title={formatDateTime(h.tinNhanCuoi)}>{formatChatTime(h.tinNhanCuoi)}</time>}
                </div>
                <p>{h.tinNhanCuoi ? "Có tin nhắn" : "Chưa có tin nhắn"}</p>
              </div>
            </Link>
          ))}
        </nav>
        {activeId && active ? (
          <Thread
            key={active.id}
            idHoiThoai={active.id}
            idNguoiKia={active.idNguoiDungKia}
            tenNguoiKia={active.tenNguoiDungKia}
            anhNguoiKia={active.anhNguoiDungKia}
            onActivity={reload}
          />
        ) : activeId && loading && !data ? (
          <div className="chat-empty"><Spinner /></div>
        ) : activeId ? (
          <div className="chat-empty">
            <div><p>Không tìm thấy cuộc trò chuyện này.</p><Link to="/tin-nhan" className="btn btn-ghost btn-sm">Về danh sách tin nhắn</Link></div>
          </div>
        ) : (
          <div className="chat-empty">
            <div><Icon name="send" size={32} /><p>Chọn một cuộc trò chuyện để xem tin nhắn.</p></div>
          </div>
        )}
      </div>
    </>
  );
}
