type Props = { variant?: "content" | "table" | "detail" | "dashboard" | "posts"; label?: string };

export default function AdminSkeleton({ variant = "content", label = "Đang tải dữ liệu" }: Props) {
  if (variant === "posts") {
    return <div className="admin-posts-skeleton" role="status" aria-label={label}>
      <header><div><i /><i /></div><i /></header>
      <div className="admin-posts-skeleton-stats">{Array.from({ length: 4 }, (_, i) => <i key={i} />)}</div>
      <div className="admin-posts-skeleton-tabs"><i /><i /><i /><i /><i /></div>
      <div className="admin-posts-skeleton-filters"><i /><i /></div>
      <div className="admin-skeleton-table"><div className="admin-skeleton-table-head"><i /><i /><i /><i /></div>{Array.from({ length: 6 }, (_, i) => <div className="admin-skeleton-table-row" key={i}><i /><i /><i /><i /></div>)}</div>
    </div>;
  }
  if (variant === "dashboard") {
    return <div className="admin-skeleton-dashboard" role="status" aria-label={label}>
      <span className="admin-skeleton-block dashboard-heading" />
      <div className="admin-skeleton-kpis">{Array.from({ length: 4 }, (_, i) => <span key={i} className="admin-skeleton-block" />)}</div>
      <div className="admin-skeleton-panels"><span className="admin-skeleton-block" /><span className="admin-skeleton-block" /></div>
      <div className="admin-skeleton-panels admin-skeleton-panels-bottom"><span className="admin-skeleton-block" /><span className="admin-skeleton-block" /></div>
    </div>;
  }

  if (variant === "table") {
    return <div className="admin-skeleton-table" role="status" aria-label={label}>
      <div className="admin-skeleton-table-head"><i /><i /><i /><i /></div>
      {Array.from({ length: 5 }, (_, i) => <div className="admin-skeleton-table-row" key={i}><i /><i /><i /><i /></div>)}
    </div>;
  }

  if (variant === "detail") {
    return <div className="admin-skeleton-detail" role="status" aria-label={label}>
      <span className="admin-skeleton-block detail-title" />
      <div><span className="admin-skeleton-block" /><span className="admin-skeleton-block" /></div>
      <span className="admin-skeleton-block detail-media" />
      <span className="admin-skeleton-block detail-copy" />
    </div>;
  }

  return <div className="admin-skeleton-content" role="status" aria-label={label}>
    <span className="admin-skeleton-block content-title" />
    <span className="admin-skeleton-block" />
    <span className="admin-skeleton-block" />
    <span className="admin-skeleton-block short" />
  </div>;
}
