import { Link } from "react-router-dom";
import MaterialIcon from "../common/MaterialIcon";

/** Nút "Đăng tin" nổi bật. Chưa đăng nhập thì ProtectedRoute tự chuyển sang trang đăng nhập. */
export default function PostAdButton() {
  return (
    <Link
      to="/dang-bai"
      className="site-post-btn h-11 px-space-lg font-button-text text-button-text no-underline hover:no-underline flex items-center justify-center gap-space-xs shrink-0"
    >
      <MaterialIcon
        name="add_circle"
        size={22}
      />
      <span className="hidden sm:inline font-bold">Đăng tin</span>
    </Link>
  );
}
