import { useEffect, useState, type FormEvent } from "react";
import { nguoiDungApi } from "../../api/nguoiDung";
import AvatarEditor from "../../components/account/AvatarEditor";
import { Card, SectionTitle, TextArea, TextInput } from "../../components/account/FormControls";
import FormAlert from "../../components/auth/FormAlert";
import MaterialIcon from "../../components/common/MaterialIcon";
import { Spinner } from "../../components/common/State";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { useAdminConfirm } from "../../contexts/AdminConfirmContext";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { useFetch } from "../../hooks/useFetch";
import type { HoSoNguoiDung } from "../../types";
import { getErrorMessage } from "../../utils/error";

const GENDERS = ["Nam", "Nữ", "Khác"] as const;
interface AdminProfileForm { hoTen: string; gioiTinh: string; gioiThieu: string; ngaySinh: string; }

const fromProfile = (profile: Partial<HoSoNguoiDung>, fallbackName = ""): AdminProfileForm => ({
  hoTen: profile.hoTen ?? fallbackName,
  gioiTinh: profile.gioiTinh ?? "",
  gioiThieu: profile.gioiThieu ?? "",
  ngaySinh: (profile.ngaySinh ?? "").startsWith("1900-01-01") ? "" : (profile.ngaySinh ?? "").slice(0, 10),
});

/** Form hồ sơ riêng trong khu vực quản trị, không xuất hiện trên giao diện khách hàng. */
export default function AdminProfilePage() {
  useDocumentTitle("Hồ sơ cá nhân quản trị");
  const { user, updateUser } = useAuth();
  const toast = useToast();
  const confirm = useAdminConfirm();
  const { data: profile, loading, error } = useFetch(() => nguoiDungApi.layHoSo(), []);
  const [saved, setSaved] = useState<Partial<HoSoNguoiDung>>({});
  const [form, setForm] = useState<AdminProfileForm>(() => fromProfile({ hoTen: user?.hoTen }));
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setSaved(profile);
    setForm(fromProfile(profile, user?.hoTen));
  }, [profile, user?.hoTen]);

  const dirty = JSON.stringify(form) !== JSON.stringify(fromProfile(saved.hoTen ? saved : { hoTen: user?.hoTen }));
  const set = <K extends keyof AdminProfileForm>(key: K, value: AdminProfileForm[K]) => setForm((current) => ({ ...current, [key]: value }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!form.hoTen.trim()) {
      setFormError("Họ và tên không được để trống.");
      return;
    }
    setFormError("");
    if (!await confirm({ title: "Lưu thay đổi hồ sơ?", message: "Thông tin hồ sơ quản trị của bạn sẽ được cập nhật.", confirmLabel: "Lưu thay đổi" })) return;
    setBusy(true);
    try {
      const updated = await nguoiDungApi.capNhatHoSo({
        hoTen: form.hoTen.trim(),
        soDienThoai: saved.soDienThoai ?? "",
        tenGianHang: saved.tenGianHang ?? null,
        idThanhPho: saved.idThanhPho ?? null,
        idPhuongXa: saved.idPhuongXa ?? null,
        diaChiChiTiet: saved.diaChiChiTiet ?? null,
        gioiThieu: form.gioiThieu.trim() || null,
        gioiTinh: (GENDERS as readonly string[]).includes(form.gioiTinh) ? form.gioiTinh : "Chưa XĐ",
        ngaySinh: form.ngaySinh || saved.ngaySinh?.slice(0, 10) || null,
      });
      const next = updated?.hoTen ? updated : { ...saved, hoTen: form.hoTen.trim(), gioiTinh: form.gioiTinh, gioiThieu: form.gioiThieu, ngaySinh: form.ngaySinh };
      setSaved(next);
      setForm(fromProfile(next, user?.hoTen));
      updateUser({ hoTen: form.hoTen.trim() });
      toast("Đã lưu hồ sơ quản trị.", "ok");
    } catch (err) {
      setFormError(getErrorMessage(err, "Chưa lưu được hồ sơ. Vui lòng thử lại."));
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <div className="admin-dashboard"><Spinner /></div>;

  return (
    <div className="admin-profile-page">
      <div className="admin-profile-heading"><span className="admin-eyebrow">TÀI KHOẢN QUẢN TRỊ</span><h1 className="admin-page-title">Hồ sơ cá nhân</h1><p>Quản lý thông tin cá nhân và thông tin đăng nhập của bạn.</p></div>
      {error && <FormAlert message={`Chưa tải được hồ sơ từ máy chủ (${error}). Bạn vẫn có thể cập nhật họ tên.`} />}
      <form onSubmit={submit} className="admin-profile-form">
        <Card className="admin-profile-card"><SectionTitle icon="person">Thông tin cá nhân</SectionTitle>
          <AvatarEditor profile={saved} onSaved={(anhNguoiDung) => setSaved((prev) => ({ ...prev, anhNguoiDung }))} />
          <div className="admin-profile-fields">
            <TextInput id="admin-profile-name" label="Họ và tên" required value={form.hoTen} onChange={(event) => set("hoTen", event.target.value)} autoComplete="name" />
            <TextInput id="admin-profile-phone" label="Số điện thoại" value={saved.soDienThoai ?? ""} readOnly placeholder="Chưa có số điện thoại" />
            <TextInput id="admin-profile-birthday" label="Ngày tháng năm sinh" type="date" max={new Date().toISOString().slice(0, 10)} value={form.ngaySinh} onChange={(event) => set("ngaySinh", event.target.value)} />
            <div className="admin-profile-gender"><span>Giới tính</span><div>{GENDERS.map((gender) => <label key={gender}><input type="radio" name="admin-gioi-tinh" checked={form.gioiTinh === gender} onChange={() => set("gioiTinh", gender)} />{gender}</label>)}</div></div>
            <div className="admin-profile-bio"><TextArea id="admin-profile-bio" label="Giới thiệu" rows={4} maxLength={500} value={form.gioiThieu} onChange={(event) => set("gioiThieu", event.target.value)} aside={`${form.gioiThieu.length}/500`} /></div>
          </div>
        </Card>
        <Card className="admin-profile-card"><SectionTitle icon="shield_lock">Thông tin bảo mật</SectionTitle>
          <TextInput id="admin-profile-email" label="Email đăng nhập" type="email" value={saved.email ?? ""} readOnly />
          <p className="admin-profile-hint"><MaterialIcon name="lock" size={15} /> Email được dùng để đăng nhập và khôi phục mật khẩu, không thể chỉnh sửa tại đây.</p>
        </Card>
        {formError && <FormAlert message={formError} />}
        <div className="admin-profile-actions">
          <span>{dirty ? "Bạn có thay đổi chưa lưu" : "Mọi thay đổi đã được lưu"}</span>
          <button type="button" className="admin-profile-cancel" disabled={!dirty || busy} onClick={() => setForm(fromProfile(saved, user?.hoTen))}>Hủy bỏ</button>
          <button type="submit" className="admin-profile-save" disabled={!dirty || busy}><MaterialIcon name={busy ? "progress_activity" : "save"} size={17} className={busy ? "admin-refresh-icon is-spinning" : ""} />{busy ? "Đang lưu…" : "Lưu thay đổi"}</button>
        </div>
      </form>
    </div>
  );
}
