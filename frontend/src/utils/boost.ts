import type { BaiDang } from "../types";

/** Tin được coi là "đang đẩy" trong 3 ngày kể từ lần đẩy gần nhất. */
const BOOST_MS = 3 * 24 * 60 * 60 * 1000;

export function isPushedRecently(ngayDayTin?: string | null): boolean {
  if (!ngayDayTin) return false;
  const age = Date.now() - new Date(ngayDayTin).getTime();
  return age >= 0 && age <= BOOST_MS;
}

/** Chọn tin cho dải nổi bật: tin vừa đẩy (mới nhất trước), rồi tới tin của người bán có gói còn hạn. */
export function pickBoosted(posts: BaiDang[], limit: number): BaiDang[] {
  const pushed = posts
    .filter((p) => isPushedRecently(p.ngayDayTin))
    .sort((a, b) => new Date(b.ngayDayTin!).getTime() - new Date(a.ngayDayTin!).getTime());
  const priority = posts.filter((p) => p.laTinUuTien && !isPushedRecently(p.ngayDayTin));
  return [...pushed, ...priority].slice(0, limit);
}
