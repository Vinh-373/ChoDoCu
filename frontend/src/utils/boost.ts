import type { BaiDang } from "../types";

/** Tin được xem là đang đẩy trong thời lượng cấu hình tính từ lần đẩy gần nhất. */
export function isPushedRecently(ngayDayTin?: string | null, boostHours = 72): boolean {
  if (!ngayDayTin) return false;
  const age = Date.now() - new Date(ngayDayTin).getTime();
  return age >= 0 && age <= boostHours * 60 * 60 * 1000;
}

/** Chọn tin cho dải nổi bật: tin vừa đẩy (mới nhất trước), rồi tới tin của người bán có gói còn hạn. */
export function pickBoosted(posts: BaiDang[], limit: number, boostHours = 72): BaiDang[] {
  const pushed = posts
    .filter((p) => isPushedRecently(p.ngayDayTin, boostHours))
    .sort((a, b) => new Date(b.ngayDayTin!).getTime() - new Date(a.ngayDayTin!).getTime());
  const priority = posts.filter((p) => p.laTinUuTien && !isPushedRecently(p.ngayDayTin, boostHours));
  return [...pushed, ...priority].slice(0, limit);
}
