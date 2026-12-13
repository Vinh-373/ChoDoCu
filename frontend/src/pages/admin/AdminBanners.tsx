import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { bannerApi } from "../../api/banner";
import Icon from "../../components/common/Icon";
import { Empty, ErrorBox } from "../../components/common/State";
import AdminSkeleton from "../../components/admin/AdminSkeleton";
import { useToast } from "../../contexts/ToastContext";
import { useAdminConfirm } from "../../contexts/AdminConfirmContext";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../utils/error";
import { imgSrc } from "../../utils/image";

const chuanHoaKichThuocBanner = async (file: File): Promise<File> => {
  const imageUrl = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = imageUrl;
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("Không đọc được ảnh banner đã chọn."));
    });

    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 380;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Không thể xử lý ảnh banner trên trình duyệt này.");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);

    const scale = Math.min(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    context.drawImage(image, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height);

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Không thể tạo ảnh banner chuẩn hóa.")), "image/webp", 0.92);
    });
    return new File([blob], "banner-1200x380.webp", { type: "image/webp", lastModified: Date.now() });
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
};

/** Trang quản trị banner: dữ liệu danh sách và thao tác tạo/xóa lấy trực tiếp từ API banner. */
export default function AdminBanners() {
  useDocumentTitle("Quản lý Banner");
  const toast = useToast();
  const confirm = useAdminConfirm();
  const { data, loading, error, reload } = useFetch(() => bannerApi.danhSachQuanTri(), []);
  const [file, setFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState("");
  const [pos, setPos] = useState("TrangChu");
  const [busy, setBusy] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const bannerPositions = [{ value: "TrangChu", label: "Trang chủ" }];
  const previewTrack = useRef<HTMLDivElement>(null);
  const dragState = useRef<{ pointerId: number; startX: number; scrollLeft: number } | null>(null);

  // Mặc định preview banner đang kích hoạt để admin nhìn thấy đúng banner client đang dùng.
  const selectedBanner = useMemo(
    () => data?.find((banner) => banner.id === selectedId)
      ?? data?.find((banner) => banner.trangThai === "HoatDong")
      ?? data?.[0]
      ?? null,
    [data, selectedId],
  );
  useEffect(() => {
    if (!file) {
      setFilePreview("");
      return;
    }
    const preview = URL.createObjectURL(file);
    setFilePreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [file]);

  // API hiện chỉ hỗ trợ tạo banner với URL ảnh và vị trí; các thao tác trạng thái/lịch chạy không có endpoint.
  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!file) {
      toast("Vui lòng chọn ảnh banner từ máy.", "error");
      return;
    }
    if (!await confirm({ title: "Thêm banner mới?", message: "Banner này sẽ được lưu vào danh sách quản trị.", confirmLabel: "Thêm banner" })) return;
    setBusy(true);
    try {
      const bannerImage = await chuanHoaKichThuocBanner(file);
      const hinhAnh = await bannerApi.taiAnh(bannerImage);
      await bannerApi.tao({ hinhAnh, viTri: pos.trim() || null });
      toast("Đã thêm banner.", "ok");
      setFile(null);
      setPos("TrangChu");
      reload();
    } catch (err) {
      toast(getErrorMessage(err), "error");
    } finally {
      setBusy(false);
    }
  };

  // Xóa dùng API thật và xác nhận trước khi thực hiện; sau đó tải lại thư viện để đồng bộ giao diện.
  const remove = async (id: number) => {
    if (!await confirm({ title: "Xóa banner?", message: `Banner #${id} sẽ bị xóa khỏi danh sách.`, confirmLabel: "Xóa banner", tone: "danger" })) return;
    try {
      await bannerApi.xoa(id);
      toast("Đã xóa banner.", "ok");
      if (selectedId === id) setSelectedId(null);
      reload();
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  // Bật/tắt banner: chỉ banner đang kích hoạt mới hiện ở trang chủ.
  const toggle = async (id: number, active: boolean) => {
    if (!await confirm({ title: active ? "Tắt banner?" : "Kích hoạt banner?", message: `Bạn muốn ${active ? "tắt" : "kích hoạt"} banner #${id}?`, confirmLabel: active ? "Tắt banner" : "Kích hoạt" })) return;
    try {
      await bannerApi.capNhatTrangThai(id, active ? "NgungHoatDong" : "HoatDong");
      toast(active ? "Đã tắt banner." : "Đã kích hoạt banner.", "ok");
      reload();
    } catch (err) {
      toast(getErrorMessage(err), "error");
    }
  };

  // Điều hướng đến các khối thao tác trong cùng trang để các nút đầu trang có hành động hữu ích.
  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="stack admin-banner-page">
      <div className="admin-banner-heading">
        <div>
          <div className="admin-banner-kicker">MARKETING &amp; HIỂN THỊ <span>•</span> Banner đang quản lý</div>
          <h1 className="admin-page-title">Quản lý banner chạy</h1>
          <p className="admin-banner-subtitle">Theo dõi ảnh banner trên sàn và quản lý danh sách hình ảnh hiển thị.</p>
        </div>
        <div className="admin-banner-heading-actions">
          <button type="button" className="btn btn-secondary" onClick={() => window.open("/", "_blank", "noopener,noreferrer")}><Icon name="image" size={16} /> Xem trang client</button>
          <button type="button" className="btn" onClick={() => scrollTo("admin-banner-form")}><Icon name="plus" size={16} /> Thêm banner mới</button>
        </div>
      </div>

      {/* Preview dùng ảnh thật đã chọn hoặc URL đang nhập. Nội dung quảng bá phủ trên ảnh chỉ là bản minh họa vì API không có trường nội dung. */}
      <section id="admin-banner-preview" className="panel admin-banner-preview-panel">
        <div className="admin-banner-section-heading">
          <h2><Icon name="image" size={17} /> Banner đang hiển thị trực tiếp <span>(Live Preview)</span></h2>
          <span className="admin-banner-muted">{data?.length ?? 0} banner · kéo ngang để xem</span>
        </div>
        <div
          ref={previewTrack}
          className="admin-banner-preview-track"
          onPointerDown={(event) => {
            if (event.pointerType !== "mouse" || event.button !== 0) return;
            dragState.current = { pointerId: event.pointerId, startX: event.clientX, scrollLeft: event.currentTarget.scrollLeft };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            const drag = dragState.current;
            if (!drag || drag.pointerId !== event.pointerId) return;
            event.currentTarget.scrollLeft = drag.scrollLeft - (event.clientX - drag.startX);
          }}
          onPointerUp={() => { dragState.current = null; }}
          onPointerCancel={() => { dragState.current = null; }}
        >
          {loading ? <AdminSkeleton variant="content" label="Đang tải banner xem trước" /> : error ? <ErrorBox message={error} onRetry={reload} /> : data?.length ? data.map((banner) => {
            return (
              <div className="admin-banner-live-preview" key={banner.id}>
                <img src={imgSrc(banner.hinhAnh)} alt={`Banner ${banner.id}`} draggable={false} />
              </div>
            );
          }) : <div className="admin-banner-no-image"><Icon name="image" size={25} />Chưa có banner để xem trước</div>}
        </div>
        <div className="admin-banner-preview-note"><Icon name="info" size={14} /> Kéo trực tiếp hoặc cuộn ngang để xem ảnh banner tiếp theo.</div>
      </section>

      {/* Thẻ số lượng được tính từ API. Lượt hiển thị và CTR không có API nên chỉ minh họa, không dùng làm số liệu vận hành. */}
      <section className="admin-banner-stats" aria-label="Tổng quan banner">
        <article className="admin-banner-stat"><span>Tổng banner</span><strong>{data?.length ?? 0}</strong><small>{(data ?? []).filter((b) => b.trangThai === "HoatDong").length} banner đang kích hoạt</small><i><Icon name="image" size={18} /></i></article>
        <article className="admin-banner-stat"><span>Vị trí đã cấu hình</span><strong>{(data ?? []).length ? 1 : 0}</strong><small>Trang chủ</small><i><Icon name="grid" size={18} /></i></article>
        <article className="admin-banner-stat admin-banner-stat-mock"><span>Lượt hiển thị <b>Minh họa</b></span><strong>125.400</strong><small>Chưa có API thống kê impression</small><i><Icon name="image" size={18} /></i></article>
        <article className="admin-banner-stat admin-banner-stat-mock"><span>Tỷ lệ nhấp (CTR) <b>Minh họa</b></span><strong>8,2%</strong><small>Chưa có API thống kê click</small><i><Icon name="info" size={18} /></i></article>
      </section>
      <p className="admin-banner-data-note"><Icon name="info" size={14} /> Hai chỉ số lượt hiển thị và CTR phía trên là dữ liệu minh họa; cần bổ sung API tracking lượt xem và lượt nhấp để hiển thị số liệu thật.</p>

      <div className="admin-banner-workspace">
        {/* Form chỉ gửi đúng hai trường mà endpoint POST /banner đang nhận. */}
        <section id="admin-banner-form" className="panel admin-banner-config">
          <div className="admin-banner-section-heading">
            <h2><Icon name="image" size={17} /> Cấu hình &amp; thêm banner mới</h2>
            <span className="admin-banner-muted">Dữ liệu được lưu qua API</span>
          </div>
          <form onSubmit={add}>
            <label className="admin-banner-upload" htmlFor="admin-banner-file">
              {filePreview ? <img src={filePreview} alt="Xem thử ảnh banner mới" /> : <span className="admin-banner-upload-icon"><Icon name="image" size={24} /></span>}
              <strong>{file ? file.name : "Chọn ảnh banner từ máy"}</strong>
              <span>{file ? `${Math.max(1, Math.round(file.size / 1024))} KB · sẽ chuẩn hóa thành 1200 × 380 px` : "Ảnh sẽ tự căn vừa khung 1200 × 380 px, không cắt nội dung"}</span>
              <em>Ảnh gốc tối đa 5 MB</em>
              <input
                id="admin-banner-file"
                className="admin-banner-file-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => {
                  const selected = event.target.files?.[0] ?? null;
                  if (!selected) {
                    setFile(null);
                    return;
                  }
                  if (!["image/jpeg", "image/png", "image/webp"].includes(selected.type)) {
                    toast("Chỉ hỗ trợ ảnh JPG, PNG hoặc WebP.", "error");
                    event.target.value = "";
                    return;
                  }
                  if (selected.size > 5 * 1024 * 1024) {
                    toast("Ảnh không được vượt quá 5 MB.", "error");
                    event.target.value = "";
                    return;
                  }
                  setFile(selected);
                }}
              />
            </label>
            <div className="admin-banner-field">
              <label htmlFor="admin-banner-position">Vị trí hiển thị</label>
              <select id="admin-banner-position" value={pos} onChange={(event) => setPos(event.target.value)}>
                {bannerPositions.map((position) => (
                  <option key={position.value} value={position.value}>{position.label}</option>
                ))}
              </select>
            </div>
            <div className="admin-banner-form-note"><Icon name="info" size={14} /> Banner mới được kích hoạt ngay. API chưa có trường lịch chạy, liên kết đích hoặc tiêu đề banner.</div>
            <button className="btn admin-banner-submit" disabled={busy}><Icon name="plus" size={16} /> {busy ? "Đang thêm banner..." : "Thêm banner vào danh sách"}</button>
          </form>
        </section>

        {/* Thư viện hiển thị các banner thật. Chọn một hàng để xem ảnh ở preview; nút xóa gọi API DELETE. */}
        <section className="panel admin-banner-library">
          <div className="admin-banner-section-heading">
            <h2><Icon name="grid" size={17} /> Thư viện banner</h2>
            <span className="admin-banner-muted">{data?.length ?? 0} banner</span>
          </div>
          {loading ? <AdminSkeleton variant="content" label="Đang tải danh sách banner" /> : error ? <ErrorBox message={error} onRetry={reload} /> : !data?.length ? <Empty title="Chưa có banner"><span>Tải ảnh từ máy để bắt đầu tạo thư viện banner.</span></Empty> : (
            <div className="admin-banner-list">
              {data.map((banner) => (
                <article className={`admin-banner-item ${selectedBanner?.id === banner.id ? "is-selected" : ""}`} key={banner.id}>
                  <button className="admin-banner-item-select" type="button" onClick={() => setSelectedId(banner.id)} aria-label={`Xem trước banner ${banner.id}`}>
                    <img src={imgSrc(banner.hinhAnh)} alt="" />
                    <span className="admin-banner-item-copy"><strong>{banner.viTri || "Chưa gán vị trí"}</strong><small>{banner.ngaySua ? new Date(banner.ngaySua).toLocaleDateString("vi-VN") : `Banner #${banner.id}`}</small></span>
                  </button>
                  <button
                    type="button"
                    className={`admin-banner-item-real cursor-pointer border-0 ${banner.trangThai === "HoatDong" ? "" : "opacity-60 grayscale"}`}
                    aria-pressed={banner.trangThai === "HoatDong"}
                    title={banner.trangThai === "HoatDong" ? "Đang hiện ở trang chủ – bấm để tắt" : "Đang tắt – bấm để kích hoạt"}
                    onClick={() => void toggle(banner.id, banner.trangThai === "HoatDong")}
                  >
                    {banner.trangThai === "HoatDong" ? "Đang bật" : "Đã tắt"}
                  </button>
                  <button className="icon-btn admin-banner-delete" type="button" aria-label={`Xóa banner ${banner.id}`} onClick={() => void remove(banner.id)}><Icon name="trash" size={16} /></button>
                </article>
              ))}
            </div>
          )}
          <div className="admin-banner-library-note"><Icon name="info" size={14} /> Bấm “Đang bật/Đã tắt” để kích hoạt hoặc ẩn banner khỏi trang chủ; chưa hỗ trợ sửa ảnh banner.</div>
        </section>
      </div>
    </div>
  );
}
