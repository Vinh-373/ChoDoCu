import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import type { Banner } from "../../types";
import { imgSrc, onImgError } from "../../utils/image";
import MaterialIcon from "../common/MaterialIcon";

const AUTO_MS = 5000;
const SWIPE_PX = 40;

/**
 * Carousel banner trang chủ: chuyển cảnh mờ dần, tự chạy (dừng khi rê chuột/focus/tab ẩn),
 * hỗ trợ nút trái/phải, chấm điều hướng, phím mũi tên và vuốt trên điện thoại.
 */
export default function BannerCarousel({ banners }: { banners: Banner[] }) {
  const [index, setIndex] = useState(0);
  const [hold, setHold] = useState(false);
  const startX = useRef<number | null>(null);
  const count = banners.length;
  const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const go = useCallback((dir: number) => setIndex((i) => (i + dir + count) % count), [count]);

  useEffect(() => {
    if (index >= count) setIndex(0);
  }, [count, index]);

  useEffect(() => {
    if (count < 2 || hold || reduced) return;
    const t = window.setInterval(() => {
      if (!document.hidden) go(1);
    }, AUTO_MS);
    return () => window.clearInterval(t);
  }, [count, hold, reduced, go, index]);

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft") go(-1);
    else if (e.key === "ArrowRight") go(1);
  };
  const onDown = (e: PointerEvent) => {
    startX.current = e.clientX;
  };
  const onUp = (e: PointerEvent) => {
    if (startX.current === null) return;
    const dx = e.clientX - startX.current;
    startX.current = null;
    if (Math.abs(dx) > SWIPE_PX) go(dx < 0 ? 1 : -1);
  };

  const arrow =
    "absolute top-1/2 z-10 -translate-y-1/2 w-10 h-10 rounded-full border-0 cursor-pointer bg-white/85 text-on-surface shadow-md backdrop-blur flex items-center justify-center opacity-0 transition-opacity hover:bg-white group-hover:opacity-100 focus-visible:opacity-100 max-sm:hidden";

  return (
    <div
      className="group relative h-full w-full overflow-hidden touch-pan-y select-none"
      role="region"
      aria-roledescription="carousel"
      aria-label="Banner quảng cáo"
      tabIndex={0}
      onKeyDown={onKey}
      onMouseEnter={() => setHold(true)}
      onMouseLeave={() => setHold(false)}
      onFocus={() => setHold(true)}
      onBlur={() => setHold(false)}
      onPointerDown={onDown}
      onPointerUp={onUp}
      onPointerCancel={() => (startX.current = null)}
    >
      {banners.map((b, i) => (
        <img
          key={b.id}
          src={imgSrc(b.hinhAnh)}
          alt={`Banner ${i + 1} / ${count}`}
          aria-hidden={i !== index}
          loading={i === 0 ? "eager" : "lazy"}
          draggable={false}
          onError={onImgError}
          className={`absolute inset-0 h-full w-full object-contain transition-opacity duration-700 ease-out ${i === index ? "opacity-100" : "opacity-0"}`}
        />
      ))}

      {count > 1 && (
        <>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/35 to-transparent" aria-hidden="true" />
          <button type="button" onClick={() => go(-1)} aria-label="Banner trước" className={`${arrow} left-3`}>
            <MaterialIcon name="chevron_left" size={24} />
          </button>
          <button type="button" onClick={() => go(1)} aria-label="Banner sau" className={`${arrow} right-3`}>
            <MaterialIcon name="chevron_right" size={24} />
          </button>
          <div className="absolute inset-x-0 bottom-3 z-10 flex items-center justify-center gap-1.5">
            {banners.map((b, i) => (
              <button
                key={b.id}
                type="button"
                aria-label={`Xem banner ${i + 1}`}
                aria-current={i === index}
                onClick={() => setIndex(i)}
                className={`h-2 rounded-full border-0 cursor-pointer p-0 transition-all duration-300 ${i === index ? "w-6 bg-white" : "w-2 bg-white/55 hover:bg-white/80"}`}
              />
            ))}
          </div>
          <span className="absolute right-3 top-3 z-10 rounded-full bg-black/40 px-2.5 py-0.5 font-caption text-caption text-white backdrop-blur" aria-hidden="true">
            {index + 1}/{count}
          </span>
        </>
      )}
    </div>
  );
}
