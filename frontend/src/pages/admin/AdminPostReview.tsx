import axios from "axios";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { baiDangApi, notifyAdminPostStatsUpdated } from "../../api/baiDang";
import ReviewDecisionPanel from "../../components/admin/ReviewDecisionPanel";
import ReviewSellerCard from "../../components/admin/ReviewSellerCard";
import MaterialIcon from "../../components/common/MaterialIcon";
import { ErrorBox } from "../../components/common/State";
import AdminSkeleton from "../../components/admin/AdminSkeleton";
import PostGallery from "../../components/post/PostGallery";
import { useToast } from "../../contexts/ToastContext";
import { useAdminConfirm } from "../../contexts/AdminConfirmContext";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import type { BaiDang, TrangThaiBaiDang } from "../../types";
import { getErrorMessage } from "../../utils/error";
import { formatDateTime, formatPrice, TRANG_THAI_BAI_DANG, TRANG_THAI_BAI_DANG_BADGE } from "../../utils/format";

function getReturnPath(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from;
  return typeof from === "string" &&
    (from === "/quan-tri/duyet-bai" || from.startsWith("/quan-tri/duyet-bai?"))
    ? from
    : "/quan-tri/duyet-bai";
}

export default function AdminPostReview() {
  const { id } = useParams();
  const postId = Number(id);
  const location = useLocation();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useAdminConfirm();
  const returnPath = getReturnPath(location.state);
  const [post, setPost] = useState<BaiDang | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedStatus, setSelectedStatus] = useState<TrangThaiBaiDang>("DaDuyet");
  const [rejectReason, setRejectReason] = useState("");
  const [busy, setBusy] = useState(false);

  useDocumentTitle(post ? `Kiểm duyệt ${post.maTin || `#${post.id}`}` : "Kiểm duyệt bài đăng");

  useEffect(() => {
    let active = true;
    if (!Number.isInteger(postId) || postId < 1) {
      setError("Không tìm thấy bài đăng.");
      setLoading(false);
      return () => { active = false; };
    }

    setLoading(true);
    setError(null);
    baiDangApi.chiTiet(postId).then((result) => {
      if (active) {
        setPost(result);
        setSelectedStatus(result.trangThai === "DaAn" ? "DaAn" : "DaDuyet");
        setRejectReason(result.lyDoTuChoi ?? "");
      }
    }).catch((failure: unknown) => {
      if (!active) return;
      const status = axios.isAxiosError(failure) ? failure.response?.status : undefined;
      setError(status === 404
        ? "Không tìm thấy bài đăng."
        : status === 403
          ? "Bạn không có quyền xem bài đăng này."
          : getErrorMessage(failure));
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => { active = false; };
  }, [postId]);

  const submitDecision = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!post || post.trangThai === "BiTuChoi" || selectedStatus === post.trangThai || busy) return;
    if (post.trangThai === "ChoDuyet" && selectedStatus === "BiTuChoi" && !rejectReason.trim()) {
      toast("Vui lòng nhập lý do từ chối.", "error");
      return;
    }
    const statusLabel: Record<TrangThaiBaiDang, string> = { ChoDuyet: "Chờ duyệt", DaDuyet: "Đã duyệt", BiTuChoi: "Bị từ chối", DaAn: "Đã ẩn", DaBan: "Đã bán", XoaBai: "Đã xóa" };
    const deleting = selectedStatus === "XoaBai";
    if (!await confirm({ title: deleting ? "Xóa bài đăng?" : "Cập nhật trạng thái bài đăng?", message: deleting ? `Bài “${post.tieuDe}” sẽ bị xóa khỏi hệ thống và không thể hiển thị lại.` : `Tin “${post.tieuDe}” sẽ chuyển sang trạng thái “${statusLabel[selectedStatus]}”.`, confirmLabel: deleting ? "Xóa bài" : "Cập nhật", tone: deleting ? "danger" : "primary" })) return;
    setBusy(true);
    try {
      await baiDangApi.capNhatTrangThaiQuanTri(post.id, selectedStatus, selectedStatus === "BiTuChoi" ? rejectReason.trim() : undefined);
      notifyAdminPostStatsUpdated();
      if (deleting) {
        toast("Đã xóa bài đăng.", "ok");
        navigate(returnPath, { replace: true });
        return;
      }
      setPost({ ...post, trangThai: selectedStatus, lyDoTuChoi: null });
      setSelectedStatus(selectedStatus === "DaAn" ? "DaAn" : "DaDuyet");
      toast(selectedStatus === "DaDuyet" ? "Đã duyệt bài thành công" : "Đã cập nhật trạng thái bài đăng.", "ok");
    } catch (failure) {
      toast(getErrorMessage(failure), "error");
    } finally {
      setBusy(false);
    }
  };

  const backButton = (
    <Link
      to={returnPath}
      className="inline-flex items-center gap-space-xs rounded-lg border border-outline-variant bg-surface-container-lowest px-space-md py-space-sm font-button-text text-button-text text-on-surface hover:bg-surface-container-low"
    >
      <MaterialIcon name="arrow_back" size={18} />
      Quay lại danh sách
    </Link>
  );

  if (loading) return <AdminSkeleton variant="detail" label="Đang tải bài đăng" />;
  if (!post) {
    return (
      <main className="mx-auto flex w-full max-w-7xl flex-col items-start gap-space-md p-space-xl">
        <ErrorBox message={error ?? "Không tìm thấy bài đăng."} />
        {backButton}
      </main>
    );
  }

  const badge = TRANG_THAI_BAI_DANG_BADGE[post.trangThai] ?? TRANG_THAI_BAI_DANG_BADGE.DaAn;
  const readOnly = post.trangThai === "BiTuChoi" || post.trangThai === "XoaBai";
  const media = post.danhSachMedia?.length
    ? post.danhSachMedia
    : post.anhs.map((duongDan) => ({ duongDan, laVideo: false }));
  const address = [post.khuVuc, post.diaChiChiTiet].filter((value, index, values) => value && values.indexOf(value) === index);

  return (
    <main className="mx-auto flex w-full max-w-7xl flex-col gap-space-lg px-margin py-space-lg">
      <header className="flex flex-wrap items-center justify-between gap-space-md">
        <div className="flex flex-wrap items-center gap-space-md">
          <span className={`inline-flex items-center gap-space-xs rounded-full px-space-sm py-space-xs font-caption-bold text-caption-bold ${badge.badge}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`} />
            {TRANG_THAI_BAI_DANG[post.trangThai] ?? post.trangThai}
          </span>
          <time dateTime={post.ngayDang} className="text-caption text-on-surface-variant">Gửi lúc {formatDateTime(post.ngayDang)}</time>
        </div>
        {backButton}
      </header>

      <div className="grid items-start gap-space-lg lg:grid-cols-[minmax(0,1.6fr)_minmax(20rem,1fr)]">
        <div className="flex min-w-0 flex-col gap-space-lg">
          <PostGallery media={media.length ? media : [{ duongDan: "", laVideo: false }]} title={post.tieuDe} />
          <section className="rounded-xl bg-surface-container-lowest p-space-lg shadow-[0_2px_12px_rgba(0,0,0,0.05)]">
            <h1 className="mb-space-sm mt-0 font-headline-2 text-headline-2 text-on-surface">{post.tieuDe}</h1>
            <p className="m-0 font-price-lg text-price-lg text-error">{formatPrice(post.giaTien)}</p>
            {post.coThuongLuong && <span className="mt-space-xs inline-block rounded-full bg-tertiary-fixed px-space-sm py-space-2xs font-caption-bold text-caption-bold text-on-tertiary-fixed">Có thương lượng</span>}
          </section>
          <section className="rounded-xl bg-surface-container-lowest p-space-lg shadow-[0_2px_12px_rgba(0,0,0,0.05)]">
            <h2 className="mb-space-sm mt-0 font-headline-3 text-headline-3 text-on-surface">Thông số kỹ thuật</h2>
            {post.thuocTinhs?.length ? (
              <dl className="m-0 grid grid-cols-2 gap-space-md">
                {post.thuocTinhs.map((item) => (
                  <div key={item.idThuocTinh} className="flex flex-col gap-space-2xs">
                    <dt className="font-caption text-caption text-on-surface-variant">{item.tenThuocTinh}</dt>
                    <dd className="m-0 font-caption-bold text-caption-bold text-on-surface">{item.giaTri}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <p className="m-0 font-body-2 text-body-2 text-on-surface-variant">Tin không có thông số kỹ thuật.</p>
            )}
          </section>
          <section className="rounded-xl bg-surface-container-lowest p-space-lg shadow-[0_2px_12px_rgba(0,0,0,0.05)]">
            <h2 className="mb-space-sm mt-0 font-headline-3 text-headline-3 text-on-surface">Mô tả</h2>
            <p className="m-0 whitespace-pre-line font-body-2 text-body-2 leading-relaxed text-on-surface">{post.noiDung}</p>
          </section>
          <section className="rounded-xl bg-surface-container-lowest p-space-lg shadow-[0_2px_12px_rgba(0,0,0,0.05)]">
            <h2 className="mb-space-sm mt-0 font-headline-3 text-headline-3 text-on-surface">Địa chỉ giao dịch</h2>
            <p className="m-0 font-body-2 text-body-2 text-on-surface">{address.length ? address.join(", ") : "Chưa cung cấp"}</p>
          </section>
        </div>
        <aside className="flex flex-col gap-space-lg">
          <ReviewSellerCard
            image={post.nguoiBan?.anhNguoiDung}
            name={post.nguoiBan?.hoTen || post.tenNguoiDang}
            phone={post.soDienThoaiLienHe}
            region={post.khuVuc}
          />
          {readOnly ? (
            <section className="rounded-xl bg-surface-container-lowest p-space-lg shadow-[0_2px_12px_rgba(0,0,0,0.05)]">
              <h2 className="mb-space-sm mt-0 font-headline-3 text-headline-3 text-on-surface">Thông tin trạng thái</h2>
              <p className="m-0 text-body-2 text-on-surface-variant">
                {post.trangThai === "BiTuChoi"
                  ? "Bài đăng đã bị từ chối và không thể chỉnh sửa."
                  : "Bài đăng đã bị xóa bởi quản trị viên và không thể chỉnh sửa."}
              </p>
              {post.trangThai === "BiTuChoi" && post.lyDoTuChoi && (
                <p className="mb-0 mt-space-sm whitespace-pre-line text-caption text-error">Lý do từ chối: {post.lyDoTuChoi}</p>
              )}
            </section>
          ) : (
            <ReviewDecisionPanel
              status={post.trangThai}
              reason={post.lyDoTuChoi}
              selectedStatus={selectedStatus}
              rejectReason={rejectReason}
              busy={busy}
              onStatusChange={setSelectedStatus}
              onReasonChange={setRejectReason}
              onSubmit={submitDecision}
            />
          )}
        </aside>
      </div>
    </main>
  );
}
