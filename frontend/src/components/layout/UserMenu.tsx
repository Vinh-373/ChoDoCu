import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import MaterialIcon from "../common/MaterialIcon";
import UserAvatar from "../common/UserAvatar";

const itemClass =
  "flex w-full items-center gap-space-sm px-space-md py-space-sm rounded-lg text-left bg-transparent border-0 cursor-pointer no-underline hover:no-underline font-body-2 text-body-2 text-on-surface hover:bg-surface-container-low";

/** Avatar góc phải: chưa đăng nhập → link tới trang đăng nhập; đã đăng nhập → menu tài khoản. */
export default function UserMenu() {
  const { user, logout, isStaff } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  if (!user) {
    return (
      <Link
        to="/dang-nhap"
        aria-label="Đăng nhập"
        title="Đăng nhập / Đăng ký"
        className="header-auth-link w-10 h-10 rounded-full bg-primary flex items-center justify-center shrink-0 text-on-primary hover:bg-on-primary-fixed-variant transition-colors"
      >
        <MaterialIcon
          name="person"
          size={20}
        />
      </Link>
    );
  }

  return (
    <div className="user-menu relative shrink-0">
      <summary
        aria-label="Tài khoản"
        className="user-menu-trigger relative list-none w-10 h-10 rounded-full bg-primary text-on-primary flex items-center justify-center font-button-text text-button-text"
        tabIndex={0}
        role="button"
      >
        <UserAvatar name={user.hoTen} src={user.anhNguoiDung} />
      </summary>
      <div className="user-menu-dropdown absolute right-0 top-full w-64 p-space-sm bg-surface-container-lowest rounded-xl shadow-[0_8px_30px_rgba(0,0,0,0.12)] z-50" aria-label="Danh mục tài khoản">
        <div className="px-space-md pt-space-xs pb-space-sm mb-space-xs border-b border-surface-variant">
          <strong className="block font-button-text text-button-text text-on-surface truncate">
            {user.hoTen}
          </strong>
          <span className="font-caption text-caption text-on-surface-variant">
            Vai trò: {user.role}
          </span>
        </div>
        {isStaff && (
          <Link
            to="/quan-tri"
            className={itemClass}
          >
            <MaterialIcon
              name="admin_panel_settings"
              size={20}
            />{" "}
            Trang quản trị
          </Link>
        )}
        <Link
          to="tai-khoan/ho-so"
          className={itemClass}
        >
          <MaterialIcon
            name="person"
            size={20}
          />{" "}
          Hồ sơ của tôi
        </Link>
        <Link
          to="tai-khoan/quan-ly-tin"
          className={itemClass}
        >
          <MaterialIcon
            name="list"
            size={20}
          />{" "}
          Quản lý tin đăng
        </Link>
        <Link
          to="tai-khoan/yeu-thich"
          className={itemClass}
        >
          <MaterialIcon
            name="favorite"
            size={20}
          />{" "}
          Tin đã lưu
        </Link>
        <Link
          to="tai-khoan/doi-mat-khau"
          className={itemClass}
        >
          <MaterialIcon
            name="key"
            size={20}
          />{" "}
          Đổi mật khẩu
        </Link>
        {/* Các lối tắt bị ẩn khỏi thanh nav ở màn hình nhỏ thì nằm trong menu này. */}
        <Link
          to="/tin-nhan"
          className={`${itemClass} sm:hidden`}
        >
          <MaterialIcon
            name="chat"
            size={20}
          />{" "}
          Tin nhắn
        </Link>
        <Link
          to="/dich-vu"
          className={`${itemClass} lg:hidden`}
        >
          <MaterialIcon
            name="rocket_launch"
            size={20}
          />{" "}
          Dịch vụ đẩy tin
        </Link>
        <button
          type="button"
          className={itemClass}
          onClick={() => {
            logout();
            navigate("/");
          }}
        >
          <MaterialIcon
            name="logout"
            size={20}
          />{" "}
          Đăng xuất
        </button>
      </div>
    </div>
  );
}
