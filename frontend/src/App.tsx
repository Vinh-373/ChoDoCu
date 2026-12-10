import { Route, Routes } from "react-router-dom";
import AdminLayout from "./components/layout/AdminLayout";
import AuthLayout from "./components/auth/AuthLayout";
import ContainerLayout from "./components/layout/ContainerLayout";
import Layout from "./components/layout/Layout";
import ProtectedRoute from "./routes/ProtectedRoute";
import AdminApprove from "./pages/admin/AdminApprove";
import AdminBanners from "./pages/admin/AdminBanners";
import AdminCategories from "./pages/admin/AdminCategories";
import AdminHome from "./pages/admin/AdminHome";
import AdminPostReview from "./pages/admin/AdminPostReview";
import AdminReports from "./pages/admin/AdminReports";
import AdminServices from "./pages/admin/AdminServices";
import AdminServiceCreate from "./pages/admin/AdminServiceCreate";
import AdminPayments from "./pages/admin/AdminPayments";
import AdminPaymentDetail from "./pages/admin/AdminPaymentDetail";
import AdminUsers from "./pages/admin/AdminUsers";
import Favorites from "./pages/account/Favorites";
import Notifications from "./pages/account/Notifications";
import LoginPage from "./pages/auth/LoginPage";
import RegisterPage from "./pages/auth/RegisterPage";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage";
import ChatPage from "./pages/chat/ChatPage";
import HomePage from "./pages/home/HomePage";
import NotFound from "./pages/NotFound";
import PostCreatePage from "./pages/post/PostCreatePage";
import PostDetailPage from "./pages/post/PostDetailPage";
import PostEditPage from "./pages/post/PostEditPage";
import PostSearch from "./pages/post/PostSearch";
import ServicesPage from "./pages/service/ServicesPage";
import PaymentResultPage from "./pages/service/PaymentResultPage";
import ServiceCheckoutPage from "./pages/service/ServiceCheckoutPage";
import ProfilePage from "./pages/account/ProfilePage";
import MyPosts from "./pages/account/MyPosts";
import ChangePassword from "./pages/account/ChangePassword";
import AdminLoginPage from "./pages/auth/AdminLoginPage";
import { Navigate } from "react-router-dom";
import { useAuth } from "./contexts/AuthContext";
import AdminProfilePage from "./pages/admin/AdminProfilePage";
import AdminRoles from "./pages/admin/AdminRoles";
import AdminForbidden from "./pages/admin/AdminForbidden";
import { getAdminDestination } from "./utils/adminDestination";

export default function App() {
  const { user } = useAuth();
  return (
    <Routes>
      <Route path="quan-tri/dang-nhap" element={user ? <Navigate to={user.role !== "User" ? getAdminDestination(user) : "/"} replace /> : <AdminLoginPage />} />
      <Route element={<Layout />}>
        {/* Đăng nhập / đăng ký: khung hai cột riêng, rộng tối đa 7xl */}
        <Route element={<AuthLayout />}>
          <Route path="dang-nhap" element={<LoginPage />} />
          <Route path="dang-ky" element={<RegisterPage />} />
        </Route>
          <Route path="quen-mat-khau" element={<ForgotPasswordPage />} />

        {/* Các trang còn lại: khung .container */}
        <Route element={<ContainerLayout />}>
          {/* Công khai */}
          <Route index element={<HomePage />} />
          <Route path="tim-kiem" element={<PostSearch />} />
          <Route path="bai-dang/:id" element={<PostDetailPage />} />
          <Route path="dich-vu" element={<ServicesPage />} />
          <Route path="payment/result" element={<PaymentResultPage />} />

          {/* Cần đăng nhập */}
          <Route element={<ProtectedRoute />}>
            <Route path="tai-khoan/ho-so" element={<ProfilePage />} />
            <Route path="tai-khoan/quan-ly-tin" element={<MyPosts />} />
            <Route path="tai-khoan/doi-mat-khau" element={<ChangePassword />} />
            <Route path="dich-vu/thanh-toan/:id" element={<ServiceCheckoutPage />} />
            <Route path="bai-dang/:id/sua" element={<PostEditPage />} />
            <Route path="dang-tin" element={<PostCreatePage />} />
            <Route path="dang-bai" element={<PostCreatePage />} />
            <Route path="tai-khoan/yeu-thich" element={<Favorites />} />
            <Route path="thong-bao" element={<Notifications />} />
            <Route path="tin-nhan" element={<ChatPage />} />
            <Route path="tin-nhan/:idHoiThoai" element={<ChatPage />} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Route>

        {/* Tài khoản có role quản trị (mọi role trừ User) dùng bố cục full-width. */}
        <Route element={<ProtectedRoute roles={undefined} />}>
          <Route path="quan-tri" element={<AdminLayout />}>
            <Route path="ho-so" element={<AdminProfilePage />} />
            <Route path="khong-co-quyen" element={<AdminForbidden />} />
            <Route element={<ProtectedRoute permission="Dashboard.Xem" />}><Route index element={<AdminHome />} /></Route>
            <Route element={<ProtectedRoute permission="BaiDang.Duyet" />}><Route path="duyet-bai" element={<AdminApprove />} /><Route path="bai-dang/:id" element={<AdminPostReview />} /></Route>
            <Route element={<ProtectedRoute permission="ThanhToan.Xem" />}><Route path="thanh-toan" element={<AdminPayments />} /><Route path="thanh-toan/:id" element={<AdminPaymentDetail />} /></Route>
            <Route element={<ProtectedRoute permission="NguoiDung.Xem" />}><Route path="nguoi-dung" element={<AdminUsers />} /></Route>
            <Route element={<ProtectedRoute permission="BaoCao.XuLy" />}><Route path="bao-cao" element={<AdminReports />} /></Route>
            <Route element={<ProtectedRoute permission="DanhMuc.QuanLy" />}><Route path="danh-muc" element={<AdminCategories />} /></Route>
            <Route element={<ProtectedRoute permission="Banner.QuanLy" />}><Route path="banner" element={<AdminBanners />} /></Route>
            <Route element={<ProtectedRoute permission="DichVu.Xem" />}><Route path="dich-vu" element={<AdminServices />} /><Route path="dich-vu/them" element={<AdminServiceCreate />} /></Route>
            <Route element={<ProtectedRoute permission="PhanQuyen.QuanLy" />}><Route path="phan-quyen" element={<AdminRoles />} /></Route>
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}
