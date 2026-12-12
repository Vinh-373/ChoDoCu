import { bannerApi } from "../../api/banner";
import { useFetch } from "../../hooks/useFetch";
import type { Banner } from "../../types";
import BannerCarousel from "./BannerCarousel";

const isSidebar = (b: Banner) => b.viTri?.trim().toLowerCase() === "sidebar";

/** Banner trang chủ: các banner đang kích hoạt trong DB (trừ vị trí Sidebar), tự chuyển ảnh. Không có banner thì ẩn. */
export default function HeroBanner() {
  const { data, loading } = useFetch(() => bannerApi.danhSach(), []);
  const banners = (data ?? []).filter((b) => b.hinhAnh?.trim() && !isSidebar(b));

  if (loading) return <section className="user-event-banner skeleton-block" aria-hidden="true" />;
  if (banners.length === 0) return null;
  return (
    <section className="user-event-banner" aria-label="Banner trang chủ">
      <BannerCarousel banners={banners} />
    </section>
  );
}
