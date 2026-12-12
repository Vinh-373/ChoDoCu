import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { getAdminDestination } from "../utils/adminDestination";

/** Chặn trang cần đăng nhập; truyền roles để chỉ cho đúng vai trò vào. */
export default function ProtectedRoute({ roles, permission }: { roles?: string[]; permission?: string }) {
  const { user } = useAuth();
  const location = useLocation();

  if (!user) return <Navigate to={roles?.length || location.pathname.startsWith("/quan-tri") ? "/quan-tri/dang-nhap" : "/dang-nhap"} replace state={{ from: location.pathname + location.search }} />;
  if (!roles && location.pathname.startsWith("/quan-tri") && user.role === "User") return <Navigate to="/" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={user.role !== "User" ? getAdminDestination(user) : "/"} replace />;
  if (permission && user.role !== "Admin" && !user.permissions?.includes(permission)) return <Navigate to="/quan-tri/khong-co-quyen" replace />;
  return <Outlet />;
}
