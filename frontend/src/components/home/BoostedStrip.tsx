import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { Link } from "react-router-dom";
import type { BaiDang } from "../../types";
import { isPushedRecently } from "../../utils/boost";
import { useBoostDuration } from "../../contexts/BoostDurationContext";
import { formatPrice, timeAgo } from "../../utils/format";
import { imgSrc, onImgError } from "../../utils/image";
import MaterialIcon from "../common/MaterialIcon";
import FavoriteButton from "./FavoriteButton";

/** `copy`: thẻ lặp của vòng trượt, vẫn bấm được bằng chuột/cảm ứng nhưng bỏ khỏi thứ tự Tab. */
function BoostedCard({ post, copy }: { post: BaiDang; copy: boolean }) {
  const { hours: boostHours } = useBoostDuration();
  const pushed = isPushedRecently(post.ngayDayTin, boostHours);
  const tabIndex = copy ? -1 : undefined;
  return (
    <article className={`${pushed ? "boost-card-pushed " : ""}group relative mr-space-md flex w-[300px] shrink-0 flex-col overflow-hidden rounded-2xl bg-gradient-to-br from-[#ffb55e] via-primary-container to-[#e5610a] p-[2px] shadow-[0_10px_30px_-12px_rgba(255,122,0,0.7)] transition-transform duration-300 hover:-translate-y-1 sm:w-[340px]`}>
      <div className="flex h-full flex-col overflow-hidden rounded-[14px] bg-surface-container-lowest">
        <Link
          to={`/bai-dang/${post.id}`}
          aria-label={post.tieuDe}
          tabIndex={tabIndex}
          className="relative block aspect-[16/10] overflow-hidden bg-surface-container"
        >
          <img
            src={imgSrc(post.anhBia ?? post.anhs[0])}
            alt=""
            loading="lazy"
            onError={onImgError}
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
          <div
            className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/45 to-transparent"
            aria-hidden="true"
          />
          <span className="absolute left-space-sm top-space-sm inline-flex items-center gap-space-2xs rounded-full bg-gradient-to-r from-[#ff7a00] to-[#ff3d00] px-space-md py-space-2xs font-caption-bold text-caption-bold text-white shadow-md">
            <MaterialIcon
              name={pushed ? "rocket_launch" : "workspace_premium"}
              size={14}
              filled
            />{" "}
            {pushed ? "Đẩy tin" : "Ưu tiên"}
          </span>
          <span className="absolute bottom-space-sm left-space-sm font-caption text-caption text-white/95">
            {post.tenDanhMuc}
          </span>
        </Link>
        <FavoriteButton
          id={post.id}
          tabIndex={tabIndex}
          className="absolute right-space-md top-space-md shadow-sm"
        />
        <div className="flex flex-1 flex-col gap-space-xs p-space-md">
          <span className="font-headline-2 text-headline-2 font-bold text-primary-container">
            {formatPrice(post.giaTien)}
          </span>
          <h3 className="m-0 font-body-1 text-body-1 font-semibold text-on-surface line-clamp-2">
            <Link
              to={`/bai-dang/${post.id}`}
              tabIndex={tabIndex}
              className="text-inherit no-underline hover:text-primary"
            >
              {post.tieuDe}
            </Link>
          </h3>
          <div className="mt-auto flex items-center justify-between gap-space-sm pt-space-xs font-caption text-caption text-on-surface-variant">
            <span className="inline-flex min-w-0 items-center gap-space-2xs">
              <MaterialIcon
                name="location_on"
                size={14}
                className="shrink-0 text-primary-container"
              />
              <span className="truncate">{post.tenThanhPho}</span>
            </span>
            {pushed ? (
              <span className="shrink-0 font-caption-bold text-caption-bold text-primary">
                Đẩy {timeAgo(post.ngayDayTin!).toLowerCase()}
              </span>
            ) : (
              <span className="shrink-0">{timeAgo(post.ngayDang)}</span>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

/** Tốc độ tự trượt (px/giây). */
const SPEED = 45;
/** Sau khi người dùng vuốt/kéo/bấm mũi tên, chờ chừng này (ms) rồi mới tự trượt tiếp. */
const RESUME_MS = 1500;

/**
 * Dải tin được đẩy: luôn tự trượt liên tục, vòng lặp vô hạn (phải → trái), đồng thời người dùng vẫn tự do
 * vuốt (điện thoại), kéo chuột / lăn ngang / bấm mũi tên (máy tính). Đang thao tác thì tạm ngừng tự trượt,
 * thả tay ra một chút sẽ tự chạy tiếp. Danh sách được lặp thành 2 "bộ" giống hệt nhau; khi cuộn qua hết bộ đầu
 * thì lùi lại đúng một bộ nên không thấy chỗ nối. Thẻ sao chép được aria-hidden và không nhận Tab.
 */
export default function BoostedStrip({ posts }: { posts: BaiDang[] }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [paused, setPaused] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [reduced, setReduced] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  /** Số lần lặp danh sách trong một bộ, đủ để một bộ rộng hơn khung nhìn. */
  const [rep, setRep] = useState(1);
  const drag = useRef({ active: false, startX: 0, startLeft: 0, moved: false });
  const pos = useRef(0); // vị trí cuộn dạng số thực (scrollLeft bị làm tròn)
  const holdUntil = useRef(0); // tạm ngừng tự trượt tới thời điểm này
  const hold = (ms = RESUME_MS) => {
    holdUntil.current = performance.now() + ms;
  };

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  const loop = !reduced && posts.length > 0;
  const sets = loop ? 2 : 1;

  /** Bề rộng một thẻ (kể cả khoảng cách). */
  const cardWidth = () => scroller.current?.querySelector<HTMLElement>("[data-boost-card]")?.offsetWidth ?? 320;
  /** Bề rộng một bộ = nửa tổng chiều dài khi lặp. */
  const setWidth = () => (scroller.current ? scroller.current.scrollWidth / sets : 0);

  // Tính số lần lặp để một bộ luôn dài hơn khung nhìn (ít tin vẫn trượt được).
  useEffect(() => {
    const el = scroller.current;
    if (!el || !loop) return setRep(1);
    const measure = () => {
      const need = Math.ceil((el.clientWidth + cardWidth()) / (cardWidth() * posts.length));
      setRep(Math.max(1, need));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [loop, posts.length]);

  /** Giữ vị trí trong khoảng [0, setWidth) để vòng lặp liền mạch theo cả hai chiều. */
  const wrap = () => {
    const el = scroller.current;
    const w = setWidth();
    if (!el || !loop || w <= 0) return;
    if (el.scrollLeft >= w) el.scrollLeft -= w;
    else if (el.scrollLeft <= 0 && drag.current.active) el.scrollLeft += w;
    pos.current = el.scrollLeft;
  };

  // Vòng lặp tự trượt.
  useEffect(() => {
    if (!loop || paused) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(now - last, 100) / 1000;
      last = now;
      const el = scroller.current;
      if (el && !drag.current.active && now >= holdUntil.current && document.visibilityState === "visible") {
        pos.current += SPEED * dt;
        const w = setWidth();
        if (w > 0 && pos.current >= w) pos.current -= w;
        el.scrollLeft = pos.current;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [loop, paused, rep]);

  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    // Người dùng tự cuộn (vuốt / lăn chuột): đồng bộ vị trí rồi tạm ngừng tự trượt.
    if (Math.abs(el.scrollLeft - pos.current) > 2) {
      pos.current = el.scrollLeft;
      hold();
    }
    wrap();
  };

  const scrollByCards = (dir: 1 | -1) => {
    const el = scroller.current;
    if (!el) return;
    if (loop && dir < 0 && el.scrollLeft < cardWidth()) el.scrollLeft += setWidth();
    hold(RESUME_MS + 600);
    el.scrollBy({ left: dir * cardWidth(), behavior: "smooth" });
  };

  // Kéo bằng chuột (cảm ứng đã có vuốt sẵn của trình duyệt).
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse") {
      hold(60_000); // đang chạm: dừng tới khi nhấc tay
      return;
    }
    if (e.button !== 0) return;
    const el = scroller.current;
    if (!el) return;
    drag.current = { active: true, startX: e.clientX, startLeft: el.scrollLeft, moved: false };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const el = scroller.current;
    if (!d.active || !el) return;
    const dx = e.clientX - d.startX;
    if (!d.moved && Math.abs(dx) > 5) {
      d.moved = true;
      setDragging(true);
      el.setPointerCapture(e.pointerId);
    }
    if (d.moved) {
      let left = d.startLeft - dx;
      const w = setWidth();
      if (loop && w > 0) {
        // Kéo vượt mép thì quay vòng, dời mốc bắt đầu theo để không giật.
        if (left >= w) { left -= w; d.startLeft -= w; }
        else if (left < 0) { left += w; d.startLeft += w; }
      }
      el.scrollLeft = left;
      pos.current = left;
    }
  };
  const endPointer = (e: PointerEvent<HTMLDivElement>) => {
    hold();
    const d = drag.current;
    if (!d.active) return;
    d.active = false;
    if (d.moved) {
      scroller.current?.releasePointerCapture?.(e.pointerId);
      setDragging(false);
    }
  };
  // Vừa kéo xong thì không coi là bấm vào thẻ.
  const onClickCapture = (e: MouseEvent<HTMLDivElement>) => {
    if (drag.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      drag.current.moved = false;
    }
  };

  const round =
    "w-9 h-9 rounded-full border-0 cursor-pointer bg-surface-container-lowest shadow-sm hover:bg-primary-fixed flex items-center justify-center text-on-surface transition-colors";

  return (
    <section
      aria-labelledby="boost-title"
      className="rounded-3xl bg-gradient-to-br from-primary-fixed/70 via-surface-container-lowest to-surface-container-lowest p-space-lg sm:p-space-xl"
    >
      <div className="flex flex-wrap items-end justify-between gap-space-sm">
        <div>
          <h2
            id="boost-title"
            className="m-0 flex items-center gap-space-xs font-headline-2 text-headline-2 text-on-surface"
          >
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#ff7a00] to-[#ff3d00] text-white flex items-center justify-center shadow-md">
              <MaterialIcon
                name="rocket_launch"
                size={20}
                filled
              />
            </span>
            Tin nổi bật &amp; Đồ cũ giá tốt
          </h2>
          <p className="m-0 mt-space-2xs font-caption text-caption text-on-surface-variant">
            Tin vừa được đẩy và tin ưu tiên, hiển thị đầu tiên. Vuốt hoặc kéo để xem thêm.
          </p>
        </div>
        <div className="flex items-center gap-space-xs">
          {loop && (
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              aria-pressed={paused}
              aria-label={paused ? "Bật tự trượt" : "Tắt tự trượt"}
              className={round}
            >
              <MaterialIcon
                name={paused ? "play_arrow" : "pause"}
                size={18}
              />
            </button>
          )}
          <button
            type="button"
            onClick={() => scrollByCards(-1)}
            aria-label="Tin trước"
            className={round}
          >
            <MaterialIcon
              name="chevron_left"
              size={20}
            />
          </button>
          <button
            type="button"
            onClick={() => scrollByCards(1)}
            aria-label="Tin tiếp theo"
            className={round}
          >
            <MaterialIcon
              name="chevron_right"
              size={20}
            />
          </button>
        </div>
      </div>

      <div
        ref={scroller}
        className={`boost-scroller mt-space-lg pb-space-md pt-space-xs ${dragging ? "is-dragging" : ""}`}
        onScroll={onScroll}
        onWheel={() => hold()}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
        onTouchEnd={() => hold()}
        onClickCapture={onClickCapture}
        onDragStart={(e) => e.preventDefault()}
      >
        {Array.from({ length: sets }, (_, g) =>
          Array.from({ length: rep }, (_, r) =>
            posts.map((p) => {
              const copy = g > 0 || r > 0;
              return (
                <div
                  key={`${g}-${r}-${p.id}`}
                  data-boost-card
                  className="flex shrink-0"
                  aria-hidden={copy || undefined}
                >
                  <BoostedCard
                    post={p}
                    copy={copy}
                  />
                </div>
              );
            }),
          ),
        )}
      </div>
    </section>
  );
}
