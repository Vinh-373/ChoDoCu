import { Link } from "react-router-dom";
import { useFavorites } from "../../contexts/FavoritesContext";
import { useBoostDuration } from "../../contexts/BoostDurationContext";
import { formatPrice, timeAgo, TRANG_THAI_BAI_DANG } from "../../utils/format";
import { imgSrc, onImgError } from "../../utils/image";
import Icon from "./Icon";
import { isPushedRecently } from "../../utils/boost";
import MaterialIcon from "./MaterialIcon";

interface Props {
  id: number;
  tieuDe: string;
  giaTien: number;
  anh?: string | null;
  noiTrongTin?: string; // ví dụ tên thành phố
  ngay?: string;
  laTinUuTien?: boolean;
  ngayDayTin?: string | null;
  trangThai?: string;
  /** Tên danh mục hiển thị góc dưới ảnh. */
  danhMuc?: string | null;
  /** Số ảnh của tin, hiện ở góc dưới phải ảnh khi > 1. */
  soAnh?: number;
  /** "featured": viền cam nổi bật dùng cho dải tin ưu tiên. */
  variant?: "default" | "featured";
}

/** Thẻ tin đăng. Giá nằm trên "tem giá" có lỗ xỏ dây – chi tiết nhận diện của chợ. */
export default function PostCard({
  id,
  tieuDe,
  giaTien,
  anh,
  noiTrongTin,
  ngay,
  laTinUuTien,
  ngayDayTin,
  trangThai,
  danhMuc,
  soAnh,
  variant = "default",
}: Props) {
  const fav = useFavorites();
  const { hours: boostHours } = useBoostDuration();
  const saved = fav.has(id);
  const pushedRecently = isPushedRecently(ngayDayTin, boostHours);
  const pending = trangThai && trangThai !== "DaDuyet";
  const free = giaTien === 0;

  return (
    <article className={`post-card ${variant === "featured" || laTinUuTien ? "is-featured" : ""}`}>
      <Link to={`/bai-dang/${id}`} className="post-card-media" aria-label={tieuDe}>
        <img src={imgSrc(anh)} alt="" loading="lazy" onError={onImgError} />
        <span className="post-card-shade" aria-hidden="true" />
        {(laTinUuTien || pushedRecently || pending) && (
          <span className="post-card-badges">
            {laTinUuTien && (
              <span className="post-badge post-badge-priority">
                <MaterialIcon name="workspace_premium" size={14} filled /> Ưu tiên
              </span>
            )}
            {pushedRecently && (
              <span className="post-badge post-badge-pushed">
                <MaterialIcon name="rocket_launch" size={13} filled /> Mới đẩy
              </span>
            )}
            {pending && <span className="post-badge post-badge-status">{TRANG_THAI_BAI_DANG[trangThai] ?? trangThai}</span>}
          </span>
        )}
        {danhMuc && <span className="post-card-cat">{danhMuc}</span>}
        {soAnh !== undefined && soAnh > 1 && (
          <span className="post-card-count">
            <MaterialIcon name="photo_library" size={13} /> {soAnh}
          </span>
        )}
      </Link>
      <button
        type="button"
        className={`heart ${saved ? "is-on" : ""}`}
        aria-pressed={saved}
        aria-label={saved ? "Bỏ khỏi yêu thích" : "Lưu vào yêu thích"}
        onClick={() => void fav.toggle(id)}
      >
        <Icon name="heart" size={18} filled={saved} />
      </button>
      <div className="post-card-body">
        <span className={`price-tag ${free ? "is-free" : ""}`}>{free ? "Tặng miễn phí" : formatPrice(giaTien)}</span>
        <h3 className="post-card-title">
          <Link to={`/bai-dang/${id}`}>{tieuDe}</Link>
        </h3>
        {(noiTrongTin || ngay) && (
          <p className="post-card-meta">
            {noiTrongTin && (
              <span className="post-card-place" title={noiTrongTin}>
                <MaterialIcon name="location_on" size={14} />
                <span className="truncate">{noiTrongTin}</span>
              </span>
            )}
            {ngay && (
              <span>
                <MaterialIcon name="schedule" size={14} /> {timeAgo(ngay)}
              </span>
            )}
          </p>
        )}
      </div>
    </article>
  );
}

/** Khung chờ cùng kích thước với PostCard. */
export function PostCardSkeleton() {
  return (
    <div className="post-card is-skeleton" aria-hidden="true">
      <div className="post-card-media skeleton-block" />
      <div className="grid gap-2 p-3.5">
        <span className="skeleton-block h-7 w-24 rounded" />
        <span className="skeleton-block h-4 w-full rounded" />
        <span className="skeleton-block h-4 w-2/3 rounded" />
        <span className="skeleton-block mt-1 h-3 w-1/2 rounded" />
      </div>
    </div>
  );
}
