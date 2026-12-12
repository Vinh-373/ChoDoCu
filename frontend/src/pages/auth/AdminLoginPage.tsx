import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { AuthField } from "../../components/auth/AuthField";
import FormAlert from "../../components/auth/FormAlert";
import MaterialIcon from "../../components/common/MaterialIcon";
import { LogoMark } from "../../components/layout/Logo";
import { useAuth } from "../../contexts/AuthContext";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { getErrorMessage } from "../../utils/error";
import { getAdminDestination } from "../../utils/adminDestination";

export default function AdminLoginPage() {
  useDocumentTitle("Đăng nhập quản trị");
  const { user, loginAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? "/quan-tri";
  const [email, setEmail] = useState("");
  const [matKhau, setMatKhau] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={user.role !== "User" ? getAdminDestination(user) : "/"} replace />;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await loginAdmin({ email: email.trim(), matKhau });
      const signedIn = JSON.parse(localStorage.getItem("chodocu.user") ?? "null");
      navigate(from === "/quan-tri" ? getAdminDestination(signedIn) : from, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Đăng nhập quản trị không thành công."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="staff-login-page">
      <div className="staff-login-orbit staff-login-orbit-one" />
      <div className="staff-login-orbit staff-login-orbit-two" />
      <header className="staff-login-topbar">
        <Link to="/" className="staff-login-brand" aria-label="Chợ Đồ Cũ, về trang chủ">
          <LogoMark className="staff-login-logo" />
          <span><strong>Chợ Đồ Cũ</strong><small>CONTROL CENTER</small></span>
        </Link>
        <span className="staff-login-secure"><MaterialIcon name="verified_user" size={17} /> Kết nối bảo mật</span>
      </header>

      <section className="staff-login-shell">
        <aside className="staff-login-aside">
          <div className="staff-login-aside-content">
            <span className="staff-login-kicker"><i /> CỔNG NỘI BỘ</span>
            <h1>Mọi hoạt động<br />đều trong tầm tay.</h1>
            <p>Không gian làm việc dành riêng cho đội ngũ vận hành Chợ Đồ Cũ.</p>
            <div className="staff-login-illustration" aria-hidden="true">
              <div className="staff-login-grid" />
              <div className="staff-login-dash-card"><span className="staff-login-dash-icon"><MaterialIcon name="space_dashboard" size={20} /></span><span className="staff-login-dash-lines"><i /><i /><i /></span><span className="staff-login-dash-chart"><i /><i /><i /><i /><i /></span></div>
              <span className="staff-login-float staff-login-float-a"><MaterialIcon name="shield_lock" size={21} /></span>
              <span className="staff-login-float staff-login-float-b"><MaterialIcon name="task_alt" size={21} /></span>
            </div>
          </div>
          <div className="staff-login-aside-foot"><span>© 2026 Chợ Đồ Cũ</span><span>Chỉ dành cho nhân sự được cấp quyền</span></div>
        </aside>

        <div className="staff-login-form-side">
          <div className="staff-login-form-wrap">
            <span className="staff-login-mobile-mark"><MaterialIcon name="admin_panel_settings" size={25} /></span>
            <span className="staff-login-overline">QUẢN TRỊ HỆ THỐNG</span>
            <h2>Đăng nhập</h2>
            <p className="staff-login-intro">Nhập thông tin tài khoản nội bộ để tiếp tục.</p>

            <form onSubmit={submit} className="staff-login-form">
              {error && <FormAlert message={error} />}
              <AuthField id="staff-email" label="Email công việc" icon="alternate_email" type="email" autoComplete="username" placeholder="ten@chodocu.vn" required value={email} onChange={(event) => setEmail(event.target.value)} />
              <AuthField id="staff-password" label="Mật khẩu" icon="key" type="password" autoComplete="current-password" placeholder="Nhập mật khẩu của bạn" required value={matKhau} onChange={(event) => setMatKhau(event.target.value)} />
              <button className="staff-login-submit" type="submit" disabled={busy}>
                {busy ? <><MaterialIcon name="progress_activity" size={19} className="staff-login-spin" /> Đang xác thực…</> : <>Vào trang quản trị <MaterialIcon name="arrow_forward" size={19} /></>}
              </button>
            </form>

            <div className="staff-login-policy"><MaterialIcon name="info" size={17} /><span>Tài khoản khách hàng không thể đăng nhập tại cổng này.</span></div>
            <Link to="/dang-nhap" className="staff-login-client-link"><MaterialIcon name="arrow_back" size={16} /> Quay lại trang đăng nhập khách hàng</Link>
          </div>
        </div>
      </section>
      <footer className="staff-login-bottom"><span>CHỢ ĐỒ CŨ <i>·</i> HỆ THỐNG QUẢN TRỊ</span><span><MaterialIcon name="lock" size={13} /> Phiên làm việc được bảo vệ</span></footer>
    </main>
  );
}
