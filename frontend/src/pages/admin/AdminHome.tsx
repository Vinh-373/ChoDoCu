// useEffect tải số liệu sau khi dashboard hiển thị; useState giữ dữ liệu API và trạng thái tải.
import { useEffect, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { adminDashboardApi } from "../../api/adminDashboard";
import type { AdminDashboardActivity, AdminDashboardCategory, AdminDashboardKpis, AdminDashboardOverview, AdminDashboardTransaction } from "../../api/adminDashboard";
import Icon from "../../components/common/Icon";
import AdminSkeleton from "../../components/admin/AdminSkeleton";
import { useAuth } from "../../contexts/AuthContext";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
type Period = "week" | "month" | "year";

// Định dạng số theo tiếng Việt; dấu gạch ngang thể hiện API chưa trả được dữ liệu.
const number = (value: number | null) => value === null ? "—" : new Intl.NumberFormat("vi-VN").format(value);
const monthName = (month: number) => new Intl.DateTimeFormat("vi-VN", { month: "short" }).format(new Date(new Date().getFullYear(), month, 1));
const money = (value: number | null) => value === null ? "—" : `${new Intl.NumberFormat("vi-VN").format(value)} đ`;
const compactMoney = (value: number) => {
  if (value >= 1_000_000_000) return `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 }).format(value / 1_000_000_000)} tỷ`;
  if (value >= 1_000_000) return `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 }).format(value / 1_000_000)} tr`;
  if (value >= 1_000) return `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 }).format(value / 1_000)}k`;
  return `${number(value)} đ`;
};
const percent = (value: number) => `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 }).format(value)}%`;
const dateTime = (value: string) => new Intl.DateTimeFormat("vi-VN", { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
const categoryColors = ["#ff6b00", "#a56800", "#087a4b", "#ffae83", "#527bbd"];

function donutSectorPath(startPercent: number, endPercent: number) {
  const cx = 72;
  const cy = 72;
  const outerRadius = 72;
  const innerRadius = 45.5;
  const span = endPercent - startPercent;
  if (span >= 99.999) {
    return "M72 0 A72 72 0 1 1 72 144 A72 72 0 1 1 72 0 Z M72 26.5 A45.5 45.5 0 1 0 72 117.5 A45.5 45.5 0 1 0 72 26.5 Z";
  }
  const point = (radius: number, percentValue: number) => {
    const angle = (percentValue / 100) * 360 - 90;
    const radians = (angle * Math.PI) / 180;
    return { x: cx + radius * Math.cos(radians), y: cy + radius * Math.sin(radians) };
  };
  const outerStart = point(outerRadius, startPercent);
  const outerEnd = point(outerRadius, endPercent);
  const innerStart = point(innerRadius, startPercent);
  const innerEnd = point(innerRadius, endPercent);
  const largeArc = span > 50 ? 1 : 0;
  return `M${outerStart.x},${outerStart.y} A${outerRadius},${outerRadius} 0 ${largeArc} 1 ${outerEnd.x},${outerEnd.y} L${innerEnd.x},${innerEnd.y} A${innerRadius},${innerRadius} 0 ${largeArc} 0 ${innerStart.x},${innerStart.y} Z`;
}

function AnimatedMetric({ value, format, animationKey, animationDuration = 850, animationDelay = 0 }: { value: number | null; format: (value: number) => string; animationKey: string; animationDuration?: number; animationDelay?: number }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    if (value === null) return;
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      setCount(value);
      return;
    }

    let frame = 0;
    let startTime = 0;
    setCount(0);
    const tick = (time: number) => {
      if (!startTime) startTime = time;
      const progress = Math.min(Math.max((time - startTime - animationDelay) / animationDuration, 0), 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setCount(Math.round(value * eased));
      if (progress < 1) frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [value, animationKey, animationDuration, animationDelay]);

  return <>{value === null ? "—" : format(count)}</>;
}

export default function AdminHome() {
  // Cập nhật tiêu đề tab và lấy thông tin tài khoản/role cho các liên kết phù hợp quyền.
  useDocumentTitle("Tổng quan quản trị");
  const { user, isAdmin } = useAuth();
  const [kpis, setKpis] = useState<AdminDashboardKpis | null>(null);
  const [overview, setOverview] = useState<AdminDashboardOverview | null>(null);
  const [transactions, setTransactions] = useState<AdminDashboardTransaction[]>([]);
  const [activity, setActivity] = useState<AdminDashboardActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshKey, setRefreshKey] = useState(0);
  const [period, setPeriod] = useState<Period>("week");
  const [hoveredMonth, setHoveredMonth] = useState<number | null>(null);
  const [hoveredCategoryIndex, setHoveredCategoryIndex] = useState<number | null>(null);
  const [hoveredRevenueMonth, setHoveredRevenueMonth] = useState<number | null>(null);

  // Tải chuỗi năm và các danh sách dashboard khi vào trang hoặc làm mới.
  useEffect(() => {
    let active = true;
    setLoading(true);
    void Promise.allSettled([
      adminDashboardApi.annual(),
      adminDashboardApi.transactions(),
      adminDashboardApi.activity(),
    ]).then(([annual, recentTransactions, recentActivity]) => {
      if (!active) return;
      if (annual.status === "fulfilled") setOverview(annual.value);
      if (recentTransactions.status === "fulfilled") setTransactions(recentTransactions.value);
      if (recentActivity.status === "fulfilled") setActivity(recentActivity.value);
      setLoading(false);
    });
    return () => { active = false; };
  }, [refreshKey]);

  // Bộ lọc chỉ gọi API KPI riêng, không tải lại biểu đồ hay các danh sách dashboard.
  useEffect(() => {
    let active = true;
    setKpis(null);
    void adminDashboardApi.kpis(period).then((value) => { if (active) setKpis(value); }).catch(() => { if (active) setKpis(null); });
    return () => { active = false; };
  }, [period, refreshKey]);

  const periodLabels: Record<Period, string> = { week: "Tuần này", month: "Tháng này", year: "Năm nay" };
  const cards = [
    { title: "Tổng doanh thu", value: kpis?.doanhThu ?? null, format: money, note: `Thanh toán thành công · ${periodLabels[period]}`, icon: "₫", tone: "orange" },
    { title: "Bài đăng hiện có", value: kpis?.baiDangMoi ?? null, format: (value: number) => number(value), note: `Dữ liệu hệ thống · ${periodLabels[period]}`, icon: "▤", tone: "green" },
    { title: "Người dùng hiện tại", value: kpis?.nguoiDungMoi ?? null, format: (value: number) => number(value), note: `Dữ liệu hệ thống · ${periodLabels[period]}`, icon: "♙", tone: "blue" },
    { title: "Báo cáo bài viết", value: kpis?.baoCaoMoi ?? null, format: (value: number) => number(value), note: `Dữ liệu hệ thống · ${periodLabels[period]}`, icon: "!", tone: "red" },
  ];

  const chartData = Array.from({ length: 12 }, (_, index) => ({
    month: monthName(index),
    users: overview?.theoThang.find((item) => item.thang === index + 1)?.nguoiDung ?? 0,
    posts: overview?.theoThang.find((item) => item.thang === index + 1)?.baiDang ?? 0,
    revenue: overview?.theoThang.find((item) => item.thang === index + 1)?.doanhThu ?? 0,
  }));
  const chartMax = Math.max(1, ...chartData.flatMap((item) => [item.users, item.posts]));
  const chartStep = Math.max(1, Math.ceil(chartMax / 4));
  const chartScaleMax = chartMax + chartStep;
  const chartTicks = Array.from({ length: 6 }, (_, index) => Math.round(chartScaleMax * (1 - index / 5)))
    .filter((tick, index, values) => index === 0 || tick !== values[index - 1]);
  const categories = overview?.theoDanhMuc ?? [];
  const totalCategoryPosts = categories.reduce((sum, category) => sum + category.soBaiDang, 0);
  let donutOffset = 0;
  const categorySlices = categories.map((category, index) => {
    const start = donutOffset;
    donutOffset += totalCategoryPosts ? (category.soBaiDang / totalCategoryPosts) * 100 : 0;
    return { category, index, start, end: donutOffset, path: donutSectorPath(start, donutOffset) };
  }).filter((slice) => slice.end > slice.start);
  const monthlyChartLabel = `Số người dùng và bài đăng theo từng tháng trong năm ${new Date().getFullYear()}`;
  const revenueMax = Math.max(0, ...chartData.map((item) => item.revenue));
  const revenueScaleMax = revenueMax > 0 ? revenueMax * 1.2 : 1;
  const revenueTicks = Array.from({ length: 5 }, (_, index) => revenueScaleMax * (1 - index / 4));
  const revenueX = (index: number) => ((index + 0.5) / 12) * 1000;
  const revenueY = (value: number) => 244 - (value / revenueScaleMax) * 220;
  const revenuePoints = chartData.map((item, index) => ({ x: revenueX(index), y: revenueY(item.revenue) }));
  const revenueLinePath = revenuePoints.reduce((path, point, index, points) => {
    if (index === 0) return `M${point.x},${point.y}`;
    const previous = points[index - 1];
    const beforePrevious = points[index - 2] ?? previous;
    const next = points[index + 1] ?? point;
    const segmentMinY = Math.min(previous.y, point.y);
    const segmentMaxY = Math.max(previous.y, point.y);
    const control1X = previous.x + (point.x - beforePrevious.x) / 6;
    const control1Y = Math.max(segmentMinY, Math.min(segmentMaxY, previous.y + (point.y - beforePrevious.y) / 6));
    const control2X = point.x - (next.x - previous.x) / 6;
    const control2Y = Math.max(segmentMinY, Math.min(segmentMaxY, point.y - (next.y - previous.y) / 6));
    return `${path} C${control1X},${control1Y} ${control2X},${control2Y} ${point.x},${point.y}`;
  }, "");
  const revenueAreaPath = `${revenueLinePath} L${revenueX(11)},244 L${revenueX(0)},244 Z`;

  if (loading)
    return <div className="admin-dashboard"><AdminSkeleton variant="dashboard" label="Đang tải tổng quan quản trị" /></div>;

  return (
    <div className="admin-dashboard">
      {/* Tiêu đề dashboard và bộ chọn thời gian theo mẫu. Bộ chọn hiện là phần trình bày; để lọc thật,
          cần nối lựa chọn ngày vào API dashboard thống kê theo khoảng thời gian. */}
      <div className="admin-dashboard-heading">
        <div>
          <span className="admin-eyebrow">HỆ THỐNG V2.4 · Cập nhật theo dữ liệu hiện có</span>
          <h1 className="admin-page-title">Dashboard Admin Chợ Đồ Cũ</h1>
          <p>Theo dõi hoạt động và xử lý công việc của sàn trong một giao diện.</p>
        </div>
        <div className="admin-dashboard-actions">
          {(["week", "month", "year"] as Period[]).map((item) => <button key={item} type="button" className={`admin-period-button ${period === item ? "is-selected" : ""}`} onClick={() => setPeriod(item)}>{periodLabels[item]}</button>)}
          <button type="button" className="btn btn-sm admin-refresh-button" onClick={() => setRefreshKey((key) => key + 1)} disabled={loading}><span className={loading ? "admin-refresh-icon is-spinning" : "admin-refresh-icon"}><Icon name="refresh" size={15} /></span>{loading ? "Đang tải…" : "Làm mới dữ liệu"}</button>
        </div>
      </div>

      {/* Các chỉ số tổng quan: doanh thu giả lập, tin/người dùng/báo cáo lấy từ backend. */}
      <div className="admin-metric-grid">
        {cards.map((card) => (
          <article className="admin-metric-card" key={card.title}>
            <div className="admin-metric-top"><span>{card.title}</span><span className={`admin-metric-icon ${card.tone}`}>{card.icon}</span></div>
            <strong><AnimatedMetric value={card.value} format={card.format} animationKey={`${refreshKey}-${period}`} /></strong><small>{card.note}</small>
          </article>
        ))}
      </div>

      {/* Hàng biểu đồ: đường xu hướng và phân bố danh mục đều là mẫu vì chưa có API thống kê tương ứng. */}
      <div className="admin-dashboard-grid admin-dashboard-grid-main">
        <section className="admin-widget admin-trend-widget admin-chart-enter">
          <div className="admin-widget-heading"><div><h2>Người dùng và bài đăng theo tháng</h2><p>Số lượng theo 12 tháng · {new Date().getFullYear()}</p></div></div>
          <div className="admin-year-visual" role="img" aria-label={monthlyChartLabel}>
            <div className="admin-monthly-chart">
              <div className="admin-chart-y">{chartTicks.map((tick, index) => {
                const delay = `${(chartTicks.length - index - 1) * 0.12 + 0.3}s`;
                return <span key={index} style={{ animationDelay: delay, "--tick-delay": delay } as CSSProperties}>{number(tick)}</span>;
              })}</div>
              <div className="admin-chart-plot">
                <div className="admin-chart-gridlines">{chartTicks.map((_, index) => <i key={index} />)}</div>
                <div className="admin-monthly-bars">{Array.from({ length: 12 }, (_, index) => {
                  const item = chartData[index];
                  return <div className="admin-monthly-bar-group" key={index}>
                    <i className={`admin-month-bar users${hoveredMonth === index ? " is-highlighted" : ""}`} aria-label={`${monthName(index)}: ${number(item.users)} người dùng`} onMouseEnter={() => setHoveredMonth(index)} onMouseLeave={() => setHoveredMonth(null)} style={{ height: `${item.users / chartScaleMax * 100}%`, minHeight: item.users > 0 ? 2 : 0 }} />
                    <i className={`admin-month-bar posts${hoveredMonth === index ? " is-highlighted" : ""}`} aria-label={`${monthName(index)}: ${number(item.posts)} bài đăng`} onMouseEnter={() => setHoveredMonth(index)} onMouseLeave={() => setHoveredMonth(null)} style={{ height: `${item.posts / chartScaleMax * 100}%`, minHeight: item.posts > 0 ? 2 : 0 }} />
                  </div>;
                })}</div>
                {hoveredMonth !== null && <div className="admin-chart-tooltip" role="tooltip" style={{ left: `${((hoveredMonth + 0.5) / 12) * 100}%` }}><b>Tháng {hoveredMonth + 1}</b><span className="users"><i />Người dùng: {number(chartData[hoveredMonth].users)}</span><span className="posts"><i />Bài đăng: {number(chartData[hoveredMonth].posts)}</span></div>}
              </div>
              <div className="admin-month-labels">{Array.from({ length: 12 }, (_, month) => <span key={month}>{monthName(month)}</span>)}</div>
            </div>
          </div>
          <div className="admin-chart-legend"><span><i className="users" />Người dùng</span><span><i className="posts" />Bài đăng</span></div>
        </section>

        <section className="admin-widget admin-category-widget admin-chart-enter admin-chart-enter-delayed">
          <div className="admin-widget-heading"><div><h2>Phân bố danh mục bài đăng</h2></div><Icon name="tag" size={17} /></div>
          <div className="admin-donut-wrap"><p className="admin-donut-total-label">Tổng bài đăng toàn hệ thống</p><div className="admin-donut"><svg className="admin-donut-svg" viewBox="0 0 144 144" aria-label="Phân bố bài đăng theo danh mục">{[...categorySlices].sort((a, b) => Number(a.index === hoveredCategoryIndex) - Number(b.index === hoveredCategoryIndex)).map(({ category, index, path }) => <path key={category.tenDanhMuc} d={path} fill={categoryColors[index % categoryColors.length]} fillRule="evenodd" className={`admin-donut-slice${hoveredCategoryIndex === index ? " is-hovered" : ""}`} onMouseEnter={() => setHoveredCategoryIndex(index)} onMouseLeave={() => setHoveredCategoryIndex(null)} />)}</svg><div><strong>{hoveredCategoryIndex === null ? <AnimatedMetric value={overview?.tongBaiDangHeThong ?? null} format={number} animationKey={String(refreshKey)} animationDuration={1500} animationDelay={120} /> : number(categories[hoveredCategoryIndex]?.soBaiDang ?? 0)}</strong><small title={hoveredCategoryIndex === null ? "Bài đăng" : categories[hoveredCategoryIndex]?.tenDanhMuc}>{hoveredCategoryIndex === null ? "Bài đăng" : categories[hoveredCategoryIndex]?.tenDanhMuc}</small></div></div></div>
          <ul className="admin-category-list">{categories.map((category: AdminDashboardCategory, index) => <li key={category.tenDanhMuc}><span><i style={{ background: categoryColors[index % categoryColors.length] }} /><span className="admin-category-name" title={category.tenDanhMuc}>{category.tenDanhMuc}</span></span><b>{percent(category.tyLe)}</b></li>)}</ul>
          {isAdmin && <Link className="admin-widget-link" to="/quan-tri/danh-muc">Quản lý danh mục <span>→</span></Link>}
        </section>
      </div>

      <section className="admin-widget admin-revenue-widget admin-chart-enter">
        <div className="admin-widget-heading">
          <div><h2>Doanh thu theo tháng</h2><p>Tổng thanh toán thành công trong 12 tháng · {new Date().getFullYear()}</p></div>
          <span className="admin-revenue-total">Tổng năm <b>{money(chartData.reduce((sum, item) => sum + item.revenue, 0))}</b></span>
        </div>
        <div className="admin-revenue-chart">
          <div className="admin-revenue-y-axis">{revenueTicks.map((tick, index) => <span key={index}>{compactMoney(tick)}</span>)}</div>
          <div className="admin-revenue-plot">
            <svg viewBox="0 0 1000 250" preserveAspectRatio="none" role="img" aria-label={`Biểu đồ miền doanh thu theo tháng năm ${new Date().getFullYear()}`}>
              <defs><linearGradient id="admin-revenue-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#ed7a36" stopOpacity=".38" /><stop offset="100%" stopColor="#ed7a36" stopOpacity=".025" /></linearGradient></defs>
              <g className="admin-revenue-grid">{revenueTicks.map((tick, index) => { const y = revenueY(tick); return <line key={index} x1="0" x2="1000" y1={y} y2={y} />; })}</g>
              {chartData.map((item, index) => <rect key={`hover-${index}`} className="admin-revenue-hit" x={index * (1000 / 12)} y="0" width={1000 / 12} height="250" onMouseEnter={() => setHoveredRevenueMonth(index)} onMouseLeave={() => setHoveredRevenueMonth(null)} aria-label={`${monthName(index)}: ${money(item.revenue)}`} />)}
              {hoveredRevenueMonth !== null && <line className="admin-revenue-guide" x1={revenueX(hoveredRevenueMonth)} x2={revenueX(hoveredRevenueMonth)} y1="8" y2="244" />}
              <path className="admin-revenue-area" d={revenueAreaPath} fill="url(#admin-revenue-fill)" />
              <path pathLength={1} className="admin-revenue-line" d={revenueLinePath} />
              {chartData.map((item, index) => <circle key={`point-${index}`} className={`admin-revenue-point${hoveredRevenueMonth === index ? " is-active" : ""}`} cx={revenueX(index)} cy={revenueY(item.revenue)} r="4" />)}
            </svg>
            {hoveredRevenueMonth !== null && <div className="admin-revenue-tooltip" style={{ left: `${((hoveredRevenueMonth + 0.5) / 12) * 100}%` }}><b>{monthName(hoveredRevenueMonth)}</b><span>{money(chartData[hoveredRevenueMonth].revenue)}</span></div>}
          </div>
          <div className="admin-revenue-months">{chartData.map((item, index) => <span key={index}>{item.month}</span>)}</div>
        </div>
        <div className="admin-revenue-legend"><i /> Doanh thu</div>
      </section>

      {/* Hai danh sách dưới đây là dữ liệu giả: cần API giao dịch quản trị và API nhật ký kiểm duyệt. */}
      <div className="admin-dashboard-grid admin-dashboard-grid-bottom">
        <section className="admin-widget">
          <div className="admin-widget-heading"><div><h2>Giao dịch gần đây</h2><p>Các thanh toán mới nhất trong hệ thống</p></div><span className="admin-demo-tag">Mới nhất</span></div>
          <div className="admin-transaction-list">{transactions.map((item: AdminDashboardTransaction, index) => <div className="admin-transaction" key={item.id}><span className={`admin-rank rank-${index + 1}`}>{index + 1}</span><span className="admin-transaction-name"><b>{item.tenDichVu} · {item.tenNguoiDung}</b><small>{item.maGiaoDich} · {money(item.soTien)} · {dateTime(item.ngayTao)}</small></span><span className="admin-change">{item.trangThai}</span></div>)}</div>
          <div className="admin-widget-footer">Giao dịch gần đây từ hệ thống</div>
        </section>

        <section className="admin-widget">
          <div className="admin-widget-heading"><div><h2>Báo cáo gần đây</h2><p>Hoạt động báo cáo bài đăng mới nhất</p></div><span className="admin-live-dot">● Trực tiếp</span></div>
          <div className="admin-activity-list">{activity.map((item: AdminDashboardActivity) => { const pending = item.trangThai.toLowerCase().includes("cho"); const tone = pending ? "orange" : "green"; return <div className="admin-activity" key={item.id}><span className={`admin-activity-icon ${tone}`}><Icon name={pending ? "flag" : "check"} size={15} /></span><span className="admin-activity-copy"><b>{item.tieuDe}</b><small>{item.noiDung || dateTime(item.ngayTao)}</small></span><span className={`admin-status ${tone}`}>{item.trangThai}</span></div>; })}</div>
          <div className="admin-widget-footer">Xin chào, {user?.hoTen ?? "quản trị viên"}<Link to="/quan-tri/duyet-bai">Mở trang duyệt bài →</Link></div>
        </section>
      </div>
      <p className="admin-data-note">Số liệu dashboard được tổng hợp trực tiếp từ cơ sở dữ liệu.</p>
    </div>
  );
}
