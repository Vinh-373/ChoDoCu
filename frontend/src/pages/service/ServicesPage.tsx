import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { dichVuApi } from "../../api/dichVu";
import QuotaDetail from "../../components/account/QuotaDetail";
import ServiceHero from "../../components/service/ServiceHero";
import ServiceHistory from "../../components/service/ServiceHistory";
import ServicePlanGrid from "../../components/service/ServicePlanGrid";
import { Empty, ErrorBox, Spinner } from "../../components/common/State";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { useDocumentTitle } from "../../hooks/useDocumentTitle";
import { useFetch } from "../../hooks/useFetch";
import useQuota from "../../hooks/useQuota";

function QuotaSummary() {
  const quota = useQuota();

  if (quota.loading) {
    return <p className="service-quota-summary">Đang tải lượt sử dụng…</p>;
  }
  if (quota.error) {
    return <div className="service-quota-summary"><ErrorBox message={quota.error} onRetry={quota.reload} /></div>;
  }

  return (
    <div className="service-quota-summary">
      <p className="m-0">Bạn đang có {quota.luotDang} lượt đăng · {quota.luotDay} lượt đẩy</p>
      <div className="mt-space-xs"><QuotaDetail thongTinLuot={quota.thongTinLuot} /></div>
    </div>
  );
}

const SERVICE_FILTERS = [
  { days: 7, label: "Gói tuần", duration: "7 ngày" },
  { days: 30, label: "Gói tháng", duration: "30 ngày" },
  { days: 90, label: "Gói tháng", duration: "90 ngày" },
  { days: 365, label: "Gói 1 năm", duration: "365 ngày" },
] as const;

export default function ServicesPage() {
  useDocumentTitle("Gói dịch vụ");
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [serviceDuration, setServiceDuration] = useState<number | null>(null);
  const { data, loading, error, reload } = useFetch(() => dichVuApi.danhSach(), []);
  const filteredServices = useMemo(
    () => serviceDuration === null ? data ?? [] : (data ?? []).filter((item) => item.thoiGianDichVu === serviceDuration),
    [data, serviceDuration],
  );
  const priceBadges = useMemo(() => {
    const badges: Record<number, ("lowest" | "highest")[]> = {};
    const groups = new Map<number, NonNullable<typeof data>>();
    for (const service of data ?? []) {
      const group = groups.get(service.thoiGianDichVu) ?? [];
      group.push(service);
      groups.set(service.thoiGianDichVu, group);
    }
    for (const group of groups.values()) {
      if (group.length === 1) {
        badges[group[0].id] = ["lowest"];
        continue;
      }
      const lowest = Math.min(...group.map((service) => service.gia));
      const highest = Math.max(...group.map((service) => service.gia));
      for (const service of group) {
        badges[service.id] = [
          ...(service.gia === lowest ? ["lowest" as const] : []),
          ...(service.gia === highest ? ["highest" as const] : []),
        ];
      }
    }
    return badges;
  }, [data]);
  const history = useFetch(
    () => user ? dichVuApi.lichSuMua() : Promise.resolve([]),
    [user?.idNguoiDung],
  );
  const choosePlan = (id: number) => {
    if (!user) {
      toast("Đăng nhập để mua dịch vụ.", "info");
      return navigate("/dang-nhap", { state: { from: "/dich-vu" } });
    }
    navigate(`/dich-vu/thanh-toan/${id}`);
  };

  return (
    <div className="service-page">
      <main className="service-page-content">
        <ServiceHero />
        {user && <QuotaSummary />}

        {loading ? (
          <div className="service-state"><Spinner /></div>
        ) : error ? (
          <div className="service-state"><ErrorBox message={error} onRetry={reload} /></div>
        ) : !data || data.length === 0 ? (
          <div className="service-state"><Empty title="Chưa có gói dịch vụ nào" /></div>
        ) : (
          <ServicePlanGrid
            services={filteredServices}
            priceBadges={priceBadges}
            busyId={null}
            onBuy={choosePlan}
            filter={(
              <div className="service-duration-filters" role="group" aria-label="Lọc gói theo thời hạn">
                <button type="button" className={serviceDuration === null ? "is-selected" : ""} aria-pressed={serviceDuration === null} onClick={() => setServiceDuration(null)}>Tất cả</button>
                {SERVICE_FILTERS.map((filter) => (
                  <button key={filter.days} type="button" className={serviceDuration === filter.days ? "is-selected" : ""} aria-pressed={serviceDuration === filter.days} onClick={() => setServiceDuration(filter.days)}>
                    <span>{filter.label}</span><small>{filter.duration}</small>
                  </button>
                ))}
              </div>
            )}
          />
        )}

        {user && (
          history.loading ? (
            <section className="service-history"><h2>Lịch sử giao dịch</h2><Spinner /></section>
          ) : history.error ? (
            <section className="service-history"><ErrorBox message={history.error} onRetry={history.reload} /></section>
          ) : (
            <ServiceHistory items={history.data ?? []} />
          )
        )}
      </main>
    </div>
  );
}
