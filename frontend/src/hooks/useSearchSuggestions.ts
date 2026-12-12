import { useEffect, useState } from "react";
import { baiDangApi } from "../api/baiDang";

const DEBOUNCE_MS = 250;

/**
 * Gợi ý tiêu đề tin khi đang gõ từ khoá: chờ người dùng ngừng gõ 250ms rồi mới gọi API,
 * huỷ request cũ khi từ khoá đổi. Dưới 2 ký tự thì không gợi ý.
 */
export function useSearchSuggestions(keyword: string): string[] {
  const [items, setItems] = useState<string[]>([]);

  useEffect(() => {
    const q = keyword.trim();
    if (q.length < 2) {
      setItems([]);
      return;
    }
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => {
      baiDangApi
        .goiY(q, ctrl.signal)
        .then(setItems)
        .catch(() => {
          /* bỏ qua: request bị huỷ hoặc lỗi mạng tạm thời */
        });
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      ctrl.abort();
    };
  }, [keyword]);

  return items;
}
