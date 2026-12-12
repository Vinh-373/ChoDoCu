import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { danhMucApi } from "../../api/danhMuc";
import { useFetch } from "../../hooks/useFetch";
import type { DanhMuc } from "../../types";
import MaterialIcon from "../common/MaterialIcon";

const iconFor = (name: string) => {
  const normalized = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  if (/bat dong san|nha dat/.test(normalized)) return "apartment";
  if (/xe|oto|o to|phuong tien/.test(normalized)) return "two_wheeler";
  if (/dien tu|dien thoai|may tinh/.test(normalized)) return "devices";
  if (/viec lam|cong viec/.test(normalized)) return "work";
  if (/dich vu|cham soc/.test(normalized)) return "home_repair_service";
  if (/thu cung|cho|meo/.test(normalized)) return "pets";
  if (/do an|thuc pham|do uong/.test(normalized)) return "restaurant";
  return "category";
};

export default function CategoryMenu() {
  const { data: categories, loading } = useFetch(() => danhMucApi.cay(), []);
  const data = categories ?? [];
  const [activeId, setActiveId] = useState<number | null>(null);
  /** Menu được "ghim" mở khi người dùng bấm (☰ hoặc một danh mục); chỉ đóng khi bấm ra ngoài, bấm ☰ lần nữa hoặc Esc. */
  const [pinned, setPinned] = useState(false);
  /** Vừa chọn xong danh mục: ẩn panel dù chuột còn nằm trên menu, cho tới khi chuột rời đi. */
  const [suppressed, setSuppressed] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const active = useMemo(
    () => data.find((category) => category.id === activeId) ?? data[0],
    [activeId, data],
  );

  const close = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
    closeTimer.current = null;
    setPinned(false);
    setActiveId(null);
    // Bỏ focus để :focus-within không giữ panel mở.
    if (root.current?.contains(document.activeElement)) (document.activeElement as HTMLElement).blur();
  };

  // Bấm ra ngoài menu thì đóng.
  useEffect(() => {
    if (!pinned) return;
    const onDown = (event: MouseEvent | TouchEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) close();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("touchstart", onDown);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("touchstart", onDown);
    };
  }, [pinned]);

  /** Chọn xong một danh mục (chuyển trang) thì đóng menu. */
  const choose = () => {
    close();
    setSuppressed(true);
  };

  const categoryLink = (category: DanhMuc) => `/tim-kiem?danhMuc=${category.id}`;
  const open = pinned || activeId !== null;

  return (
    <div
      ref={root}
      className={`category-menu${suppressed ? " is-suppressed" : ""}`}
      onMouseEnter={() => {
        if (closeTimer.current) clearTimeout(closeTimer.current);
        closeTimer.current = null;
        setActiveId((current) => current ?? data[0]?.id ?? null);
      }}
      onMouseLeave={() => {
        setSuppressed(false);
        if (pinned) return;
        closeTimer.current = setTimeout(() => setActiveId(null), 80);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") close();
      }}
    >
      <button
        type="button"
        className="category-menu-trigger"
        aria-label="Danh mục"
        aria-expanded={open}
        onClick={() => {
          setSuppressed(false);
          if (pinned) close();
          else {
            setPinned(true);
            setActiveId((current) => current ?? data[0]?.id ?? null);
          }
        }}
      >
        <span className={`category-menu-hamburger${open ? " is-open" : ""}`}>
          <i />
          <i />
          <i />
        </span>
      </button>
      <div className={`category-menu-panel${pinned ? " is-pinned" : ""}`}>
        <div className="category-menu-heading">Danh mục</div>
        {loading ? (
          <div className="category-menu-empty">Đang tải danh mục…</div>
        ) : data.length === 0 ? (
          <div className="category-menu-empty">Chưa có danh mục</div>
        ) : (
          <div className={`category-menu-columns${active?.danhMucCons?.length ? " has-children" : ""}`}>
            <div className="category-menu-parents">
              {data.map((category) => {
                const hasChildren = category.danhMucCons?.length > 0;
                return (
                  <Link
                    key={category.id}
                    to={categoryLink(category)}
                    className={`category-menu-parent${active?.id === category.id ? " is-active" : ""}`}
                    onMouseEnter={() => setActiveId(category.id)}
                    onFocus={() => setActiveId(category.id)}
                    onClick={(event) => {
                      // Danh mục cha có danh mục con: bấm để mở cột con, không chuyển trang.
                      if (hasChildren) {
                        event.preventDefault();
                        setPinned(true);
                        setActiveId(category.id);
                      } else choose();
                    }}
                  >
                    <MaterialIcon name={iconFor(category.tenDanhMuc)} size={18} />
                    <span>{category.tenDanhMuc}</span>
                    {hasChildren && <MaterialIcon name="chevron_right" size={17} className="category-menu-chevron" />}
                  </Link>
                );
              })}
            </div>
            {active?.danhMucCons?.length ? (
              <div className="category-menu-children">
                <Link to={categoryLink(active)} className="category-menu-child" onClick={choose}>
                  <span>Tất cả {active.tenDanhMuc}</span>
                  <MaterialIcon name="arrow_outward" size={14} />
                </Link>
                {active.danhMucCons.map((child) => (
                  <Link key={child.id} to={categoryLink(child)} className="category-menu-child" onClick={choose}>
                    <span>{child.tenDanhMuc}</span>
                    <MaterialIcon name="arrow_outward" size={14} />
                  </Link>
                ))}
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
