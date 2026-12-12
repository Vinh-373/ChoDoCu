import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Breadcrumbs from "./Breadcrumbs";
import CategoryMenu from "./CategoryMenu";
import HeaderNav from "./HeaderNav";
import Logo from "./Logo";
import PostAdButton from "./PostAdButton";
import SearchBar from "./SearchBar";
import UserMenu from "./UserMenu";
import MaterialIcon from "../common/MaterialIcon";

/** Header dính đầu trang: dải khuyến mãi · logo · tìm kiếm · lối tắt · đăng tin · tài khoản, kèm breadcrumb. */
export default function Header() {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      <div className="site-topbar">
        <div className="max-w-7xl mx-auto px-margin-desktop site-topbar-inner">
          <span>
            <MaterialIcon
              name="redeem"
              size={16}
            />
            Tài khoản mới được tặng <b>3 lượt đăng tin</b> &amp; <b>3 lượt đẩy tin</b> miễn phí
          </span>
          <nav aria-label="Liên kết nhanh">
            <Link to="/dich-vu">
              <MaterialIcon
                name="rocket_launch"
                size={15}
              />
              Dịch vụ đẩy tin
            </Link>
            <Link to="/dang-bai">
              <MaterialIcon
                name="sell"
                size={15}
              />
              Bán hàng cùng Chợ Đồ Cũ
            </Link>
          </nav>
        </div>
      </div>
      <header className={`site-header sticky top-0 z-50 w-full ${scrolled ? "is-scrolled" : ""}`}>
        <div className="max-w-7xl mx-auto px-margin-desktop min-h-[76px] py-space-sm flex flex-wrap items-center justify-between gap-x-gutter-desktop gap-y-space-sm">
          <div className="flex items-center gap-space-sm shrink-0">
            <CategoryMenu />
            <Logo />
          </div>
          {/* Dưới md ô tìm kiếm xuống hàng riêng, đủ rộng để gõ. */}
          <div className="order-last w-full md:order-none md:w-auto md:flex-1 md:max-w-2xl md:px-space-md">
            <SearchBar />
          </div>
          <div className="flex items-center gap-space-sm shrink-0">
            <HeaderNav />
            <PostAdButton />
            <UserMenu />
          </div>
        </div>
        <Breadcrumbs />
      </header>
    </>
  );
}
