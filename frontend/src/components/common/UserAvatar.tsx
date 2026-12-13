import { useEffect, useState } from "react";
import { imgSrc } from "../../utils/image";

/** Nội dung của ô avatar: ảnh đại diện, hoặc chữ cái đầu của tên khi chưa có ảnh / ảnh hỏng. */
export default function UserAvatar({ name, src }: { name?: string; src?: string | null }) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [src]);

  if (src && !broken) {
    return <img src={imgSrc(src)} alt="" onError={() => setBroken(true)} className="block w-full h-full rounded-full object-cover" />;
  }
  return <>{name?.trim().charAt(0).toUpperCase() || "?"}</>;
}
