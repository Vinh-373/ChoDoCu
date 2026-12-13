import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Icon from "../components/common/Icon";

type ConfirmOptions = {
  title: string;
  message: string;
  confirmLabel?: string;
  tone?: "primary" | "danger";
};
type PendingConfirm = ConfirmOptions & { resolve: (confirmed: boolean) => void };
const AdminConfirmContext = createContext<((options: ConfirmOptions) => Promise<boolean>) | null>(null);

export function AdminConfirmProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const confirm = useCallback((options: ConfirmOptions) => new Promise<boolean>((resolve) => setPending({ ...options, resolve })), []);
  const close = (confirmed: boolean) => {
    pending?.resolve(confirmed);
    setPending(null);
  };
  useEffect(() => {
    if (!pending) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") close(false); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pending]);

  return <AdminConfirmContext.Provider value={confirm}>
    {children}
    {pending && createPortal(
      <div className="admin-confirm-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) close(false); }}>
        <section className="admin-confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="admin-confirm-title" aria-describedby="admin-confirm-message">
          <span className={`admin-confirm-icon${pending.tone === "danger" ? " danger" : ""}`}><Icon name={pending.tone === "danger" ? "trash" : "info"} size={22} /></span>
          <h2 id="admin-confirm-title">{pending.title}</h2>
          <p id="admin-confirm-message">{pending.message}</p>
          <footer>
            <button type="button" className="admin-category-action" onClick={() => close(false)}>Hủy</button>
            <button type="button" className={`admin-category-action primary${pending.tone === "danger" ? " danger" : ""}`} onClick={() => close(true)}>{pending.confirmLabel ?? "Xác nhận"}</button>
          </footer>
        </section>
      </div>, document.body,
    )}
  </AdminConfirmContext.Provider>;
}

export function useAdminConfirm() {
  const confirm = useContext(AdminConfirmContext);
  if (!confirm) throw new Error("useAdminConfirm phải được dùng bên trong AdminConfirmProvider.");
  return confirm;
}
