import Image from "next/image";
import { ImageOff } from "lucide-react";

/** Ảnh vuông nhỏ của biến thể; chưa có ảnh thì hiện icon thay vì ô trống */
export function VariantThumb({
  src,
  size = 40,
}: {
  src?: string;
  size?: number;
}) {
  return (
    <div
      className="bg-subtle border-line relative shrink-0 overflow-hidden rounded-md border"
      style={{ width: size, height: size }}
    >
      {src ? (
        <Image
          src={src}
          alt=""
          fill
          unoptimized
          sizes={`${size}px`}
          className="object-cover"
        />
      ) : (
        <span className="text-muted flex h-full w-full items-center justify-center">
          <ImageOff size={14} />
        </span>
      )}
    </div>
  );
}
