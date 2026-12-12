import type { ReactNode } from "react";

/** Bỏ dấu + thường hoá từng ký tự, giữ bảng ánh xạ về vị trí gốc. */
export function foldChars(text: string) {
  let folded = "";
  const map: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const f = text[i]
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLocaleLowerCase("vi")
      .replace("đ", "d");
    for (let k = 0; k < f.length; k++) map.push(i);
    folded += f;
  }
  return { folded, map };
}

/** Tô đậm đoạn khớp từ khoá (không phân biệt dấu, hoa thường) bằng thẻ <mark>. */
export function highlight(text: string, query: string): ReactNode {
  const q = foldChars(query.trim()).folded;
  if (!q) return text;
  const { folded, map } = foldChars(text);
  const at = folded.indexOf(q);
  if (at < 0) return text;
  const start = map[at];
  const end = (map[at + q.length - 1] ?? text.length - 1) + 1;
  return (
    <>
      {text.slice(0, start)}
      <mark>{text.slice(start, end)}</mark>
      {text.slice(end)}
    </>
  );
}
