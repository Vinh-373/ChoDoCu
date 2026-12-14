import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { danhMucApi } from "../../api/danhMuc";
import Icon from "../../components/common/Icon";
import { Empty, ErrorBox } from "../../components/common/State";
import AdminSkeleton from "../../components/admin/AdminSkeleton";
import { useToast } from "../../contexts/ToastContext";
import { useAdminConfirm } from "../../contexts/AdminConfirmContext";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { useFetch } from "../../hooks/useFetch";
import { getErrorMessage } from "../../utils/error";
import type { DanhMuc, DanhMucThuocTinh } from "../../types";

const isActive = (category: DanhMuc) => category.trangThai === "HoatDong";

export default function AdminCategories() {
  useDocumentTitle("Quản lý danh mục");
  const toast = useToast();
  const confirm = useAdminConfirm();
  const { data, loading, error, reload: reloadCategories } = useFetch(() => danhMucApi.danhSachQuanTri(), []);
  const totalStat = useFetch(() => danhMucApi.tongSo(), []);
  const activeStat = useFetch(() => danhMucApi.soDangHoatDong(), []);
  const inactiveStat = useFetch(() => danhMucApi.soNgungHoatDong(), []);
  const rootStat = useFetch(() => danhMucApi.soDanhMucChinh(), []);
  const [pageRefreshing, setPageRefreshing] = useState(false);
  const pageRefreshStartedAt = useRef(0);
  const [tableRefreshing, setTableRefreshing] = useState(false);
  const [categorySearch, setCategorySearch] = useState("");
  const [rowMutationBusy, setRowMutationBusy] = useState(false);
  const [statCycle, setStatCycle] = useState(0);
  const statsLoading = totalStat.loading || activeStat.loading || inactiveStat.loading || rootStat.loading;
  const initialPageLoading = (data === null && loading)
    || (totalStat.data === null && totalStat.loading)
    || (activeStat.data === null && activeStat.loading)
    || (inactiveStat.data === null && inactiveStat.loading)
    || (rootStat.data === null && rootStat.loading);
  const reloadStats = () => { totalStat.reload(); activeStat.reload(); inactiveStat.reload(); rootStat.reload(); };
  const reload = () => { pageRefreshStartedAt.current = performance.now(); setPageRefreshing(true); setStatCycle((cycle) => cycle + 1); reloadCategories(); reloadStats(); };
  const reloadAfterRowChange = () => { setStatCycle((cycle) => cycle + 1); reloadCategories(); reloadStats(); };
  const [name, setName] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState("");
  const [parent, setParent] = useState("");
  const [busy, setBusy] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<DanhMuc | null>(null);
  const [editingCategory, setEditingCategory] = useState<DanhMuc | null>(null);
  const [editName, setEditName] = useState("");
  const [editImageFile, setEditImageFile] = useState<File | null>(null);
  const [editImagePreview, setEditImagePreview] = useState("");
  const [editParent, setEditParent] = useState("");
  const [editStatus, setEditStatus] = useState("HoatDong");
  const [collapsed, setCollapsed] = useState<Set<number>>(() => new Set());
  const [attributesByCategory, setAttributesByCategory] = useState<Record<number, DanhMucThuocTinh[]>>({});
  const [attributesLoadingFor, setAttributesLoadingFor] = useState<number | null>(null);
  const [attributesErrorFor, setAttributesErrorFor] = useState<number | null>(null);
  const [allAttributes, setAllAttributes] = useState<DanhMucThuocTinh[]>([]);
  const [selectedAttributeIds, setSelectedAttributeIds] = useState<number[]>([]);
  const [attributeSearch, setAttributeSearch] = useState("");
  const [attributePickerOpen, setAttributePickerOpen] = useState(false);

  useEffect(() => {
    if (!imageFile) { setImagePreview(""); return; }
    const preview = URL.createObjectURL(imageFile);
    setImagePreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [imageFile]);

  useEffect(() => {
    if (!editImageFile) { setEditImagePreview(""); return; }
    const preview = URL.createObjectURL(editImageFile);
    setEditImagePreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [editImageFile]);

  useEffect(() => {
    if (!pageRefreshing || loading || statsLoading) return;
    const minimumDuration = 800;
    const remaining = Math.max(0, minimumDuration - (performance.now() - pageRefreshStartedAt.current));
    if (remaining === 0) {
      setPageRefreshing(false);
      return;
    }
    const timer = window.setTimeout(() => setPageRefreshing(false), remaining);
    return () => window.clearTimeout(timer);
  }, [pageRefreshing, loading, statsLoading]);

  useEffect(() => {
    if (tableRefreshing && !rowMutationBusy && !loading) setTableRefreshing(false);
  }, [tableRefreshing, rowMutationBusy, loading]);

  useEffect(() => {
    if (!selectedCategory && !editingCategory) return;
    const htmlOverflow = document.documentElement.style.overflow;
    const bodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = htmlOverflow;
      document.body.style.overflow = bodyOverflow;
    };
  }, [selectedCategory, editingCategory]);

  const loadAttributes = async (categoryId: number): Promise<DanhMucThuocTinh[]> => {
    setAttributesLoadingFor(categoryId);
    setAttributesErrorFor(null);
    try {
      const attributes = await danhMucApi.layThuocTinh(categoryId);
      setAttributesByCategory((current) => ({ ...current, [categoryId]: attributes }));
      return attributes;
    } catch (err) {
      setAttributesErrorFor(categoryId);
      toast(getErrorMessage(err), "error");
      return [];
    } finally {
      setAttributesLoadingFor(null);
    }
  };

  const loadAllAttributes = async () => {
    try { setAllAttributes(await danhMucApi.layTatCaThuocTinh()); }
    catch (err) { toast(getErrorMessage(err), "error"); }
  };

  const categoryAttributes = (categoryId: number | null) => categoryId ? attributesByCategory[categoryId] ?? [] : [];
  const addCreatedAttribute = (attribute: DanhMucThuocTinh) => {
    setAllAttributes((current) => current.some((item) => item.id === attribute.id) ? current : [...current, attribute]);
    setSelectedAttributeIds((current) => current.includes(attribute.id) ? current : [...current, attribute.id]);
  };

  const removeCategoryAttribute = async (category: DanhMuc, attribute: DanhMucThuocTinh) => {
    if (!await confirm({
      title: "Bỏ thuộc tính khỏi danh mục?",
      message: `Thuộc tính “${attribute.tenThuocTinh}” sẽ không còn dùng cho danh mục “${category.tenDanhMuc}”. Dữ liệu đã lưu trong bài đăng không bị xóa.`,
      confirmLabel: "Bỏ thuộc tính",
      tone: "danger",
    })) return;

    try {
      const remainingIds = categoryAttributes(category.id)
        .filter((item) => item.id !== attribute.id)
        .map((item) => item.id);
      const updated = await danhMucApi.ganThuocTinh(category.id, remainingIds);
      setAttributesByCategory((current) => ({ ...current, [category.id]: updated }));
      setSelectedAttributeIds((current) => current.filter((id) => id !== attribute.id));
      toast("Đã bỏ thuộc tính khỏi danh mục.", "ok");
    } catch (error) {
      toast(getErrorMessage(error), "error");
    }
  };

  const visibleRows = useMemo(() => {
    const rows: { category: DanhMuc; depth: number }[] = [];
    const visit = (categories: DanhMuc[], depth: number, hidden: boolean) => categories.forEach((category) => {
      if (!hidden) rows.push({ category, depth });
      visit(category.danhMucCons ?? [], depth + 1, hidden || collapsed.has(category.id));
    });
    visit(data ?? [], 0, false);
    return rows;
  }, [data, collapsed]);

  const searchRows = useMemo(() => {
    const query = categorySearch.trim().toLocaleLowerCase("vi").replace(/đ/g, "d").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (!query) return visibleRows.map((row) => ({ ...row, isContext: false }));
    const rows: { category: DanhMuc; depth: number; isContext: boolean }[] = [];
    const visit = (categories: DanhMuc[], depth: number): { category: DanhMuc; depth: number; isContext: boolean }[] => {
      const matches: { category: DanhMuc; depth: number; isContext: boolean }[] = [];
      categories.forEach((category) => {
        const childMatches = visit(category.danhMucCons ?? [], depth + 1);
        const normalizedName = category.tenDanhMuc.toLocaleLowerCase("vi").replace(/đ/g, "d").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        const ownMatch = normalizedName.includes(query);
        if (ownMatch || childMatches.length) {
          matches.push({ category, depth, isContext: !ownMatch });
          matches.push(...childMatches);
        }
      });
      return matches;
    };
    rows.push(...visit(data ?? [], 0));
    return rows;
  }, [categorySearch, data, visibleRows]);

  const flattened = useMemo(() => {
    const rows: { category: DanhMuc; depth: number }[] = [];
    const visit = (categories: DanhMuc[], depth: number) => categories.forEach((category) => {
      rows.push({ category, depth });
      visit(category.danhMucCons ?? [], depth + 1);
    });
    visit(data ?? [], 0);
    return rows;
  }, [data]);
  const hasInactiveAncestor = (category: DanhMuc) => {
    let parentId = category.idDanhMucCha;
    while (parentId !== null) {
      const parentCategory = flattened.find(({ category: candidate }) => candidate.id === parentId)?.category;
      if (!parentCategory) return false;
      if (!isActive(parentCategory)) return true;
      parentId = parentCategory.idDanhMucCha;
    }
    return false;
  };
  const stats = {
    total: totalStat.data ?? 0,
    active: activeStat.data ?? 0,
    inactive: inactiveStat.data ?? 0,
    roots: rootStat.data ?? 0,
    children: Math.max(0, (totalStat.data ?? 0) - (rootStat.data ?? 0)),
  };
  const selectedEditParent = flattened.find(({ category }) => category.id === Number(editParent))?.category;
  const editStatusBlockedByParent = Boolean(editParent && (!selectedEditParent || !isActive(selectedEditParent) || hasInactiveAncestor(selectedEditParent)));

  const run = async (fn: () => Promise<unknown>, okMsg: string, scope: "page" | "table" = "page") => {
    setBusy(true);
    if (scope === "table") { setRowMutationBusy(true); setTableRefreshing(true); }
    try {
      await fn();
      toast(okMsg, "ok");
      if (scope === "table") reloadAfterRowChange(); else reload();
    } catch (err) {
      if (scope === "table") setTableRefreshing(false);
      toast(getErrorMessage(err), "error");
    } finally {
      setBusy(false);
      if (scope === "table") setRowMutationBusy(false);
    }
  };

  const add = async (e: FormEvent) => {
    e.preventDefault();
    if (!await confirm({ title: "Thêm danh mục mới?", message: `Danh mục “${name.trim()}” sẽ được thêm vào hệ thống.`, confirmLabel: "Thêm danh mục" })) return;
    setBusy(true);
    try {
      const anhDanhMuc = imageFile ? await danhMucApi.taiAnh(imageFile) : null;
      await danhMucApi.tao({ idDanhMucCha: parent ? Number(parent) : null, tenDanhMuc: name.trim(), anhDanhMuc, idsThuocTinh: parent ? selectedAttributeIds : [] });
      toast("Đã thêm danh mục.", "ok");
      reload(); setName(""); setImageFile(null); setParent(""); setSelectedAttributeIds([]);
    } catch (err) { toast(getErrorMessage(err), "error"); }
    finally { setBusy(false); }
  };

  const beginEdit = (category: DanhMuc) => {
    setEditingCategory(category);
    setEditName(category.tenDanhMuc);
    setEditImageFile(null);
    setEditParent(category.idDanhMucCha ? String(category.idDanhMucCha) : "");
    setEditStatus(category.trangThai);
    setSelectedAttributeIds(category.idDanhMucCha ? (attributesByCategory[category.id] ?? []).map((attribute) => attribute.id) : []);
    void loadAllAttributes();
    if (!attributesByCategory[category.id]) void loadAttributes(category.id).then((attributes) => setSelectedAttributeIds(attributes.map((attribute) => attribute.id)));
    setAttributePickerOpen(false);
    setAttributeSearch("");
  };
  const saveEdit = async (event: FormEvent) => {
    event.preventDefault();
    if (!editingCategory) return;
    if (!await confirm({ title: "Lưu thay đổi danh mục?", message: `Thông tin danh mục “${editName.trim()}” sẽ được cập nhật.`, confirmLabel: "Lưu thay đổi" })) return;
    if (editStatusBlockedByParent && editStatus !== editingCategory.trangThai) {
      toast("Hãy hiện danh mục cha trước khi đổi trạng thái danh mục con.", "error");
      return;
    }
    setBusy(true);
    try {
      const idsThuocTinh = editParent ? selectedAttributeIds : [];
      const anhDanhMuc = editImageFile ? await danhMucApi.taiAnh(editImageFile) : editingCategory.anhDanhMuc;
      await danhMucApi.capNhat(editingCategory.id, { tenDanhMuc: editName.trim(), anhDanhMuc, trangThai: editStatus, idDanhMucCha: editParent ? Number(editParent) : null, idsThuocTinh });
      const updated = allAttributes.filter((attribute) => idsThuocTinh.includes(attribute.id));
      setAttributesByCategory((current) => ({ ...current, [editingCategory.id]: updated }));
      toast("Đã cập nhật danh mục và thuộc tính.", "ok");
      reload(); setEditingCategory(null); setEditImageFile(null);
    } catch (err) { toast(getErrorMessage(err), "error"); }
    finally { setBusy(false); }
  };
  const toggleStatus = async (category: DanhMuc) => {
    if (hasInactiveAncestor(category)) {
      toast("Hãy hiện danh mục cha trước khi đổi trạng thái danh mục con.", "error");
      return;
    }
    const nextStatus = isActive(category) ? "NgungHoatDong" : "HoatDong";
    if (!await confirm({ title: isActive(category) ? "Ẩn danh mục?" : "Hiện danh mục?", message: `Bạn muốn ${isActive(category) ? "ẩn" : "hiện"} danh mục “${category.tenDanhMuc}”?`, confirmLabel: isActive(category) ? "Ẩn danh mục" : "Hiện danh mục", tone: isActive(category) ? "danger" : "primary" })) return;
    void run(() => danhMucApi.capNhat(category.id, { tenDanhMuc: category.tenDanhMuc, anhDanhMuc: category.anhDanhMuc, trangThai: nextStatus, idDanhMucCha: category.idDanhMucCha, idsThuocTinh: category.idDanhMucCha ? undefined : [] }), isActive(category) ? "Đã ẩn danh mục." : "Đã hiện danh mục.", "table");
  };
  const remove = async (category: DanhMuc) => {
    if (await confirm({ title: "Xóa danh mục?", message: `Danh mục “${category.tenDanhMuc}” sẽ bị xóa khỏi hệ thống.`, confirmLabel: "Xóa danh mục", tone: "danger" })) void run(() => danhMucApi.xoa(category.id), "Đã xoá danh mục.");
  };

  if (initialPageLoading || pageRefreshing) return <CategoriesPageSkeleton />;

  return (
    <div className="admin-categories-page">
      <header className="admin-categories-heading">
        <div>
          <span className="admin-categories-eyebrow">DANH MỤC &amp; SẢN PHẨM</span>
          <h1 className="admin-page-title">Quản lý danh mục</h1>
          <p>Dữ liệu danh mục được tải trực tiếp từ cơ sở dữ liệu.</p>
        </div>
        <div className="admin-categories-heading-actions">
          <button type="button" className="admin-category-action" onClick={() => window.print()}><Icon name="download" size={16} /> Xuất Excel</button>
          <button type="button" className="btn btn-sm admin-refresh-button" disabled={loading || busy || pageRefreshing} onClick={reload}><span className={loading || pageRefreshing ? "admin-refresh-icon is-spinning" : "admin-refresh-icon"}><Icon name="refresh" size={15} /></span>{loading || pageRefreshing ? "Đang tải…" : "Làm mới dữ liệu"}</button>
        </div>
      </header>

      <section className="admin-category-stats" aria-label="Thống kê danh mục">
        <article className="admin-category-stat orange"><span>TỔNG DANH MỤC</span><Icon name="grid" size={19} /><strong><AnimatedCount key={`${statCycle}-total-${stats.total}`} value={stats.total} /></strong><small>{stats.roots} danh mục chính · {stats.children} danh mục con</small></article>
        <article className="admin-category-stat green"><span>ĐANG HOẠT ĐỘNG</span><Icon name="check" size={19} /><strong><AnimatedCount key={`${statCycle}-active-${stats.active}`} value={stats.active} /></strong><small>Trạng thái HoatDong</small></article>
        <article className="admin-category-stat red"><span>NGỪNG HOẠT ĐỘNG</span><Icon name="trash" size={19} /><strong><AnimatedCount key={`${statCycle}-inactive-${stats.inactive}`} value={stats.inactive} /></strong><small>Trạng thái NgungHoatDong</small></article>
        <article className="admin-category-stat blue"><span>SỐ DANH MỤC CHÍNH</span><Icon name="grid" size={19} /><strong><AnimatedCount key={`${statCycle}-roots-${stats.roots}`} value={stats.roots} /></strong><small>Bao gồm các danh mục con trực thuộc</small></article>
      </section>

      <div className="admin-category-workspace">
        <section className="admin-category-panel admin-category-list-panel">
          <div className="admin-category-panel-heading"><h2>Danh sách danh mục</h2><p>Toàn bộ danh mục từ DB, bao gồm cả danh mục ngừng hoạt động.</p><div className="admin-category-search"><Icon name="search" size={16} /><input type="search" aria-label="Tìm theo tên danh mục" placeholder="Nhập tên danh mục để tìm…" value={categorySearch} onChange={(event) => setCategorySearch(event.target.value)} />{categorySearch && <button type="button" aria-label="Xóa nội dung tìm kiếm" onClick={() => setCategorySearch("")}><Icon name="x" size={15} /></button>}</div>{categorySearch.trim() && <small className="admin-category-search-count">Tìm thấy {searchRows.filter((row) => !row.isContext).length} danh mục phù hợp</small>}</div>
          {loading || tableRefreshing ? <div className="admin-category-table-wrap"><CategoryTableSkeleton rows={Math.max(visibleRows.length, 5)} /></div> : error ? <ErrorBox message={error} onRetry={reload} /> : !data?.length ? <Empty title="Chưa có danh mục" /> : (
            <div className="admin-category-table-wrap">
              <table className="admin-category-table">
                <thead><tr><th>TÊN / ID DANH MỤC</th><th>CẤP / DANH MỤC CHA</th><th>TRẠNG THÁI</th><th>THAO TÁC</th></tr></thead>
                <tbody>{searchRows.map(({ category, depth, isContext }) => {
                  const childCount = category.danhMucCons?.length ?? 0;
                  const active = isActive(category);
                  const blockedByHiddenParent = hasInactiveAncestor(category);
                  return <tr key={category.id} className={isContext ? "admin-category-search-context" : undefined}>
                    <td><div className={`admin-category-name-cell${depth ? " is-child" : ""}`} style={{ "--category-depth": depth } as React.CSSProperties}>
                      {depth > 0 ? <span className="admin-category-tree-branch">└</span> : childCount > 0 && !categorySearch.trim() ? <button type="button" className={`admin-category-expand${collapsed.has(category.id) ? " is-collapsed" : ""}`} aria-label={`${collapsed.has(category.id) ? "Mở" : "Thu gọn"} danh mục con của ${category.tenDanhMuc}`} aria-expanded={!collapsed.has(category.id)} onClick={() => setCollapsed((current) => { const next = new Set(current); if (next.has(category.id)) next.delete(category.id); else next.add(category.id); return next; })}>⌄</button> : <span className="admin-category-expand-spacer" />}
                      <Icon name={depth ? "image" : "tag"} size={18} /><span className="admin-category-title-group"><strong>{category.tenDanhMuc}</strong><small>#{category.id}{depth === 0 && childCount > 0 ? ` · ${childCount} danh mục con` : ""}</small></span>
                    </div></td>
                    <td>{depth === 0 ? <span className="admin-category-level">Danh mục chính</span> : flattened.find((row) => row.category.id === category.idDanhMucCha)?.category.tenDanhMuc ?? "—"}</td>
                    <td><span className={`admin-category-status${active ? " active" : " inactive"}`}><i />{active ? "Hoạt động" : "Ngừng hoạt động"}</span></td>
                    <td><div className="admin-category-row-actions">
                      <button className={`admin-category-icon-action${selectedCategory?.id === category.id ? " is-selected" : ""}`} type="button" aria-label={`Xem chi tiết ${category.tenDanhMuc}`} title="Xem chi tiết" onClick={() => { if (selectedCategory?.id === category.id) setSelectedCategory(null); else { setSelectedCategory(category); if (category.idDanhMucCha && !attributesByCategory[category.id]) void loadAttributes(category.id); } }}><Icon name="eye" size={16} /></button>
                      {depth === 0 && <button className="admin-category-icon-action" type="button" aria-label={`Thêm danh mục con cho ${category.tenDanhMuc}`} title="Thêm danh mục con" disabled={busy} onClick={() => { setParent(String(category.id)); document.getElementById("category-name")?.focus(); }}><Icon name="plus" size={16} /></button>}
                      <button className="admin-category-icon-action" type="button" aria-label={`Sửa ${category.tenDanhMuc}`} title="Chỉnh sửa" disabled={busy} onClick={() => beginEdit(category)}><Icon name="edit" size={16} /></button>
                      <button className="admin-category-icon-action" type="button" aria-label={blockedByHiddenParent ? `Không thể đổi trạng thái ${category.tenDanhMuc} khi danh mục cha đang ẩn` : active ? `Ẩn ${category.tenDanhMuc}` : `Hiện ${category.tenDanhMuc}`} title={blockedByHiddenParent ? "Hãy hiện danh mục cha trước" : active ? "Ẩn danh mục" : "Hiện danh mục"} disabled={busy || blockedByHiddenParent} onClick={() => toggleStatus(category)}><Icon name={active ? "x" : "check"} size={17} /></button>
                    </div></td>
                  </tr>;
                })}{searchRows.length === 0 && <tr><td colSpan={4} className="admin-category-no-search-results">Không tìm thấy danh mục phù hợp.</td></tr>}</tbody>
              </table>
            </div>
          )}
        </section>

        <form className="admin-category-panel admin-category-form" onSubmit={add}>
          <div className="admin-category-panel-heading"><h2>Thêm danh mục chính</h2><p>Tạo danh mục mới ở cấp chính</p></div>
          <label htmlFor="category-name">Tên danh mục <span>*</span></label>
          <input id="category-name" required maxLength={255} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ví dụ: Điện thoại" />
          <label htmlFor="category-image-file">Ảnh danh mục</label>
          <label className="admin-banner-upload admin-category-image-upload" htmlFor="category-image-file">
            {imagePreview ? <img src={imagePreview} alt="Xem trước ảnh danh mục" /> : <span className="admin-banner-upload-icon"><Icon name="image" size={24} /></span>}
            <strong>{imageFile?.name || "Chọn ảnh từ máy tính"}</strong>
            <span>PNG, JPG hoặc WebP · tối đa 5 MB</span>
          </label>
          <input id="category-image-file" type="file" accept="image/*" hidden onChange={(e) => setImageFile(e.target.files?.[0] ?? null)} />
          {imageFile && <button type="button" className="admin-category-action" onClick={() => setImageFile(null)}>Bỏ ảnh đã chọn</button>}
          <label htmlFor="category-parent">Danh mục cha</label>
          <select id="category-parent" value={parent} onChange={(e) => { setParent(e.target.value); setSelectedAttributeIds([]); setAttributePickerOpen(false); }}><option value="">Không có · Danh mục chính</option>{flattened.filter(({ depth }) => depth === 0).map(({ category }) => <option key={category.id} value={category.id}>{category.tenDanhMuc}</option>)}</select>
          {parent ? <CategoryAttributePanel category={{ tenDanhMuc: name.trim() || "Danh mục con mới", idDanhMucCha: Number(parent) }} attributes={[]} loading={false} failed={false} onRetry={() => undefined} selectable allAttributes={allAttributes} selectedIds={selectedAttributeIds} search={attributeSearch} pickerOpen={attributePickerOpen} onSearch={setAttributeSearch} onTogglePicker={() => { setAttributePickerOpen(!attributePickerOpen); if (!allAttributes.length) void loadAllAttributes(); }} onToggle={(id) => setSelectedAttributeIds((ids) => ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id])} onCreateAttribute={addCreatedAttribute} /> : <p className="admin-category-attributes-message">Danh mục chính không có thuộc tính. Chọn danh mục cha để tạo danh mục con và gán thuộc tính.</p>}
          <div className="admin-category-form-actions"><button className="admin-category-action" type="button" onClick={() => { setName(""); setImageFile(null); setParent(""); setSelectedAttributeIds([]); setAttributePickerOpen(false); }}>Hủy</button><button className="admin-category-action primary" disabled={busy}><Icon name="check" size={16} /> {busy ? "Đang lưu…" : "Thêm danh mục"}</button></div>
        </form>
      </div>

      {selectedCategory && createPortal(<div className="admin-category-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelectedCategory(null); }}><section className="admin-category-detail-modal" role="dialog" aria-modal="true" aria-labelledby="category-detail-title"><header><div><span className="admin-categories-eyebrow">CHI TIẾT DANH MỤC</span><h2 id="category-detail-title">{selectedCategory.tenDanhMuc}</h2><p>Thông tin chi tiết của danh mục được chọn.</p></div><button type="button" className="admin-category-icon-action" aria-label="Đóng" onClick={() => setSelectedCategory(null)}><Icon name="x" size={20} /></button></header><div className="admin-category-detail-body"><div className="admin-category-detail-preview">{selectedCategory.anhDanhMuc ? <img src={selectedCategory.anhDanhMuc} alt={selectedCategory.tenDanhMuc} /> : <Icon name="tag" size={30} />}<span>{selectedCategory.tenDanhMuc}</span></div><dl><div><dt>ID danh mục</dt><dd>#{selectedCategory.id}</dd></div><div><dt>Cấp danh mục</dt><dd>{selectedCategory.idDanhMucCha ? "Danh mục con" : "Danh mục chính"}</dd></div><div><dt>Danh mục cha</dt><dd>{selectedCategory.idDanhMucCha ? flattened.find(({ category }) => category.id === selectedCategory.idDanhMucCha)?.category.tenDanhMuc ?? "—" : "Không có"}</dd></div><div><dt>Trạng thái</dt><dd><span className={`admin-category-status${isActive(selectedCategory) ? " active" : " inactive"}`}><i />{isActive(selectedCategory) ? "Hoạt động" : "Ngừng hoạt động"}</span></dd></div><div><dt>Số danh mục con</dt><dd>{selectedCategory.danhMucCons?.length ?? 0}</dd></div><div><dt>Ảnh danh mục</dt><dd className="admin-category-detail-url">{selectedCategory.anhDanhMuc || "Chưa có ảnh"}</dd></div></dl><CategoryAttributePanel category={selectedCategory} attributes={categoryAttributes(selectedCategory.id)} loading={attributesLoadingFor === selectedCategory.id} failed={attributesErrorFor === selectedCategory.id} onRetry={() => void loadAttributes(selectedCategory.id)} onLoad={() => { if (!attributesByCategory[selectedCategory.id] && attributesLoadingFor !== selectedCategory.id) void loadAttributes(selectedCategory.id); }} onRemove={(attribute) => void removeCategoryAttribute(selectedCategory, attribute)} /></div><footer><button className="admin-category-action" onClick={() => setSelectedCategory(null)}>Đóng</button><button className="admin-category-action primary" onClick={() => { beginEdit(selectedCategory); setSelectedCategory(null); }}><Icon name="edit" size={15} /> Chỉnh sửa danh mục</button></footer></section></div>, document.body)}

      {editingCategory && createPortal(<div className="admin-category-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditingCategory(null); }}><form className="admin-category-panel admin-category-edit-modal" onSubmit={saveEdit} aria-labelledby="edit-category-title"><div className="admin-category-panel-heading"><span className="admin-categories-eyebrow">CHỈNH SỬA DANH MỤC</span><h2 id="edit-category-title">{editingCategory.tenDanhMuc}</h2><p>Cập nhật thông tin và trạng thái danh mục đã chọn.</p></div><div className="admin-category-edit-body"><label htmlFor="edit-category-name">Tên danh mục <span>*</span></label><input id="edit-category-name" required maxLength={255} value={editName} onChange={(e) => setEditName(e.target.value)} /><label htmlFor="edit-category-image-file">Ảnh danh mục</label><label className="admin-banner-upload admin-category-image-upload" htmlFor="edit-category-image-file">{editImagePreview || editingCategory.anhDanhMuc ? <img src={editImagePreview || editingCategory.anhDanhMuc || ""} alt="Xem trước ảnh danh mục" /> : <span className="admin-banner-upload-icon"><Icon name="image" size={24} /></span>}<strong>{editImageFile?.name || (editingCategory.anhDanhMuc ? "Ảnh hiện tại · chọn để thay đổi" : "Chọn ảnh từ máy tính")}</strong><span>PNG, JPG hoặc WebP · tối đa 5 MB</span></label><input id="edit-category-image-file" type="file" accept="image/*" hidden onChange={(e) => setEditImageFile(e.target.files?.[0] ?? null)} />{editImageFile && <button type="button" className="admin-category-action" onClick={() => setEditImageFile(null)}>Bỏ ảnh đã chọn</button>}<label htmlFor="edit-category-parent">Danh mục cha</label><select id="edit-category-parent" value={editParent} disabled={editingCategory.idDanhMucCha === null} onChange={(e) => { setEditParent(e.target.value); setSelectedAttributeIds([]); }}><option value="">Danh mục chính</option>{flattened.filter(({ category, depth }) => depth === 0 && category.id !== editingCategory.id).map(({ category }) => <option key={category.id} value={category.id}>{category.tenDanhMuc}</option>)}</select><p className="admin-category-status-lock-hint">Danh mục con chỉ có thể thuộc danh mục chính.</p>{editingCategory.idDanhMucCha === null && <p className="admin-category-status-lock-hint">Danh mục chính không thể chuyển thành danh mục con.</p>}<label htmlFor="edit-category-status">Trạng thái</label><select id="edit-category-status" value={editStatus} onChange={(e) => setEditStatus(e.target.value)} disabled={editStatusBlockedByParent}><option value="HoatDong">Hoạt động</option><option value="NgungHoatDong">Ngừng hoạt động</option></select>{editStatusBlockedByParent && <p className="admin-category-status-lock-hint">Hãy hiện danh mục cha trước khi đổi trạng thái danh mục này.</p>}<CategoryAttributePanel category={{ ...editingCategory, idDanhMucCha: editParent ? Number(editParent) : null }} attributes={categoryAttributes(editingCategory.id)} loading={attributesLoadingFor === editingCategory.id} failed={attributesErrorFor === editingCategory.id} onRetry={() => void loadAttributes(editingCategory.id)} onLoad={() => { if (!attributesByCategory[editingCategory.id] && attributesLoadingFor !== editingCategory.id) void loadAttributes(editingCategory.id); }} selectable allAttributes={allAttributes} selectedIds={selectedAttributeIds} search={attributeSearch} pickerOpen={attributePickerOpen} onSearch={setAttributeSearch} onTogglePicker={() => { setAttributePickerOpen(!attributePickerOpen); if (!allAttributes.length) void loadAllAttributes(); }} onToggle={(id) => setSelectedAttributeIds((ids) => ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id])} onCreateAttribute={addCreatedAttribute} onRemove={(attribute) => setSelectedAttributeIds((ids) => ids.filter((id) => id !== attribute.id))} /></div><div className="admin-category-form-actions"><button className="admin-category-action" type="button" onClick={() => { setEditingCategory(null); setEditImageFile(null); }}>Hủy</button><button className="admin-category-action primary" disabled={busy}><Icon name="check" size={16} /> Lưu thay đổi</button></div></form></div>, document.body)}
    </div>
  );
}

function CategoryAttributePanel({
  category, attributes, loading, failed, onRetry, selectable = false, allAttributes = [], selectedIds = [], search = "", pickerOpen = false,
  onSearch, onTogglePicker, onToggle, onCreateAttribute, onRemove,
}: {
  category: Pick<DanhMuc, "tenDanhMuc"> & Partial<Pick<DanhMuc, "idDanhMucCha">>; attributes: DanhMucThuocTinh[]; loading: boolean; failed: boolean; onRetry: () => void; onLoad?: () => void;
  selectable?: boolean; allAttributes?: DanhMucThuocTinh[]; selectedIds?: number[]; search?: string; pickerOpen?: boolean;
  onSearch?: (value: string) => void; onTogglePicker?: () => void; onToggle?: (id: number) => void; onCreateAttribute?: (attribute: DanhMucThuocTinh) => void; onRemove?: (attribute: DanhMucThuocTinh) => void;
}) {
  const [createOpen, setCreateOpen] = useState(false);
  const [createdMessage, setCreatedMessage] = useState("");
  const [createdMessageVersion, setCreatedMessageVersion] = useState(0);
  useEffect(() => {
    if (!createdMessage) return;
    const timer = window.setTimeout(() => setCreatedMessage(""), 3500);
    return () => window.clearTimeout(timer);
  }, [createdMessage, createdMessageVersion]);
  const list = selectable
    ? pickerOpen
      ? allAttributes.filter((attribute) => attribute.tenThuocTinh.toLocaleLowerCase("vi").includes(search.toLocaleLowerCase("vi")))
      : allAttributes.filter((attribute) => selectedIds.includes(attribute.id))
    : attributes;
  if (category.idDanhMucCha === null) return <section className="admin-category-attributes-section"><header><div><h3>Thuộc tính danh mục</h3><p>{category.tenDanhMuc}</p></div></header><p className="admin-category-attributes-message">Danh mục chính không có thuộc tính.</p></section>;
  return <section className="admin-category-attributes-section"><header><div><h3>Thuộc tính danh mục</h3><p>{category.tenDanhMuc} · {selectable ? `${selectedIds.length} đã chọn` : `${attributes.length} thuộc tính`}</p></div>{selectable && <div className="admin-category-attribute-actions"><button type="button" className="admin-category-action" onClick={onTogglePicker}><Icon name="plus" size={14} />{pickerOpen ? "Đóng lựa chọn" : "Chọn thuộc tính"}</button><button type="button" className="admin-category-action primary" onClick={() => setCreateOpen((open) => !open)}><Icon name="plus" size={14} />{createOpen ? "Đóng biểu mẫu" : "Thêm thuộc tính mới"}</button></div>}</header>
    {selectable && createOpen && <CreateCategoryAttributeForm onCreated={(attribute) => { onCreateAttribute?.(attribute); setCreatedMessage(`Đã tạo thuộc tính “${attribute.tenThuocTinh}” và thêm vào danh sách của danh mục. Bấm “Lưu thay đổi” để hoàn tất.`); setCreatedMessageVersion((version) => version + 1); setCreateOpen(false); }} />}
    {createdMessage && <p className="admin-category-attribute-success" role="status"><Icon name="check" size={16} />{createdMessage}</p>}
    {loading ? <p className="admin-category-attributes-message">Đang tải danh sách thuộc tính…</p> : failed ? <div className="admin-category-attributes-message error">Không tải được thuộc tính. <button type="button" onClick={onRetry}>Thử lại</button></div> : !selectable && attributes.length === 0 ? <p className="admin-category-attributes-message">Danh mục này chưa có thuộc tính.</p> : selectable && allAttributes.length === 0 ? <p className="admin-category-attributes-message">Chưa có thuộc tính khả dụng trong hệ thống.</p> : null}
    {selectable && pickerOpen && <div className="admin-category-attribute-picker"><input type="search" aria-label="Tìm thuộc tính" placeholder="Tìm thuộc tính…" value={search} onChange={(event) => onSearch?.(event.target.value)} /><div className="admin-category-attribute-picker-list">{list.map((attribute) => <label key={attribute.id}><input type="checkbox" checked={selectedIds.includes(attribute.id)} onChange={() => onToggle?.(attribute.id)} /><span><strong>{attribute.tenThuocTinh}</strong><small>{attribute.kieuDuLieu === "LuaChon" ? "Lựa chọn" : attribute.kieuDuLieu === "So" ? "Số" : "Văn bản"} · {attribute.batBuoc ? "Bắt buộc" : "Không bắt buộc"}</small></span></label>)}{list.length === 0 && <p>Không tìm thấy thuộc tính phù hợp.</p>}</div></div>}
    {(!selectable || !pickerOpen) && !loading && !failed && list.length === 0 && selectable && <p className="admin-category-attributes-message">Chưa chọn thuộc tính. Dùng nút “Chọn thêm thuộc tính” để bắt đầu.</p>}
    {(!selectable || !pickerOpen) && !loading && !failed && list.length > 0 && <div className="admin-category-attributes-list">{list.map((attribute) => <article key={attribute.id}><div><strong>{attribute.tenThuocTinh}</strong><span className="admin-category-level">{attribute.kieuDuLieu === "LuaChon" ? "Lựa chọn" : attribute.kieuDuLieu === "So" ? "Số" : "Văn bản"}</span></div>{onRemove ? <button type="button" className="admin-category-icon-action" aria-label={`Bỏ ${attribute.tenThuocTinh} khỏi danh mục`} title="Bỏ khỏi danh mục" onClick={() => onRemove(attribute)}><Icon name="trash" size={15} /></button> : <small>{selectable ? "Đã chọn" : attribute.batBuoc ? "Bắt buộc" : "Không bắt buộc"}</small>}<p>{attribute.danhSachLuaChon.length ? attribute.danhSachLuaChon.map((option) => option.ten).join(" · ") : "Không có giá trị lựa chọn"}</p></article>)}</div>}
  </section>;
}

function CreateCategoryAttributeForm({ onCreated }: { onCreated: (attribute: DanhMucThuocTinh) => void }) {
  const toast = useToast();
  const confirm = useAdminConfirm();
  const [name, setName] = useState("");
  const [type, setType] = useState<"Text" | "So" | "LuaChon">("Text");
  const [required, setRequired] = useState(false);
  const [options, setOptions] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!name.trim()) {
      toast("Vui lòng nhập tên thuộc tính.", "error");
      return;
    }
    const parsedOptions = options.split(/[\n,]/).map((option) => option.trim()).filter(Boolean);
    if (type === "LuaChon" && parsedOptions.length === 0) {
      toast("Vui lòng nhập ít nhất một giá trị lựa chọn.", "error");
      return;
    }
    if (!await confirm({ title: "Thêm thuộc tính danh mục?", message: `Thuộc tính “${name.trim()}” sẽ được tạo và chọn cho danh mục này.`, confirmLabel: "Thêm thuộc tính" })) return;
    setSaving(true);
    try {
      const attribute = await danhMucApi.taoThuocTinh({ tenThuocTinh: name.trim(), kieuDuLieu: type, batBuoc: required, danhSachLuaChon: type === "LuaChon" ? parsedOptions : [] });
      onCreated(attribute);
      setName(""); setType("Text"); setRequired(false); setOptions("");
    } catch (error) {
      toast(getErrorMessage(error), "error");
    } finally {
      setSaving(false);
    }
  };

  return <div className="admin-category-attribute-create">
    <label>Tên thuộc tính<input maxLength={255} value={name} onChange={(event) => setName(event.target.value)} placeholder="Ví dụ: Hãng sản xuất" /></label>
    <label>Kiểu dữ liệu<select value={type} onChange={(event) => setType(event.target.value as "Text" | "So" | "LuaChon")}><option value="Text">Văn bản</option><option value="So">Số</option><option value="LuaChon">Danh sách lựa chọn</option></select></label>
    {type === "LuaChon" && <label className="admin-category-attribute-options">Các giá trị lựa chọn<textarea value={options} onChange={(event) => setOptions(event.target.value)} placeholder={"Mỗi lựa chọn một dòng, ví dụ:\nApple\nSamsung\nKhác"} rows={3} /></label>}
    <label className="admin-category-attribute-required"><input type="checkbox" checked={required} onChange={(event) => setRequired(event.target.checked)} /> Bắt buộc khi đăng tin</label>
    <button type="button" className="admin-category-action primary" disabled={saving} onClick={() => void submit()}><Icon name="check" size={14} />{saving ? "Đang thêm…" : "Tạo và chọn thuộc tính"}</button>
  </div>;
}

function AnimatedCount({ value }: { value: number }) {
  const [displayValue, setDisplayValue] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setDisplayValue(value);
      return;
    }
    const start = performance.now();
    const duration = 850;
    let frame = 0;
    const animate = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(Math.round(value * eased));
      if (progress < 1) frame = requestAnimationFrame(animate);
    };
    frame = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return <>{new Intl.NumberFormat("vi-VN").format(displayValue)}</>;
}

function CategoryTableSkeleton({ rows }: { rows: number }) {
  return <div className="admin-category-table-skeleton" role="status" aria-label="Đang tải danh sách danh mục">
    <div className="admin-category-table-skeleton-head">{Array.from({ length: 4 }, (_, index) => <i key={index} />)}</div>
    {Array.from({ length: rows }, (_, index) => <div className="admin-category-table-skeleton-row" key={index}><i /><i /><i /><i /></div>)}
  </div>;
}

function CategoriesPageSkeleton() {
  return <div className="admin-categories-page admin-category-page-skeleton" role="status" aria-label="Đang tải giao diện quản lý danh mục">
    <header className="admin-categories-heading"><div><i className="skeleton eyebrow" /><i className="skeleton title" /><i className="skeleton subtitle" /></div><div className="admin-categories-heading-actions"><i className="skeleton action" /><i className="skeleton action" /></div></header>
    <section className="admin-category-stats">{Array.from({ length: 4 }, (_, index) => <article className="admin-category-stat" key={index}><i className="skeleton stat-label" /><i className="skeleton stat-icon" /><i className="skeleton stat-number" /><i className="skeleton stat-copy" /></article>)}</section>
    <div className="admin-category-workspace"><section className="admin-category-panel"><i className="skeleton panel-title" /><i className="skeleton panel-subtitle" /><CategoryTableSkeleton rows={6} /></section><section className="admin-category-panel skeleton-form"><i className="skeleton panel-title" /><i className="skeleton panel-subtitle" />{Array.from({ length: 6 }, (_, index) => <i className="skeleton form-line" key={index} />)}</section></div>
  </div>;
}
