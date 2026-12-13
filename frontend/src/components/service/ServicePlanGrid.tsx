import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { DichVu } from "../../types";
import ServicePlanCard from "./ServicePlanCard";

interface Props {
  services: DichVu[];
  busyId: number | null;
  onBuy: (id: number) => void;
  filter?: ReactNode;
  priceBadges?: Record<number, ("lowest" | "highest")[]>;
}

export default function ServicePlanGrid({ services, busyId, onBuy, filter, priceBadges = {} }: Props) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [visibleCount, setVisibleCount] = useState(4);
  const [cardWidth, setCardWidth] = useState(280);
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef<{ x: number; scrollLeft: number } | null>(null);
  const dragged = useRef(false);
  const serviceIdsKey = services.map(({ id }) => id).join(",");

  useEffect(() => {
    const updateLayout = () => {
      const width = viewportRef.current?.clientWidth ?? window.innerWidth;
      const count = width <= 600 ? 1 : width <= 1000 ? 2 : 4;
      const gap = width <= 600 ? 16 : width <= 1000 ? 18 : 16;
      setVisibleCount(count);
      setCardWidth(Math.max(0, (width - gap * (count - 1)) / count));
    };
    updateLayout();
    const observer = viewportRef.current ? new ResizeObserver(updateLayout) : null;
    if (viewportRef.current) observer?.observe(viewportRef.current);
    window.addEventListener("resize", updateLayout);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", updateLayout);
    };
  }, []);

  const startDrag = (event: React.MouseEvent<HTMLDivElement>) => {
    if (event.button !== 0 || (event.target as HTMLElement).closest("button, a, input, select, textarea")) return;
    const viewport = viewportRef.current;
    if (!viewport) return;
    event.preventDefault();
    dragStart.current = { x: event.clientX, scrollLeft: viewport.scrollLeft };
    dragged.current = false;
    setDragging(true);
  };

  useEffect(() => {
    if (!dragging) return;
    const onMouseMove = (event: MouseEvent) => {
      const start = dragStart.current;
      const viewport = viewportRef.current;
      if (!start || !viewport) return;
      const distance = event.clientX - start.x;
      if (Math.abs(distance) > 4) dragged.current = true;
      viewport.scrollLeft = start.scrollLeft - distance;
    };
    const onMouseUp = () => {
      dragStart.current = null;
      setDragging(false);
      if (dragged.current) window.setTimeout(() => { dragged.current = false; }, 300);
    };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [dragging]);

  const preventClickAfterDrag = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!dragged.current) return;
    event.preventDefault();
    event.stopPropagation();
    dragged.current = false;
  };

  useEffect(() => {
    if (viewportRef.current) viewportRef.current.scrollLeft = 0;
    dragStart.current = null;
    dragged.current = false;
    setDragging(false);
  }, [serviceIdsKey, visibleCount]);

  return (
    <section className="service-plans-section" aria-labelledby="service-plans-title">
      <div className="service-section-heading">
        <span className="service-section-kicker">BẢNG GIÁ DỊCH VỤ</span>
        <h2 id="service-plans-title">Chọn gói giải pháp phù hợp với mục tiêu bán hàng của bạn</h2>
        <p>Linh hoạt thời hạn sử dụng, chọn gói phù hợp để quảng bá tin đăng hiệu quả hơn.</p>
      </div>
      {filter}
      {services.length === 0 ? (
        <div className="service-plans-empty">Chưa có gói dịch vụ ở thời hạn này.</div>
      ) : (
        <div className="service-plans-carousel">
          <div
            className={`service-plans-viewport${dragging ? " is-dragging" : ""}`}
            ref={viewportRef}
            onMouseDown={startDrag}
            onClickCapture={preventClickAfterDrag}
          >
            <div className={`service-plans-track${services.length <= visibleCount ? " is-centered" : ""}`}>
              {services.map((service, index) => (
                <div className="service-plan-slide" key={service.id} style={{ flexBasis: `${cardWidth}px` }}>
                  <ServicePlanCard service={service} index={index} busy={busyId === service.id} onBuy={onBuy} priceBadges={priceBadges[service.id] ?? []} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      {services.length > 0 && (
        <p className="service-plans-promo">
          Chọn gói phù hợp để nhận thêm lượt đăng và đẩy tin, giúp bài đăng tiếp cận người mua hiệu quả hơn.
        </p>
      )}
    </section>
  );
}
