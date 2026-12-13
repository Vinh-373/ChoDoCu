import { useRef, useState, type FocusEvent } from "react";
import type { DanhMuc } from "../../types";
import MaterialIcon from "../common/MaterialIcon";

interface Props {
  tree: DanhMuc[];
  value?: number;
  onChange: (id?: number) => void;
}

export default function SearchCategorySelect({ tree, value, onChange }: Props) {
  const selectedRoot = tree.find((root) => root.id === value || root.danhMucCons.some((child) => child.id === value));
  const selectedChild = selectedRoot?.danhMucCons.find((child) => child.id === value);
  const [open, setOpen] = useState(false);
  const [activeRootId, setActiveRootId] = useState<number | null>(selectedRoot?.id ?? tree[0]?.id ?? null);
  const closeTimer = useRef<number | null>(null);
  const activeRoot = tree.find((root) => root.id === activeRootId) ?? null;

  const cancelClose = () => {
    if (closeTimer.current !== null) window.clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };
  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => setOpen(false), 500);
  };

  const closeOnBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) scheduleClose();
  };

  const choose = (id?: number) => {
    cancelClose();
    onChange(id);
    setOpen(false);
  };

  return (
    <div className="search-category-select" onBlur={closeOnBlur} onMouseEnter={() => { cancelClose(); setOpen(true); }} onMouseLeave={scheduleClose}>
      <button
        type="button"
        className="search-category-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        onFocus={() => setOpen(true)}
        onClick={() => {
          setActiveRootId(selectedRoot?.id ?? tree[0]?.id ?? null);
          setOpen(true);
        }}
      >
        <span>{selectedRoot ? selectedChild ? `${selectedRoot.tenDanhMuc} › ${selectedChild.tenDanhMuc}` : `Tất cả danh mục ${selectedRoot.tenDanhMuc}` : "Tất cả danh mục"}</span>
        <MaterialIcon name={open ? "expand_less" : "expand_more"} size={19} />
      </button>

      {open && (
        <div className="search-category-menu" role="group" aria-label="Chọn danh mục">
          <button type="button" className={`search-category-option search-category-all ${value === undefined ? "is-selected" : ""}`} onClick={() => choose(undefined)}>
            Tất cả danh mục
          </button>
          <div className="search-category-roots">
            {tree.map((root) => (
              <button
                type="button"
                key={root.id}
                className={`search-category-root ${activeRootId === root.id ? "is-active" : ""}`}
                aria-current={activeRootId === root.id}
                onMouseEnter={() => setActiveRootId(root.id)}
                onFocus={() => setActiveRootId(root.id)}
                onClick={() => setActiveRootId(root.id)}
              >
                <span>{root.tenDanhMuc}</span><MaterialIcon name="chevron_right" size={17} />
              </button>
            ))}
          </div>
          {activeRoot && (
            <div className="search-category-options" role="group" aria-label={`Danh mục ${activeRoot.tenDanhMuc}`}>
              <button type="button" className="search-category-option is-all" onClick={() => choose(activeRoot.id)}>
                Tất cả danh mục {activeRoot.tenDanhMuc}
              </button>
              {activeRoot.danhMucCons.map((child) => (
                <button type="button" key={child.id} className="search-category-option" onClick={() => choose(child.id)}>
                  {child.tenDanhMuc}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
