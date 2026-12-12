import Icon from "../../components/common/Icon";

export default function AdminForbidden() {
  return <main className="admin-category-panel" style={{ maxWidth: 600, margin: "50px auto", textAlign: "center", padding: 36 }}><Icon name="shield" size={34}/><h1 className="admin-page-title">Bạn chưa được cấp quyền</h1><p>Vai trò hiện tại không có quyền truy cập chức năng này. Hãy liên hệ quản trị viên để được hỗ trợ.</p></main>;
}
