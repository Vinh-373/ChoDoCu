import { Link } from "react-router-dom";
import type { DanhMuc } from "../../types";
import MaterialIcon from "../common/MaterialIcon";

const strip = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").toLowerCase();

const unsplash = (id: string) => `https://images.unsplash.com/photo-${id}?w=480&q=70&auto=format&fit=crop`;

/** Ảnh nền + icon theo tên danh mục (thứ tự quan trọng: khớp cụ thể trước, chung sau). */
const THEMES: [RegExp, string, string][] = [
  [/am thanh|tai nghe|loa/, "headphones", unsplash("1505740420928-5e560c06d30e")],
  [/laptop|may tinh|vi tinh/, "laptop_mac", unsplash("1496181133206-80ce9b88a853")],
  [/may anh|camera/, "photo_camera", unsplash("1526170375885-4d8ecf77b99f")],
  [/dien thoai|dien tu|phone|may tinh bang/, "smartphone", unsplash("1511707171634-5f897ff02aa9")],
  [/xe|oto|o to/, "two_wheeler", unsplash("1558981403-c5f9899a28bc")],
  [/noi that|ban ghe|giuong|sofa/, "chair", unsplash("1555041469-a586c61ea9bc")],
  [/gia dung|bep|tu lanh/, "kitchen", unsplash("1556911220-bff31c812dba")],
  [/thoi trang|quan ao|vintage|giay|dong ho/, "checkroom", unsplash("1489987707025-afc232f7ea0f")],
  [/sach|van phong/, "menu_book", unsplash("1495446815901-a7297e633e8d")],
  [/thu cung|cho|meo/, "pets", unsplash("1583337130417-3346a1be7dee")],
  [/the thao|giai tri/, "sports_soccer", unsplash("1461896836934-ffe607ba8211")],
];

function themeFor(c: DanhMuc): { icon: string; image: string | null } {
  const hit = THEMES.find(([re]) => re.test(strip(c.tenDanhMuc)));
  // Ảnh do quản trị viên đặt được ưu tiên (bỏ qua ảnh ngẫu nhiên picsum trong dữ liệu mẫu).
  const own = c.anhDanhMuc && !/picsum\.photos/.test(c.anhDanhMuc) ? c.anhDanhMuc : null;
  return { icon: hit?.[1] ?? "category", image: own ?? hit?.[2] ?? null };
}

/** Dải danh mục đang hoạt động: tối đa 6 thẻ trong vùng nhìn, cuộn ngang để xem thêm. */
export default function CategoryGrid({ categories }: { categories: DanhMuc[] }) {
  const activeCategories = categories.filter((category) => category.trangThai === "HoatDong");

  return (
    <div className="cat-tiles-scroll" aria-label="Các danh mục đang hoạt động">
      <ul className="cat-tiles">
      {activeCategories.map((c) => {
        const t = themeFor(c);
        return (
          <li key={c.id}>
            <Link
              to={`/tim-kiem?danhMuc=${c.id}`}
              className="cat-tile"
            >
              {t.image && (
                <img
                  src={t.image}
                  alt=""
                  loading="lazy"
                  onError={(e) => (e.currentTarget.style.display = "none")}
                />
              )}
              <span
                className="cat-tile-shade"
                aria-hidden="true"
              />
              <span className="cat-tile-icon">
                <MaterialIcon
                  name={t.icon}
                  size={20}
                />
              </span>
              <span className="cat-tile-text">
                <strong>{c.tenDanhMuc}</strong>
                <small>
                  {c.danhMucCons.length > 0 ? `${c.danhMucCons.length} danh mục con` : "Xem tin đăng"}
                  <MaterialIcon
                    name="arrow_forward"
                    size={14}
                  />
                </small>
              </span>
            </Link>
          </li>
        );
      })}
      </ul>
    </div>
  );
}
