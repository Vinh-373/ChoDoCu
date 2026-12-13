import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { phanQuyenApi, type NguoiDungVaiTro, type QuyenNhom, type VaiTro } from "../../api/phanQuyen";
import Icon from "../../components/common/Icon";
import { useToast } from "../../contexts/ToastContext";
import { useAdminConfirm } from "../../contexts/AdminConfirmContext";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { getErrorMessage } from "../../utils/error";

export default function AdminRoles() {
  useDocumentTitle("Vai trò & phân quyền");
  const toast = useToast();
  const confirm = useAdminConfirm();
  const [roles, setRoles] = useState<VaiTro[]>([]);
  const [groups, setGroups] = useState<QuyenNhom[]>([]);
  const [users, setUsers] = useState<NguoiDungVaiTro[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [checked, setChecked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [newRole, setNewRole] = useState(false);
  const [newUser, setNewUser] = useState(false);
  const [roleName, setRoleName] = useState("");
  const [account, setAccount] = useState({ hoTen: "", email: "", soDienThoai: "", password: "", role: "" });

  const refresh = useCallback(async (initial = false) => {
    setLoading(true);
    setRefreshing(true);
    try {
      const [nextRoles, nextGroups, nextUsers] = await Promise.all([phanQuyenApi.vaiTro(), phanQuyenApi.quyen(), phanQuyenApi.nguoiDung(search)]);
      const activeRoleId = selected && nextRoles.some(role => role.id === selected) ? selected : nextRoles[0]?.id ?? null;
      const nextRolePermissions = activeRoleId ? await phanQuyenApi.quyenCuaVaiTro(activeRoleId) : null;
      setRoles(nextRoles); setGroups(nextGroups); setUsers(nextUsers);
      setSelected(activeRoleId);
      setChecked(nextRolePermissions?.permissions.map(permission => permission.maChucNang) ?? []);
    } catch (error) { toast(getErrorMessage(error), "error"); }
    finally { setLoading(false); setRefreshing(false); }
  }, [search, selected, toast]);
  useEffect(() => { void refresh(true); }, []);
  useEffect(() => {
    if (loading) return;
    const timer = window.setTimeout(() => void phanQuyenApi.nguoiDung(search).then(setUsers).catch(error => toast(getErrorMessage(error), "error")), 250);
    return () => window.clearTimeout(timer);
  }, [search, loading, toast]);
  useEffect(() => { if (selected == null) return; void phanQuyenApi.quyenCuaVaiTro(selected).then(result => setChecked(result.permissions.map(x => x.maChucNang))).catch(error => toast(getErrorMessage(error), "error")); }, [selected]);
  const currentRole = roles.find(role => role.id === selected);
  const canEditPermissions = !!currentRole && !["admin", "user"].includes(currentRole.tenVaiTro.trim().toLowerCase());
  const totalUsers = users.length;
  const visibleUsers = roleFilter ? users.filter(user => user.roles.some(role => role.toLocaleLowerCase() === roleFilter.toLocaleLowerCase())) : users;

  const isGroupSelected = (group: QuyenNhom) => group.permissions.every(permission => checked.includes(permission.maChucNang));
  const groupLabel = (group: QuyenNhom) => {
    const titles: Record<string, string> = {
      DanhMuc: "Danh mục", Banner: "Banner", DichVu: "Dịch vụ", BaoCao: "Báo cáo",
      NguoiDung: "Người dùng", PhanQuyen: "Phân quyền", ThanhToan: "Thanh toán", Dashboard: "Dashboard",
    };
    return titles[group.nhom] ?? group.nhom;
  };
  const toggleGroup = (group: QuyenNhom) => setChecked(current => {
    const codes = group.permissions.map(permission => permission.maChucNang);
    return isGroupSelected(group)
      ? current.filter(code => !codes.includes(code))
      : [...new Set([...current, ...codes])];
  });

  async function createRole(event: FormEvent) {
    event.preventDefault();
    if (!await confirm({ title: "Tạo vai trò mới?", message: `Vai trò “${roleName.trim()}” sẽ được thêm vào hệ thống.`, confirmLabel: "Tạo vai trò" })) return;
    setBusy(true);
    try { const role = await phanQuyenApi.taoVaiTro(roleName.trim()); await refresh(); setSelected(role.id); setRoleName(""); setNewRole(false); toast("Đã tạo vai trò mới.", "ok"); }
    catch (error) { toast(getErrorMessage(error), "error"); } finally { setBusy(false); }
  }
  async function savePermissions() {
    if (selected == null) return;
    const roleName = roles.find(role => role.id === selected)?.tenVaiTro ?? "đã chọn";
    if (!await confirm({ title: "Cập nhật quyền vai trò?", message: `Quyền của vai trò “${roleName}” sẽ được thay đổi theo lựa chọn hiện tại.`, confirmLabel: "Cập nhật quyền" })) return;
    setBusy(true);
    try { await phanQuyenApi.capNhatQuyen(selected, checked); toast("Đã cập nhật quyền cho vai trò.", "ok"); }
    catch (error) { toast(getErrorMessage(error), "error"); } finally { setBusy(false); }
  }
  async function createAccount(event: FormEvent) {
    event.preventDefault();
    if (!await confirm({ title: "Tạo tài khoản quản trị?", message: `Tài khoản “${account.hoTen.trim()}” sẽ được tạo và gán vai trò ${account.role || "đã chọn"}.`, confirmLabel: "Tạo tài khoản" })) return;
    setBusy(true);
    try { await phanQuyenApi.taoNguoiDung(account); await refresh(); setNewUser(false); setAccount({ hoTen: "", email: "", soDienThoai: "", password: "", role: "" }); toast("Đã tạo tài khoản và gán vai trò.", "ok"); }
    catch (error) { toast(getErrorMessage(error), "error"); } finally { setBusy(false); }
  }
  async function changeRole(user: NguoiDungVaiTro, role: string) {
    if (!await confirm({ title: "Cập nhật vai trò tài khoản?", message: `Tài khoản “${user.hoTen}” sẽ được gán vai trò “${role}”.`, confirmLabel: "Cập nhật vai trò" })) return;
    try { await phanQuyenApi.ganVaiTro(user.id, role); await Promise.all([refresh(), phanQuyenApi.vaiTro().then(setRoles)]); toast(`Đã cập nhật vai trò cho ${user.hoTen}.`, "ok"); }
    catch (error) { toast(getErrorMessage(error), "error"); }
  }

  if (loading) return <main className="admin-roles-page"><div className="admin-roles-skeleton"><i/><i/><i/><i/><div/><div/></div></main>;
  return <main className="admin-roles-page">
    <header className="admin-categories-heading"><div><span className="admin-categories-eyebrow">QUẢN TRỊ HỆ THỐNG</span><h1 className="admin-page-title">Vai trò & phân quyền</h1><p>Phân chia quyền quản trị và giao nhiệm vụ phù hợp cho từng tài khoản.</p></div><div className="admin-categories-heading-actions"><button className="admin-category-action primary" onClick={() => setNewRole(true)}><Icon name="plus" size={16}/> Tạo vai trò</button><button className="admin-category-action" onClick={() => { setAccount(a => ({ ...a, role: roles.find(role => role.tenVaiTro.trim().toLowerCase() !== "user")?.tenVaiTro ?? "" })); setNewUser(true); }}><Icon name="user" size={16}/> Tạo tài khoản</button><button type="button" className="btn btn-sm admin-refresh-button" onClick={() => void refresh()} disabled={busy || refreshing}><span className={refreshing ? "admin-refresh-icon is-spinning" : "admin-refresh-icon"}><Icon name="refresh" size={15}/></span>{refreshing ? "Đang tải…" : "Làm mới dữ liệu"}</button></div></header>
    <section className="admin-category-stats admin-roles-stats"><article className="admin-category-stat orange"><span>VAI TRÒ</span><Icon name="shield" size={19}/><strong>{roles.length}</strong><small>Các nhóm quyền hiện có</small></article><article className="admin-category-stat green"><span>TÀI KHOẢN ĐƯỢC GÁN</span><Icon name="user" size={19}/><strong>{totalUsers}</strong><small>Phân bổ theo vai trò</small></article><article className="admin-category-stat blue"><span>NHÓM QUYỀN</span><Icon name="grid" size={19}/><strong>{groups.length}</strong><small>Khu vực quản trị</small></article><article className="admin-category-stat red"><span>QUYỀN HỆ THỐNG</span><Icon name="check" size={19}/><strong>{groups.reduce((sum, group) => sum + group.permissions.length, 0)}</strong><small>Thao tác có thể cấp</small></article></section>
    <section className="admin-roles-workspace"><div className="admin-category-panel admin-roles-list"><div className="admin-category-panel-heading"><h2>Danh sách vai trò</h2><p>Chọn vai trò để xem và cấu hình quyền.</p></div>{roles.map(role => <button key={role.id} className={`admin-roles-item${selected === role.id ? " active" : ""}`} onClick={() => setSelected(role.id)}><span className="admin-roles-icon"><Icon name="shield" size={17}/></span><span><b>{role.tenVaiTro}</b><small>{role.soNguoiDung} người dùng</small></span><Icon name="right" size={16}/></button>)}</div>
      <div className="admin-category-panel admin-roles-permissions"><div className="admin-category-panel-heading admin-roles-panel-heading"><div><h2>Quyền truy cập</h2><p>{currentRole ? <>Đang cấu hình cho <b>{currentRole.tenVaiTro}</b></> : "Chọn vai trò để bắt đầu"}</p>{currentRole && !canEditPermissions && <p className="admin-roles-readonly-note">Vai trò hệ thống này được khóa chỉnh sửa quyền.</p>}</div></div>{groups.map(group => <section className="admin-roles-group" key={group.nhom}>{group.nhom === "BaiDang" ? <><h3>Bài đăng</h3><div>{group.permissions.map(permission => <label key={permission.maChucNang}><input type="checkbox" checked={checked.includes(permission.maChucNang)} disabled={!canEditPermissions} onChange={() => setChecked(value => value.includes(permission.maChucNang) ? value.filter(x => x !== permission.maChucNang) : [...value, permission.maChucNang])}/><span><b>{permission.tenChucNang}</b><small>{permission.maChucNang}</small></span></label>)}</div></> : <label className="admin-roles-feature-toggle"><input type="checkbox" checked={isGroupSelected(group)} disabled={!canEditPermissions} onChange={() => toggleGroup(group)}/><span><b>Quản lý {groupLabel(group)}</b><small>{group.permissions.length} quyền thao tác</small></span></label>}</section>)}<div className="admin-roles-save-row"><button className="admin-category-action primary" onClick={() => void savePermissions()} disabled={!canEditPermissions || busy}>Lưu thay đổi</button></div></div></section>
    <section className="admin-category-panel admin-roles-users"><div className="admin-roles-panel-heading"><div><h2>Người dùng & vai trò</h2><p>Gán hoặc thay đổi vai trò quản trị của tài khoản.</p></div><div className="admin-roles-user-filters"><label className="admin-roles-search"><Icon name="search" size={16}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Tìm tên hoặc email"/></label><select aria-label="Lọc theo vai trò" value={roleFilter} onChange={event => setRoleFilter(event.target.value)}><option value="">Tất cả vai trò</option>{roles.map(role => <option key={role.id} value={role.tenVaiTro}>{role.tenVaiTro}</option>)}</select></div></div><div className="admin-roles-table-wrap"><table><thead><tr><th>TÀI KHOẢN</th><th>VAI TRÒ HIỆN TẠI</th><th>TRẠNG THÁI</th><th>THAY ĐỔI VAI TRÒ</th></tr></thead><tbody>{visibleUsers.map(user => <tr key={user.id}><td><b>{user.hoTen}</b><small>{user.email}</small></td><td>{user.roles.join(", ") || "Chưa gán"}</td><td><span className={`admin-category-status ${user.trangThai === "HoatDong" ? "active" : "inactive"}`}><i/>{user.trangThai === "HoatDong" ? "Hoạt động" : user.trangThai}</span></td><td><select value={user.roles[0] ?? ""} onChange={event => void changeRole(user, event.target.value)}><option value="" disabled>Chọn vai trò</option>{roles.map(role => <option key={role.id} value={role.tenVaiTro}>{role.tenVaiTro}</option>)}</select></td></tr>)}</tbody></table>{visibleUsers.length === 0 && <p className="admin-roles-empty">Không tìm thấy người dùng phù hợp.</p>}</div></section>
    {newRole && createPortal(<div className="admin-category-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setNewRole(false); }}><form className="admin-roles-modal" onSubmit={createRole}><span className="admin-categories-eyebrow">THIẾT LẬP VAI TRÒ</span><h2>Tạo vai trò mới</h2><p>Vai trò mới bắt đầu với quyền trống. Bạn có thể chọn quyền sau khi tạo.</p><label>Tên vai trò<input autoFocus required maxLength={100} value={roleName} onChange={event => setRoleName(event.target.value)} placeholder="Ví dụ: Kiểm duyệt bài đăng"/></label><footer><button type="button" className="admin-category-action" onClick={() => setNewRole(false)}>Hủy</button><button className="admin-category-action primary" disabled={busy}>Tạo vai trò</button></footer></form></div>, document.body)}
    {newUser && createPortal(<div className="admin-category-modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) setNewUser(false); }}><form className="admin-roles-modal" onSubmit={createAccount}><span className="admin-categories-eyebrow">TÀI KHOẢN QUẢN TRỊ</span><h2>Tạo người dùng</h2><p>Tài khoản được lưu trực tiếp và gán vai trò ngay khi tạo.</p><label>Họ tên<input required value={account.hoTen} onChange={event => setAccount({...account, hoTen:event.target.value})}/></label><label>Email<input required type="email" value={account.email} onChange={event => setAccount({...account, email:event.target.value})}/></label><label>Số điện thoại<input required type="tel" pattern="(0|\\+84)[0-9]{9}" title="Nhập số điện thoại gồm 10 chữ số, bắt đầu bằng 0 hoặc +84" value={account.soDienThoai} onChange={event => setAccount({...account, soDienThoai:event.target.value})}/></label><label>Mật khẩu<input required type="password" minLength={8} value={account.password} onChange={event => setAccount({...account, password:event.target.value})}/></label><label>Vai trò<select required value={account.role} onChange={event => setAccount({...account, role:event.target.value})}>{roles.filter(role => role.tenVaiTro.trim().toLowerCase() !== "user").map(role => <option key={role.id}>{role.tenVaiTro}</option>)}</select></label><footer><button type="button" className="admin-category-action" onClick={() => setNewUser(false)}>Hủy</button><button className="admin-category-action primary" disabled={busy}>Tạo tài khoản</button></footer></form></div>, document.body)}
  </main>;
}



