import { useId } from "react";
import { Link } from "react-router-dom";

/**
 * Biểu tượng: mái hiên sạp chợ, bên dưới là mũi tên quay vòng (đồ cũ được dùng lại) tạo thành nụ cười.
 * Sửa hình ở đây thì sửa cả public/favicon.svg.
 */
export function LogoMark({ className = "" }: { className?: string }) {
  // Mỗi logo một id riêng: trang có thể có nhiều logo, trùng id thì logo sau mất màu nền khi logo đầu bị ẩn.
  const gradientId = `logo-bg-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  return (
    <svg className={className} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={gradientId} x1="8" y1="0" x2="56" y2="64" gradientUnits="userSpaceOnUse">
          <stop stopColor="#ff9a2e" />
          <stop offset=".5" stopColor="#ff7a00" />
          <stop offset="1" stopColor="#e84e00" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="17" fill={`url(#${gradientId})`} />
      <path d="M18 12h7l-3 14v1a5 5 0 0 1-10 0v-1zM32 12h7l3 14v1a5 5 0 0 1-10 0z" fill="#fff" />
      <path d="M25 12h7v15a5 5 0 0 1-10 0v-1zM39 12h7l6 14v1a5 5 0 0 1-10 0v-1z" fill="#ffd3ab" />
      <g fill="none" stroke="#fff" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17.5 39.5a13 13 0 0 0 26 0" />
        <path d="M37.5 42 43.5 36l6 6" />
      </g>
    </svg>
  );
}

export default function Logo() {
  return (
    <Link
      to="/"
      aria-label="Chợ Đồ Cũ – trang chủ"
      className="group flex items-center gap-space-sm shrink-0 no-underline hover:no-underline"
    >
      <LogoMark className="h-11 w-11 shrink-0 rounded-xl shadow-[0_6px_16px_-6px_rgba(232,78,0,0.6)] transition-transform duration-200 group-hover:-rotate-3 group-hover:scale-105 motion-reduce:transition-none motion-reduce:transform-none" />
      <span className="flex flex-col gap-0.5">
        <span className="whitespace-nowrap font-headline-2 text-headline-2 font-extrabold tracking-tight leading-none text-[#2b1a10]">
          Chợ <span className="text-[#e85a00]">Đồ Cũ</span>
        </span>
        <span className="hidden sm:block font-caption text-caption text-on-surface-variant leading-tight">
          Mua bán đồ cũ tin cậy
        </span>
      </span>
    </Link>
  );
}
