import { Link } from "react-router-dom";
import { useFavorites } from "../../contexts/FavoritesContext";
import type { BaiDang } from "../../types";
import { formatPrice, timeAgo } from "../../utils/format";
import { highlight } from "../../utils/highlight";
import { imgSrc, onImgError } from "../../utils/image";
import MaterialIcon from "./MaterialIcon";

export type ResultView = "grid" | "list";

interface Props {
  post: BaiDang;
  keyword?: string;
  view?: ResultView;
}

const compact = new Intl.NumberFormat("vi-VN", { notation: "compact", maximumFractionDigits: 1 });

export default function SearchResultCard({ post, keyword = "", view = "grid" }: Props) {
  const fav = useFavorites();
  const saved = fav.has(post.id);
  const href = `/bai-dang/${post.id}`;
  const free = post.giaTien === 0;
  const photos = post.anhs?.length ?? 0;
  const place = [post.khuVuc, post.diaChiChiTiet, post.tenThanhPho].filter(Boolean).join(", ");

  return (
    <article className={`rc rc-${view} ${post.laTinUuTien ? "is-boosted" : ""}`}>
      <Link to={href} className="rc-media" tabIndex={-1} aria-hidden="true">
        <img src={imgSrc(post.anhBia ?? post.anhs?.[0])} alt="" loading="lazy" onError={onImgError} />
        <span className="rc-badges">
          {post.laTinUuTien && (
            <span className="rc-badge rc-badge-boost">
              <MaterialIcon name="local_fire_department" size={13} filled />
              Tin ưu tiên
            </span>
          )}
          {free && (
            <span className="rc-badge rc-badge-free">
              <MaterialIcon name="volunteer_activism" size={13} />
              Tặng lại
            </span>
          )}
        </span>
        {photos > 1 && (
          <span className="rc-photos">
            <MaterialIcon name="photo_library" size={13} />
            {photos}
          </span>
        )}
      </Link>

      <button
        type="button"
        className={`rc-fav ${saved ? "is-on" : ""}`}
        aria-pressed={saved}
        aria-label={saved ? "Bỏ khỏi yêu thích" : "Lưu vào yêu thích"}
        onClick={() => void fav.toggle(post.id)}
      >
        <MaterialIcon name="favorite" size={18} filled={saved} />
      </button>

      <div className="rc-body">
        {post.tenDanhMuc && <span className="rc-cat">{post.tenDanhMuc}</span>}
        <h3 className="rc-title">
          <Link to={href} title={post.tieuDe}>{highlight(post.tieuDe, keyword)}</Link>
        </h3>

        <div className="rc-price-row">
          <span className={`rc-price ${free ? "is-free" : ""}`}>{free ? "Miễn phí" : formatPrice(post.giaTien)}</span>
          {post.coThuongLuong && !free && <span className="rc-nego">Thương lượng</span>}
        </div>

        {view === "list" && post.noiDung && <p className="rc-desc">{post.noiDung}</p>}

        <div className="rc-meta">
          {place && (
            <span className="rc-place" title={place}>
              <MaterialIcon name="location_on" size={14} />
              {place}
            </span>
          )}
          <span className="rc-time">
            <MaterialIcon name="schedule" size={14} />
            {timeAgo(post.ngayDang)}
          </span>
        </div>

        <div className="rc-foot">
          <span className="rc-seller" title={post.tenNguoiDang}>
            <span className="rc-avatar" aria-hidden="true">{(post.tenNguoiDang || "?").trim().charAt(0).toUpperCase()}</span>
            {post.tenNguoiDang}
          </span>
          {post.luotXem !== undefined && post.luotXem > 0 && (
            <span className="rc-views" title={`${post.luotXem.toLocaleString("vi-VN")} lượt xem`}>
              <MaterialIcon name="visibility" size={14} />
              {compact.format(post.luotXem)}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
