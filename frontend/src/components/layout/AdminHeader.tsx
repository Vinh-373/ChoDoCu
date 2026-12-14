import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import { useNotifications } from "../../contexts/NotificationContext";
import MaterialIcon from "../common/MaterialIcon";
import UserAvatar from "../common/UserAvatar";
import AdminFunctionSearch from "./AdminFunctionSearch";
import Logo from "./Logo";

/** Header riêng cho Admin/Moderator; giữ các chức năng tìm kiếm, chat, thông báo và menu tài khoản. */
export default function AdminHeader() {
  const { unread } = useNotifications();
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);

  return (
    <header className="admin-topbar">
      <div className="admin-topbar-inner">
        <div className="admin-topbar-brand"><Logo /><span className="admin-topbar-brand-tag">ADMIN PORTAL</span></div>
        <div className="admin-topbar-search"><AdminFunctionSearch /></div>
        <nav className="admin-topbar-actions" aria-label="Tiện ích quản trị">
          <Link to="/tin-nhan" aria-label="Tin nhắn" title="Tin nhắn"><MaterialIcon name="chat" size={19} /></Link>
          <Link to="/thong-bao" aria-label={unread ? `Thông báo, ${unread} chưa đọc` : "Thông báo"} title="Thông báo" className="admin-topbar-notifications">
            <MaterialIcon name="notifications" size={19} />
            {unread > 0 && <span className="admin-notification-badge">{unread > 99 ? "99+" : unread}</span>}
          </Link>
          <div className={`admin-topbar-account admin-account-menu${accountMenuOpen ? " is-hovered" : ""}`} onMouseEnter={() => setAccountMenuOpen(true)} onMouseLeave={() => setAccountMenuOpen(false)}>
            <button type="button" className="admin-account-trigger" aria-label="Tài khoản quản trị" aria-haspopup="menu" aria-expanded={accountMenuOpen}>
              <span className="admin-account-identity"><b>{user?.hoTen ?? "Tài khoản"}</b><small>{user?.role === "Admin" ? "Quản trị viên" : "Nhân viên"}</small></span>
              <span className="admin-account-avatar"><UserAvatar name={user?.hoTen} src={user?.anhNguoiDung} /></span>
            </button>
            <div className="admin-account-popover" role="menu">
              <div className="admin-account-popover-heading"><b>{user?.hoTen ?? "Tài khoản"}</b><small>{user?.role === "Admin" ? "Quản trị viên" : "Nhân viên"}</small></div>
              <Link role="menuitem" to="/quan-tri/ho-so" onClick={() => setAccountMenuOpen(false)}><MaterialIcon name="person" size={18} /> Hồ sơ cá nhân</Link>
              <button role="menuitem" type="button" onClick={() => { logout(); navigate("/"); }}><MaterialIcon name="logout" size={18} /> Đăng xuất</button>
            </div>
          </div>
        </nav>
      </div>
    </header>
  );
}
