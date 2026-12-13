import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { nguoiDungApi } from "../../api/nguoiDung";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import type { HoSoNguoiDung } from "../../types";
import { getErrorMessage } from "../../utils/error";
import { imgSrc } from "../../utils/image";
import MaterialIcon from "../common/MaterialIcon";

const TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SIZE = 5 * 1024 * 1024;

interface Props {
  /** Hồ sơ đang lưu trên máy chủ (không phải dữ liệu đang sửa dở trong form). */
  profile: Partial<HoSoNguoiDung>;
  onSaved: (anhNguoiDung: string | null) => void;
}

/** Đổi / xóa ảnh đại diện. Lưu ngay, độc lập với nút "Lưu thay đổi" của form. */
export default function AvatarEditor({ profile, onSaved }: Props) {
  const toast = useToast();
  const { updateUser } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [broken, setBroken] = useState(false);

  const src = profile.anhNguoiDung;
  const name = profile.hoTen ?? "";
  // Chưa tải được hồ sơ thì không cho lưu, tránh ghi đè các trường khác bằng giá trị trống.
  const disabled = busy || !profile.id;

  useEffect(() => setBroken(false), [src]);

  /** PUT hồ sơ ghi đè cả địa chỉ, gian hàng, giới thiệu nên phải gửi lại giá trị đang lưu. */
  const save = async (anhNguoiDung: string) => {
    const updated = await nguoiDungApi.capNhatHoSo({
      hoTen: name,
      soDienThoai: "", // trống / null = giữ nguyên
      ngaySinh: null,
      gioiTinh: null,
      anhNguoiDung, // "" = xóa ảnh
      idThanhPho: profile.idThanhPho ?? null,
      idPhuongXa: profile.idPhuongXa ?? null,
      tenGianHang: profile.tenGianHang ?? null,
      diaChiChiTiet: profile.diaChiChiTiet ?? null,
      gioiThieu: profile.gioiThieu ?? null,
    });
    const anhMoi = updated.anhNguoiDung ?? null;
    onSaved(anhMoi);
    updateUser({ anhNguoiDung: anhMoi }); // header đổi theo ngay
  };

  const run = async (action: () => Promise<void>, success: string, failure: string) => {
    setError("");
    setBusy(true);
    try {
      await action();
      toast(success, "ok");
    } catch (err) {
      setError(getErrorMessage(err, failure));
    } finally {
      setBusy(false);
    }
  };

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = ""; // cho phép chọn lại đúng tệp vừa chọn
    if (!file) return;
    if (!TYPES.includes(file.type)) return setError("Chỉ chấp nhận ảnh JPG, PNG hoặc WebP.");
    if (file.size > MAX_SIZE) return setError("Ảnh không được vượt quá 5 MB.");
    void run(
      async () => save(await nguoiDungApi.taiAnhDaiDien(file)),
      "Đã cập nhật ảnh đại diện.",
      "Chưa cập nhật được ảnh đại diện. Vui lòng thử lại.",
    );
  };

  const remove = () =>
    void run(() => save(""), "Đã xóa ảnh đại diện.", "Chưa xóa được ảnh đại diện. Vui lòng thử lại.");

  const button =
    "h-10 px-space-md rounded-xl border-0 cursor-pointer font-button-text text-button-text inline-flex items-center gap-space-xs transition-colors disabled:opacity-60 disabled:cursor-not-allowed";

  return (
    <div className="flex flex-wrap items-center gap-space-lg">
      <div className="relative w-24 h-24 shrink-0 overflow-hidden rounded-full bg-primary-container text-on-primary flex items-center justify-center text-4xl font-bold">
        {src && !broken ? (
          <img src={imgSrc(src)} alt="Ảnh đại diện" onError={() => setBroken(true)} className="w-full h-full object-cover" />
        ) : (
          <span aria-hidden="true">{name.trim().charAt(0).toUpperCase() || "?"}</span>
        )}
        {busy && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-white">
            <MaterialIcon name="progress_activity" size={28} className="animate-spin" />
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-space-xs">
        <span className="font-caption-bold text-caption-bold text-on-surface">Ảnh đại diện</span>
        <div className="flex flex-wrap gap-space-sm">
          <button
            type="button"
            disabled={disabled}
            onClick={() => inputRef.current?.click()}
            className={`${button} bg-surface-container-high hover:bg-surface-variant text-on-surface`}
          >
            <MaterialIcon name="photo_camera" size={18} />
            {busy ? "Đang xử lý…" : src ? "Đổi ảnh" : "Tải ảnh lên"}
          </button>
          {src && (
            <button type="button" disabled={disabled} onClick={remove} className={`${button} bg-transparent hover:bg-surface-container-low text-error`}>
              <MaterialIcon name="delete" size={18} />
              Xóa ảnh
            </button>
          )}
        </div>
        <span className="font-caption text-caption text-on-surface-variant">JPG, PNG hoặc WebP, tối đa 5 MB. Ảnh được lưu ngay sau khi chọn.</span>
        {error && <span role="alert" className="font-caption text-caption text-error">{error}</span>}
      </div>
      <input ref={inputRef} type="file" accept={TYPES.join(",")} hidden aria-label="Chọn ảnh đại diện" onChange={onPick} />
    </div>
  );
}
