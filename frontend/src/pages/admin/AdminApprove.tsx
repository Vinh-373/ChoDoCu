import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { baiDangApi, notifyAdminPostStatsUpdated } from "../../api/baiDang";
import { danhMucApi } from "../../api/danhMuc";
import AdminBulkBar from "../../components/admin/AdminBulkBar";
import AdminPostStats from "../../components/admin/AdminPostStats";
import AdminPostTable from "../../components/admin/AdminPostTable";
import AdminPostTabs, { type AdminPostTab } from "../../components/admin/AdminPostTabs";
import MaterialIcon from "../../components/common/MaterialIcon";
import { ErrorBox } from "../../components/common/State";
import { useToast } from "../../contexts/ToastContext";
import { useAdminConfirm } from "../../contexts/AdminConfirmContext";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { useFetch } from "../../hooks/useFetch";
import type { BaiDangQuanTriResponse, DanhMuc, TrangThaiBaiDang } from "../../types";
import { getErrorMessage } from "../../utils/error";
import RejectPostDialog from "./RejectPostDialog";
import AdminSkeleton from "../../components/admin/AdminSkeleton";
import Icon from "../../components/common/Icon";
import { useBoostDuration } from "../../contexts/BoostDurationContext";

function flattenCategories(categories: DanhMuc[], depth = 0): { id: number; label: string }[] {
  return categories.flatMap((category) => [
    { id: category.id, label: `${"— ".repeat(depth)}${category.tenDanhMuc}` },
    ...flattenCategories(category.danhMucCons ?? [], depth + 1),
  ]);
}

function getTab(value: string | null): AdminPostTab {
  if (value === "all") return "all";
  if (value === "DaDuyet" || value === "BiTuChoi" || value === "DaAn" || value === "DaBan" || value === "XoaBai") return value;
  return "ChoDuyet";
}

export default function AdminApprove() {
  useDocumentTitle("Quản lý tin đăng hệ thống");
  const toast = useToast();
  const confirm = useAdminConfirm();
  const { hours: boostHours, setHours: setBoostHours } = useBoostDuration();
  const [showBoostSettings, setShowBoostSettings] = useState(false);
  const [boostHoursInput, setBoostHoursInput] = useState(String(boostHours));
  const [boostSettingsBusy, setBoostSettingsBusy] = useState(false);
  const [boostSettingsMessage, setBoostSettingsMessage] = useState("");
  const [searchParams, setSearchParams] = useSearchParams();
  const [keyword, setKeyword] = useState("");
  const [debouncedKeyword, setDebouncedKeyword] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [categoryMenuOpen, setCategoryMenuOpen] = useState(false);
  const [hoveredCategoryId, setHoveredCategoryId] = useState<number | null>(null);
  const [dateMenuOpen, setDateMenuOpen] = useState(false);
  const categoryMenuCloseTimer = useRef<number | null>(null);
  const dateMenuCloseTimer = useRef<number | null>(null);
  const [dateOrder, setDateOrder] = useState<"newest" | "oldest">("newest");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [rejectingPosts, setRejectingPosts] = useState<BaiDangQuanTriResponse[] | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [showLayoutSkeleton, setShowLayoutSkeleton] = useState(true);
  const skeletonStartedAt = useRef(Date.now());
  const [showTableSkeleton, setShowTableSkeleton] = useState(true);
  const tableSkeletonStartedAt = useRef(Date.now());

  const tab = getTab(searchParams.get("trangThai"));
  const status = tab === "all" ? undefined : tab as TrangThaiBaiDang;
  const list = useFetch(
    () => baiDangApi.quanTri({
      ...(status ? { trangThai: status } : {}),
      ...(debouncedKeyword ? { keyword: debouncedKeyword } : {}),
      ...(categoryId ? { idDanhMuc: Number(categoryId) } : {}),
      page,
      pageSize,
    }),
    [status, debouncedKeyword, categoryId, page, pageSize],
  );
  const stats = useFetch(() => baiDangApi.thongKeQuanTri(), []);
  const categories = useFetch(() => danhMucApi.layCay(), []);

  useEffect(() => {
    tableSkeletonStartedAt.current = Date.now();
    setShowTableSkeleton(true);
  }, [status, debouncedKeyword, categoryId, page, pageSize, dateOrder]);

  useEffect(() => {
    if (list.loading) return;
    const remaining = Math.max(0, 500 - (Date.now() - tableSkeletonStartedAt.current));
    const timer = window.setTimeout(() => setShowTableSkeleton(false), remaining);
    return () => window.clearTimeout(timer);
  }, [list.loading, status, debouncedKeyword, categoryId, page, pageSize, dateOrder]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedKeyword(keyword.trim()), 350);
    return () => window.clearTimeout(timer);
  }, [keyword]);

  useEffect(() => {
    setSelectedIds([]);
  }, [tab, debouncedKeyword, categoryId, page, pageSize]);

  useEffect(() => {
    if (list.loading || stats.loading) return;
    const remaining = Math.max(0, 700 - (Date.now() - skeletonStartedAt.current));
    const timer = window.setTimeout(() => setShowLayoutSkeleton(false), remaining);
    return () => window.clearTimeout(timer);
  }, [list.loading, stats.loading]);

  const reload = () => {
    skeletonStartedAt.current = Date.now();
    setShowLayoutSkeleton(true);
    list.reload();
    stats.reload();
  };

  const saveBoostDuration = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const hours = Number(boostHoursInput);
    if (!Number.isInteger(hours) || hours < 1 || hours > 720) {
      setBoostSettingsMessage("Nhập thời lượng từ 1 đến 720 giờ.");
      return;
    }
    setBoostSettingsBusy(true);
    setBoostSettingsMessage("");
    try {
      const savedHours = await baiDangApi.capNhatThoiGianDayTin(hours);
      setBoostHours(savedHours);
      setBoostHoursInput(String(savedHours));
      setBoostSettingsMessage(`Đã lưu. Tin được đẩy sẽ được đánh dấu trong ${savedHours} giờ.`);
    } catch (error) {
      setBoostSettingsMessage(getErrorMessage(error, "Không lưu được thời gian đẩy bài."));
    } finally {
      setBoostSettingsBusy(false);
    }
  };

  const changeTab = (nextTab: AdminPostTab) => {
    const next = new URLSearchParams(searchParams);
    next.set("trangThai", nextTab);
    setSearchParams(next, { replace: true });
    setPage(1);
  };

  const processIds = async (ids: number[], action: (id: number) => Promise<void>, label: string, successMessage?: string) => {
    setBusy(true);
    let succeeded = 0;
    let failed = 0;
    for (const id of ids) {
      try {
        await action(id);
        succeeded += 1;
      } catch {
        failed += 1;
      }
    }
    setBusy(false);
    setSelectedIds([]);
    setRejectingPosts(null);
    if (succeeded > 0) notifyAdminPostStatsUpdated();
    const message = successMessage
      ? failed ? `Duyệt thành công ${succeeded}/${ids.length} bài; ${failed} bài không thành công.` : successMessage
      : `${label}: thành công ${succeeded}, thất bại ${failed}.`;
    toast(message, failed ? "error" : "ok");
    reload();
  };

  const approveOne = async (post: BaiDangQuanTriResponse) => {
    if (!await confirm({ title: "Duyệt bài đăng?", message: `Tin ${post.maTin} – “${post.tieuDe}” sẽ được duyệt và hiển thị cho người dùng.`, confirmLabel: "Duyệt tin" })) return;
    await processIds([post.id], (id) => baiDangApi.duyet(id), "Duyệt tin hoàn tất", "Đã duyệt bài thành công");
  };

  const reject = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const reason = rejectReason.trim();
    if (!reason || !rejectingPosts) {
      toast("Vui lòng nhập lý do từ chối.", "error");
      return;
    }
    if (!await confirm({ title: "Từ chối bài đăng?", message: `${rejectingPosts.length} tin đăng sẽ bị từ chối với lý do: “${reason}”.`, confirmLabel: "Từ chối tin", tone: "danger" })) return;
    void processIds(
      rejectingPosts.map((post) => post.id),
      (id) => baiDangApi.tuChoi(id, { lyDo: reason }),
      "Từ chối tin hoàn tất",
    );
  };

  const openRejectDialog = (posts: BaiDangQuanTriResponse[]) => {
    setRejectingPosts(posts);
    setRejectReason("");
  };

  const categoryOptions = flattenCategories(categories.data ?? []);
  const rootCategories = categories.data ?? [];
  const activeCategory = categoryOptions.find((category) => category.id === Number(categoryId));
  const enterMenu = (timer: React.MutableRefObject<number | null>, open: () => void) => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = null;
    open();
  };
  const leaveMenu = (timer: React.MutableRefObject<number | null>, close: () => void) => {
    if (timer.current !== null) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(close, 280);
  };
  const selectedPosts = (list.data?.items ?? []).filter((post) => selectedIds.includes(post.id));
  const sortedPosts = [...(list.data?.items ?? [])].sort((a, b) => {
    const difference = new Date(a.ngayDang).getTime() - new Date(b.ngayDang).getTime();
    return dateOrder === "newest" ? -difference : difference;
  });

  if (showLayoutSkeleton || (list.loading && !list.data && stats.loading)) {
    return <AdminSkeleton variant="posts" label="Đang tải trang quản lý bài đăng" />;
  }

  return (
    <div className="space-y-space-2xl">
      <header className="flex flex-wrap items-start justify-between gap-space-lg">
        <div>
          <h1 className="admin-page-title">Quản lý tin đăng hệ thống</h1>
          <p className="mb-0 mt-space-xs text-body-2 text-on-surface-variant">
            Theo dõi, kiểm duyệt và quản lý trạng thái tin đăng trên toàn hệ thống.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-space-sm">
        <button
          type="button"
          className="btn btn-sm admin-refresh-button"
          onClick={() => { setBoostHoursInput(String(boostHours)); setBoostSettingsMessage(""); setShowBoostSettings((visible) => !visible); }}
        >
          <Icon name="clock" size={15} /> Thời gian đẩy bài
        </button>
        <button
          type="button"
          className="btn btn-sm admin-refresh-button"
          onClick={reload}
          disabled={list.loading || stats.loading}
        >
          <span className={list.loading || stats.loading ? "admin-refresh-icon is-spinning" : "admin-refresh-icon"}><Icon name="refresh" size={15} /></span>
          {list.loading || stats.loading ? "Đang tải…" : "Làm mới dữ liệu"}
        </button>
        </div>
      </header>

      {showBoostSettings && <form onSubmit={saveBoostDuration} className="rounded-xl border border-outline-variant bg-surface-container-lowest p-space-lg">
        <div className="flex flex-wrap items-end justify-between gap-space-lg">
          <div><h2 className="m-0 font-headline-3 text-headline-3 text-on-surface">Thời gian hiển thị tin đã đẩy</h2><p className="mb-0 mt-space-xs text-caption text-on-surface-variant">Cấu hình chung áp dụng cho nhãn “Mới đẩy” và dải tin nổi bật. Hiện tại: {boostHours} giờ.</p></div>
          <label className="grid gap-space-2xs text-caption-bold text-on-surface-variant" htmlFor="boost-duration-hours">Thời lượng (giờ)<input id="boost-duration-hours" type="number" min={1} max={720} step={1} required value={boostHoursInput} onChange={(event) => setBoostHoursInput(event.target.value)} className="min-h-10 rounded-lg border border-outline-variant bg-surface px-space-md font-body-2 text-body-2 text-on-surface" /></label>
          <button type="submit" className="btn btn-sm admin-refresh-button" disabled={boostSettingsBusy}><Icon name="check" size={15} />{boostSettingsBusy ? "Đang lưu…" : "Lưu thời gian"}</button>
        </div>
        {boostSettingsMessage && <p role="status" className="mb-0 mt-space-md rounded-lg bg-surface-container px-space-md py-space-sm text-caption text-on-surface-variant">{boostSettingsMessage}</p>}
      </form>}

      <AdminPostStats stats={stats.data} loading={stats.loading} />
      {stats.error && <ErrorBox message={stats.error} onRetry={stats.reload} />}
      {categories.error && <ErrorBox message={categories.error} onRetry={categories.reload} />}

      <AdminPostTabs value={tab} stats={stats.data} onChange={changeTab} />

      <section className="admin-post-filters flex flex-wrap items-end gap-space-lg rounded-xl border border-outline-variant bg-surface-container-lowest p-space-lg">
        <label className="min-w-[220px] flex-1 text-caption-bold text-on-surface-variant" htmlFor="admin-post-search">
          <span className="admin-post-filter-label">Tìm tin đăng</span>
          <span className="relative block">
            <MaterialIcon name="search" size={20} className="absolute left-space-sm top-1/2 -translate-y-1/2 text-outline" />
            <input
              id="admin-post-search"
              type="search"
              value={keyword}
              onChange={(event) => { setKeyword(event.target.value); setPage(1); }}
              placeholder="Mã tin, tiêu đề, người đăng hoặc SĐT"
              className="w-full rounded-lg border border-outline-variant bg-surface px-space-3xl py-space-sm pl-10 font-body-2 text-body-2 text-on-surface outline-none focus:border-primary"
            />
          </span>
        </label>
        <div className="admin-category-tree-filter text-caption-bold text-on-surface-variant" onMouseLeave={() => leaveMenu(categoryMenuCloseTimer, () => { setCategoryMenuOpen(false); setHoveredCategoryId(null); })}>
          <span className="admin-post-filter-label">Danh mục</span>
          <div className="admin-category-tree-control" onMouseEnter={() => enterMenu(categoryMenuCloseTimer, () => setCategoryMenuOpen(true))}>
            <button type="button" className="admin-category-tree-trigger" aria-expanded={categoryMenuOpen} onClick={() => setCategoryMenuOpen((open) => !open)}>
              {activeCategory?.label.replace(/^—\s*/, "") ?? "Tất cả danh mục"}<MaterialIcon name="expand_more" size={18} />
            </button>
            {categoryMenuOpen && <div className={`admin-category-tree-menu${rootCategories.find((category) => category.id === hoveredCategoryId)?.danhMucCons?.length ? " is-expanded" : ""}`} onMouseEnter={() => enterMenu(categoryMenuCloseTimer, () => setCategoryMenuOpen(true))}>
              <button type="button" className={`admin-category-tree-item${!categoryId ? " is-selected" : ""}`} onMouseEnter={() => setHoveredCategoryId(null)} onClick={() => { setCategoryId(""); setPage(1); setCategoryMenuOpen(false); }}>Tất cả danh mục</button>
              <div className="admin-category-tree-columns">
                <div className="admin-category-tree-roots">{rootCategories.map((category) => (
                  <button key={category.id} type="button" className={`admin-category-tree-item${hoveredCategoryId === category.id ? " is-hovered" : ""}${Number(categoryId) === category.id ? " is-selected" : ""}`} onMouseEnter={() => setHoveredCategoryId(category.id)} onClick={() => { setCategoryId(String(category.id)); setPage(1); setCategoryMenuOpen(false); }}>
                    {category.tenDanhMuc}{category.danhMucCons?.length ? <MaterialIcon name="chevron_right" size={16} /> : null}
                  </button>
                ))}</div>
                {rootCategories.find((category) => category.id === hoveredCategoryId)?.danhMucCons?.length ? <div className="admin-category-tree-children">{rootCategories.find((category) => category.id === hoveredCategoryId)?.danhMucCons.map((child) => (
                  <button key={child.id} type="button" className={`admin-category-tree-item${Number(categoryId) === child.id ? " is-selected" : ""}`} onClick={() => { setCategoryId(String(child.id)); setPage(1); setCategoryMenuOpen(false); }}>{child.tenDanhMuc}</button>
                ))}</div> : null}
              </div>
            </div>}
          </div>
        </div>
        <div className="admin-post-date-filter text-caption-bold text-on-surface-variant" onMouseLeave={() => leaveMenu(dateMenuCloseTimer, () => setDateMenuOpen(false))}>
          <span className="admin-post-filter-label">Sắp xếp theo ngày đăng</span>
          <div className="admin-category-tree-control" onMouseEnter={() => enterMenu(dateMenuCloseTimer, () => setDateMenuOpen(true))}>
            <button type="button" className="admin-category-tree-trigger admin-date-order-trigger" aria-expanded={dateMenuOpen} onClick={() => setDateMenuOpen((open) => !open)}>
              {dateOrder === "newest" ? "Mới nhất" : "Cũ nhất"}<MaterialIcon name="expand_more" size={18} />
            </button>
            {dateMenuOpen && <div className="admin-category-tree-menu admin-date-order-menu" onMouseEnter={() => enterMenu(dateMenuCloseTimer, () => setDateMenuOpen(true))}>
              {([ ["newest", "Mới nhất"], ["oldest", "Cũ nhất"] ] as const).map(([value, label]) => <button key={value} type="button" className={`admin-category-tree-item${dateOrder === value ? " is-selected" : ""}`} onClick={() => { setDateOrder(value); setDateMenuOpen(false); }}>{label}</button>)}
            </div>}
          </div>
        </div>
      </section>

      {selectedPosts.length > 0 && (
        <AdminBulkBar
          selectedCount={selectedPosts.length}
          disabled={busy || list.loading}
          onApprove={async () => { if (await confirm({ title: "Duyệt các bài đăng đã chọn?", message: `${selectedPosts.length} tin sẽ được duyệt và hiển thị cho người dùng.`, confirmLabel: "Duyệt tin" })) void processIds(selectedPosts.map((post) => post.id), (id) => baiDangApi.duyet(id), "Duyệt tin hoàn tất", "Đã duyệt bài thành công"); }}
          onReject={() => openRejectDialog(selectedPosts)}
        />
      )}

      <AdminPostTable
        items={sortedPosts}
        totalCount={list.data?.totalCount ?? 0}
        page={page}
        pageSize={pageSize}
        totalPages={list.data?.totalPages ?? 0}
        loading={list.loading || showTableSkeleton}
        error={list.error}
        selectedIds={selectedIds}
        busy={busy}
        onRetry={list.reload}
        onPageChange={setPage}
        onPageSizeChange={(value) => { setPageSize(value); setPage(1); }}
        onSelectionChange={setSelectedIds}
        onApprove={(post) => void approveOne(post)}
        onReject={(post) => openRejectDialog([post])}
      />

      {rejectingPosts && (
        <RejectPostDialog
          posts={rejectingPosts}
          reason={rejectReason}
          busy={busy}
          onReasonChange={setRejectReason}
          onCancel={() => setRejectingPosts(null)}
          onSubmit={reject}
        />
      )}
    </div>
  );
}
