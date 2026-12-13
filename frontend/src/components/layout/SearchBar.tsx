import { useEffect, useId, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { diaChiApi } from "../../api/diaChi";
import { timKiemApi } from "../../api/timKiem";
import { useAuth } from "../../contexts/AuthContext";
import { useFetch } from "../../hooks/useFetch";
import { useSearchSuggestions } from "../../hooks/useSearchSuggestions";
import type { TuKhoaPhoBien } from "../../types";
import { foldChars, highlight } from "../../utils/highlight";
import MaterialIcon from "../common/MaterialIcon";

type OptionKind = "search" | "history" | "trend" | "suggest";
interface Option {
  kind: OptionKind;
  value: string;
}

const ICONS: Record<OptionKind, string> = {
  search: "search",
  history: "history",
  trend: "trending_up",
  suggest: "search",
};

/**
 * Ô tìm kiếm trên header: chọn khu vực (thành phố) + từ khoá → /tim-kiem?q=…&thanhPho=…
 * Khi focus hiện bảng gợi ý: lịch sử tìm kiếm, xu hướng, và gợi ý tiêu đề khi đang gõ.
 * Điều khiển được bằng bàn phím (↑ ↓ Enter Esc).
 */
export default function SearchBar() {
  const navigate = useNavigate();
  const { pathname, search, state } = useLocation();
  const { user } = useAuth();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const cities = useFetch(() => diaChiApi.thanhPho(), []);
  const [q, setQ] = useState("");
  const [city, setCity] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [history, setHistory] = useState<string[]>([]);
  const [popular, setPopular] = useState<TuKhoaPhoBien[] | null>(null);
  const suggestions = useSearchSuggestions(open ? q : "");

  // Đang ở trang tìm kiếm thì đồng bộ ô tìm với URL.
  useEffect(() => {
    if (pathname !== "/tim-kiem") {
      setQ("");
      setCity("");
      setOpen(false);
      setActive(-1);
      return;
    }
    const fromHomeQuickSearch = (state as { searchOrigin?: string } | null)?.searchOrigin === "home-quick-search";
    const p = new URLSearchParams(search);
    setQ(fromHomeQuickSearch ? "" : p.get("q") ?? "");
    setCity(fromHomeQuickSearch ? "" : p.get("thanhPho") ?? "");
  }, [pathname, search, state]);

  // Mỗi lần mở bảng gợi ý thì lấy lại lịch sử (vừa tìm xong là thấy ngay).
  useEffect(() => {
    if (!open) return;
    if (!user) {
      setHistory([]);
      return;
    }
    let cancelled = false;
    timKiemApi
      .lichSu(6)
      .then((r) => !cancelled && setHistory(Array.from(new Set(r.map((h) => h.tuKhoa)))))
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [open, user]);

  // Từ khoá phổ biến chỉ cần lấy một lần.
  useEffect(() => {
    if (!open || popular) return;
    timKiemApi
      .phoBien(6)
      .then(setPopular)
      .catch(() => setPopular([]));
  }, [open, popular]);

  const keyword = q.trim();
  const cityName = (cities.data ?? []).find((c) => String(c.id) === city)?.tenThanhPho;

  const options = useMemo<Option[]>(() => {
    if (!keyword) {
      return [
        ...history.map((value) => ({ kind: "history" as const, value })),
        ...(popular ?? [])
          .map((p) => p.tuKhoa)
          .filter((w) => !history.includes(w))
          .map((value) => ({ kind: "trend" as const, value })),
      ];
    }
    const needle = foldChars(keyword).folded;
    const fromHistory = history.filter((h) => foldChars(h).folded.includes(needle)).slice(0, 3);
    const rest = suggestions.filter((s) => !fromHistory.includes(s) && s.toLowerCase() !== keyword.toLowerCase());
    return [
      { kind: "search", value: keyword },
      ...fromHistory.map((value) => ({ kind: "history" as const, value })),
      ...rest.slice(0, 7).map((value) => ({ kind: "suggest" as const, value })),
    ];
  }, [keyword, history, popular, suggestions]);

  useEffect(() => setActive(-1), [options.length, keyword]);

  const go = (keywordValue: string) => {
    const p = new URLSearchParams();
    const k = keywordValue.trim();
    if (k) p.set("q", k);
    if (city) p.set("thanhPho", city);
    const qs = p.toString();
    navigate(qs ? `/tim-kiem?${qs}` : "/tim-kiem");
    setQ(k);
    setOpen(false);
    inputRef.current?.blur();
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    go(active >= 0 && options[active] ? options[active].value : q);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      setOpen(false);
      return;
    }
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    if (!open) {
      setOpen(true);
      return;
    }
    if (options.length === 0) return;
    const step = e.key === "ArrowDown" ? 1 : -1;
    // Vòng qua -1 (đang ở ô nhập) → 0 … n-1 → -1.
    setActive((i) => {
      const next = i + step;
      if (next >= options.length) return -1;
      if (next < -1) return options.length - 1;
      return next;
    });
  };

  const activeIndex = active >= options.length ? -1 : active;

  const removeHistory = async (value?: string) => {
    try {
      await timKiemApi.xoaLichSu(value);
      setHistory((h) => (value ? h.filter((x) => x !== value) : []));
    } catch {
      /* bỏ qua: không ảnh hưởng việc tìm kiếm */
    }
    inputRef.current?.focus();
  };

  const showPanel = open && (options.length > 0 || !keyword);
  const historyOpts = options.filter((o) => o.kind === "history");
  const trendOpts = options.filter((o) => o.kind === "trend");

  const renderOption = (o: Option) => {
    const index = options.indexOf(o);
    const selected = index === activeIndex;
    return (
      <li
        key={`${o.kind}-${o.value}`}
        id={`${listId}-${index}`}
        role="option"
        aria-selected={selected}
        className={`ss-option ss-${o.kind} ${selected ? "is-active" : ""}`}
        onMouseEnter={() => setActive(index)}
        onClick={() => go(o.value)}
      >
        <span className="ss-icon">
          <MaterialIcon
            name={ICONS[o.kind]}
            size={18}
          />
        </span>
        <span className="ss-text">
          {o.kind === "search" ? (
            <>
              Tìm <b>“{o.value}”</b>
              <small> trong {cityName ?? "Toàn quốc"}</small>
            </>
          ) : (
            highlight(o.value, keyword)
          )}
        </span>
        {o.kind === "history" ? (
          <button
            type="button"
            className="ss-remove"
            aria-label={`Xoá “${o.value}” khỏi lịch sử`}
            onClick={(e) => {
              e.stopPropagation();
              void removeHistory(o.value);
            }}
          >
            <MaterialIcon
              name="close"
              size={16}
            />
          </button>
        ) : (
          <MaterialIcon
            name="north_west"
            size={16}
            className="ss-fill"
          />
        )}
      </li>
    );
  };

  return (
    <form
      role="search"
      onSubmit={submit}
      className="site-search relative flex items-center w-full h-12 px-space-2xs"
    >
      <label className="relative flex items-center shrink-0 pl-space-md">
        <MaterialIcon
          name="location_on"
          size={18}
          className="text-primary-container pointer-events-none"
        />
        <select
          aria-label="Khu vực"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="appearance-none bg-transparent border-0 pl-space-2xs pr-5 py-space-xs max-w-[9.5rem] truncate cursor-pointer font-caption-bold text-caption-bold text-on-surface focus:outline-none focus:shadow-none"
        >
          <option value="">Toàn quốc</option>
          {(cities.data ?? []).map((c) => (
            <option
              key={c.id}
              value={c.id}
            >
              {c.tenThanhPho}
            </option>
          ))}
        </select>
        <MaterialIcon
          name="arrow_drop_down"
          size={16}
          className="absolute right-0 text-on-surface-variant pointer-events-none"
        />
      </label>
      <div className="h-6 w-px bg-surface-variant mx-space-2xs shrink-0" />
      <input
        ref={inputRef}
        type="text"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        role="combobox"
        aria-expanded={showPanel}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined}
        autoComplete="off"
        enterKeyHint="search"
        aria-label="Từ khoá tìm kiếm"
        placeholder="Tìm kiếm đồ cũ, xe máy, điện thoại, nội thất..."
        className="flex-1 min-w-0 bg-transparent border-0 px-space-sm font-body-2 text-body-2 text-on-surface placeholder:text-on-surface-variant focus:outline-none focus:shadow-none"
      />
      {q && (
        <button
          type="button"
          className="ss-clear"
          aria-label="Xoá từ khoá"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            setQ("");
            setOpen(true);
            inputRef.current?.focus();
          }}
        >
          <MaterialIcon
            name="close"
            size={18}
          />
        </button>
      )}
      <button
        type="submit"
        className="site-search-btn h-10 px-space-lg font-button-text text-button-text border-0 cursor-pointer flex items-center justify-center gap-space-2xs"
      >
        <MaterialIcon
          name="search"
          size={20}
        />
        <span className="hidden lg:inline">Tìm</span>
      </button>

      {showPanel && (
        <div
          className="ss-panel"
          // Giữ focus ở ô nhập khi bấm vào bảng gợi ý.
          onMouseDown={(e) => e.preventDefault()}
        >
          {keyword ? (
            <ul
              id={listId}
              role="listbox"
              aria-label="Gợi ý tìm kiếm"
              className="ss-list"
            >
              {options.map(renderOption)}
            </ul>
          ) : (
            <div
              id={listId}
              role="listbox"
              aria-label="Gợi ý tìm kiếm"
            >
              {historyOpts.length > 0 && (
                <section className="ss-group">
                  <div className="ss-group-head">
                    <span>Tìm kiếm gần đây</span>
                    <button
                      type="button"
                      onClick={() => void removeHistory()}
                    >
                      Xoá tất cả
                    </button>
                  </div>
                  <ul className="ss-list">{historyOpts.map(renderOption)}</ul>
                </section>
              )}
              {trendOpts.length > 0 && (
                <section className="ss-group">
                  <div className="ss-group-head">
                    <span>Xu hướng tìm kiếm</span>
                  </div>
                  <ul className="ss-list ss-trends">{trendOpts.map(renderOption)}</ul>
                </section>
              )}
              {historyOpts.length === 0 && trendOpts.length === 0 && (
                <p className="ss-empty">
                  <MaterialIcon
                    name="lightbulb"
                    size={18}
                  />
                  Gõ tên món đồ bạn cần — không dấu cũng được, ví dụ “dien thoai”.
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </form>
  );
}
